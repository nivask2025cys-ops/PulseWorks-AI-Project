const mongoose = require("mongoose");
const User = require("../model/user");
const { sendNotification } = require("../services/notifications");

// Get all users with search, role filter and pagination
exports.getUsers = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const search = typeof req.query.search === "string"
      ? req.query.search.trim()
      : "";
    const role = req.query.role;
    const status = req.query.status;

    const filter = {};

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
      ];
    }

    if (["admin", "hr", "manager", "employee"].includes(role)) {
      filter.role = role;
    }

    if (status === "active") filter.isActive = { $ne: false };
    if (status === "inactive") filter.isActive = false;

    const total = await User.countDocuments(filter);

    const users = await User.find(filter)
      .select("-passwordHash")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    res.json({
      users: users.map((user) => ({
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive !== false,
        createdAt: user.createdAt,
      })),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
};

// Get one user
exports.getUserById = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: "Invalid user ID." });
    }

    const user = await User.findById(req.params.id).select("-passwordHash");

    if (!user) {
      return res.status(404).json({ error: "User not found." });
    }

    res.json({
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive !== false,
      createdAt: user.createdAt,
    });
  } catch (error) {
    next(error);
  }
};

// Update user role
exports.updateUserRole = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: "Invalid user ID." });
    }

    if (!["admin", "hr", "manager", "employee"].includes(role)) {
      return res.status(400).json({ error: "Invalid role." });
    }

    const user = await User.findById(id);

    if (!user) {
      return res.status(404).json({ error: "User not found." });
    }

    if (user._id.toString() === req.user.id && role !== "admin") {
      return res.status(400).json({
        error: "You cannot remove your own admin role.",
      });
    }

    if (user.role === "admin" && role !== "admin") {
      const adminCount = await User.countDocuments({ role: "admin" });

      if (adminCount <= 1) {
        return res.status(400).json({
          error: "You cannot remove the last administrator.",
        });
      }
    }

    user.role = role;
    await user.save();

    res.json({ message: "User role updated successfully." });
  } catch (error) {
    next(error);
  }
};

// Activate or deactivate a user
exports.updateUserStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: "Invalid user ID." });
    }

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        error: "isActive must be true or false.",
      });
    }

    if (id === req.user.id && !isActive) {
      return res.status(400).json({
        error: "You cannot deactivate your own account.",
      });
    }

    const user = await User.findById(id);

    if (!user) {
      return res.status(404).json({ error: "User not found." });
    }

    user.isActive = isActive;
    await user.save();

    res.json({
      message: `User ${isActive ? "activated" : "deactivated"} successfully.`,
    });
  } catch (error) {
    next(error);
  }
};

// Delete a user
exports.deleteUser = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: "Invalid user ID." });
    }

    if (id === req.user.id) {
      return res.status(400).json({
        error: "You cannot delete your own account.",
      });
    }

    const user = await User.findById(id);

    if (!user) {
      return res.status(404).json({ error: "User not found." });
    }

    if (user.role === "admin") {
      const adminCount = await User.countDocuments({ role: "admin" });

      if (adminCount <= 1) {
        return res.status(400).json({
          error: "You cannot delete the last administrator.",
        });
      }
    }

    await User.findByIdAndDelete(id);
    await sendNotification({ roles: ["admin"], type: "deleted", title: "User deleted", message: `User account deleted: ${user.email}`, entityType: "user", entityId: user._id });

    res.json({ message: "User deleted successfully." });
  } catch (error) {
    next(error);
  }
};

exports.getUserStats = async (req, res, next) => {
  try {
    const [
      totalUsers,
      activeUsers,
      inactiveUsers,
      administrators,
      hrUsers,
      employees,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isActive: { $ne: false } }),
      User.countDocuments({ isActive: false }),
      User.countDocuments({ role: "admin" }),
      User.countDocuments({ role: "hr" }),
      User.countDocuments({ role: "employee" }),
    ]);

    res.json({
      totalUsers,
      activeUsers,
      inactiveUsers,
      administrators,
      hrUsers,
      employees,
    });
  } catch (error) {
    next(error);
  }
};