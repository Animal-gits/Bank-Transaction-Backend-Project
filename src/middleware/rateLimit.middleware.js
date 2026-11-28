const { rateLimit } = require("express-rate-limit")
const config = require("../config/env")

/**
 * - In-memory stores are fine for a single instance.
 * - When running several instances, plug in a shared store (e.g. rate-limit-redis).
 */
const commonOptions = {
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skip: () => config.isTest,
    message: { message: "Too many requests, please try again later" }
}

/* Every API request, per IP */
const apiLimiter = rateLimit({
    ...commonOptions,
    windowMs: 15 * 60 * 1000,
    limit: 300
})

/* Login and register, per IP: slows down credential stuffing and brute force */
const authLimiter = rateLimit({
    ...commonOptions,
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true
})

/* Money movement, per authenticated user */
const transactionLimiter = rateLimit({
    ...commonOptions,
    windowMs: 60 * 1000,
    limit: 20,
    keyGenerator: (req) => req.user._id.toString()
})

module.exports = {
    apiLimiter,
    authLimiter,
    transactionLimiter
}
