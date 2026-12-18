const router = require("express").Router();
const validate = require("../middleware/validate");
const { authenticate } = require("../middleware/auth");
const {
  createIncident,
  listIncidents,
  getIncident,
  updateIncident,
  addNote,
  createSchema,
  updateSchema,
  noteSchema,
} = require("../controllers/incidentController");

router.use(authenticate);

router.get("/", listIncidents);
router.post("/", validate(createSchema), createIncident);
router.get("/:id", getIncident);
router.patch("/:id", validate(updateSchema), updateIncident);
router.post("/:id/notes", validate(noteSchema), addNote);
module.exports = router;
