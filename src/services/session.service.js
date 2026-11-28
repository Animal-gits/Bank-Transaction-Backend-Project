const crypto = require("crypto")
const jwt = require("jsonwebtoken")
const config = require("../config/env")
const revokedSessionModel = require("../models/revokedSession.model")
const { verifySessionToken } = require("../middleware/auth.middleware")
const { issueCsrfToken } = require("../middleware/csrf.middleware")
const { AUTH_COOKIE, baseCookieOptions } = require("../config/cookies")

/**
 * - Starts a session: signs a short-lived JWT, stores it in an httpOnly cookie
 *   and rotates the CSRF secret. Returns the new CSRF token for the client.
 * - The JWT itself is never put in a response body.
 */
function startSession(req, res, user) {
    const token = jwt.sign({}, config.jwt.secret, {
        algorithm: "HS256",
        subject: user._id.toString(),
        jwtid: crypto.randomUUID(),
        issuer: config.jwt.issuer,
        audience: config.jwt.audience,
        expiresIn: config.jwt.ttlSeconds
    })

    res.cookie(AUTH_COOKIE, token, {
        ...baseCookieOptions,
        maxAge: config.jwt.ttlSeconds * 1000
    })

    return issueCsrfToken(req, res, { rotate: true })
}

/**
 * - Ends a session: revokes the JWT server-side until it expires, clears the
 *   cookie and rotates the CSRF secret.
 */
async function endSession(req, res) {
    const payload = verifySessionToken(req.cookies?.[ AUTH_COOKIE ])

    if (payload?.jti) {
        await revokedSessionModel.updateOne(
            { jti: payload.jti },
            { $setOnInsert: { jti: payload.jti, expiresAt: new Date(payload.exp * 1000) } },
            { upsert: true }
        )
    }

    res.clearCookie(AUTH_COOKIE, baseCookieOptions)

    return issueCsrfToken(req, res, { rotate: true })
}

module.exports = {
    startSession,
    endSession
}
