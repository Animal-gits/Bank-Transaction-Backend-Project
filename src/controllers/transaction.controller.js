const accountModel = require("../models/account.model")
const ledgerModel = require("../models/ledger.model")
const userModel = require("../models/user.model")
const emailService = require("../services/email.service")
const ledgerService = require("../services/ledger.service")
const HttpError = require("../utils/HttpError")
const { TRANSACTION_TYPE } = require("../config/constants")
const { transferSchema, fundingSchema } = require("../validators/schemas")

/**
 * - Create a new transaction
 * - POST /api/transactions/
 * THE TRANSFER FLOW:
     * 1. Validate request
     * 2. Replay the original result if the idempotency key was already used
     * 3. Atomically (one MongoDB transaction): lock accounts, check ownership,
     *    status, currency and balance, write the transaction and both ledger entries
     * 4. Send email notification (never blocks or fails the response)
 */
async function createTransaction(req, res) {

    /**
     * 1. Validate request
     */
    const { fromAccount, toAccount, amount, idempotencyKey, description } = transferSchema.parse(req.body)

    if (fromAccount === toAccount) {
        throw new HttpError(422, "Source and destination accounts must be different")
    }

    /**
     * 2. Validate idempotency key
     */
    const request = { fromAccount, toAccount, amount }
    const existing = await ledgerService.findIdempotentTransaction(req.user._id, idempotencyKey, request)

    if (existing) {
        return res.status(200).json({
            message: "Transaction already processed",
            transaction: existing
        })
    }

    /**
     * 3. Move the money
     */
    let result
    try {
        result = await ledgerService.executeTransfer({
            /* Ownership check: the source account must belong to the logged-in user */
            sourceFilter: { _id: fromAccount, user: req.user._id, isSystemAccount: { $ne: true } },
            toAccountId: toAccount,
            amount,
            type: TRANSACTION_TYPE.TRANSFER,
            initiatedBy: req.user._id,
            idempotencyKey,
            description
        })
    } catch (err) {
        /* Two identical requests raced; the other one won, so return its result */
        if (ledgerService.isDuplicateKeyError(err, "idempotencyKey")) {
            const winner = await ledgerService.findIdempotentTransaction(req.user._id, idempotencyKey, request)
            if (winner) {
                return res.status(200).json({ message: "Transaction already processed", transaction: winner })
            }
            throw new HttpError(409, "Idempotency key already in use")
        }
        throw err
    }

    /**
     * 4. Send email notification
     */
    void emailService.sendTransactionEmail(req.user.email, req.user.name, amount, result.transaction.currency, toAccount)

    return res.status(201).json({
        message: "Transaction completed successfully",
        transaction: result.transaction
    })
}

/**
 * - Credit a customer account from the treasury after a verified external deposit
 * - POST /api/transactions/system/initial-funds (system users only)
 * - `reference` identifies the external deposit (wire/UTR/cheque number) and is
 *   unique, so the same incoming money can never be credited twice.
 */
async function createInitialFundsTransaction(req, res) {
    const { toAccount, amount, idempotencyKey, reference, description } = fundingSchema.parse(req.body)

    const request = { toAccount, amount }
    const existing = await ledgerService.findIdempotentTransaction(req.user._id, idempotencyKey, request)

    if (existing) {
        return res.status(200).json({
            message: "Funding already processed",
            transaction: existing
        })
    }

    /* Currency is immutable, so it is safe to read before the transaction to pick the right treasury */
    const destination = await accountModel.findById(toAccount).select("currency user isSystemAccount")

    if (!destination || destination.isSystemAccount) {
        throw new HttpError(404, "Destination account not found")
    }

    const treasuryFilter = { user: req.user._id, isSystemAccount: true, currency: destination.currency }

    if (!await accountModel.exists(treasuryFilter)) {
        throw new HttpError(500, `No treasury account configured for ${destination.currency}. Run npm run db:setup`)
    }

    let result
    try {
        result = await ledgerService.executeTransfer({
            sourceFilter: treasuryFilter,
            toAccountId: toAccount,
            amount,
            type: TRANSACTION_TYPE.FUNDING,
            initiatedBy: req.user._id,
            idempotencyKey,
            description,
            externalReference: reference,
            /* The treasury mirrors external money: its balance is the negative of all funds injected */
            allowNegativeSource: true
        })
    } catch (err) {
        if (ledgerService.isDuplicateKeyError(err, "externalReference")) {
            throw new HttpError(409, "This deposit reference has already been credited")
        }
        if (ledgerService.isDuplicateKeyError(err, "idempotencyKey")) {
            const winner = await ledgerService.findIdempotentTransaction(req.user._id, idempotencyKey, request)
            if (winner) {
                return res.status(200).json({ message: "Funding already processed", transaction: winner })
            }
            throw new HttpError(409, "Idempotency key already in use")
        }
        throw err
    }

    const owner = await userModel.findById(destination.user)
    if (owner) {
        void emailService.sendAccountCreditedEmail(owner.email, owner.name, amount, destination.currency, toAccount)
    }

    return res.status(201).json({
        message: "Initial funds transaction completed successfully",
        transaction: result.transaction
    })
}

/**
 * - Ledger integrity check
 * - GET /api/transactions/system/reconcile (system users only)
 * - Double-entry invariants: total debits equal total credits, and every
 *   transaction has exactly one DEBIT and one CREDIT of the same amount.
 */
async function reconcileLedgerController(req, res) {
    const [ totals ] = await ledgerModel.aggregate([
        {
            $group: {
                _id: null,
                totalDebits: { $sum: { $cond: [ { $eq: [ "$type", "DEBIT" ] }, "$amount", 0 ] } },
                totalCredits: { $sum: { $cond: [ { $eq: [ "$type", "CREDIT" ] }, "$amount", 0 ] } },
                entries: { $sum: 1 }
            }
        }
    ])

    const unbalancedTransactions = await ledgerModel.aggregate([
        {
            $group: {
                _id: "$transaction",
                debits: { $sum: { $cond: [ { $eq: [ "$type", "DEBIT" ] }, "$amount", 0 ] } },
                credits: { $sum: { $cond: [ { $eq: [ "$type", "CREDIT" ] }, "$amount", 0 ] } },
                entries: { $sum: 1 }
            }
        },
        {
            $match: {
                $or: [
                    { $expr: { $ne: [ "$debits", "$credits" ] } },
                    { entries: { $ne: 2 } }
                ]
            }
        },
        { $limit: 100 }
    ])

    const totalDebits = totals?.totalDebits ?? 0
    const totalCredits = totals?.totalCredits ?? 0

    res.status(200).json({
        balanced: totalDebits === totalCredits && unbalancedTransactions.length === 0,
        totalDebits,
        totalCredits,
        ledgerEntries: totals?.entries ?? 0,
        unbalancedTransactions: unbalancedTransactions.map(entry => entry._id)
    })
}

module.exports = {
    createTransaction,
    createInitialFundsTransaction,
    reconcileLedgerController
}
