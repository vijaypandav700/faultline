const Deployment = require("../models/Deployment");
const Service = require("../models/Service");
const mongoose = require("mongoose");

exports.recordDeployment = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id))
      return res.status(400).json({ message: "Invalid service id" });

    const service = await Service.findById(id);
    if (!service) return res.status(404).json({ message: "Service not found" });

    const { commitSha, message, deployedAt } = req.body;
    if (deployedAt && isNaN(Date.parse(deployedAt))) {
      return res
        .status(400)
        .json({ message: "deployedAt must be a valid date" });
    }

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
