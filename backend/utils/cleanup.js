const Resume = require("../models/Resume");
const Analysis = require("../models/Analysis");

const MAX_AGE_MS = 24 * 60 * 60 * 1000; // keep an unanalysed upload for a day
const INTERVAL_MS = 60 * 60 * 1000; // check every hour
const BATCH = 500;

// Uploaded resumes that never got an analysis (the AI failed or the user left)
// would otherwise keep their text forever, and the app has no screen to delete them.
async function removeStaleResumes() {
  const cutoff = new Date(Date.now() - MAX_AGE_MS);

  const stale = await Resume.aggregate([
    { $match: { createdAt: { $lt: cutoff } } },
    {
      $lookup: {
        from: Analysis.collection.name,
        localField: "_id",
        foreignField: "resume",
        as: "analyses",
      },
    },
    { $match: { analyses: { $size: 0 } } },
    { $project: { _id: 1 } },
    { $limit: BATCH },
  ]);

  if (stale.length === 0) return 0;

  const result = await Resume.deleteMany({
    _id: { $in: stale.map((resume) => resume._id) },
  });
  return result.deletedCount;
}

function startCleanupJob() {
  const run = () =>
    removeStaleResumes()
      .then((count) => {
        if (count) console.log(`[cleanup] removed ${count} unanalysed resume(s)`);
      })
      .catch((error) => console.error("[cleanup] failed:", error.message));

  run();
  // unref: this timer alone must never keep the process alive
  setInterval(run, INTERVAL_MS).unref();
}

module.exports = { startCleanupJob };
