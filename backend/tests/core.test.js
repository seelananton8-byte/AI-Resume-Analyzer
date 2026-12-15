
const test = require("node:test");
const assert = require("node:assert/strict");

const { validatePassword } = require("../utils/passwordPolicy");
const { redactContactInfo, buildPrompt } = require("../services/ai/prompt");

// Password validation tests
test("Password: accepts a valid password", () => {
  assert.equal(validatePassword("Anton123"), null);
});

test("Password: rejects passwords shorter than 8 characters", () => {
  assert.notEqual(validatePassword("Ant123"), null);
});

test("Password: rejects passwords without uppercase letters", () => {
  assert.notEqual(validatePassword("anton123"), null);
});

test("Password: rejects passwords without numbers", () => {
  assert.notEqual(validatePassword("AntonPassword"), null);
});

test("Password: rejects non-string values", () => {
  assert.notEqual(validatePassword(12345678), null);
});

test("Password: rejects passwords exceeding bcrypt's 72-byte limit", () => {
  assert.notEqual(validatePassword("A".repeat(73) + "1"), null);
});

// AI prompt privacy tests
test("Privacy: redacts email addresses", () => {
  const result = redactContactInfo("Contact: anton@example.com");

  assert.equal(result, "Contact: [EMAIL]");
});

test("Privacy: redacts website links", () => {
  const result = redactContactInfo("Portfolio: https://example.com");

  assert.equal(result, "Portfolio: [LINK]");
});

test("Privacy: redacts phone numbers", () => {
  const result = redactContactInfo("Phone: +1 (415) 555-2671");

  assert.equal(result, "Phone: [PHONE]");
});

test("AI Prompt: includes redacted resume content", () => {
  const result = buildPrompt(
    "Anton Suresh\nEmail: anton@example.com"
  );

  assert.ok(result.system);
  assert.ok(result.user.includes("[EMAIL]"));
  assert.ok(!result.user.includes("anton@example.com"));
});
