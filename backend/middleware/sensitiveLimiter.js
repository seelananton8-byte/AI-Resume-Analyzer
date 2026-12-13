const rateLimit = require("express-rate-limit");

// For actions that check a password (change password, delete account).
// Counted per logged-in user, so a stolen access token cannot be used to guess
// the password quickly. It must run after the auth check.
module.exports = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: (req) => String(req.user._id),
  message: { message: "Too many attempts. Please try again in 15 minutes." },
});
