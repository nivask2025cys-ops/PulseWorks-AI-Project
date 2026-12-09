const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    console.log("ROLE CHECK:", {
      user: req.user?.id,
      role: req.user?.role,
      allowedRoles,
    });

    if (!req.user || !req.user.role) {
      return res.status(403).json({
        error: "Access denied. User role not found.",
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: "You do not have permission to perform this action.",
      });
    }

    next();
  };
};

module.exports = authorizeRoles;