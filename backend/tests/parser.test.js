
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  detectFileType,
  extractText,
  cleanText,
} = require("../utils/extractText");

const fixturesPath = path.join(__dirname, "fixtures");

const pdfBuffer = fs.readFileSync(
  path.join(fixturesPath, "sample-resume.pdf")
);

const docxBuffer = fs.readFileSync(
  path.join(fixturesPath, "sample-resume.docx")
);

// ==================================
// FILE TYPE DETECTION TESTS
// ==================================

test("Parser: detects PDF files", () => {
  assert.equal(detectFileType(pdfBuffer), "pdf");
});

test("Parser: detects DOCX files", () => {
  assert.equal(detectFileType(docxBuffer), "docx");
});

test("Parser: rejects unsupported file types", () => {
  const buffer = Buffer.from("Hello World");
  assert.equal(detectFileType(buffer), null);
});

test("Parser: rejects empty files", () => {
  assert.equal(detectFileType(Buffer.from("")), null);
});

// ==================================
// TEXT CLEANING TESTS
// ==================================

test("Parser: removes extra spaces", () => {
  assert.equal(cleanText("Anton    Suresh"), "Anton Suresh");
});

test("Parser: removes excessive line breaks", () => {
  assert.equal(
    cleanText("Hello\n\n\n\nWorld"),
    "Hello\n\nWorld"
  );
});

test("Parser: removes PDF page markers", () => {
  assert.equal(
    cleanText("Resume Content\n-- 1 of 2 --\nMore Content"),
    "Resume Content\n\nMore Content"
  );
});

test("Parser: trims leading and trailing spaces", () => {
  assert.equal(cleanText("   Anton Suresh   "), "Anton Suresh");
});

// ==================================
// ACTUAL PDF & DOCX EXTRACTION TESTS
// ==================================

test("Parser: extracts actual text from PDF", async () => {
  const result = await extractText(pdfBuffer, "pdf");

  assert.ok(result.length > 0);
  assert.ok(result.includes("Alex Morgan"));
  assert.ok(result.includes("JavaScript"));
});

test("Parser: extracts actual text from DOCX", async () => {
  const result = await extractText(docxBuffer, "docx");

  assert.ok(result.length > 0);
  assert.ok(result.includes("Alex Morgan"));
  assert.ok(result.includes("JavaScript"));
});
