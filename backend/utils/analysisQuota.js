
const crypto = require("crypto");
const AnalysisUsage = require("../models/AnalysisUsage");

const MAX_ANALYSES_PER_HOUR = 10;
const WINDOW_MS = 60 * 60 * 1000;

async function reserveAnalysisQuota(userId) {
  const now = new Date();
  const since = new Date(now.getTime() - WINDOW_MS);
  const token = crypto.randomUUID();

  const pipeline = [
    {
      $set: {
        attempts: {
          $filter: {
            input: { $ifNull: ["$attempts", []] },
            as: "attempt",
            cond: { $gt: ["$$attempt.at", since] },
          },
        },
      },
    },
    {
      $set: {
        attempts: {
          $cond: [
            {
              $lt: [
                { $size: "$attempts" },
                MAX_ANALYSES_PER_HOUR,
              ],
            },
            {
              $concatArrays: [
                "$attempts",
                [{ at: now, token }],
              ],
            },
            "$attempts",
          ],
        },
      },
    },
  ];

  let usage;

  try {
    usage = await AnalysisUsage.findOneAndUpdate(
      { _id: userId },
      pipeline,
      {
        upsert: true,
        returnDocument: "after",
        updatePipeline: true,
      }
    );
  } catch (error) {
    // Handle simultaneous first-time requests for the same user.
    if (error.code !== 11000) {
      throw error;
    }

    usage = await AnalysisUsage.findOneAndUpdate(
      { _id: userId },
      pipeline,
      {
        upsert: false,
        returnDocument: "after",
        updatePipeline: true,
      }
    );
  }

  if (!usage) {
    throw new Error("Unable to reserve analysis quota");
  }

  const reserved = usage.attempts.some(
    (attempt) => attempt.token === token
  );

  if (!reserved) {
    return {
      allowed: false,
      token: null,
    };
  }

  return {
    allowed: true,
    token,
  };
}

async function releaseAnalysisQuota(userId, token) {
  if (!token) return;

  await AnalysisUsage.updateOne(
    { _id: userId },
    {
      $pull: {
        attempts: { token },
      },
    }
  );
}

module.exports = {
  MAX_ANALYSES_PER_HOUR,
  reserveAnalysisQuota,
  releaseAnalysisQuota,
};
