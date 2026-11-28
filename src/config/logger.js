const pino = require("pino")
const config = require("./env")

const logger = pino({
    level: config.logLevel,
    redact: {
        paths: [
            "req.headers.cookie",
            "req.headers.authorization",
            "req.headers[\"x-csrf-token\"]",
            "res.headers[\"set-cookie\"]"
        ],
        censor: "[REDACTED]"
    }
})

module.exports = logger
