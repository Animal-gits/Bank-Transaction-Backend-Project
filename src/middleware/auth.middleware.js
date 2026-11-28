const jwt = require("jsonwebtoken")
const config = require("../config/env")
const userModel = require("../models/user.model")
const revokedSessionModel = require("../models/revokedSession.model")
const HttpError = require("../utils/HttpError")
const { AUTH_COOKIE } = require("../config/cookies")

/**
 * - Verifies the session JWT from the httpOnly cookie.
 * - Tokens are only accepted from the cookie (never from a header or body),
 *   so client-side JavaScript never needs to see them.
 */
function verifySessionToken(token) {
    try {
        return jwt.verify(token, config.jwt.secret, {
            algorithms: [ "HS256" ],
            issuer: config.jwt.issuer,
            audience: config.jwt.audience
        })
    } catch (err) {
        return null
    }
}

async function authMiddleware(req, res, next) {
    const token = req.cookies?.[ AUTH_COOKIE ]

    if (!token) {
        throw new HttpError(401, "Authentication required")
    }

    const payload = verifySessionToken(token)

    if (!payload?.sub || !payload.jti) {
        throw new HttpError(401, "Session is invalid or has expired")
    }

    const isRevoked = await revokedSessionModel.exists({ jti: payload.jti })

    if (isRevoked) {
        throw new HttpError(401, "Session is invalid or has expired")
    }

    const user = await userModel.findById(payload.sub).select("+systemUser")

    if (!user) {
        throw new HttpError(401, "Session is invalid or has expired")
    }

    req.user = user
    req.auth = { jti: payload.jti, expiresAt: new Date(payload.exp * 1000) }

    return next()
}

/**
 * - Must run after authMiddleware
 */
function requireSystemUser(req, res, next) {
    if (!req.user?.systemUser) {
        throw new HttpError(403, "Forbidden, system user access required")
    }

    return next()
}

module.exports = {
    authMiddleware,
    requireSystemUser,
    authSystemUserMiddleware: [ authMiddleware, requireSystemUser ],
    verifySessionToken
}
