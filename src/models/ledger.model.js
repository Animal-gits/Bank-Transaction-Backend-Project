const mongoose = require('mongoose');


const ledgerSchema = new mongoose.Schema({
    account: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "account",
        required: [ true, "Ledger must be associated with an account" ],
        index: true,
        immutable: true
    },
    /* Integer amount in minor units (e.g. paise), always positive; direction comes from `type` */
    amount: {
        type: Number,
        required: [ true, "Amount is required for creating a ledger entry" ],
        min: [ 1, "Ledger amount must be positive" ],
        validate: {
            validator: Number.isSafeInteger,
            message: "Ledger amount must be an integer in minor units"
        },
        immutable: true
    },
    transaction: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "transaction",
        required: [ true, "Ledger must be associated with a transaction" ],
        index: true,
        immutable: true
    },
    type: {
        type: String,
        enum: {
            values: [ "CREDIT", "DEBIT" ],
            message: "Type can be either CREDIT or DEBIT",
        },
        required: [ true, "Ledger type is required" ],
        immutable: true
    }
}, {
    timestamps: { createdAt: true, updatedAt: false }
})

/* Account statement pagination: newest first */
ledgerSchema.index({ account: 1, _id: -1 })


function preventLedgerModification() {
    throw new Error("Ledger entries are immutable and cannot be modified or deleted");
}

ledgerSchema.pre('save', function () {
    if (!this.isNew) {
        preventLedgerModification()
    }
});
ledgerSchema.pre('findOneAndUpdate', preventLedgerModification);
ledgerSchema.pre('updateOne', { document: true, query: true }, preventLedgerModification);
ledgerSchema.pre('deleteOne', { document: true, query: true }, preventLedgerModification);
ledgerSchema.pre('deleteMany', preventLedgerModification);
ledgerSchema.pre('updateMany', preventLedgerModification);
ledgerSchema.pre('replaceOne', preventLedgerModification);
ledgerSchema.pre("findOneAndDelete", preventLedgerModification);
ledgerSchema.pre("findOneAndReplace", preventLedgerModification);
ledgerSchema.pre("bulkWrite", preventLedgerModification);


const ledgerModel = mongoose.model('ledger', ledgerSchema);

module.exports = ledgerModel;
