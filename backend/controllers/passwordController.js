const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const { disconnectUser } = require("../socket");
const RefreshToken = require("../models/RefreshToken");
const {
  REFRESH_COOKIE,
  clearCookieOptions,
  hashToken,
} = require("../utils/generateToken");
const { isMailConfigured, sendEmail, escapeHtml } = require("../utils/mailer");
const { validatePassword } = require("../utils/passwordPolicy");

const RESET_TTL_MS = 60 * 60 * 1000; // 1 hour

const GENERIC_MESSAGE =
  "If an account exists for that email, a reset link is on its way.";
const INVALID_LINK = "This reset link is invalid or has expired.";

// The reset link points to the frontend (first origin in CLIENT_URL)
function appBaseUrl() {
  const first = (process.env.CLIENT_URL || "http://localhost:5173")
    .split(",")[0]
    .trim();
  return first.replace(/\/$/, "");
}

async function deliverResetLink(user, link) {
  if (!isMailConfigured()) {
    if (process.env.NODE_ENV !== "production") {
      // Lets you test the whole flow locally without an email service
      console.log(`[mail] Email is not configured. Reset link for ${user.email}:\n${link}`);
    } else {
      console.error(
        "[mail] BREVO_API_KEY or MAIL_FROM_EMAIL is missing, so the reset email was not sent"
      );
    }
    return;
  }

  const safeLink = escapeHtml(link);

  await sendEmail({
    to: user.email,
    subject: "Reset your ResumeAI password",
    text: `Hi ${user.name},\n\nWe received a request to reset your password. Open this link to choose a new one (it works once and expires in 1 hour):\n\n${link}\n\nIf you did not ask for this, you can ignore this email. Your password will not change.`,
    html: `
<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;color:#1f2937">
  <h2 style="color:#6c5ce7;margin-bottom:4px">ResumeAI</h2>
  <p>Hi ${escapeHtml(user.name)},</p>
  <p>We received a request to reset your password. Use the button below to choose a new one. The link works once and expires in 1 hour.</p>
  <p style="margin:26px 0">
    <a href="${safeLink}" style="background:#6c5ce7;color:#ffffff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:600">Reset password</a>
  </p>
  <p style="font-size:13px;color:#6b7280">If the button does not work, copy this link into your browser:<br>${safeLink}</p>
  <p style="font-size:13px;color:#6b7280">If you did not ask for this, you can ignore this email. Your password will not change.</p>
</div>`,
  });
}

// POST /api/auth/forgot-password
async function forgotPassword(req, res) {
  const { email } = req.body;

  if (typeof email !== "string" || !email.trim()) {
    return res.status(400).json({ message: "Email is required" });
  }

  const user = await User.findOne({ email: email.toLowerCase().trim() });

  if (user) {
    // 256-bit random token. Only its hash is stored, like a password.
    const token = crypto.randomBytes(32).toString("hex");

    // A new request replaces any earlier link
    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          resetTokenHash: hashToken(token),
          resetTokenExpires: new Date(Date.now() + RESET_TTL_MS),
        },
      }
    );

    const link = `${appBaseUrl()}/reset-password?token=${token}`;

    // Not awaited: the response time must not reveal whether the account exists
    deliverResetLink(user, link).catch((error) => {
      console.error("[mail] Could not send reset email:", error.message);
    });
  }

  // Same answer for every address, so nobody can find out who is registered
  res.json({ message: GENERIC_MESSAGE });
}

// POST /api/auth/reset-password
async function resetPassword(req, res) {
  const { token, password } = req.body;

  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
    return res.status(400).json({ message: INVALID_LINK });
  }

  const passwordProblem = validatePassword(password);
  if (passwordProblem) {
    return res.status(400).json({ message: passwordProblem });
  }

  const tokenHash = hashToken(token);

  // Cheap check first, so a wrong token never costs a bcrypt hash
  const pending = await User.exists({
    resetTokenHash: tokenHash,
    resetTokenExpires: { $gt: new Date() },
  });
  if (!pending) {
    return res.status(400).json({ message: INVALID_LINK });
  }

  const passwordHash = await bcrypt.hash(password, 12);

  // One atomic update: checks the token, saves the password and removes the
  // token, so a link works only once even if two requests arrive together
  const user = await User.findOneAndUpdate(
    { resetTokenHash: tokenHash, resetTokenExpires: { $gt: new Date() } },
    {
      $set: {
        password: passwordHash,
        passwordSet: true,
        passwordChangedAt: new Date(),
      },
      $unset: { resetTokenHash: "", resetTokenExpires: "" },
    }
  );
  if (!user) {
    return res.status(400).json({ message: INVALID_LINK });
  }

  // Sign the account out of every device
  await RefreshToken.deleteMany({ user: user._id });
  disconnectUser(user._id.toString());
  res.clearCookie(REFRESH_COOKIE, clearCookieOptions);

  res.json({ message: "Password updated. You can log in now." });
}

module.exports = { forgotPassword, resetPassword };