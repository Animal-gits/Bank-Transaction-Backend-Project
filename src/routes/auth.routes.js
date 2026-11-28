const express = require("express")
const authController = require("../controllers/auth.controller")
const { authMiddleware } = require("../middleware/auth.middleware")
const { authLimiter } = require("../middleware/rateLimit.middleware")

const router = express.Router()


/* GET /api/auth/csrf-token */
router.get("/csrf-token", authController.csrfTokenController)


/* POST /api/auth/register */
router.post("/register", authLimiter, authController.userRegisterController)


/* POST /api/auth/login */
router.post("/login", authLimiter, authController.userLoginController)


/* GET /api/auth/me */
router.get("/me", authMiddleware, authController.currentUserController)


/**
 * - POST /api/auth/logout
 */
router.post("/logout", authController.userLogoutController)



module.exports = router
