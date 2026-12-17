const { z } = require("zod");
const Service = require("../models/Service");
const { checkHealthUrl } = require("../utils/urlSafety");

const createSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(60),
  healthUrl: z
    .string()
    .trim()
    .superRefine((val, ctx) => {
      const problem = checkHealthUrl(val);
      if (problem) ctx.addIssue({ code: "custom", message: problem });
    }),
  repo: z
    .string()
    .trim()
    .regex(/^[\w.-]+\/[\w.-]+$/, "Repo must look like owner/name")
    .optional()
    .or(z.literal("")),
});

const updateSchema = createSchema
  .partial()
  .refine((obj) => Object.keys(obj).length > 0, "Provide at least one field");

async function listServices(req, res, next) {
  try {
    const services = await Service.find().sort({ createdAt: -1 });
    res.json({ services });
  } catch (err) {
    next(err);
  }
}

async function createService(req, res, next) {
  try {
    const service = await Service.create({
      ...req.body,
      createdBy: req.user._id,
    });
    res.status(201).json({ service });
  } catch (err) {
    next(err);
  }
}

async function updateService(req, res, next) {
  try {
    const service = await Service.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!service) return res.status(404).json({ message: "Service not found" });
    res.json({ service });
  } catch (err) {
    next(err);
  }
}

async function deleteService(req, res, next) {
  try {
    const service = await Service.findByIdAndDelete(req.params.id);
    if (!service) return res.status(404).json({ message: "Service not found" });
    res.json({ message: "Service deleted" });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listServices,
  createService,
  updateService,
  deleteService,
  createSchema,
  updateSchema,
};
