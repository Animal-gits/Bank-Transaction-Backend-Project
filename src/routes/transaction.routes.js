const { Router } = require('express');
const authMiddleware = require('../middleware/auth.middleware');
const { transactionLimiter } = require('../middleware/rateLimit.middleware');
const transactionController = require("../controllers/transaction.controller")

const transactionRoutes = Router();

/**
 * - POST /api/transactions/
 * - Create a new transaction
 */

transactionRoutes.post("/", authMiddleware.authMiddleware, transactionLimiter, transactionController.createTransaction)


/**
 * - POST /api/transactions/system/initial-funds
 * - Credit a customer account from the treasury (system users only)
 */
transactionRoutes.post("/system/initial-funds", authMiddleware.authSystemUserMiddleware, transactionLimiter, transactionController.createInitialFundsTransaction)


/**
 * - GET /api/transactions/system/reconcile
 * - Verify double-entry ledger invariants (system users only)
 */
transactionRoutes.get("/system/reconcile", authMiddleware.authSystemUserMiddleware, transactionController.reconcileLedgerController)

module.exports = transactionRoutes;
