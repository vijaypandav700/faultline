const { z } = require("zod");
const Incident = require("../models/Incident");
const Service = require("../models/Service");
const User = require("../models/User");
const Deployment = require("../models/Deployment");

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

const updateSchema = z
  .object({
    status: z.enum(["open", "investigating", "resolved"]).optional(),
    assignee: objectId.optional(),
    causeDeployment: objectId.optional(),
    fixNote: z
      .string()
      .trim()
      .min(3, "Fix note must be at least 3 characters")
      .max(1000)
      .optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, "Provide at least one field");

const TRANSITIONS = {
  open: ["investigating"],
  investigating: ["resolved"],
  resolved: [],
};

const noteSchema = z.object({
  note: z
    .string()
    .trim()
    .min(1, "Note is required")
    .max(500, "Note is too long"),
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
      .populate("timeline.user", "name")
      .populate({
        path: "suspects",
        select: "commitSha message deployedAt deployedBy",
        populate: { path: "deployedBy", select: "name" },
      });
    if (!incident)
      return res.status(404).json({ message: "Incident not found" });
    res.json({ incident });
  } catch (err) {
    next(err);
  }
}

async function updateIncident(req, res, next) {
  try {
    const incident = await Incident.findById(req.params.id);
    if (!incident)
      return res.status(404).json({ message: "Incident not found" });
    if (incident.status === "resolved") {
      return res
        .status(400)
        .json({ message: "Resolved incidents cannot be changed" });
    }

    const { status, assignee, fixNote, causeDeployment } = req.body;
    const userId = String(req.user._id);
    const isAdmin = req.user.role === "admin";
    const isAssignee =
      !!incident.assignee && String(incident.assignee) === userId;
    const isClaiming = !incident.assignee && assignee === userId;

    if (!isAdmin && !isAssignee && !isClaiming) {
      return res.status(403).json({
        message: "Only the assignee or an admin can update this incident",
      });
    }

    if (assignee) {
      if (!isAdmin && assignee !== userId) {
        return res
          .status(403)
          .json({ message: "Developers can only assign themselves" });
      }
      const target = await User.findById(assignee);
      if (!target)
        return res.status(404).json({ message: "Assignee not found" });
      if (String(incident.assignee) !== String(target._id)) {
        incident.assignee = target._id;
        incident.timeline.push({
          action: "assigned",
          user: req.user._id,
          note: `Assigned to ${target.name}`,
        });
      }
    }

    if (causeDeployment) {
      const isSuspect = incident.suspects.some(
        (s) => String(s) === causeDeployment,
      );
      if (!isSuspect) {
        return res
          .status(400)
          .json({ message: "Cause must be one of the suspect deployments" });
      }
      if (String(incident.causeDeployment) !== causeDeployment) {
        const dep = await Deployment.findById(causeDeployment);
        incident.causeDeployment = causeDeployment;
        incident.timeline.push({
          action: "cause_marked",
          user: req.user._id,
          note: `Marked ${dep?.commitSha || causeDeployment} as the likely cause`,
        });
      }
    }

    if (status) {
      if (!TRANSITIONS[incident.status].includes(status)) {
        return res.status(400).json({
          message: `Cannot change status from ${incident.status} to ${status}`,
        });
      }
      if (status === "investigating" && !incident.assignee) {
        return res
          .status(400)
          .json({ message: "Assign the incident before investigating" });
      }
      if (status === "resolved") {
        const note = fixNote || incident.fixNote;
        if (!note) {
          return res
            .status(400)
            .json({ message: "A fix note is required to resolve" });
        }
        incident.fixNote = note;
        incident.resolvedAt = new Date();
      }
      incident.timeline.push({
        action: status === "resolved" ? "resolved" : "status_changed",
        user: req.user._id,
        note:
          status === "resolved"
            ? incident.fixNote
            : `Status changed from ${incident.status} to ${status}`,
      });
      incident.status = status;
    } else if (fixNote) {
      incident.fixNote = fixNote;
      incident.timeline.push({
        action: "fix_note",
        user: req.user._id,
        note: fixNote,
      });
    }

    await incident.save();
    await incident.populate([
      { path: "service", select: "name" },
      { path: "assignee", select: "name email" },
    ]);
    res.json({ incident });
  } catch (err) {
    next(err);
  }
}

async function addNote(req, res, next) {
  try {
    const incident = await Incident.findById(req.params.id);
    if (!incident)
      return res.status(404).json({ message: "Incident not found" });
    if (incident.status === "resolved") {
      return res
        .status(400)
        .json({ message: "Cannot add notes to a resolved incident" });
    }
    incident.timeline.push({
      action: "note",
      user: req.user._id,
      note: req.body.note,
    });
    await incident.save();
    await incident.populate("timeline.user", "name");
    res.status(201).json({ incident });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createIncident,
  listIncidents,
  getIncident,
  updateIncident,
  addNote,
  createSchema,
  updateSchema,
  noteSchema,
};
