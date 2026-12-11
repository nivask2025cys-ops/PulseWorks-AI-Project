const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const clientOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const express = require("express");
const helmet = require("helmet");
const http = require("http");
const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");
const User = require("./model/user");
const notificationRoutes = require("./routes/notificationRoutes");
const cors = require("cors");
const mongoose = require("mongoose");
const { v2: cloudinary } = require("cloudinary");

const employeeRoutes = require("./routes/employeeRoutes");
const uploadRoutes = require("./routes/uploadRoutes");
const authRoutes = require("./routes/authRoutes");
const geminiRoutes = require("./routes/geminiRoutes");
const userRoutes = require("./routes/userRoutes");
const teamRoutes = require("./routes/teamRoutes");
const projectRoutes = require("./routes/projectRoutes");
const taskRoutes = require("./routes/taskRoutes");
const documentRoutes = require("./routes/documentRoutes");

const app = express();
const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: { origin: clientOrigins, credentials: true, methods: ["GET", "POST", "PATCH", "PUT", "DELETE"] },
});
global.io = io;

io.use(async (socket, next) => {
  try {
    const cookieToken = (socket.handshake.headers.cookie || '').split(';').map(v => v.trim()).find(v => v.startsWith('pulseworks_token='))?.slice('pulseworks_token='.length);
    const token = socket.handshake.auth?.token || cookieToken;
    if (!token) return next(new Error("Authentication required"));
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.sub).select("_id role isActive");
    if (!user || user.isActive === false) return next(new Error("Invalid or inactive account"));
    socket.user = { id: user._id.toString(), role: user.role };
    next();
  } catch { next(new Error("Invalid or expired token")); }
});

io.on("connection", socket => {
  socket.join(`user:${socket.user.id}`);
  socket.join(`role:${socket.user.role}`);
  socket.emit("socket:ready", { connected: true });
});

const PORT = process.env.PORT || 5000;

// Middleware
app.use(helmet());
app.use(cors({ origin: clientOrigins, credentials: true }));

app.use(express.json());

// Cloudinary configuration
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Health check
app.get("/api/health", (_req, res) => {
  const databaseConnected = mongoose.connection.readyState === 1;

  res.status(databaseConnected ? 200 : 503).json({
    status: databaseConnected ? "ok" : "degraded",
    message: databaseConnected
      ? "PulseWorks API is running"
      : "API is running, but MongoDB is unavailable",
    databaseConnected,
  });
});

// Upload routes
app.use("/api/uploads", uploadRoutes);
app.use("/api/files", documentRoutes);
app.use("/api/document-qa", documentRoutes);

// Notifications (JWT protected)
app.use("/api/notifications", notificationRoutes);

// AI routes
app.use("/api/ai", geminiRoutes);

// Authentication routes
app.use(
  "/api/auth",
  (_req, res, next) => {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        error:
          "MongoDB is unavailable. Try again when the database is connected.",
      });
    }

    next();
  },
  authRoutes
);

// Employee routes
app.use(
  "/api/employees",
  (_req, res, next) => {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        error:
          "MongoDB is unavailable. Check your MONGODB_URI in server/.env.",
      });
    }

    next();
  },
  employeeRoutes
);

// User management routes
app.use(
  "/api/users",
  (_req, res, next) => {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        error: "MongoDB is unavailable. Please try again later.",
      });
    }

    next();
  },
  userRoutes
);

// Team management routes
app.use(
  "/api/teams",
  (_req, res, next) => {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        error: "MongoDB is unavailable. Please try again later.",
      });
    }

    next();
  },
  teamRoutes
);

// Project management routes
app.use(
  "/api/projects",
  (_req, res, next) => {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        error: "MongoDB is unavailable. Please try again later.",
      });
    }

    next();
  },
  projectRoutes
);
// Task management routes
app.use(
  "/api/tasks",
  (_req, res, next) => {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        error: "MongoDB is unavailable. Please try again later.",
      });
    }

    next();
  },
  taskRoutes
);

// Global error handler
app.use((err, _req, res, _next) => {
  console.error(err);

  res.status(err.status || 500).json({
    error: err.message || "Internal server error",
  });
});

// Start server
async function start() {
  if (!process.env.MONGODB_URI) {
    console.error("MONGODB_URI is missing. Check server/.env. Running in degraded mode.");
  }

  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    console.error("JWT_SECRET must be at least 32 characters in server/.env. Authentication is unavailable.");
  }

  if (
    process.env.MONGODB_URI &&
    /^(?:MONGODB_URI\s*=)/i.test(process.env.MONGODB_URI)
  ) {
    console.error(
      "MONGODB_URI is malformed. Put only the mongodb:// or mongodb+srv:// URI in server/.env."
    );
  }

  httpServer.listen(PORT, () => {
    console.log(`API and Socket.IO running at http://localhost:${PORT}`);
  });

  if (!process.env.MONGODB_URI || /^(?:MONGODB_URI\s*=)/i.test(process.env.MONGODB_URI)) {
    return;
  }

  try {
    await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 15000,
    });

    console.log("Connected to MongoDB");
    console.log("Database name:", mongoose.connection.name);
    console.log("Database host:", mongoose.connection.host);
  } catch (error) {
    if (error.name === "MongoServerSelectionError") {
      console.error("MongoDB connection failed.");
      console.error("Check your MongoDB connection and MONGODB_URI.");
    } else {
      console.error("MongoDB connection error:", error);
    }
  }
}

start().catch((error) => {
  console.error("Failed to start API:", error.message);
  process.exit(1);
});