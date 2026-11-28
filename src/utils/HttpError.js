/**
 * - An error that is safe to show to the client.
 * - Anything else that reaches the error handler is logged and answered with a generic 500.
 */
class HttpError extends Error {
    constructor(status, message, details) {
        super(message)
        this.name = "HttpError"
        this.status = status
        this.details = details
    }
}

module.exports = HttpError
