const mongoose = require("mongoose")
const config = require("./env")
const logger = require("./logger")

/* Drop unknown fields from query filters instead of passing them to MongoDB */
mongoose.set("strictQuery", true)

/**
 * - Ledger transfers use multi-document transactions,
 *   so MONGO_URI must point to a replica set (MongoDB Atlas is one by default).
 */
async function connectToDB() {
    await mongoose.connect(config.mongoUri, {
        serverSelectionTimeoutMS: 10_000
    })

    logger.info("Connected to MongoDB")
}

async function disconnectFromDB() {
    await mongoose.connection.close()
}

module.exports = {
    connectToDB,
    disconnectFromDB
}
