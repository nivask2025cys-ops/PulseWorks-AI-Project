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