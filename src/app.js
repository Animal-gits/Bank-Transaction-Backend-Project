const express = require("express")
const cookieParser = require("cookie-parser")
const helmet = require("helmet")
const cors = require("cors")
const mongoose = require("mongoose")
const pinoHttp = require("pino-http")
const config = require("./config/env")
const logger = require("./config/logger")
const { csrfProtection } = require("./middleware/csrf.middleware")
const { apiLimiter } = require("./middleware/rateLimit.middleware")
const { notFoundHandler, errorHandler } = require("./middleware/error.middleware")



const app = express()

/* Needed behind a reverse proxy / load balancer so req.ip and secure cookies work */
app.set("trust proxy", config.trustProxy)


/**
 * - Security middleware
 */
app.use(helmet())
app.use(cors({
    origin: (origin, callback) => callback(null, !origin || config.clientOrigins.includes(origin)),
    credentials: true,
    methods: [ "GET", "POST", "PATCH", "DELETE" ],
    allowedHeaders: [ "Content-Type", "X-CSRF-Token" ],
    maxAge: 600
}))
app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url === "/health" } }))
app.use(express.json({ limit: "10kb" }))
app.use(cookieParser())

/**
 * - Routes required
 */
const authRouter = require("./routes/auth.routes")
const accountRouter = require("./routes/account.routes")
const transactionRoutes = require("./routes/transaction.routes")

/**
 * - Use Routes
 */

app.get("/", (req, res) => {
    res.send("Ledger Service is up and running")
})

app.get("/health", (req, res) => {
    const dbConnected = mongoose.connection.readyState === 1

    res.status(dbConnected ? 200 : 503).json({
        status: dbConnected ? "ok" : "degraded",
        database: dbConnected ? "connected" : "disconnected"
    })
})

/* Banking data must never be stored by browsers or intermediary caches */
app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store")
    next()
})
app.use("/api", apiLimiter)
app.use("/api", csrfProtection)

app.use("/api/auth", authRouter)
app.use("/api/accounts", accountRouter)
app.use("/api/transactions", transactionRoutes)

app.use(notFoundHandler)
app.use(errorHandler)

module.exports = app
