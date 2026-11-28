const userModel = require("../models/user.model")
const emailService = require("../services/email.service")
const sessionService = require("../services/session.service")
const { issueCsrfToken } = require("../middleware/csrf.middleware")
const { registerSchema, loginSchema } = require("../validators/schemas")
const HttpError = require("../utils/HttpError")

/**
 * - CSRF token controller
 * - GET /api/auth/csrf-token
 * - The client calls this once on load and sends the token in the
 *   X-CSRF-Token header of every POST/PATCH/DELETE request.
 */
function csrfTokenController(req, res) {
    res.status(200).json({
        csrfToken: issueCsrfToken(req, res)
    })
}

/**
* - user register controller
* - POST /api/auth/register
*/
async function userRegisterController(req, res) {
    const { email, password, name } = registerSchema.parse(req.body)

    let user
    try {
        user = await userModel.create({ email, password, name })
    } catch (err) {
        if (err.code === 11000) {
            throw new HttpError(409, "An account with this email already exists")
        }
        throw err
    }

    const csrfToken = sessionService.startSession(req, res, user)

    res.status(201).json({
        user: user.toPublicJSON(),
        csrfToken
    })

    void emailService.sendRegistrationEmail(user.email, user.name)
}

/**
 * - User Login Controller
 * - POST /api/auth/login
  */
async function userLoginController(req, res) {
    const { email, password } = loginSchema.parse(req.body)

    const user = await userModel.findOne({ email }).select("+password +systemUser")

    const isValidPassword = user
        ? await user.comparePassword(password)
        : await userModel.compareWithDummyHash(password)

    if (!isValidPassword) {
        throw new HttpError(401, "Email or password is invalid")
    }

    const csrfToken = sessionService.startSession(req, res, user)

    res.status(200).json({
        user: user.toPublicJSON(),
        csrfToken
    })
}

/**
 * - Current User Controller
 * - GET /api/auth/me
 */
function currentUserController(req, res) {
    res.status(200).json({
        user: req.user.toPublicJSON()
    })
}

/**
 * - User Logout Controller
 * - POST /api/auth/logout
  */
async function userLogoutController(req, res) {
    const csrfToken = await sessionService.endSession(req, res)

    res.status(200).json({
        message: "User logged out successfully",
        csrfToken
    })
}


module.exports = {
    csrfTokenController,
    userRegisterController,
    userLoginController,
    currentUserController,
    userLogoutController
}
