const mongoose = require("mongoose");
const Resume = require("../models/Resume");
const Analysis = require("../models/Analysis");
const { MAX_ANALYSES_PER_HOUR, reserveAnalysisQuota, releaseAnalysisQuota } = require("../utils/analysisQuota");
const { analyzeResumeText } = require("../services/ai/analyzer");
const { createProgress } = require("../utils/progress");
const { emitToUser } = require("../socket");

const PROVIDER_NAMES = { groq: "Groq", gemini: "Gemini" };

const toDto = (analysis) => ({
  id: analysis._id,
  resumeId: analysis.resume,
  fileName: analysis.fileName,
  provider: analysis.provider,
  overallScore: analysis.overallScore,
  scores: analysis.scores,
  summary: analysis.summary,
  strengths: analysis.strengths,
  weaknesses: analysis.weaknesses,
  missingKeywords: analysis.missingKeywords,
  suggestions: analysis.suggestions,
  createdAt: analysis.createdAt,
});

// POST /api/resumes/:id/analyze
async function analyzeResume(req, res) {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(404).json({ message: "Resume not found" });
  }

  const resume = await Resume.findOne({ _id: id, user: req.user._id }).select(
    "+text"
  );
  if (!resume) {
    return res.status(404).json({ message: "Resume not found" });
  }

  // Protects the free AI quota from being used up by one account
 const quota = await reserveAnalysisQuota(req.user._id);

if (!quota.allowed) {
  return res.status(429).json({
    message: `Limit reached: ${MAX_ANALYSES_PER_HOUR} analyses per hour. Please try again later.`,
  });
}

  const progress = createProgress(req);
  let saved;

try {
  progress("analyzing", "Preparing your resume for AI review", 50);

  const { analysis, provider, model } = await analyzeResumeText(
    resume.text,
    (info) => {
      const name = PROVIDER_NAMES[info.provider] || info.provider;

      if (info.stage === "fallback") {
        progress("analyzing", `Switching to ${name} (the previous AI was busy)`, 65);
      } else {
        progress("analyzing", `Analyzing your resume with ${name}`, 60);
      }
    }
  );

  progress("saving", "Saving your results", 90);

  saved = await Analysis.create({
    user: req.user._id,
    resume: resume._id,
    fileName: resume.fileName,
    provider,
    model,
    ...analysis,
  });
} catch (error) {
  try {
    await releaseAnalysisQuota(req.user._id, quota.token);
  } catch (releaseError) {
    console.error("Failed to release analysis quota:", releaseError);
  }

  throw error;
}

const dto = toDto(saved);


  // Keeps the user's other tabs and devices in sync
  emitToUser(req.user._id.toString(), "analysis:created", dto);
  progress("done", "Analysis complete", 100);

  res.status(201).json({ analysis: dto });
}

// GET /api/analyses
async function listAnalyses(req, res) {
  const analyses = await Analysis.find({ user: req.user._id })
    .sort({ createdAt: -1 })
    .limit(50);

  res.json({ analyses: analyses.map(toDto) });
}

// GET /api/analyses/:id
async function getAnalysis(req, res) {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(404).json({ message: "Analysis not found" });
  }

  const analysis = await Analysis.findOne({ _id: id, user: req.user._id });
  if (!analysis) {
    return res.status(404).json({ message: "Analysis not found" });
  }

  res.json({ analysis: toDto(analysis) });
}

// DELETE /api/analyses/:id
async function deleteAnalysis(req, res) {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(404).json({ message: "Analysis not found" });
  }

  const analysis = await Analysis.findOneAndDelete({
    _id: id,
    user: req.user._id,
  });
  if (!analysis) {
    return res.status(404).json({ message: "Analysis not found" });
  }

  // If this was the last analysis of that resume, remove the stored text too
  const remaining = await Analysis.countDocuments({ resume: analysis.resume });
  if (remaining === 0) {
    await Resume.deleteOne({ _id: analysis.resume, user: req.user._id });
  }

  emitToUser(req.user._id.toString(), "analysis:deleted", { id });

  res.json({ message: "Analysis deleted" });
}

module.exports = { analyzeResume, listAnalyses, getAnalysis, deleteAnalysis };