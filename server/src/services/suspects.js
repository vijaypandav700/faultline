const Deployment = require("../models/Deployment");

const WINDOW_MS = 60 * 60 * 1000; // 60 minutes

async function findSuspects(serviceId, firstFailedAt) {
  const from = new Date(firstFailedAt.getTime() - WINDOW_MS);
  return Deployment.find({
    service: serviceId,
    deployedAt: { $gte: from, $lte: firstFailedAt },
  }).sort({ deployedAt: -1 }); // newest first = closest to failure ranks top
}

module.exports = { findSuspects, WINDOW_MS };
