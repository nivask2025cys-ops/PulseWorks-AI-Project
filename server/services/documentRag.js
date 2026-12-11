
function splitText(text, maxChars = 1200, overlap = 180) {
  const normalized = text.replace(/\s+/g, ' ').trim();
  const chunks = [];
  let start = 0;
  while (start < normalized.length) {
    let end = Math.min(start + maxChars, normalized.length);
    if (end < normalized.length) {
      const boundary = normalized.lastIndexOf(' ', end);
      if (boundary > start + maxChars * 0.6) end = boundary;
    }
    const chunk = normalized.slice(start, end).trim();
    if (chunk) chunks.push(chunk);
    if (end >= normalized.length) break;
    start = Math.max(end - overlap, start + 1);
  }
  return chunks;
}

async function embed(text) {
  if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is not configured.');
  const { GoogleGenAI } = await import('@google/genai');
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const result = await ai.models.embedContent({ model: 'gemini-embedding-001', contents: text });
  const values = result.embeddings?.[0]?.values;
  if (!values?.length) throw new Error('Gemini did not return an embedding.');
  return values;
}

async function pineconeIndex() {
  if (!process.env.PINECONE_API_KEY || !process.env.PINECONE_INDEX) throw new Error('Pinecone is not configured.');
  const { Pinecone } = require('@pinecone-database/pinecone');
  const client = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });
  return client.index(process.env.PINECONE_INDEX);
}

async function upsertChunks({ documentId, tenantId, filename, chunks }) {
  const index = await pineconeIndex();
  const vectors = [];
  for (let i = 0; i < chunks.length; i += 1) {
    vectors.push({ id: `${documentId}-${i}`, values: await embed(chunks[i]), metadata: { documentId: String(documentId), tenantId: String(tenantId), filename, chunkIndex: i, text: chunks[i] } });
  }
  for (let i = 0; i < vectors.length; i += 100) await index.upsert(vectors.slice(i, i + 100));
}

async function queryChunks({ question, tenantId, topK = 6 }) {
  const index = await pineconeIndex();
  const vector = await embed(question);
  const result = await index.query({ vector, topK, includeMetadata: true, filter: { tenantId: { $eq: String(tenantId) } } });
  return (result.matches || []).map(match => ({ score: match.score, text: match.metadata?.text || '', filename: match.metadata?.filename || '' })).filter(item => item.text);
}

async function deleteDocumentVectors(documentId, tenantId) {
  const index = await pineconeIndex();
  await index.deleteMany({ filter: { documentId: { $eq: String(documentId) }, tenantId: { $eq: String(tenantId) } } });
}

module.exports = { splitText, embed, upsertChunks, queryChunks, deleteDocumentVectors };
