/**
 * - One-off database setup. Safe to run repeatedly.
 * - 1. Syncs indexes for every model (creates new ones, drops ones no longer in the schemas)
 * - 2. Creates the system user and a treasury account per currency
 *
 * - Usage: SYSTEM_USER_EMAIL=... SYSTEM_USER_PASSWORD=... npm run db:setup
 */
const mongoose = require("mongoose")
const logger = require("../src/config/logger")
const { connectToDB, disconnectFromDB } = require("../src/config/db")
const { ensureSystemUserAndTreasury } = require("../src/services/bootstrap.service")

require("../src/models/user.model")
require("../src/models/account.model")
require("../src/models/ledger.model")
require("../src/models/transaction.model")
require("../src/models/revokedSession.model")

async function main() {
    const { SYSTEM_USER_EMAIL, SYSTEM_USER_PASSWORD, SYSTEM_USER_NAME } = process.env

    if (!SYSTEM_USER_EMAIL || !SYSTEM_USER_PASSWORD) {
        throw new Error("SYSTEM_USER_EMAIL and SYSTEM_USER_PASSWORD must be set")
    }

    if (SYSTEM_USER_PASSWORD.length < 12) {
        throw new Error("SYSTEM_USER_PASSWORD must be at least 12 characters")
    }

    await connectToDB()

    for (const model of Object.values(mongoose.models)) {
        const dropped = await model.syncIndexes()
        logger.info({ model: model.modelName, dropped }, "Indexes synced")
    }

    const { user, treasuryAccounts } = await ensureSystemUserAndTreasury({
        email: SYSTEM_USER_EMAIL,
        password: SYSTEM_USER_PASSWORD,
        name: SYSTEM_USER_NAME
    })

    logger.info({ systemUser: user.email }, "System user ready")
    for (const account of treasuryAccounts) {
        logger.info({ accountId: account._id.toString(), currency: account.currency }, "Treasury account ready")
    }
}

main()
    .catch(err => {
        logger.error({ err }, "Database setup failed")
        process.exitCode = 1
    })
    .finally(() => disconnectFromDB())
