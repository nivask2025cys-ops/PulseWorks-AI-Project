const mongoose = require("mongoose");
const Team = require("../model/team");
const Employee = require("../model/employee");
const { sendNotification } = require("../services/notifications");

// Get all teams
exports.getTeams = async (req, res, next) => {
  try {
    const teams = await Team.find()
      .populate("members", "name email")
      .populate("teamLead", "name email")
      .sort({ createdAt: -1 });

    res.status(200).json(teams);
  } catch (error) {
    next(error);
  }
};

// Get one team
exports.getTeamById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid team ID" });
    }

    const team = await Team.findById(id)
      .populate("members", "name email")
      .populate("teamLead", "name email");

    if (!team) {
      return res.status(404).json({ message: "Team not found" });
    }

    res.status(200).json(team);
  } catch (error) {
    next(error);
  }
};

// Create a team
exports.createTeam = async (req, res, next) => {
  try {
    const { name, description, members = [], teamLead = null } = req.body;

    if (!name || name.trim().length < 2) {
      return res.status(400).json({
        message: "Team name must contain at least 2 characters",
      });
    }

    if (!Array.isArray(members)) {
      return res.status(400).json({
        message: "Members must be an array",
      });
    }

    const memberIds = [...new Set(members.map(String))];

    if (
      memberIds.some((id) => !mongoose.Types.ObjectId.isValid(id)) ||
      (teamLead && !mongoose.Types.ObjectId.isValid(teamLead))
    ) {
      return res.status(400).json({
        message: "Invalid employee ID",
      });
    }

    if (teamLead && !memberIds.includes(String(teamLead))) {
      return res.status(400).json({
        message: "Team lead must be included in team members",
      });
    }

    const employees = await Employee.find({
      _id: { $in: [...memberIds, ...(teamLead ? [teamLead] : [])] },
    }).select("_id");

    const employeeIds = new Set(employees.map((employee) => String(employee._id)));

    if (memberIds.some((id) => !employeeIds.has(id))) {
      return res.status(400).json({
        message: "One or more team members do not exist",
      });
    }

    const team = await Team.create({
      name: name.trim(),
      description,
      members: memberIds,
      teamLead,
    });

    res.status(201).json({
      message: "Team created successfully",
      team,
    });
  } catch (error) {
    next(error);
  }
};

// Update a team
exports.updateTeam = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, description, members, teamLead, isActive } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid team ID" });
    }

    const team = await Team.findById(id);

    if (!team) {
      return res.status(404).json({ message: "Team not found" });
    }

    if (name !== undefined) {
      if (typeof name !== "string" || name.trim().length < 2) {
        return res.status(400).json({
          message: "Team name must contain at least 2 characters",
        });
      }
      team.name = name.trim();
    }

    if (description !== undefined) {
      team.description = description;
    }

    if (isActive !== undefined) {
      if (typeof isActive !== "boolean") {
        return res.status(400).json({
          message: "isActive must be true or false",
        });
      }
      team.isActive = isActive;
    }

    if (members !== undefined || teamLead !== undefined) {
      const memberIds =
        members !== undefined
          ? [...new Set(
              (Array.isArray(members) ? members : []).map(String)
            )]
          : team.members.map((member) => String(member));

      const newTeamLead =
        teamLead !== undefined ? teamLead : team.teamLead;

      if (
        memberIds.some((memberId) => !mongoose.Types.ObjectId.isValid(memberId)) ||
        (newTeamLead && !mongoose.Types.ObjectId.isValid(newTeamLead))
      ) {
        return res.status(400).json({
          message: "Invalid employee ID",
        });
      }

      if (newTeamLead && !memberIds.includes(String(newTeamLead))) {
        return res.status(400).json({
          message: "Team lead must be included in team members",
        });
      }

      const employees = await Employee.find({
        _id: {
          $in: [...memberIds, ...(newTeamLead ? [newTeamLead] : [])],
        },
      }).select("_id");

      const employeeIds = new Set(
        employees.map((employee) => String(employee._id))
      );

      if (memberIds.some((memberId) => !employeeIds.has(memberId))) {
        return res.status(400).json({
          message: "One or more team members do not exist",
        });
      }

      team.members = memberIds;
      team.teamLead = newTeamLead || null;
    }

    await team.save();

    const updatedTeam = await Team.findById(team._id)
      .populate("members", "name email")
      .populate("teamLead", "name email");

    res.status(200).json({
      message: "Team updated successfully",
      team: updatedTeam,
    });
  } catch (error) {
    next(error);
  }
};

// Delete a team
exports.deleteTeam = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid team ID" });
    }

    const team = await Team.findByIdAndDelete(id);

    if (!team) {
      return res.status(404).json({ message: "Team not found" });
    }

    await sendNotification({ roles: ["admin", "hr"], type: "deleted", title: "Team deleted", message: `Team deleted: ${team.name}`, entityType: "team", entityId: team._id });
    res.status(200).json({ message: "Team deleted successfully" });
  } catch (error) {
    next(error);
  }
};