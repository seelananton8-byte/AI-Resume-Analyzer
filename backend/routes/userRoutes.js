const express = require("express");
const {
  updateProfile,
  deleteAccount,
} = require("../controllers/accountController");
const { protect } = require("../middleware/authMiddleware");
const sensitiveLimiter = require("../middleware/sensitiveLimiter");

const router = express.Router();

router.use(protect);

router.patch("/me", updateProfile);
router.post("/me/delete", sensitiveLimiter, deleteAccount);

module.exports = router;
