const mongoose = require("mongoose")
const accountModel = require("../models/account.model")
const ledgerModel = require("../models/ledger.model")
const transactionModel = require("../models/transaction.model")
const HttpError = require("../utils/HttpError")
const { ACCOUNT_STATUS, TRANSACTION_STATUS } = require("../config/constants")

/**
 * - Moves money between two accounts as one atomic, double-entry transaction.
 *
 * - Everything below runs inside a single MongoDB transaction:
 *   1. Lock source and destination accounts (bump lockVersion)
 *   2. Validate ownership, status and currency
 *   3. Derive the source balance from the ledger and check funds
 *   4. Write the transaction record (COMPLETED)
 *   5. Write the DEBIT and CREDIT ledger entries
 *   Either all of it commits or none of it does.
 *
 * - Concurrency: step 1 writes to both account documents, so two transfers touching
 *   the same account cannot both commit from the same snapshot. MongoDB aborts the
 *   loser with a transient write conflict and `connection.transaction()` retries it,
 *   at which point it sees the winner's ledger entries. This prevents double spending.
 */
async function executeTransfer({
    sourceFilter,
    toAccountId,
    amount,
    type,
    initiatedBy,
    idempotencyKey,
    description,
    externalReference,
    allowNegativeSource = false
}) {
    return await mongoose.connection.transaction(async (session) => {

        const fromAccount = await accountModel.findOneAndUpdate(
            sourceFilter,
            { $inc: { lockVersion: 1 } },
            { session, returnDocument: "after" }
        )

        if (!fromAccount) {
            throw new HttpError(404, "Source account not found")
        }

        const toAccount = await accountModel.findOneAndUpdate(
            { _id: toAccountId },
            { $inc: { lockVersion: 1 } },
            { session, returnDocument: "after" }
        )

        if (!toAccount) {
            throw new HttpError(404, "Destination account not found")
        }

        if (fromAccount._id.equals(toAccount._id)) {
            throw new HttpError(422, "Source and destination accounts must be different")
        }

        if (fromAccount.status !== ACCOUNT_STATUS.ACTIVE) {
            throw new HttpError(422, `Source account is ${fromAccount.status.toLowerCase()}`)
        }

        if (toAccount.status !== ACCOUNT_STATUS.ACTIVE || toAccount.isSystemAccount) {
            throw new HttpError(422, "Destination account cannot receive funds")
        }

        if (fromAccount.currency !== toAccount.currency) {
            throw new HttpError(422, "Cross-currency transfers are not supported")
        }

        if (!allowNegativeSource) {
            const balance = await fromAccount.getBalance(session)

            if (balance < amount) {
                throw new HttpError(422, "Insufficient funds")
            }
        }

        const [ transaction ] = await transactionModel.create([ {
            type,
            fromAccount: fromAccount._id,
            toAccount: toAccount._id,
            amount,
            currency: fromAccount.currency,
            initiatedBy,
            idempotencyKey,
            description,
            externalReference,
            status: TRANSACTION_STATUS.COMPLETED
        } ], { session })

        await ledgerModel.create([
            { account: fromAccount._id, amount, transaction: transaction._id, type: "DEBIT" },
            { account: toAccount._id, amount, transaction: transaction._id, type: "CREDIT" }
        ], { session, ordered: true })

        return { transaction, fromAccount, toAccount }
    })
}

/**
 * - Idempotency: a retried request with the same key returns the original result
 *   instead of moving money twice. Reusing a key for a *different* request is rejected.
 */
async function findIdempotentTransaction(initiatedBy, idempotencyKey, request) {
    const existing = await transactionModel.findOne({ initiatedBy, idempotencyKey })

    if (!existing) {
        return null
    }

    const isSameRequest =
        existing.toAccount.toString() === request.toAccount &&
        existing.amount === request.amount &&
        (!request.fromAccount || existing.fromAccount.toString() === request.fromAccount)

    if (!isSameRequest) {
        throw new HttpError(422, "Idempotency key was already used for a different request")
    }

    return existing
}

function isDuplicateKeyError(err, field) {
    return err?.code === 11000 && (!field || Object.hasOwn(err.keyPattern ?? {}, field))
}

module.exports = {
    executeTransfer,
    findIdempotentTransaction,
    isDuplicateKeyError
}
