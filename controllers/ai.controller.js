const ErrorResponse = require('../utils/errorResponse');
const asyncHandler = require('../utils/async');
const OpenAI = require("openai");
const dotenv = require("dotenv");
const ChatLog = require("../models/chatLog.model");

dotenv.config();

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// @desc    Stream AI response & save chat log
// @route   POST /api/v1/ai
// @access  Private
exports.askAI = asyncHandler(async (req, res, next) => {
  const { query, patientId } = req.body;
  const userId = req.user?.id || null; // if using auth middleware

  if (!query) {
    return res.status(400).json({ error: "Missing query text" });
  }

  // Prepare headers for streaming
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.setHeader("Transfer-Encoding", "chunked");
  res.setHeader("Cache-Control", "no-cache");

  let fullResponse = "";

  try {
    const completion = await openai.chat.completions.create(
      {
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content:
              "You are a medical AI assistant for a hospital management system. Be concise, accurate, and avoid giving personal medical advice. Use professional medical tone.",
          },
          { role: "user", content: query },
        ],
        stream: true,
      },
      { responseType: "stream" }
    );

    // Stream AI tokens as they arrive
    completion.data.on("data", (chunk) => {
      const lines = chunk
        .toString("utf8")
        .split("\n")
        .filter((line) => line.trim().startsWith("data: "));

      for (const line of lines) {
        const data = line.replace(/^data: /, "");
        if (data === "[DONE]") {
          res.end();
          return;
        }

        try {
          const json = JSON.parse(data);
          const content = json.choices[0]?.delta?.content;
          if (content) {
            fullResponse += content;
            res.write(content);
          }
        } catch {
          // ignore malformed chunks
        }
      }
    });

    // When streaming ends
    completion.data.on("end", async () => {
      try {
        await ChatLog.create({
          user: userId,
          patient: patientId || null,
          query,
          response: fullResponse.trim(),
        });
      } catch (err) {
        console.error("⚠️ Failed to save chat log:", err.message);
      }
      res.end();
    });

    completion.data.on("error", (err) => {
      console.error("Stream error:", err);
      res.end("⚠️ Error streaming AI response");
    });
  } catch (error) {
    console.error("AI request failed:", error.message);
    res.status(500).json({ error: "AI response failed" });
  }
});

// @desc    Fetch AI chat history
// @route   GET /api/v1/ai
// @access  Private (admin, doctor, receptionist)
exports.getAIHistory = asyncHandler(async (req, res, next) => {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;
  try {
    const logs = await ChatLog.find()
      .populate("user", "name email")
      .populate("patient", "fullName patientId")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

      const total = await ChatLog.countDocuments();

    res.json({ total, page, pages: Math.ceil(total / limit), logs });
  } catch (error) {
    console.error("Error fetching chat logs:", error);
    res.status(500).json({ message: "Failed to load chat logs" });
  }
});
