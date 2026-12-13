const express = require("express");
const {
  register,
  login,
  googleLogin,
  refresh,
  logout,
  me,
} = require("../controllers/authController");
const {
  forgotPassword,
  resetPassword,
} = require("../controllers/passwordController");
const { changePassword } = require("../controllers/accountController");
const { protect } = require("../middleware/authMiddleware");
const sensitiveLimiter = require("../middleware/sensitiveLimiter");

const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.post("/google", googleLogin);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);
router.post("/refresh", refresh);
router.post("/logout", logout);
router.get("/me", protect, me);
router.post("/change-password", protect, sensitiveLimiter, changePassword);

module.exports = router;