const multer = require('multer');
const { fileTypeFromBuffer } = require('file-type');
const { v2: cloudinary } = require('cloudinary');
const pdfParse = require('pdf-parse');
const Document = require('../model/document');
const { splitText, upsertChunks, queryChunks, deleteDocumentVectors } = require('../services/documentRag');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 15 * 1024 * 1024, files: 1 }, fileFilter: (_req, file, cb) => cb(null, file.mimetype === 'application/pdf') });

function tenantFor(req) { return String(req.user.tenantId || req.user.id); }
function uploadToCloudinary(buffer, filename) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({ folder: 'pulseworks-ai/documents', resource_type: 'raw', public_id: `${Date.now()}-${filename.replace(/[^a-zA-Z0-9._-]/g, '_')}` }, (error, result) => error ? reject(error) : resolve(result));
    stream.end(buffer);
  });
}

exports.uploadMiddleware = upload.single('file');
exports.uploadDocument = async (req, res, next) => {
  let document;
  try {
    if (!req.file) return res.status(400).json({ error: 'Upload one PDF file (maximum 15 MB).' });
    const detected = await fileTypeFromBuffer(req.file.buffer);
    if (!detected || detected.mime !== 'application/pdf') return res.status(400).json({ error: 'The uploaded file is not a valid PDF.' });
    const parsed = await pdfParse(req.file.buffer);
    const chunks = splitText(parsed.text || '');
    if (!chunks.length) return res.status(400).json({ error: 'No readable text was found in this PDF.' });
    const cloud = await uploadToCloudinary(req.file.buffer, req.file.originalname);
    document = await Document.create({ filename: req.file.originalname, cloudinaryUrl: cloud.secure_url, cloudinaryPublicId: cloud.public_id, uploader: req.user._id, tenantId: tenantFor(req), pageCount: parsed.numpages || 0, chunkCount: chunks.length, status: 'processing' });
    await upsertChunks({ documentId: document._id, tenantId: tenantFor(req), filename: document.filename, chunks });
    document.status = 'ready'; await document.save();
    res.status(201).json({ message: 'Document uploaded and indexed.', document });
  } catch (error) {
    if (document) { document.status = 'failed'; await document.save().catch(() => {}); }
    next(error);
  }
};

exports.listDocuments = async (req, res, next) => {
  try { const documents = await Document.find({ tenantId: tenantFor(req) }).select('-cloudinaryPublicId').sort({ createdAt: -1 }); res.json(documents); } catch (error) { next(error); }
};

exports.askDocument = async (req, res, next) => {
  try {
    const question = typeof req.body.question === 'string' ? req.body.question.trim() : '';
    if (!question || question.length > 1500) return res.status(400).json({ error: 'Question is required and must be at most 1500 characters.' });
    const context = await queryChunks({ question, tenantId: tenantFor(req), topK: 6 });
    if (!context.length) return res.json({ answer: 'I could not find relevant information in the documents available to your workspace.', sources: [] });
    if (!process.env.GEMINI_API_KEY) return res.status(503).json({ error: 'Gemini is not configured.' });
    const { GoogleGenAI } = await import('@google/genai');
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const prompt = `Answer the question using only the supplied document excerpts. If the excerpts do not contain the answer, say so. Cite source filenames in the answer.\n\nEXCERPTS:\n${context.map((c,i)=>`[${i+1}] ${c.filename}: ${c.text}`).join('\n\n')}\n\nQUESTION: ${question}`;
    const response = await ai.models.generateContent({ model: 'gemini-3.5-flash-lite', contents: prompt });
    res.json({ answer: response.text, sources: context.map(c => ({ filename: c.filename, score: c.score })) });
  } catch (error) { next(error); }
};

exports.deleteDocument = async (req, res, next) => {
  try {
    const document = await Document.findOne({ _id: req.params.id, tenantId: tenantFor(req) });
    if (!document) return res.status(404).json({ error: 'Document not found.' });
    await deleteDocumentVectors(document._id, tenantFor(req));
    await cloudinary.uploader.destroy(document.cloudinaryPublicId, { resource_type: 'raw' });
    await document.deleteOne();
    res.json({ message: 'Document and its vectors deleted.' });
  } catch (error) { next(error); }
};

exports.uploadErrorHandler = (error, _req, res, next) => {
  if (error instanceof multer.MulterError) return res.status(400).json({ error: error.code === 'LIMIT_FILE_SIZE' ? 'PDF must be 15 MB or smaller.' : 'Invalid file upload.' });
  next(error);
};
