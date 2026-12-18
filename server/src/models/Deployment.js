const mongoose = require("mongoose");

const deploymentSchema = new mongoose.Schema(
  {
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      required: true,
    },
    commitSha: { type: String, required: true, trim: true },
    message: { type: String, default: "", trim: true },
    deployedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    deployedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

// suspects query: this service, time window, newest first
deploymentSchema.index({ service: 1, deployedAt: -1 });

module.exports = mongoose.model("Deployment", deploymentSchema);
