process.env.JWT_ACCESS_SECRET ||= "test-access";
process.env.JWT_REFRESH_SECRET ||= "test-refresh";

const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

const app = require("../server");

test("API: GET / should return backend running message", async () => {
  const response = await request(app).get("/");

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, {
    message: "AI Resume Analyzer Backend is running!",
  });
});

test("API: GET /api/health should return healthy status", async () => {
  const response = await request(app).get("/api/health");

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, {
    status: "ok",
  });
});

test("API: Unknown route should return 404", async () => {
  const response = await request(app).get("/api/unknown-route");

  assert.equal(response.status, 404);
  assert.deepEqual(response.body, {
    message: "Route not found",
  });
});
