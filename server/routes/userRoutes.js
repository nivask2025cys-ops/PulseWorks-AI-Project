const express = require("express");
const controller = require("../controllers/userController");
const authMiddleware = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();

router.use(authMiddleware);
router.use(authorizeRoles("admin"));

// Dashboard statistics
router.get("/stats", controller.getUserStats);

// User management
router.get("/", controller.getUsers);
router.get("/:id", controller.getUserById);
router.patch("/:id/role", controller.updateUserRole);
router.patch("/:id/status", controller.updateUserStatus);
router.delete("/:id", controller.deleteUser);

module.exports = router;