const config = require("./src/config/env")
const logger = require("./src/config/logger")
const app = require("./src/app")
const { connectToDB, disconnectFromDB } = require("./src/config/db")

async function start() {
    try {
        await connectToDB()
    } catch (err) {
        logger.fatal({ err }, "Error connecting to DB")
        process.exit(1)
    }

    const server = app.listen(config.port, () => {
        logger.info(`Server is running on port ${config.port} (${config.env})`)
    })

    /* Graceful shutdown: stop accepting requests, let in-flight ones finish, then close the DB */
    let shuttingDown = false
    async function shutdown(signal) {
        if (shuttingDown) return
        shuttingDown = true

        logger.info(`${signal} received, shutting down`)

        const forceExit = setTimeout(() => {
            logger.error("Forced shutdown after timeout")
            process.exit(1)
        }, 10_000)
        forceExit.unref()

        server.close(async () => {
            await disconnectFromDB()
            process.exit(0)
        })
    }

    process.on("SIGTERM", () => shutdown("SIGTERM"))
    process.on("SIGINT", () => shutdown("SIGINT"))
}

process.on("unhandledRejection", (reason) => {
    logger.error({ err: reason }, "Unhandled promise rejection")
})

start()
