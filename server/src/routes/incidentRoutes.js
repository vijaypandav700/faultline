const router = require("express").Router();
const validate = require("../middleware/validate");
const { authenticate } = require("../middleware/auth");
const {
  createIncident,
  listIncidents,
  getIncident,
  updateIncident,
  createSchema,
  updateSchema,
} = require("../controllers/incidentController");

router.use(authenticate);

router.get("/", listIncidents);
router.post("/", validate(createSchema), createIncident);
router.get("/:id", getIncident);
router.patch("/:id", validate(updateSchema), updateIncident);

module.exports = router;
