const mongoose = require("mongoose")
const { TRANSACTION_TYPE, TRANSACTION_STATUS, SUPPORTED_CURRENCIES } = require("../config/constants")


const transactionSchema = new mongoose.Schema({
    type: {
        type: String,
        enum: Object.values(TRANSACTION_TYPE),
        default: TRANSACTION_TYPE.TRANSFER,
        immutable: true
    },
    fromAccount: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "account",
        required: [ true, "Transaction must be associated with a from account" ],
        index: true,
        immutable: true
    },
    toAccount: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "account",
        required: [ true, "Transaction must be associated with a to account" ],
        index: true,
        immutable: true
    },
    status: {
        type: String,
        enum: {
            values: Object.values(TRANSACTION_STATUS),
            message: "Status can be either PENDING, COMPLETED, FAILED or REVERSED",
        },
        default: TRANSACTION_STATUS.PENDING
    },
    /* Integer amount in minor units (e.g. paise) */
    amount: {
        type: Number,
        required: [ true, "Amount is required for creating a transaction" ],
        min: [ 1, "Transaction amount must be positive" ],
        validate: {
            validator: Number.isSafeInteger,
            message: "Transaction amount must be an integer in minor units"
        },
        immutable: true
    },
    currency: {
        type: String,
        enum: SUPPORTED_CURRENCIES,
        required: [ true, "Currency is required for creating a transaction" ],
        immutable: true
    },
    /* The user who requested the transaction (audit trail + idempotency scope) */
    initiatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "user",
        required: [ true, "Transaction must record who initiated it" ],
        immutable: true
    },
    idempotencyKey: {
        type: String,
        required: [ true, "Idempotency Key is required for creating a transaction" ],
        immutable: true
    },
    description: {
        type: String,
        trim: true,
        maxlength: 140
    },
    /* For FUNDING: the verified external deposit reference. Unique, so one deposit can never be credited twice */
    externalReference: {
        type: String,
        immutable: true
    }
}, {
    timestamps: true
})

/* Idempotency keys are scoped per user, so one user can never see or collide with another user's key */
transactionSchema.index({ initiatedBy: 1, idempotencyKey: 1 }, { unique: true })

transactionSchema.index(
    { externalReference: 1 },
    { unique: true, partialFilterExpression: { externalReference: { $type: "string" } } }
)

transactionSchema.set("toJSON", { versionKey: false })

const transactionModel = mongoose.model("transaction", transactionSchema)


module.exports = transactionModel
