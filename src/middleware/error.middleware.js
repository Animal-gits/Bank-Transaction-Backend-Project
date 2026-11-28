const { ZodError } = require("zod")
const HttpError = require("../utils/HttpError")
const logger = require("../config/logger")

function notFoundHandler(req, res) {
    res.status(404).json({
        message: "Route not found"
    })
}

/**
 * - Central error handler.
 * - Known errors are mapped to a clear status code; anything unexpected is logged
 *   with the request and answered with a generic message so internals never leak.
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
    if (err instanceof HttpError) {
        return res.status(err.status).json({
            message: err.message,
            ...(err.details && { errors: err.details })
        })
    }

    if (err instanceof ZodError) {
        return res.status(400).json({
            message: "Validation failed",
            errors: err.issues.map(issue => ({
                field: issue.path.join("."),
                message: issue.message
            }))
        })
    }

    if (err.type === "entity.parse.failed") {
        return res.status(400).json({ message: "Malformed JSON body" })
    }

    if (err.type === "entity.too.large") {
        return res.status(413).json({ message: "Request body is too large" })
    }

    if (err.name === "CastError") {
        return res.status(400).json({ message: "Invalid identifier" })
    }

    if (err.name === "ValidationError") {
        return res.status(400).json({ message: "Validation failed" })
    }

    if (err.code === 11000) {
        return res.status(409).json({ message: "Resource already exists" })
    }

    const log = req.log ?? logger
    log.error({ err }, "Unhandled error")

    return res.status(500).json({
        message: "Internal server error"
    })
}

module.exports = {
    notFoundHandler,
    errorHandler
}
