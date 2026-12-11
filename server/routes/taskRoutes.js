const express = require("express");
const controller = require("../controllers/taskController");
const authMiddleware = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();

router.use(authMiddleware);

// View tasks
router.get(
  "/",
  authorizeRoles("admin", "hr", "employee"),
  controller.getTasks
);

// View one task
router.get(
  "/:id",
  authorizeRoles("admin", "hr", "employee"),
  controller.getTaskById
);

// Create tasks
router.post(
  "/",
  authorizeRoles("admin", "hr", "manager"),
  controller.createTask
);

// Update tasks
router.put(
  "/:id",
  authorizeRoles("admin", "hr", "employee"),
  controller.updateTask
);

// Delete tasks
router.delete(
  "/:id",
  authorizeRoles("admin"),
  controller.deleteTask
);

module.exports = router;