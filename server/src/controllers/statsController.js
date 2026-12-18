const Service = require("../models/Service");
const Incident = require("../models/Incident");

function toMap(rows) {
  return rows.reduce((acc, r) => ({ ...acc, [r._id]: r.count }), {});
}

async function getStats(req, res, next) {
  try {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [serviceRows, incidentRows, resolvedRows, activeCount, last24h] =
      await Promise.all([
        Service.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
        Incident.aggregate([
          { $group: { _id: "$status", count: { $sum: 1 } } },
        ]),
        Incident.aggregate([
          { $match: { status: "resolved", resolvedAt: { $ne: null } } },
          {
            $group: {
              _id: null,
              avgMs: { $avg: { $subtract: ["$resolvedAt", "$startedAt"] } },
              count: { $sum: 1 },
            },
          },
        ]),
        Incident.countDocuments({ active: true }),
        Incident.countDocuments({ startedAt: { $gte: since } }),
      ]);

    const services = toMap(serviceRows);
    const incidents = toMap(incidentRows);

    res.json({
      services: {
        total: Object.values(services).reduce((a, b) => a + b, 0),
        up: services.up || 0,
        down: services.down || 0,
        unknown: services.unknown || 0,
      },
      incidents: {
        active: activeCount,
        open: incidents.open || 0,
        investigating: incidents.investigating || 0,
        resolved: incidents.resolved || 0,
        last24h,
      },
      avgResolutionMinutes: resolvedRows[0]
        ? Math.round(resolvedRows[0].avgMs / 60000)
        : null,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getStats };
