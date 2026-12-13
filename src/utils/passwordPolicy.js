// Same rule as backend/utils/passwordPolicy.js. The server always checks it again.
const PASSWORD_RULE =
  "Password must be 8 to 72 characters and include an uppercase letter and a number.";

// Returns an error message, or an empty string when the password is acceptable
export function validatePassword(password) {
  const bytes = new TextEncoder().encode(password).length;

  if (password.length < 8 || bytes > 72) return PASSWORD_RULE;
  if (!/[A-Z]/.test(password) || !/\d/.test(password)) return PASSWORD_RULE;

  return "";
}
