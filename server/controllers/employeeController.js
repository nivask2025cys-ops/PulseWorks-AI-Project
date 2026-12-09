const mongoose = require("mongoose");
const { v2: cloudinary } = require("cloudinary");
const Employee = require("../model/employee");

const { sendNotification } = require("../services/notifications");

const invalidId = (id) => !mongoose.isValidObjectId(id);

exports.getEmployees = async (req, res, next) => {
  try {
    const filter =
      req.user.role === "employee"
        ? { userId: req.user.id }
        : {};

    const employees = await Employee.find(filter).sort({ createdAt: -1 });

    res.json(employees);
  } catch (error) {
    next(error);
  }
};

exports.getEmployeeById = async (req, res, next) => {
  try {
    if (invalidId(req.params.id)) {
      return res.status(400).json({ error: "Invalid employee ID" });
    }

    const employee = await Employee.findById(req.params.id);

    if (!employee) {
      return res.status(404).json({ error: "Employee not found" });
    }

    if (
      req.user.role === "employee" &&
      employee.userId?.toString() !== req.user.id
    ) {
      return res.status(403).json({
        error: "You cannot access another employee's record.",
      });
    }

    res.json(employee);
  } catch (error) {
    next(error);
  }
};

exports.createEmployee = async (req, res, next) => {
  try {
    const { name, email, position = "", department = "", photoUrl = "", photoPublicId = "" } = req.body;
    if (!name?.trim() || !email?.trim()) {
      return res.status(400).json({ error: "Name and email are required" });
    }
    const employee = await Employee.create({ name, email, position, department, photoUrl, photoPublicId });
    res.status(201).json(employee);
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: "An employee with this email already exists" });
    if (error.name === "ValidationError") return res.status(400).json({ error: error.message });
    next(error);
  }
};

exports.updateEmployee = async (req, res, next) => {
  try {
    if (invalidId(req.params.id)) return res.status(400).json({ error: "Invalid employee ID" });
    const { name, email, position, department, photoUrl, photoPublicId } = req.body;
    if (name !== undefined && !name.trim()) return res.status(400).json({ error: "Name cannot be empty" });
    if (email !== undefined && !email.trim()) return res.status(400).json({ error: "Email cannot be empty" });
    const existing = await Employee.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: "Employee not found" });
    // Remove the old Cloudinary asset after successfully replacing an employee photo.
    const employee = await Employee.findByIdAndUpdate(
      req.params.id,
      { name, email, position, department, photoUrl, photoPublicId },
      { new: true, runValidators: true }
    );
    if (photoPublicId !== undefined && existing.photoPublicId && existing.photoPublicId !== photoPublicId) {
      await cloudinary.uploader.destroy(existing.photoPublicId).catch(() => {});
    }
    res.json(employee);
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: "An employee with this email already exists" });
    if (error.name === "ValidationError") return res.status(400).json({ error: error.message });
    next(error);
  }
};

exports.deleteEmployee = async (req, res, next) => {
  try {
    if (invalidId(req.params.id)) return res.status(400).json({ error: "Invalid employee ID" });
    const employee = await Employee.findById(req.params.id);
    if (!employee) return res.status(404).json({ error: "Employee not found" });
    if (employee.photoPublicId) {
      await cloudinary.uploader.destroy(employee.photoPublicId).catch(() => {});
    }
    await employee.deleteOne();
    await sendNotification({ roles: ["admin", "hr"], type: "deleted", title: "Employee deleted", message: `Employee record deleted: ${employee.name}`, entityType: "employee", entityId: employee._id });
    res.json({ message: "Employee deleted successfully", employee });
  } catch (error) { next(error); }
};
