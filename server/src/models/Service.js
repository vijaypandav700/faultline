const mongoose = require("mongoose");

const serviceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    healthUrl: { type: String, required: true, trim: true },
    repo: { type: String, trim: true, default: "" },
    status: {
      type: String,
      enum: ["up", "down", "unknown"],
      default: "unknown",
    },
    failureCount: { type: Number, default: 0 },
    lastCheckedAt: { type: Date, default: null },
    lastHealthyAt: { type: Date, default: null },
    firstFailedAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Service", serviceSchema);
