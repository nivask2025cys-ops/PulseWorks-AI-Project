const express = require("express");
const rateLimit = require("express-rate-limit");

const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const {
  chatWithGemini,
  summarizeTask,
} = require("../controllers/geminiController");

const geminiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    error: "Too many AI requests. Please try again after 15 minutes.",
  },
});

router.post("/chat", authMiddleware, geminiLimiter, chatWithGemini);
router.post("/summarize", authMiddleware, geminiLimiter, summarizeTask);

module.exports = router;