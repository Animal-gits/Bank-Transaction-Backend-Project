const userModel = require("../models/user.model")
const accountModel = require("../models/account.model")
const { SUPPORTED_CURRENCIES } = require("../config/constants")

/**
 * - Creates (or reuses) the system user and one treasury account per currency.
 * - This is the only way a system user or treasury account can come into existence;
 *   neither can be created through the public API.
 */
async function ensureSystemUserAndTreasury({ email, password, name = "Treasury" }) {
    let user = await userModel.findOne({ email: email.toLowerCase() }).select("+systemUser")

    if (user && !user.systemUser) {
        throw new Error(`User ${email} already exists and is not a system user. Use a different SYSTEM_USER_EMAIL.`)
    }

    if (!user) {
        user = await userModel.create({ email, password, name, systemUser: true })
    }

    const treasuryAccounts = []

    for (const currency of SUPPORTED_CURRENCIES) {
        const account = await accountModel.findOneAndUpdate(
            { user: user._id, isSystemAccount: true, currency },
            { $setOnInsert: { user: user._id, isSystemAccount: true, currency } },
            { upsert: true, returnDocument: "after" }
        )

        treasuryAccounts.push(account)
    }

    return { user, treasuryAccounts }
}

module.exports = {
    ensureSystemUserAndTreasury
}
