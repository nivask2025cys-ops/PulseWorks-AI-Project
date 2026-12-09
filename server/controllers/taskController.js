const mongoose = require("mongoose");
const Task = require("../model/task");
const Project = require("../model/project");
const Employee = require("../model/employee");
const Team = require("../model/team");
const { sendNotification } = require("../services/notifications");

// Get tasks
exports.getTasks = async (req, res) => {
  try {
    const filter = {};

    if (req.user.role === "employee") {
      const employee = await Employee.findOne({ userId: req.user._id });

      if (!employee) {
        return res.status(404).json({ message: "Employee record not found" });
      }

      filter.assignedTo = employee._id;
    }

    const tasks = await Task.find(filter)
      .populate("project", "name status")
      .populate("assignedTo", "name email position department")
      .populate("assignedBy", "name email")
      .sort({ createdAt: -1 });

    res.json(tasks);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Get one task
exports.getTaskById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid task ID" });
    }

    const task = await Task.findById(req.params.id)
      .populate("project", "name status")
      .populate("assignedTo", "name email position department")
      .populate("assignedBy", "name email");

    if (!task) {
      return res.status(404).json({ message: "Task not found" });
    }

    if (req.user.role === "employee") {
      const employee = await Employee.findOne({ userId: req.user._id });

      if (!employee || !task.assignedTo._id.equals(employee._id)) {
        return res.status(403).json({ message: "Access denied" });
      }
    }

    res.json(task);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Create task
exports.createTask = async (req, res) => {
  try {
    const {
      title,
      description,
      project,
      assignedTo,
      priority,
      status,
      startDate,
      dueDate,
    } = req.body;

    if (!title || !project || !assignedTo) {
      return res.status(400).json({
        message: "Title, project and assigned employee are required",
      });
    }

    if (
      !mongoose.isValidObjectId(project) ||
      !mongoose.isValidObjectId(assignedTo)
    ) {
      return res.status(400).json({ message: "Invalid project or employee ID" });
    }

    const projectRecord = await Project.findOne({
      _id: project,
      isActive: true,
    });

    if (!projectRecord) {
      return res.status(404).json({ message: "Active project not found" });
    }

    const employee = await Employee.findById(assignedTo);

    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    const team = await Team.findOne({
      _id: projectRecord.team,
      members: employee._id,
    });

    if (!team) {
      return res.status(400).json({
        message: "Employee must belong to the project's team",
      });
    }

    if (startDate && dueDate && new Date(dueDate) < new Date(startDate)) {
      return res.status(400).json({
        message: "Due date cannot be before start date",
      });
    }

    const task = await Task.create({
      title,
      description,
      project,
      assignedTo,
      assignedBy: req.user._id,
      priority,
      status,
      startDate,
      dueDate,
    });

    const populatedTask = await Task.findById(task._id)
      .populate("project", "name status")
      .populate("assignedTo", "name email")
      .populate("assignedBy", "name email");

    await sendNotification({
      recipientIds: [employee.userId], roles: ["admin", "hr"], type: "created",
      title: "New task assigned", message: `A task was created: ${task.title}`,
      entityType: "task", entityId: task._id,
    });

    res.status(201).json({
      message: "Task created successfully",
      task: populatedTask,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Update task
exports.updateTask = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid task ID" });
    }

    const task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({ message: "Task not found" });
    }

    if (req.user.role === "employee") {
      const employee = await Employee.findOne({ userId: req.user._id });

      if (!employee || !task.assignedTo.equals(employee._id)) {
        return res.status(403).json({ message: "Access denied" });
      }

      const allowedFields = ["status"];
      const submittedFields = Object.keys(req.body);

      if (
        submittedFields.length !== 1 ||
        submittedFields.some((field) => !allowedFields.includes(field))
      ) {
        return res.status(403).json({
          message: "Employees can only update their own task status",
        });
      }

      if (
        !["todo", "in-progress", "review", "completed"].includes(req.body.status)
      ) {
        return res.status(400).json({ message: "Invalid task status" });
      }

      task.status = req.body.status;
    } else {
      const {
        title,
        description,
        project,
        assignedTo,
        priority,
        status,
        startDate,
        dueDate,
        isActive,
      } = req.body;

      if (project) {
        if (!mongoose.isValidObjectId(project)) {
          return res.status(400).json({ message: "Invalid project ID" });
        }

        const projectRecord = await Project.findOne({
          _id: project,
          isActive: true,
        });

        if (!projectRecord) {
          return res.status(404).json({ message: "Active project not found" });
        }

        task.project = project;
      }

      if (assignedTo) {
        if (!mongoose.isValidObjectId(assignedTo)) {
          return res.status(400).json({ message: "Invalid employee ID" });
        }

        const employee = await Employee.findById(assignedTo);

        if (!employee) {
          return res.status(404).json({ message: "Employee not found" });
        }

        // Check membership using the project's team
        const projectRecord = await Project.findById(task.project);

        if (
          !projectRecord ||
          !(await Team.exists({
            _id: projectRecord.team,
            members: employee._id,
          }))
        ) {
          return res.status(400).json({
            message: "Employee must belong to the project's team",
          });
        }

        task.assignedTo = assignedTo;
      }

      if (title !== undefined) task.title = title;
      if (description !== undefined) task.description = description;
      if (priority !== undefined) task.priority = priority;
      if (status !== undefined) task.status = status;
      if (startDate !== undefined) task.startDate = startDate;
      if (dueDate !== undefined) task.dueDate = dueDate;
      if (isActive !== undefined) task.isActive = isActive;
    }

    if (
      task.startDate &&
      task.dueDate &&
      new Date(task.dueDate) < new Date(task.startDate)
    ) {
      return res.status(400).json({
        message: "Due date cannot be before start date",
      });
    }

    await task.save();

    const updatedTask = await Task.findById(task._id)
      .populate("project", "name status")
      .populate("assignedTo", "name email")
      .populate("assignedBy", "name email");

    const assignee = await Employee.findById(task.assignedTo).select("userId");
    await sendNotification({
      recipientIds: [assignee?.userId], roles: ["admin", "hr"], type: "updated",
      title: "Task updated", message: `A task was updated: ${task.title}`,
      entityType: "task", entityId: task._id,
    });

    res.json({
      message: "Task updated successfully",
      task: updatedTask,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Delete task
exports.deleteTask = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid task ID" });
    }

    const task = await Task.findById(req.params.id);

    if (!task) {
      return res.status(404).json({ message: "Task not found" });
    }

    const employee = await Employee.findById(task.assignedTo).select("userId");
    await task.deleteOne();
    await sendNotification({
      recipientIds: [employee?.userId], roles: ["admin", "hr"], type: "deleted",
      title: "Task deleted", message: `A task was deleted: ${task.title}`,
      entityType: "task", entityId: task._id,
    });

    res.json({ message: "Task deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};