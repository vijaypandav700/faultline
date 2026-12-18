const mongoose = require("mongoose");

const timelineSchema = new mongoose.Schema(
  {
    action: { type: String, required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    note: { type: String, default: "" },
    time: { type: Date, default: Date.now },
  },
  { _id: false },
);

const incidentSchema = new mongoose.Schema(
  {
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      required: true,
    },
    title: { type: String, required: true, trim: true },
    severity: {
      type: String,
      enum: ["low", "medium", "high", "critical"],
      default: "medium",
    },
    status: {
      type: String,
      enum: ["open", "investigating", "resolved"],
      default: "open",
    },
    active: { type: Boolean, default: true },
    source: { type: String, enum: ["auto", "manual"], required: true },
    failureType: {
      type: String,
      enum: ["timeout", "network", "http_5xx", "http_other", null],
      default: null,
    },
    firstFailedAt: { type: Date, default: null },
    startedAt: { type: Date, default: Date.now },
    resolvedAt: { type: Date, default: null },
    assignee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    suspects: [{ type: mongoose.Schema.Types.ObjectId, ref: "Deployment" }],
    causeDeployment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Deployment",
      default: null,
    },
    fixNote: { type: String, default: "" },
    timeline: [timelineSchema],
  },
  { timestamps: true },
);

// only one unresolved incident per service
incidentSchema.index(
  { service: 1 },
  { unique: true, partialFilterExpression: { active: true } },
);
incidentSchema.index({ status: 1, startedAt: -1 });
incidentSchema.index({ service: 1, startedAt: -1 });

// keep active in sync with status so the partial unique index stays correct
incidentSchema.pre("validate", function () {
  this.active = this.status !== "resolved";
});

module.exports = mongoose.model("Incident", incidentSchema);
