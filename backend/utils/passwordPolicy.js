// One password rule for sign-up, reset and change-password
const PASSWORD_RULE =
  "Password must be 8 to 72 characters and include an uppercase letter and a number.";

// Returns an error message, or null when the password is acceptable
function validatePassword(password) {
  if (typeof password !== "string") return PASSWORD_RULE;

  // bcrypt only reads the first 72 bytes, so the limit is counted in bytes
  const bytes = Buffer.byteLength(password, "utf8");
  if (password.length < 8 || bytes > 72) return PASSWORD_RULE;

  if (!/[A-Z]/.test(password) || !/\d/.test(password)) return PASSWORD_RULE;

  return null;
}

module.exports = { validatePassword };
