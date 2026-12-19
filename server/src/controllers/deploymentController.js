const Deployment = require("../models/Deployment");
const Service = require("../models/Service");
const mongoose = require("mongoose");

const { z } = require("zod");

const createSchema = z.object({
  commitSha: z
    .string()
    .trim()
    .min(4, "commitSha must be at least 4 characters")
    .max(64),
  message: z.string().trim().max(200).optional(),
  deployedAt: z.coerce.date().optional(),
});

exports.recordDeployment = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id))
      return res.status(400).json({ message: "Invalid service id" });

    const service = await Service.findById(id);
    if (!service) return res.status(404).json({ message: "Service not found" });

    const { commitSha, message, deployedAt } = req.body;

    const deployment = await Deployment.create({
      service: id,
      commitSha,
      message,
      deployedAt: deployedAt || undefined,
      deployedBy: req.user._id,
    });
    res.status(201).json(deployment);
  } catch (err) {
    next(err);
  }
};

exports.listDeployments = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id))
      return res.status(400).json({ message: "Invalid service id" });

    const service = await Service.findById(id);
    if (!service) return res.status(404).json({ message: "Service not found" });

    const deployments = await Deployment.find({ service: id })
      .sort({ deployedAt: -1 })
      .populate("deployedBy", "name");
    res.json(deployments);
  } catch (err) {
    next(err);
  }
};

exports.createSchema = createSchema;
