const chatWithGemini = async (req, res) => {
  try {
    const { message } = req.body;

    // Validate user input
    if (!message || typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        error: "Please enter a message.",
      });
    }

    if (message.length > 4000) {
      return res.status(400).json({
        error: "Message is too long. Maximum 4000 characters.",
      });
    }

    // Check API key
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        error: "Gemini API key is not configured.",
      });
    }

    // Import official Gemini SDK
    const { GoogleGenAI } = await import("@google/genai");

    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
    });

    // Generate AI response
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: message,
      config: {
        systemInstruction:
          "You are PulseWork AI, an intelligent workforce management assistant. Help users with employee management, HR questions, workforce productivity, and professional workplace guidance. Give clear and practical answers.",
      },
    });

    return res.status(200).json({
      success: true,
      reply: response.text,
    });

  } catch (error) {
    console.error("Gemini API Error:", error.message);

    return res.status(500).json({
      error: "Unable to generate an AI response. Please try again.",
    });
  }
};

module.exports = { chatWithGemini };

const summarizeTask = async (req, res) => {
  try {
    const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
    if (!description || description.length > 6000) return res.status(400).json({ error: 'Task description is required and must be at most 6000 characters.' });
    if (!process.env.GEMINI_API_KEY) return res.status(503).json({ error: 'Gemini API key is not configured.' });
    const { GoogleGenAI } = await import('@google/genai');
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const response = await ai.models.generateContent({ model: 'gemini-3.5-flash-lite', contents: `Summarize this work task in 2-4 concise sentences. Preserve deliverables, constraints, and important actions. Do not invent details.\n\n${description}` });
    res.json({ summary: response.text });
  } catch (error) {
    console.error('Task summary error:', error.message);
    res.status(502).json({ error: 'Unable to summarize this task right now.' });
  }
};
module.exports.summarizeTask = summarizeTask;
