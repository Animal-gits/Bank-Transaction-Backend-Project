const accountModel = require("../models/account.model");

const MAX_ACCOUNTS_PER_USER = 3


async function createAccountController(req, res) {

    const user = req.user;

    /**
     * - A user cannot open unlimited accounts (closed accounts don't count)
     */
    const openAccountsCount = await accountModel.countDocuments({
        user: user._id,
        status: { $ne: "CLOSED" }
    })

    if (openAccountsCount >= MAX_ACCOUNTS_PER_USER) {
        return res.status(400).json({
            message: `You can have at most ${MAX_ACCOUNTS_PER_USER} accounts`
        })
    }

    const account = await accountModel.create({
        user: user._id
    })

    res.status(201).json({
        account
    })

}

async function getUserAccountsController(req, res) {

    const accounts = await accountModel.find({ user: req.user._id });

    res.status(200).json({
        accounts
    })
}

async function getAccountBalanceController(req, res) {
    const { accountId } = req.params;

    const account = await accountModel.findOne({
        _id: accountId,
        user: req.user._id
    })

    if (!account) {
        return res.status(404).json({
            message: "Account not found"
        })
    }

    const balance = await account.getBalance();

    res.status(200).json({
        accountId: account._id,
        balance: balance
    })
}


module.exports = {
    createAccountController,
    getUserAccountsController,
    getAccountBalanceController
}