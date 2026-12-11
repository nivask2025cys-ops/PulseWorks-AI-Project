const jwt = require("jsonwebtoken");
const User = require("../model/user");

const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const cookieToken = (req.headers.cookie || '').split(';').map(v => v.trim()).find(v => v.startsWith('pulseworks_token='))?.slice('pulseworks_token='.length);
    const token = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : cookieToken;

    if (!token) {
      return res.status(401).json({
        error: "Access denied. Please log in.",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.sub);

    if (!user) {
      return res.status(401).json({
        error: "User account not found.",
      });
    }

    if (user.isActive === false) {
      return res.status(403).json({
        error: "Your account has been deactivated.",
      });
    }

    req.user = {
      _id: user._id,
      id: user._id.toString(),
      role: user.role,
      tenantId: user.tenantId || user._id.toString(),
    };

    next();
  } catch (error) {
    if (
      error.name === "JsonWebTokenError" ||
      error.name === "TokenExpiredError"
    ) {
      return res.status(401).json({
        error: "Invalid or expired token. Please log in again.",
      });
    }

    next(error);
  }
};

module.exports = authMiddleware;