const { z } = require("zod");
const Incident = require("../models/Incident");
const Service = require("../models/Service");

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid id");

const createSchema = z.object({
  service: objectId,
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters")
    .max(120),
  severity: z.enum(["low", "medium", "high", "critical"]).optional(),
});

const listQuerySchema = z.object({
  status: z.enum(["open", "investigating", "resolved"]).optional(),
  service: objectId.optional(),
  source: z.enum(["auto", "manual"]).optional(),
  active: z.enum(["true", "false"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

async function createIncident(req, res, next) {
  try {
    const { service, title, severity } = req.body;
    const svc = await Service.findById(service);
    if (!svc) return res.status(404).json({ message: "Service not found" });

    const incident = await Incident.create({
      service,
      title,
      severity,
      source: "manual",
      timeline: [
        {
          action: "created",
          user: req.user._id,
          note: "Incident opened manually",
        },
      ],
    });
    res.status(201).json({ incident });
  } catch (err) {
    if (err.code === 11000) {
      return res
        .status(409)
        .json({ message: "This service already has an unresolved incident" });
    }
    next(err);
  }
}

async function listIncidents(req, res, next) {
  try {
    const parsed = listQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({
        message: "Invalid query",
        errors: parsed.error.issues.map((i) => ({
          field: i.path.join("."),
          message: i.message,
        })),
      });
    }
    const { page, limit, active, ...rest } = parsed.data;
    const filter = { ...rest };
    if (active) filter.active = active === "true";

    const [incidents, total] = await Promise.all([
      Incident.find(filter)
        .sort({ startedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate("service", "name")
        .populate("assignee", "name email"),
      Incident.countDocuments(filter),
    ]);
    res.json({ incidents, total, page, limit });
  } catch (err) {
    next(err);
  }
}

async function getIncident(req, res, next) {
  try {
    const incident = await Incident.findById(req.params.id)
      .populate("service", "name healthUrl repo status")
      .populate("assignee", "name email")
      .populate("timeline.user", "name");
    if (!incident)
      return res.status(404).json({ message: "Incident not found" });
    res.json({ incident });
  } catch (err) {
    next(err);
  }
}

module.exports = { createIncident, listIncidents, getIncident, createSchema };
