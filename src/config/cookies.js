const config = require("./env")

/**
 * - Cookie hardening
 * - httpOnly: JavaScript (and therefore XSS payloads) can never read the cookies
 * - secure: only sent over HTTPS in production
 * - sameSite: the browser does not attach them to cross-site requests (CSRF layer 1)
 * - "__Host-" prefix: the browser rejects the cookie unless it is Secure, has Path=/
 *   and no Domain, so a compromised subdomain cannot overwrite it (cookie tossing)
 */
const prefix = config.cookie.secure ? "__Host-" : ""

const AUTH_COOKIE = `${prefix}session`
const CSRF_COOKIE = `${prefix}csrf`

const baseCookieOptions = Object.freeze({
    httpOnly: true,
    secure: config.cookie.secure,
    sameSite: config.cookie.sameSite,
    path: "/"
})

module.exports = {
    AUTH_COOKIE,
    CSRF_COOKIE,
    baseCookieOptions
}
