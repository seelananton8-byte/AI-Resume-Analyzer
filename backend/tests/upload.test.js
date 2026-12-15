
const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const multer = require("multer");
const request = require("supertest");

const {
  uploadResumeFile,
} = require("../middleware/uploadMiddleware");

function createUploadTestApp() {
  const app = express();

  app.post("/upload", (req, res, next) => {
    uploadResumeFile(req, res, (err) => {
      if (err) {
        return next(err);
      }

      if (!req.file) {
        return res.status(400).json({
          message: "Please choose a resume file.",
        });
      }

      return res.status(200).json({
        fileName: req.file.originalname,
        size: req.file.size,
      });
    });
  });

  app.use((err, req, res, _next) => {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({
          message: "File is too large.",
        });
      }

      return res.status(400).json({
        message: err.message,
      });
    }

    return res.status(err.status || 500).json({
      message: err.message,
    });
  });

  return app;
}

const app = createUploadTestApp();

// Test 1: PDF upload
test("Upload: accepts PDF files", async () => {
  const response = await request(app)
    .post("/upload")
    .attach(
      "resume",
      Buffer.from("%PDF-1.4 test content"),
      "resume.pdf"
    );

  assert.equal(response.status, 200);
  assert.equal(response.body.fileName, "resume.pdf");
});

// Test 2: DOCX upload
test("Upload: accepts DOCX files", async () => {
  const response = await request(app)
    .post("/upload")
    .attach(
      "resume",
      Buffer.from("test docx content"),
      "resume.docx"
    );

  assert.equal(response.status, 200);
  assert.equal(response.body.fileName, "resume.docx");
});

// Test 3: Unsupported extension
test("Upload: rejects unsupported file extensions", async () => {
  const response = await request(app)
    .post("/upload")
    .attach(
      "resume",
      Buffer.from("test content"),
      "resume.txt"
    );

  assert.equal(response.status, 400);
  assert.equal(
    response.body.message,
    "Only PDF and DOCX files are allowed."
  );
});

// Test 4: Missing file
test("Upload: rejects requests without a file", async () => {
  const response = await request(app)
    .post("/upload");

  assert.equal(response.status, 400);
  assert.equal(
    response.body.message,
    "Please choose a resume file."
  );
});

// Test 5: File size limit
test("Upload: rejects files larger than 5 MB", async () => {
  const largeFile = Buffer.alloc(
    5 * 1024 * 1024 + 1
  );

  const response = await request(app)
    .post("/upload")
    .attach(
      "resume",
      largeFile,
      "large-resume.pdf"
    );

  assert.equal(response.status, 413);
  assert.equal(
    response.body.message,
    "File is too large."
  );
});

// Test 6: Incorrect field name
test("Upload: rejects an incorrect form field name", async () => {
  const response = await request(app)
    .post("/upload")
    .attach(
      "file",
      Buffer.from("test content"),
      "resume.pdf"
    );

  assert.equal(response.status, 400);
  assert.equal(
    response.body.message,
    "Unexpected file field"
  );
});
