const mongoose = require("mongoose");
const Project = require("../model/project");
const Team = require("../model/team");
const { sendNotification } = require("../services/notifications");

// Get all projects
exports.getProjects = async (req, res, next) => {
  try {
    const projects = await Project.find()
      .populate("team", "name")
      .populate("manager", "name email")
      .sort({ createdAt: -1 });

    res.status(200).json(projects);
  } catch (error) {
    next(error);
  }
};

// Get project by ID
exports.getProjectById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid project ID" });
    }

    const project = await Project.findById(id)
      .populate("team", "name")
      .populate("manager", "name email");

    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    res.status(200).json(project);
  } catch (error) {
    next(error);
  }
};

// Create project
exports.createProject = async (req, res, next) => {
  try {
    const {
      name,
      description,
      team,
      manager,
      startDate,
      dueDate,
      status,
    } = req.body;

    if (!name || name.trim().length < 2) {
      return res.status(400).json({
        message: "Project name must contain at least 2 characters",
      });
    }

    if (!team || !mongoose.Types.ObjectId.isValid(team)) {
      return res.status(400).json({ message: "Valid team ID is required" });
    }

    if (manager && !mongoose.Types.ObjectId.isValid(manager)) {
      return res.status(400).json({ message: "Invalid manager ID" });
    }

    const existingTeam = await Team.findById(team);

    if (!existingTeam || !existingTeam.isActive) {
      return res.status(400).json({
        message: "Selected team does not exist or is inactive",
      });
    }

    if (startDate && dueDate && new Date(dueDate) < new Date(startDate)) {
      return res.status(400).json({
        message: "Due date cannot be earlier than start date",
      });
    }

    const project = await Project.create({
      name: name.trim(),
      description,
      team,
      manager: manager || null,
      startDate,
      dueDate,
      status,
    });

    res.status(201).json({
      message: "Project created successfully",
      project,
    });
  } catch (error) {
    next(error);
  }
};

// Update project
exports.updateProject = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid project ID" });
    }

    const project = await Project.findById(id);

    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    const {
      name,
      description,
      team,
      manager,
      startDate,
      dueDate,
      status,
      isActive,
    } = req.body;

    if (name !== undefined) {
      if (typeof name !== "string" || name.trim().length < 2) {
        return res.status(400).json({
          message: "Project name must contain at least 2 characters",
        });
      }
      project.name = name.trim();
    }

    if (description !== undefined) project.description = description;

    if (team !== undefined) {
      if (!mongoose.Types.ObjectId.isValid(team)) {
        return res.status(400).json({ message: "Invalid team ID" });
      }

      const existingTeam = await Team.findById(team);

      if (!existingTeam || !existingTeam.isActive) {
        return res.status(400).json({
          message: "Selected team does not exist or is inactive",
        });
      }

      project.team = team;
    }

    if (manager !== undefined) {
      if (manager && !mongoose.Types.ObjectId.isValid(manager)) {
        return res.status(400).json({ message: "Invalid manager ID" });
      }
      project.manager = manager || null;
    }

    if (startDate !== undefined) project.startDate = startDate || null;
    if (dueDate !== undefined) project.dueDate = dueDate || null;

    if (status !== undefined) {
      const allowedStatuses = ["planned", "active", "completed", "on-hold"];

      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({ message: "Invalid project status" });
      }

      project.status = status;
    }

    if (isActive !== undefined) {
      if (typeof isActive !== "boolean") {
        return res.status(400).json({ message: "isActive must be true or false" });
      }
      project.isActive = isActive;
    }

    if (
      project.startDate &&
      project.dueDate &&
      new Date(project.dueDate) < new Date(project.startDate)
    ) {
      return res.status(400).json({
        message: "Due date cannot be earlier than start date",
      });
    }

    await project.save();

    const updatedProject = await Project.findById(project._id)
      .populate("team", "name")
      .populate("manager", "name email");

    res.status(200).json({
      message: "Project updated successfully",
      project: updatedProject,
    });
  } catch (error) {
    next(error);
  }
};

// Delete project
exports.deleteProject = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid project ID" });
    }

    const project = await Project.findById(id);

    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }

    await project.deleteOne();
    await sendNotification({ roles: ["admin", "hr"], type: "deleted", title: "Project deleted", message: `Project deleted: ${project.name}`, entityType: "project", entityId: project._id });

    res.status(200).json({
      message: "Project deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};