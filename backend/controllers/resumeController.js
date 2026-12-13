const path = require("path");
const Resume = require("../models/Resume");
const { detectFileType, extractText } = require("../utils/extractText");
const { createProgress } = require("../utils/progress");

const MAX_TEXT_CHARS = 20000; // keeps AI cost and prompt size under control
const MIN_TEXT_CHARS = 100;

const toDto = (resume) => ({
  id: resume._id,
  fileName: resume.fileName,
  fileSize: resume.fileSize,
  fileType: resume.fileType,
  wordCount: resume.wordCount,
  createdAt: resume.createdAt,
});

function cleanFileName(name) {
  const base = path.basename(name || "resume");
  const visible = [...base].filter((c) => c.charCodeAt(0) >= 32).join("");
  return visible.replace(/[<>:"/\\|?*]/g, "").slice(0, 150) || "resume";
}

// POST /api/resumes
async function uploadResume(req, res) {
  if (!req.file) {
    return res
      .status(400)
      .json({ message: "Please choose a resume file (PDF or DOCX)." });
  }

  const { buffer, originalname, size } = req.file;
  const progress = createProgress(req);
  progress("extracting", "Reading text from your resume", 20);

  const fileType = detectFileType(buffer);
  if (!fileType) {
    return res
      .status(400)
      .json({ message: "Only valid PDF or DOCX files are supported." });
  }

  let text;
  try {
    text = await extractText(buffer, fileType);
  } catch (error) {
    console.error("Text extraction failed:", error.message);
    return res.status(422).json({
      message:
        "We couldn't read this file. It may be corrupted or password-protected.",
    });
  }

  if (text.length < MIN_TEXT_CHARS) {
    return res.status(422).json({
      message:
        "We couldn't find readable text in this file. Scanned or image-only resumes aren't supported yet.",
    });
  }

  const trimmed = text.slice(0, MAX_TEXT_CHARS);
  const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
  progress("extracted", `Found ${wordCount} words in your resume`, 40);

  const resume = await Resume.create({
    user: req.user._id,
    fileName: cleanFileName(originalname),
    fileSize: size,
    fileType,
    text: trimmed,
    wordCount,
  });

  res.status(201).json({ resume: toDto(resume) });
}

module.exports = { uploadResume };
