
const mongoose = require("mongoose");

const analysisAttemptSchema = new mongoose.Schema(
  {
    at: {
      type: Date,
      required: true,
    },
    token: {
      type: String,
      required: true,
    },
  },
  {
    _id: false,
  }
);

const analysisUsageSchema = new mongoose.Schema(
  {
    _id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    attempts: {
      type: [analysisAttemptSchema],
      default: [],
    },
  },
  {
    versionKey: false,
    timestamps: false,
  }
);

module.exports = mongoose.model(
  "AnalysisUsage",
  analysisUsageSchema
);
