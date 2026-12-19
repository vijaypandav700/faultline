const router = require("express").Router();
const validate = require("../middleware/validate");
const { authenticate, requireRole } = require("../middleware/auth");
const {
  recordDeployment,
  listDeployments,
  createSchema: deploymentSchema,
} = require("../controllers/deploymentController");
const {
  listServices,
  createService,
  updateService,
  deleteService,
  createSchema,
  updateSchema,
} = require("../controllers/serviceController");

router.use(authenticate);

router.get("/", listServices);
router.post("/", requireRole("admin"), validate(createSchema), createService);
router.patch(
  "/:id",
  requireRole("admin"),
  validate(updateSchema),
  updateService,
);
router.delete("/:id", requireRole("admin"), deleteService);
router.post(
  "/:id/deployments",
  authenticate,
  validate(deploymentSchema),
  recordDeployment,
);
router.get("/:id/deployments", authenticate, listDeployments);

module.exports = router;
