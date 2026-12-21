process.env.JWT_ACCESS_SECRET ||= "test-access";
process.env.JWT_REFRESH_SECRET ||= "test-refresh";

const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

const app = require("../server");

test("Auth: Register rejects missing fields", async () => {
  const response = await request(app)
    .post("/api/auth/register")
    .send({});

  assert.equal(response.status, 400);
  assert.equal(
    response.body.message,
    "Name, email and password are required"
  );
});

test("Auth: Register rejects a weak password", async () => {
  const response = await request(app)
    .post("/api/auth/register")
    .send({
      name: "Anton",
      email: "anton-test@example.com",
      password: "abc",
    });

  assert.equal(response.status, 400);
  assert.ok(response.body.message);
});

test("Auth: Login rejects missing credentials", async () => {
  const response = await request(app)
    .post("/api/auth/login")
    .send({});

  assert.equal(response.status, 400);
  assert.equal(
    response.body.message,
    "Email and password are required"
  );
});

test("Auth: Protected /me route rejects requests without a token", async () => {
  const response = await request(app).get("/api/auth/me");

  assert.equal(response.status, 401);
  assert.equal(response.body.message, "Not authenticated");
});

test("Auth: Protected /me route rejects an invalid token", async () => {
  const response = await request(app)
    .get("/api/auth/me")
    .set("Authorization", "Bearer invalid-token");

  assert.equal(response.status, 401);
  assert.equal(response.body.message, "Invalid or expired token");
});
