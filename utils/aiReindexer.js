const ChatSession = require("../models/ChatSession.model");
const ComponentDoc = require("../models/ComponentDoc.model");
const OpenAI = require("openai");
const dotenv = require("dotenv");

dotenv.config();
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

/**
 * 🧠 Reindex AI Chat Sessions (missing or outdated embeddings)
 */
async function reindexChatSessions(limit = 50) {
  console.log("🔄 Reindexing Chat Sessions...");
  const sessions = await ChatSession.find({ embedding: { $exists: false } }).limit(limit);
  if (!sessions.length) return console.log("✅ No Chat Sessions need reindexing.");

  for (const session of sessions) {
    try {
      const text = session.summary || session.messages.map(m => m.content).join(" ").slice(0, 300);
      const embedRes = await openai.embeddings.create({
        model: "text-embedding-3-small",
        input: text,
      });
      session.embedding = embedRes.data[0].embedding;
      await session.save();
      console.log(`🧩 Updated embedding for ChatSession: ${session.sessionId}`);
    } catch (err) {
      console.error(`⚠️ Error reindexing session ${session._id}:`, err.message);
    }
  }
  console.log("✅ Chat session reindexing complete.");
}

/**
 * 📘 Reindex Component Docs (so AI can learn app updates)
 */
async function reindexComponentDocs(limit = 100) {
  console.log("📚 Reindexing Component Docs...");
  const docs = await ComponentDoc.find({ embedding: { $exists: false } }).limit(limit);
  if (!docs.length) return console.log("✅ No Component Docs need reindexing.");

  for (const doc of docs) {
    try {
      const embedRes = await openai.embeddings.create({
        model: "text-embedding-3-small",
        input: doc.content.slice(0, 1000),
      });
      doc.embedding = embedRes.data[0].embedding;
      await doc.save();
      console.log(`📘 Reindexed ComponentDoc: ${doc.title || doc._id}`);
    } catch (err) {
      console.error(`⚠️ Failed to reindex ComponentDoc ${doc._id}:`, err.message);
    }
  }
  console.log("✅ ComponentDoc reindexing complete.");
}

module.exports = { reindexChatSessions, reindexComponentDocs };
