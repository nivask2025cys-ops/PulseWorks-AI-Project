const express = require("express");
const multer = require("multer");
const { v2: cloudinary } = require("cloudinary");
const { fileTypeFromBuffer } = require("file-type");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

const allowedMimeTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, callback) => {
    if (!allowedMimeTypes.includes(file.mimetype)) {
      return callback(
        new Error("Only JPEG, PNG and WebP images are allowed.")
      );
    }

    callback(null, true);
  },
});

router.post(
  "/image",
  authMiddleware,
  upload.single("image"),
  async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          error: "Image file is required.",
        });
      }

      const detectedType = await fileTypeFromBuffer(req.file.buffer);

      if (
        !detectedType ||
        !allowedMimeTypes.includes(detectedType.mime)
      ) {
        return res.status(400).json({
          error: "Invalid image file. Upload a valid JPEG, PNG or WebP image.",
        });
      }

      if (
        !process.env.CLOUDINARY_CLOUD_NAME ||
        !process.env.CLOUDINARY_API_KEY ||
        !process.env.CLOUDINARY_API_SECRET
      ) {
        return res.status(503).json({
          error: "Cloudinary is not configured. Check server/.env.",
        });
      }

      const stream = cloudinary.uploader.upload_stream(
        {
          folder: "pulseworkai/employees",
          resource_type: "image",
          transformation: [
            {
              width: 800,
              height: 800,
              crop: "limit",
              quality: "auto",
              fetch_format: "auto",
            },
          ],
        },
        (error, result) => {
          if (error) return next(error);

          res.status(201).json({
            url: result.secure_url,
            publicId: result.public_id,
          });
        }
      );

      stream.end(req.file.buffer);
    } catch (error) {
      next(error);
    }
  }
);

// Handle upload errors
router.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    return res.status(400).json({
      error:
        error.code === "LIMIT_FILE_SIZE"
          ? "Image size must not exceed 5 MB."
          : "Invalid file upload.",
    });
  }

  if (error.message?.includes("Only JPEG")) {
    return res.status(400).json({
      error: error.message,
    });
  }

  next(error);
});

module.exports = router;