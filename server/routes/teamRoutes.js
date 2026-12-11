const express = require("express");
const controller = require("../controllers/teamController");
const authMiddleware = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();

router.use(authMiddleware);

// View teams
router.get("/", authorizeRoles("admin", "hr", "employee"), controller.getTeams);
router.get("/:id", authorizeRoles("admin", "hr", "employee"), controller.getTeamById);

// Create and update teams
router.post("/", authorizeRoles("admin", "hr", "manager"), controller.createTeam);
router.put("/:id", authorizeRoles("admin", "hr", "manager"), controller.updateTeam);

// Delete teams
router.delete("/:id", authorizeRoles("admin"), controller.deleteTeam);

module.exports = router;