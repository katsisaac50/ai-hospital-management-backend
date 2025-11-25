// scripts/reindexSessions.js
require("dotenv").config();
const mongoose = require("mongoose");
const OpenAI = require("openai");
const ChatSession = require("../models/ChatSession.model");

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

async function reindexSessions() {
  console.log("🔄 Reindexing old AI chat sessions...");
  await mongoose.connect(process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true });

  const sessions = await ChatSession.find({ embedding: { $exists: false } }).limit(50); // reindex 50 at a time

  if (sessions.length === 0) {
    console.log("✅ All sessions already have embeddings.");
    await mongoose.disconnect();
    return;
  }

  for (const s of sessions) {
    try {
      const text = s.summary || s.messages.map((m) => m.content).join(" ").slice(0, 300);
      const embed = await openai.embeddings.create({
        model: "text-embedding-3-small",
        input: text,
      });

      s.embedding = embed.data[0].embedding;
      await s.save();

      console.log(`🧩 Reindexed session: ${s.sessionId}`);
    } catch (err) {
      console.error(`⚠️ Failed to reindex ${s.sessionId}:`, err.message);
    }
  }

  console.log("✅ Reindexing complete!");
  await mongoose.disconnect();
}

reindexSessions().catch((err) => {
  console.error("❌ Fatal error:", err);
  mongoose.disconnect();
});
