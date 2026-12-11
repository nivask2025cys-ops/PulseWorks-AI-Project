const express = require("express");
const controller = require("../controllers/projectController");
const authMiddleware = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();

router.use(authMiddleware);

// View projects
router.get(
  "/",
  authorizeRoles("admin", "hr", "employee"),
  controller.getProjects
);

router.get(
  "/:id",
  authorizeRoles("admin", "hr", "employee"),
  controller.getProjectById
);

// Create and update projects
router.post(
  "/",
  authorizeRoles("admin", "hr", "manager"),
  controller.createProject
);

router.put(
  "/:id",
  authorizeRoles("admin", "hr", "manager"),
  controller.updateProject
);

// Delete projects
router.delete(
  "/:id",
  authorizeRoles("admin"),
  controller.deleteProject
);

module.exports = router;