const mongoose = require("mongoose")
const accountModel = require("../models/account.model")
const ledgerModel = require("../models/ledger.model")
const transactionModel = require("../models/transaction.model")
const HttpError = require("../utils/HttpError")
const { MAX_ACCOUNTS_PER_USER, ACCOUNT_STATUS } = require("../config/constants")
const {
    createAccountSchema,
    accountIdParamSchema,
    historyQuerySchema,
    updateAccountStatusSchema
} = require("../validators/schemas")

async function findOwnedAccount(req) {
    const { accountId } = accountIdParamSchema.parse(req.params)

    const account = await accountModel.findOne({
        _id: accountId,
        user: req.user._id
    })

    if (!account) {
        throw new HttpError(404, "Account not found")
    }

    return account
}

/**
 * - POST /api/accounts/
 */
async function createAccountController(req, res) {
    const { currency } = createAccountSchema.parse(req.body ?? {})

    const openAccounts = await accountModel.countDocuments({
        user: req.user._id,
        status: { $ne: ACCOUNT_STATUS.CLOSED }
    })

    if (openAccounts >= MAX_ACCOUNTS_PER_USER) {
        throw new HttpError(422, `You can have at most ${MAX_ACCOUNTS_PER_USER} open accounts`)
    }

    const account = await accountModel.create({
        user: req.user._id,
        currency
    })

    res.status(201).json({
        account: { ...account.toJSON(), balance: 0 }
    })
}

/**
 * - GET /api/accounts/
 */
async function getUserAccountsController(req, res) {
    const accounts = await accountModel.find({ user: req.user._id }).sort({ createdAt: 1 })

    const balances = await accountModel.getBalances(accounts.map(account => account._id))

    res.status(200).json({
        accounts: accounts.map(account => ({
            ...account.toJSON(),
            balance: balances.get(account._id.toString()) ?? 0
        }))
    })
}

/**
 * - GET /api/accounts/balance/:accountId
 */
async function getAccountBalanceController(req, res) {
    const account = await findOwnedAccount(req)

    const balance = await account.getBalance();

    res.status(200).json({
        accountId: account._id,
        currency: account.currency,
        balance: balance
    })
}

/**
 * - GET /api/accounts/:accountId/transactions?limit=20&cursor=<entryId>
 * - Account statement, newest first, cursor-paginated
 */
async function getAccountTransactionsController(req, res) {
    const account = await findOwnedAccount(req)
    const { limit, cursor } = historyQuerySchema.parse(req.query)

    const match = { account: account._id }
    if (cursor) {
        match._id = { $lt: new mongoose.Types.ObjectId(cursor) }
    }

    const entries = await ledgerModel.aggregate([
        { $match: match },
        { $sort: { _id: -1 } },
        { $limit: limit + 1 },
        {
            $lookup: {
                from: transactionModel.collection.name,
                localField: "transaction",
                foreignField: "_id",
                as: "transaction"
            }
        },
        { $unwind: "$transaction" }
    ])

    const hasMore = entries.length > limit
    const page = entries.slice(0, limit)

    res.status(200).json({
        entries: page.map(entry => ({
            _id: entry._id,
            type: entry.type,
            amount: entry.amount,
            currency: entry.transaction.currency ?? account.currency,
            transactionId: entry.transaction._id,
            transactionType: entry.transaction.type ?? "TRANSFER",
            counterpartyAccount: entry.type === "DEBIT" ? entry.transaction.toAccount : entry.transaction.fromAccount,
            description: entry.transaction.description ?? null,
            createdAt: entry.createdAt ?? entry._id.getTimestamp()
        })),
        nextCursor: hasMore ? page[ page.length - 1 ]._id : null
    })
}

/**
 * - PATCH /api/accounts/:accountId/status
 * - System users only: freeze, unfreeze or close a customer account
 */
async function updateAccountStatusController(req, res) {
    const { accountId } = accountIdParamSchema.parse(req.params)
    const { status } = updateAccountStatusSchema.parse(req.body)

    const account = await mongoose.connection.transaction(async (session) => {
        /* Locking the account means no transfer can land between the balance check and the status change */
        const account = await accountModel.findOneAndUpdate(
            { _id: accountId },
            { $inc: { lockVersion: 1 } },
            { session, returnDocument: "after" }
        )

        if (!account) {
            throw new HttpError(404, "Account not found")
        }

        if (account.isSystemAccount) {
            throw new HttpError(422, "Treasury accounts cannot be changed through the API")
        }

        if (account.status === ACCOUNT_STATUS.CLOSED) {
            throw new HttpError(422, "Closed accounts cannot be reopened")
        }

        if (status === ACCOUNT_STATUS.CLOSED && await account.getBalance(session) !== 0) {
            throw new HttpError(422, "Only accounts with a zero balance can be closed")
        }

        account.status = status
        await account.save({ session })

        return account
    })

    res.status(200).json({
        account
    })
}


module.exports = {
    createAccountController,
    getUserAccountsController,
    getAccountBalanceController,
    getAccountTransactionsController,
    updateAccountStatusController
}
