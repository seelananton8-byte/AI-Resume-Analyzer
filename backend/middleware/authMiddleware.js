const jwt = require("jsonwebtoken");
const User = require("../models/User");

async function protect(req, res, next) {
  const [scheme, token] = (req.headers.authorization || "").split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ message: "Not authenticated" });
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET, {
      algorithms: ["HS256"],
    });
  } catch {
    return res.status(401).json({ message: "Invalid or expired token" });
  }

  const user = await User.findById(payload.id);
  if (!user) {
    return res.status(401).json({ message: "User no longer exists" });
  }

  // A password change or reset signs out every other device straight away,
  // instead of waiting for their access tokens to expire
  const changedAt = user.passwordChangedAt
    ? Math.floor(user.passwordChangedAt.getTime() / 1000)
    : 0;
  if (payload.iat < changedAt) {
    return res
      .status(401)
      .json({ message: "Your password was changed. Please log in again." });
  }

  req.user = user;
  next();
}

module.exports = { protect };