const { GoogleGenAI } = require('@google/genai');
const { buildHotelSnapshot } = require('../services/hotelSnapshot');

const API_KEY = process.env.API_KEY;
const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

if (!API_KEY) {
  console.warn('Gemini API key not found in environment variables. AI features are disabled.');
}

const ai = API_KEY ? new GoogleGenAI({ apiKey: API_KEY }) : null;

const AI_DISABLED_MESSAGE = 'The AI assistant is not configured on this server.';
const clean = (value, max) => String(value || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);

exports.getStatus = (req, res) => {
  res.json({ enabled: Boolean(ai), model: ai ? MODEL : null });
};

exports.getWelcomeMessage = async (req, res) => {
  if (!ai) return res.status(503).json({ message: AI_DISABLED_MESSAGE });
  try {
    const hotelName = clean(req.body.hotelName, 60) || 'The Elysian Hotel';
    const date = clean(req.body.date, 60) || new Date().toDateString();
    const events = (Array.isArray(req.body.specialEvents) ? req.body.specialEvents : [])
      .slice(0, 5).map(e => clean(e, 120)).filter(Boolean);

    const prompt = `Write a warm, understated welcome note for guests of "${hotelName}" for ${date}.
Tone: quiet luxury, friendly, concise (under 80 words). No emojis.
${events.length ? `Mention today's events: ${events.join('; ')}.` : ''}`;

    const response = await ai.models.generateContent({ model: MODEL, contents: prompt });
    res.json({ text: response.text });
  } catch (error) {
    console.error('Error generating welcome message with Gemini:', error.message);
    res.status(502).json({ message: 'Failed to generate welcome message.' });
  }
};

// The assistant answers from a snapshot built on the server from the data the signed-in
// user can see (a demo visitor sees sample data plus their own sandbox). Data sent by the
// browser is ignored, so prompts stay small and cannot be stuffed with arbitrary content.
exports.getAdminInsight = async (req, res) => {
  if (!ai) return res.status(503).json({ message: AI_DISABLED_MESSAGE });
  const question = clean(req.body.prompt, 500);
  if (!question) return res.status(400).json({ message: 'Ask a question about the hotel.' });

  try {
    const snapshot = await buildHotelSnapshot();
    const fullPrompt = `You are the operations assistant for the management team of the Elysian Hotel.
Answer using only the hotel data below. If the data does not contain the answer, say so.
Be concise and practical: short paragraphs or bullet points, amounts in USD, no markdown tables.

Hotel data (JSON, generated ${new Date().toISOString()}):
${JSON.stringify(snapshot)}

Question: ${question}`;

    const response = await ai.models.generateContent({ model: MODEL, contents: fullPrompt });
    res.json({ text: response.text });
  } catch (error) {
    console.error('Error generating admin insight with Gemini:', error.message);
    res.status(502).json({ message: "I'm sorry, I couldn't analyse the data just now. Please try again." });
  }
};
