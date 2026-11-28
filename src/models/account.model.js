const mongoose = require("mongoose")
const ledgerModel = require("./ledger.model")
const { SUPPORTED_CURRENCIES, DEFAULT_CURRENCY, ACCOUNT_STATUS } = require("../config/constants")

const accountSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "user",
        required: [ true, "Account must be associated with a user" ],
        index: true,
        immutable: true
    },
    status: {
        type: String,
        enum: {
            values: Object.values(ACCOUNT_STATUS),
            message: "Status can be either ACTIVE, FROZEN or CLOSED",
        },
        default: ACCOUNT_STATUS.ACTIVE
    },
    currency: {
        type: String,
        required: [ true, "Currency is required for creating an account" ],
        enum: SUPPORTED_CURRENCIES,
        default: DEFAULT_CURRENCY,
        immutable: true
    },
    /**
     * - Treasury / settlement account owned by the system user.
     * - It is the counterpart of every funding event, so its balance is the negative
     *   of all external money that entered the ledger and the ledger always sums to zero.
     * - Can only be created by `npm run db:setup`, never through the API.
     */
    isSystemAccount: {
        type: Boolean,
        default: false,
        immutable: true
    },
    /**
     * - Bumped inside every transaction that moves money in or out of this account.
     *   Two concurrent transactions touching the same account therefore conflict,
     *   and MongoDB retries one of them after the other commits. This is what makes
     *   the balance check race-free.
     */
    lockVersion: {
        type: Number,
        default: 0,
        select: false
    }
}, {
    timestamps: true
})

accountSchema.index({ user: 1, status: 1 })
accountSchema.index({ user: 1, isSystemAccount: 1, currency: 1 })

accountSchema.set("toJSON", {
    versionKey: false,
    transform: (doc, ret) => {
        delete ret.lockVersion
        return ret
    }
})

/**
 * - Balance is always derived from the immutable ledger (credits - debits),
 *   never stored, so it cannot drift from the transaction history.
 */
accountSchema.methods.getBalance = async function (session = null) {
    const balances = await accountModel.getBalances([ this._id ], session)

    return balances.get(this._id.toString()) ?? 0
}

accountSchema.statics.getBalances = async function (accountIds, session = null) {
    const balanceData = await ledgerModel.aggregate([
        { $match: { account: { $in: accountIds } } },
        {
            $group: {
                _id: "$account",
                balance: {
                    $sum: {
                        $cond: [
                            { $eq: [ "$type", "CREDIT" ] },
                            "$amount",
                            { $multiply: [ "$amount", -1 ] }
                        ]
                    }
                }
            }
        }
    ]).session(session)

    return new Map(balanceData.map(entry => [ entry._id.toString(), entry.balance ]))
}

const accountModel = mongoose.model("account", accountSchema)

module.exports = accountModel
