const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const AnalysisUsage = require("../models/AnalysisUsage");
const {
  reserveAnalysisQuota,
  releaseAnalysisQuota,
} = require("../utils/analysisQuota");

dotenv.config();

const shouldRunAtlasTest =
  process.env.RUN_ATLAS_QUOTA_TESTS === "true" &&
  Boolean(process.env.MONGO_URI);

test(
  "Analysis quota: enforces the 10-request limit sequentially and concurrently",
  { skip: !shouldRunAtlasTest },
  async () => {
    await mongoose.connect(process.env.MONGO_URI);

    const sequentialUserId = new mongoose.Types.ObjectId();
    const concurrentUserId = new mongoose.Types.ObjectId();

    try {
      // Test 1: 11 sequential requests
      const sequentialResults = [];

      for (let i = 0; i < 11; i++) {
        sequentialResults.push(
          await reserveAnalysisQuota(sequentialUserId)
        );
      }

      const sequentialAllowed = sequentialResults.filter(
        (result) => result.allowed
      ).length;

      assert.equal(sequentialAllowed, 10);
      assert.equal(sequentialResults[10].allowed, false);

      // Test 2: 15 simultaneous requests
      const concurrentResults = await Promise.all(
        Array.from({ length: 15 }, () =>
          reserveAnalysisQuota(concurrentUserId)
        )
      );

      const concurrentAllowed = concurrentResults.filter(
        (result) => result.allowed
      ).length;

      assert.equal(concurrentAllowed, 10);

      // Test 3: Release a reservation
      const releasedToken = sequentialResults.find(
        (result) => result.allowed
      ).token;

      await releaseAnalysisQuota(sequentialUserId, releasedToken);

      const nextReservation =
        await reserveAnalysisQuota(sequentialUserId);

      assert.equal(nextReservation.allowed, true);

      console.log("Sequential quota test: 10/11 allowed");
      console.log("Concurrent quota test: 10/15 allowed");
      console.log("Quota release test: Passed");
    } finally {
      await AnalysisUsage.deleteMany({
        _id: {
          $in: [sequentialUserId, concurrentUserId],
        },
      });

      await mongoose.disconnect();
    }
  }
);
