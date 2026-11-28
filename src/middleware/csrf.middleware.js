const crypto = require("crypto")
const config = require("../config/env")
const HttpError = require("../utils/HttpError")
const { CSRF_COOKIE, baseCookieOptions } = require("../config/cookies")

/**
 * - CSRF protection: signed double-submit cookie (OWASP recommended pattern)
 *
 * - The server stores a random secret in an httpOnly cookie. The client receives
 *   HMAC(CSRF_SECRET, secret) in a JSON response and must echo it back in the
 *   X-CSRF-Token header on every state-changing request.
 * - A cross-site attacker can make the browser *send* the cookie, but cannot read
 *   the token (CORS blocks reading the response) and cannot compute it (no CSRF_SECRET).
 * - The secret is rotated on login, register and logout, so a token obtained
 *   before authentication is useless afterwards.
 * - As defense in depth, requests carrying an Origin header that is not in the
 *   CLIENT_ORIGIN allowlist are rejected outright.
 */

const SAFE_METHODS = new Set([ "GET", "HEAD", "OPTIONS" ])
const SECRET_PATTERN = /^[A-Za-z0-9_-]{43}$/

function signSecret(secret) {
    return crypto.createHmac("sha256", config.csrf.secret).update(secret).digest("base64url")
}

function tokensMatch(received, expected) {
    const receivedBuffer = Buffer.from(received)
    const expectedBuffer = Buffer.from(expected)

    return receivedBuffer.length === expectedBuffer.length && crypto.timingSafeEqual(receivedBuffer, expectedBuffer)
}

/**
 * - Returns the CSRF token for the current browser, creating a new secret when
 *   none exists or when `rotate` is set.
 */
function issueCsrfToken(req, res, { rotate = false } = {}) {
    let secret = req.cookies?.[ CSRF_COOKIE ]

    if (rotate || !secret || !SECRET_PATTERN.test(secret)) {
        secret = crypto.randomBytes(32).toString("base64url")
        res.cookie(CSRF_COOKIE, secret, baseCookieOptions)
    }

    return signSecret(secret)
}

function csrfProtection(req, res, next) {
    if (SAFE_METHODS.has(req.method)) {
        return next()
    }

    const origin = req.get("origin")

    if (origin && !config.clientOrigins.includes(origin)) {
        throw new HttpError(403, "Cross-origin request blocked")
    }

    const secret = req.cookies?.[ CSRF_COOKIE ]
    const token = req.get("x-csrf-token")

    if (!secret || !token || !tokensMatch(token, signSecret(secret))) {
        throw new HttpError(403, "Invalid or missing CSRF token")
    }

    return next()
}

module.exports = {
    csrfProtection,
    issueCsrfToken
}
