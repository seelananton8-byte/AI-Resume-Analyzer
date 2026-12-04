const { emitToUser } = require("../socket");

// The browser sends a random X-Job-Id so it can recognise its own progress events
function createProgress(req) {
  const raw = req.get("x-job-id") || "";
  const jobId = /^[\w-]{1,64}$/.test(raw) ? raw : null;
  const userId = req.user._id.toString();

  return (stage, message, percent) => {
    if (jobId) {
      emitToUser(userId, "analysis:progress", { jobId, stage, message, percent });
    }
  };
}

module.exports = { createProgress };