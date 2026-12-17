const router = require("express").Router();
const validate = require("../middleware/validate");
const { authenticate, requireRole } = require("../middleware/auth");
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

module.exports = router;
