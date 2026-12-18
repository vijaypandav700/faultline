const router = require("express").Router();
const validate = require("../middleware/validate");
const { authenticate } = require("../middleware/auth");
const {
  createIncident,
  listIncidents,
  getIncident,
  createSchema,
} = require("../controllers/incidentController");

router.use(authenticate);

router.get("/", listIncidents);
router.post("/", validate(createSchema), createIncident);
router.get("/:id", getIncident);

module.exports = router;
