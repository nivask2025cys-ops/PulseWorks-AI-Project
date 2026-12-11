const mongoose = require('mongoose');
const documentSchema = new mongoose.Schema({
  filename: { type: String, required: true, trim: true },
  cloudinaryUrl: { type: String, required: true },
  cloudinaryPublicId: { type: String, required: true },
  uploader: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  tenantId: { type: String, required: true, index: true },
  pageCount: { type: Number, default: 0 },
  chunkCount: { type: Number, default: 0 },
  status: { type: String, enum: ['processing', 'ready', 'failed'], default: 'processing' },
}, { timestamps: true });
module.exports = mongoose.model('Document', documentSchema);
