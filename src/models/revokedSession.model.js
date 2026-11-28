const mongoose = require("mongoose")

/**
 * - Denylist of logged-out sessions, keyed by the JWT id (jti) rather than the raw token,
 *   so the database never holds a usable credential.
 * - Each entry is deleted automatically by MongoDB once the token would have expired anyway.
 */
const revokedSessionSchema = new mongoose.Schema({
    jti: {
        type: String,
        required: [ true, "Token id is required to revoke a session" ],
        unique: true
    },
    expiresAt: {
        type: Date,
        required: true
    }
})

revokedSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

const revokedSessionModel = mongoose.model("revokedSession", revokedSessionSchema)

module.exports = revokedSessionModel
