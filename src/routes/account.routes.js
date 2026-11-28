const express = require("express")
const authMiddleware = require("../middleware/auth.middleware")
const accountController = require("../controllers/account.controller")


const router = express.Router()



/**
 * - POST /api/accounts/
 * - Create a new account
 * - Protected Route
 */
router.post("/", authMiddleware.authMiddleware, accountController.createAccountController)


/**
 * - GET /api/accounts/
 * - Get all accounts of the logged-in user, with balances
 * - Protected Route
 */
router.get("/", authMiddleware.authMiddleware, accountController.getUserAccountsController)


/**
 * - GET /api/accounts/balance/:accountId
 */
router.get("/balance/:accountId", authMiddleware.authMiddleware, accountController.getAccountBalanceController)


/**
 * - GET /api/accounts/:accountId/transactions
 * - Paginated statement of the account
 */
router.get("/:accountId/transactions", authMiddleware.authMiddleware, accountController.getAccountTransactionsController)


/**
 * - PATCH /api/accounts/:accountId/status
 * - Freeze, unfreeze or close an account (system users only)
 */
router.patch("/:accountId/status", authMiddleware.authSystemUserMiddleware, accountController.updateAccountStatusController)



module.exports = router
