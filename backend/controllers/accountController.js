const User = require("../models/User");
const AnalysisUsage = require("../models/AnalysisUsage");
const { disconnectUser } = require("../socket");
const Resume = require("../models/Resume");
const Analysis = require("../models/Analysis");
const RefreshToken = require("../models/RefreshToken");
const {
  REFRESH_COOKIE,
  clearCookieOptions,
} = require("../utils/generateToken");
const { validatePassword } = require("../utils/passwordPolicy");
const { verifyGoogleIdToken } = require("../utils/google");
const { startSession, publicUser } = require("./authController");

// A Google confirmation must have been issued just now
const GOOGLE_CONFIRM_MAX_AGE_SEC = 5 * 60;

// PATCH /api/users/me
async function updateProfile(req, res) {
  const { name } = req.body;

  if (typeof name !== "string") {
    return res.status(400).json({ message: "Name is required" });
  }

  const clean = name.trim().replace(/\s+/g, " ");
  if (clean.length < 2 || clean.length > 60) {
    return res.status(400).json({ message: "Name must be 2 to 60 characters" });
  }

  const user = await User.findOneAndUpdate(
    { _id: req.user._id },
    { $set: { name: clean } },
    { new: true, runValidators: true }
  );

  res.json({ user: publicUser(user) });
}

// POST /api/auth/change-password
async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body;

  if (typeof currentPassword !== "string" || typeof newPassword !== "string") {
    return res
      .status(400)
      .json({ message: "Current password and new password are required" });
  }

  const user = await User.findById(req.user._id).select("+password");

  if (!user.usesPassword() || !user.password) {
    return res.status(400).json({
      message:
        "This account signs in with Google and has no password. Use Forgot password to create one.",
    });
  }

  // 400 on purpose: a 401 would make the app think the login expired
  if (!(await user.comparePassword(currentPassword))) {
    return res.status(400).json({ message: "Current password is incorrect." });
  }

  const problem = validatePassword(newPassword);
  if (problem) {
    return res.status(400).json({ message: problem });
  }

  if (newPassword === currentPassword) {
    return res.status(400).json({
      message: "The new password must be different from the current one.",
    });
  }

  user.password = newPassword; // hashed and timestamped by the model
  await user.save();

  // Every device is signed out, then this device gets a fresh session
  await RefreshToken.deleteMany({ user: user._id });
  disconnectUser(user._id.toString());
  await startSession(res, user);
}

// POST /api/users/me/delete
async function deleteAccount(req, res) {
  const { confirmation, password, credential } = req.body;

  if (confirmation !== "DELETE") {
    return res.status(400).json({ message: "Type DELETE to confirm." });
  }

  const user = await User.findById(req.user._id).select("+password");

  if (user.usesPassword() && user.password) {
    if (typeof password !== "string" || !(await user.comparePassword(password))) {
      return res.status(400).json({ message: "Password is incorrect." });
    }
  } else {
    // Google-only account: ask Google again, so a stolen session is not enough
    if (typeof credential !== "string") {
      return res.status(400).json({
        message: "Please confirm with Google to delete this account.",
      });
    }

    let payload;
    try {
      payload = await verifyGoogleIdToken(credential);
    } catch {
      return res
        .status(400)
        .json({ message: "Google confirmation failed. Please try again." });
    }

    const ageSec = Date.now() / 1000 - Number(payload.iat);
    if (payload.sub !== user.googleId || !(ageSec <= GOOGLE_CONFIRM_MAX_AGE_SEC)) {
      return res.status(400).json({
        message: "Google confirmation failed. Please try again.",
      });
    }
  }

  // The account is removed last, so a failure part-way can simply be retried
  await Analysis.deleteMany({ user: user._id });
  await Resume.deleteMany({ user: user._id });
  await RefreshToken.deleteMany({ user: user._id });
  await AnalysisUsage.deleteOne({ _id: user._id });
  await User.deleteOne({ _id: user._id });

  res.clearCookie(REFRESH_COOKIE, clearCookieOptions);
  res.json({ message: "Your account and all of its data were deleted." });
}

module.exports = { updateProfile, changePassword, deleteAccount };
