const express = require("express");
const controller = require("../controllers/employeeController");
const authMiddleware = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();

console.log("getEmployees:", typeof controller.getEmployees);
console.log("getEmployeeById:", typeof controller.getEmployeeById);
console.log("authMiddleware:", typeof authMiddleware);
console.log("authorizeRoles:", typeof authorizeRoles);

const adminHrEmployee = authorizeRoles("admin", "hr", "employee");

console.log("Role handler:", typeof adminHrEmployee);

router.use(authMiddleware);

router.get("/", adminHrEmployee, controller.getEmployees);
router.get("/:id", adminHrEmployee, controller.getEmployeeById);

router.post("/", authorizeRoles("admin", "hr"), controller.createEmployee);
router.put("/:id", authorizeRoles("admin", "hr"), controller.updateEmployee);
router.delete("/:id", authorizeRoles("admin"), controller.deleteEmployee);

module.exports = router;