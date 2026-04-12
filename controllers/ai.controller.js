const asyncHandler = require("../utils/async");
const ErrorResponse = require("../utils/errorResponse");
const OpenAI = require("openai");
const dotenv = require("dotenv");
const ChatSession = require("../models/ChatSession.model");
const ChatLog = require("../models/chatLog.model");
const ComponentDoc = require("../models/ComponentDoc.model");
const { detectMode } = require("../utils/aiModeDetector");
const { getPatientContextData } = require("./ai.context.controller"); // ✅ CHANGED

dotenv.config();

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

/**
 * 🔍 Retrieve relevant docs based on query + mode
 */
async function retrieveRelevantDocs(query, mode) {
  const embeddingResponse = await openai.embeddings.create({
    model: "text-embedding-3-small",
    input: query,
  });

  const queryVector = embeddingResponse.data[0].embedding;

  let filter = {};
  if (mode === "technical")
    filter = { type: { $in: ["model", "component", "route", "controller"] } };
  if (mode === "medical") filter = { type: "knowledge" };
  if (mode === "administrative")
    filter = { type: { $in: ["knowledge", "route"] } };

  const results = await ComponentDoc.aggregate([
    {
      $vectorSearch: {
        queryVector,
        path: "embedding",
        filter,
        numCandidates: 100,
        limit: 5,
        index: "default",
      },
    },
  ]);

  return results.map((r) => r.content).join("\n---\n");
}

/**
 * 🧠 Stream AI Response + Context Memory + Past Session Recall
 * @route POST /api/v1/ai
 */
exports.askAI = asyncHandler(async (req, res) => {
  console.log("Isaac the wizard")
  const { query, sessionId: clientSessionId, patientId } = req.body;
  const user = req.user;

  if (!query?.trim()) return res.status(400).json({ error: "Missing query text" });

  const userId = user?.id || null;
  const sessionId = clientSessionId || `${userId}-${Date.now()}`;
  const mode = detectMode(query);

  // ✅ FIXED: Step 1 - Retrieve docs + patient context
  const relevantDocs = await retrieveRelevantDocs(query, mode);
  
  let patientContext = null;
  if (patientId) {
    patientContext = await getPatientContextData(patientId, user.role);
  }

  // Step 2: Retrieve similar past sessions
  const embeddingRes = await openai.embeddings.create({
    model: "text-embedding-3-small",
    input: query,
  });
  const queryVector = embeddingRes.data[0].embedding;

  const similarSessions = await ChatSession.aggregate([
    {
      $vectorSearch: {
        queryVector,
        path: "embedding",
        filter: { user: userId },
        numCandidates: 50,
        limit: 3,
        index: "chatSessions_index",
      },
    },
  ]);

  const pastContext = similarSessions
    .map(
      (s) =>
        `Summary: ${s.summary}\nMessages:\n${s.messages
          .slice(-2)
          .map((m) => `${m.role}: ${m.content}`)
          .join("\n")}`
    )
    .join("\n---\n");

  // Step 3: Build system prompt
  let systemPrompt = `
You are a context-aware AI assistant for a hospital management system.
Role: ${user.role}
Mode: ${mode}

Relevant Knowledge:
${relevantDocs}

Relevant Past Sessions:
${pastContext || "None"}

`;

  if (patientContext) {
    systemPrompt += `
PATIENT DATA:
Name: ${patientContext.patient?.fullName || "Unknown"}
DOB: ${patientContext.patient?.dateOfBirth || "N/A"}
Gender: ${patientContext.patient?.gender || "N/A"}
Recent Labs: ${JSON.stringify(patientContext.recentLabs || [], null, 2)}
Doctor Notes: ${JSON.stringify(patientContext.doctorNotes || [], null, 2)}
`;
  }

  // Find or create chat session
  let session = await ChatSession.findOne({ sessionId, user: userId });
  if (!session) {
    session = await ChatSession.create({ sessionId, user: userId, messages: [], mode });
  }

  const contextMessages = session.messages.slice(-5).map((msg) => ({
    role: msg.role === "assistant" ? "assistant" : "user",
    content: msg.content,
  }));

  // Stream setup
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.setHeader("Transfer-Encoding", "chunked");
  res.setHeader("Cache-Control", "no-cache");

  let fullResponse = "";

  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    stream: true,
    messages: [
      { role: "system", content: systemPrompt },
      ...contextMessages,
      { role: "user", content: query },
    ],
  });

  for await (const chunk of completion) {
    const text = chunk.choices?.[0]?.delta?.content;
    if (text) {
      fullResponse += text;
      res.write(text);
    }
  }

  // Save results
  try {
    await ChatSession.findOneAndUpdate(
      { sessionId, user: userId },
      {
        $push: {
          messages: [
            { role: "user", content: query },
            { role: "assistant", content: fullResponse },
          ],
        },
        mode,
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      },
      { upsert: true }
    );

    const summaryPrompt = `Summarize briefly:\nUser: ${query}\nAI: ${fullResponse}`;
    const summaryRes = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: summaryPrompt }],
    });
    const summary = summaryRes.choices[0]?.message?.content || "";

    const embedRes = await openai.embeddings.create({
      model: "text-embedding-3-small",
      input: summary || fullResponse.slice(0, 200),
    });

    const embedding = embedRes.data[0].embedding;

    await ChatSession.updateOne({ sessionId }, { summary, embedding });
    await ChatLog.create({
      user: userId,
      query,
      response: fullResponse,
      patient: patientId || null,
    });
  } catch (err) {
    console.error("Error saving AI log:", err);
  }

  res.end();
});

/**
 * 📜 Get AI Chat Logs (Admin/Doctor history)
 */
exports.getAIHistory = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 20;
  const skip = (page - 1) * limit;

  const logs = await ChatLog.find()
    .populate("user", "name email")
    .populate("patient", "fullName patientId")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);

  const total = await ChatLog.countDocuments();

  res.json({ total, page, pages: Math.ceil(total / limit), logs });
});

/**
 * 💬 Get AI Chat Sessions
 */
exports.getAISessions = asyncHandler(async (req, res) => {
  const sessions = await ChatSession.find({ user: req.user.id })
    .sort({ createdAt: -1 })
    .select("sessionId summary mode createdAt")
    .limit(10);

  res.json(sessions);
});

/**
 * 🔎 Semantic Search on AI Sessions
 */
exports.searchAISessions = asyncHandler(async (req, res) => {
  const { query } = req.query;
  if (!query) return res.status(400).json({ message: "Query is required" });

  const embeddingResponse = await openai.embeddings.create({
    model: "text-embedding-3-small",
    input: query,
  });
  const queryVector = embeddingResponse.data[0].embedding;

  const results = await ChatSession.aggregate([
    {
      $vectorSearch: {
        queryVector,
        path: "embedding",
        numCandidates: 100,
        limit: 5,
        index: "chatSessions_index",
      },
    },
    {
      $project: {
        sessionId: 1,
        summary: 1,
        createdAt: 1,
        score: { $meta: "vectorSearchScore" },
      },
    },
  ]);

  res.json(results);
});

exports.getSessionMessages = asyncHandler(async (req, res) => {
  const { sessionId } = req.params;
  const session = await ChatSession.findOne({ sessionId, user: req.user.id });
  if (!session) return res.status(404).json({ message: "Session not found" });
  res.json(session.messages || []);
});





// const asyncHandler = require("../utils/async");
// const ErrorResponse = require("../utils/errorResponse");
// const OpenAI = require("openai");
// const dotenv = require("dotenv");
// const ChatSession = require("../models/ChatSession.model");
// const ChatLog = require("../models/chatLog.model");
// const ComponentDoc = require("../models/ComponentDoc.model");
// const { detectMode } = require("../utils/aiModeDetector");
// const { getPatientContext } = require("./ai.context.controller");

// dotenv.config();

// const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// /**
//  * 🔍 Retrieve relevant docs based on query + mode
//  */
// async function retrieveRelevantDocs(query, mode) {
//   const embeddingResponse = await openai.embeddings.create({
//     model: "text-embedding-3-small",
//     input: query,
//   });

//   const queryVector = embeddingResponse.data[0].embedding;

//   let filter = {};
//   if (mode === "technical")
//     filter = { type: { $in: ["model", "component", "route", "controller"] } };
//   if (mode === "medical") filter = { type: "knowledge" };
//   if (mode === "administrative")
//     filter = { type: { $in: ["knowledge", "route"] } };

//   const results = await ComponentDoc.aggregate([
//     {
//       $vectorSearch: {
//         queryVector,
//         path: "embedding",
//         filter,
//         numCandidates: 100,
//         limit: 5,
//         index: "default",
//       },
//     },
//   ]);

//   return results.map((r) => r.content).join("\n---\n");
// }

// /**
//  * 🧠 Stream AI Response + Context Memory + Past Session Recall
//  * @route POST /api/v1/ai
//  */
// exports.askAI = asyncHandler(async (req, res) => {
//   console.log("Isaac the wizard")
//   const { query, sessionId: clientSessionId, patientId } = req.body;
//   const user = req.user;

//   if (!query?.trim()) return res.status(400).json({ error: "Missing query text" });

//   const userId = user?.id || null;
//   const sessionId = clientSessionId || `${userId}-${Date.now()}`;
//   const mode = detectMode(query);

//   // Step 1: Retrieve docs + patient context
//   const [relevantDocs, patientContext] = await Promise.all([
//     retrieveRelevantDocs(query, mode),
//     getPatientContext(patientId, user.role),
//   ]);

//   // Step 2: Retrieve similar past sessions
//   const embeddingRes = await openai.embeddings.create({
//     model: "text-embedding-3-small",
//     input: query,
//   });
//   const queryVector = embeddingRes.data[0].embedding;

//   const similarSessions = await ChatSession.aggregate([
//     {
//       $vectorSearch: {
//         queryVector,
//         path: "embedding",
//         filter: { user: userId },
//         numCandidates: 50,
//         limit: 3,
//         index: "chatSessions_index",
//       },
//     },
//   ]);

//   const pastContext = similarSessions
//     .map(
//       (s) =>
//         `Summary: ${s.summary}\nMessages:\n${s.messages
//           .slice(-2)
//           .map((m) => `${m.role}: ${m.content}`)
//           .join("\n")}`
//     )
//     .join("\n---\n");

//   // Step 3: Build system prompt
//   let systemPrompt = `
// You are a context-aware AI assistant for a hospital management system.
// Role: ${user.role}
// Mode: ${mode}

// Relevant Knowledge:
// ${relevantDocs}

// Relevant Past Sessions:
// ${pastContext || "None"}

// `;

//   if (patientContext) {
//     systemPrompt += `
// PATIENT DATA:
// Name: ${patientContext.patient?.fullName || "Unknown"}
// DOB: ${patientContext.patient?.dateOfBirth || "N/A"}
// Gender: ${patientContext.patient?.gender || "N/A"}
// Recent Labs: ${JSON.stringify(patientContext.recentLabs || [], null, 2)}
// Doctor Notes: ${JSON.stringify(patientContext.doctorNotes || [], null, 2)}
// `;
//   }

//   // Find or create chat session
//   let session = await ChatSession.findOne({ sessionId, user: userId });
//   if (!session) {
//     session = await ChatSession.create({ sessionId, user: userId, messages: [], mode });
//   }

//   const contextMessages = session.messages.slice(-5).map((msg) => ({
//     role: msg.role === "assistant" ? "assistant" : "user",
//     content: msg.content,
//   }));

//   // Stream setup
//   res.setHeader("Content-Type", "text/plain; charset=utf-8");
//   res.setHeader("Transfer-Encoding", "chunked");
//   res.setHeader("Cache-Control", "no-cache");

//   let fullResponse = "";

//   const completion = await openai.chat.completions.create({
//     model: "gpt-4o-mini",
//     stream: true,
//     messages: [
//       { role: "system", content: systemPrompt },
//       ...contextMessages,
//       { role: "user", content: query },
//     ],
//   });

//   for await (const chunk of completion) {
//     const text = chunk.choices?.[0]?.delta?.content;
//     if (text) {
//       fullResponse += text;
//       res.write(text);
//     }
//   }

//   // Save results
//   try {
//     await ChatSession.findOneAndUpdate(
//       { sessionId, user: userId },
//       {
//         $push: {
//           messages: [
//             { role: "user", content: query },
//             { role: "assistant", content: fullResponse },
//           ],
//         },
//         mode,
//         expiresAt: new Date(Date.now() + 30 * 60 * 1000),
//       },
//       { upsert: true }
//     );

//     const summaryPrompt = `Summarize briefly:\nUser: ${query}\nAI: ${fullResponse}`;
//     const summaryRes = await openai.chat.completions.create({
//       model: "gpt-4o-mini",
//       messages: [{ role: "user", content: summaryPrompt }],
//     });
//     const summary = summaryRes.choices[0]?.message?.content || "";

//     const embedRes = await openai.embeddings.create({
//       model: "text-embedding-3-small",
//       input: summary || fullResponse.slice(0, 200),
//     });

//     const embedding = embedRes.data[0].embedding;

//     await ChatSession.updateOne({ sessionId }, { summary, embedding });
//     await ChatLog.create({
//       user: userId,
//       query,
//       response: fullResponse,
//       patient: patientId || null,
//     });
//   } catch (err) {
//     console.error("Error saving AI log:", err);
//   }

//   res.end();
// });


// /**
//  * 📜 Get AI Chat Logs (Admin/Doctor history)
//  */
// exports.getAIHistory = asyncHandler(async (req, res) => {
//   const page = parseInt(req.query.page) || 1;
//   const limit = parseInt(req.query.limit) || 20;
//   const skip = (page - 1) * limit;

//   const logs = await ChatLog.find()
//     .populate("user", "name email")
//     .populate("patient", "fullName patientId")
//     .sort({ createdAt: -1 })
//     .skip(skip)
//     .limit(limit);

//   const total = await ChatLog.countDocuments();

//   res.json({ total, page, pages: Math.ceil(total / limit), logs });
// });

// /**
//  * 💬 Get AI Chat Sessions
//  */
// exports.getAISessions = asyncHandler(async (req, res) => {
//   const sessions = await ChatSession.find({ user: req.user.id })
//     .sort({ createdAt: -1 })
//     .select("sessionId summary mode createdAt")
//     .limit(10);

//   res.json(sessions);
// });

// /**
//  * 🔎 Semantic Search on AI Sessions
//  */
// exports.searchAISessions = asyncHandler(async (req, res) => {
//   const { query } = req.query;
//   if (!query) return res.status(400).json({ message: "Query is required" });

//   const embeddingResponse = await openai.embeddings.create({
//     model: "text-embedding-3-small",
//     input: query,
//   });
//   const queryVector = embeddingResponse.data[0].embedding;

//   const results = await ChatSession.aggregate([
//     {
//       $vectorSearch: {
//         queryVector,
//         path: "embedding",
//         numCandidates: 100,
//         limit: 5,
//         index: "chatSessions_index",
//       },
//     },
//     {
//       $project: {
//         sessionId: 1,
//         summary: 1,
//         createdAt: 1,
//         score: { $meta: "vectorSearchScore" },
//       },
//     },
//   ]);

//   res.json(results);
// });

// exports.getSessionMessages = asyncHandler(async (req, res) => {
//   const { sessionId } = req.params;
//   const session = await ChatSession.findOne({ sessionId, user: req.user.id });
//   if (!session) return res.status(404).json({ message: "Session not found" });
//   res.json(session.messages || []);
// });


// client/
//  ┣ app/
//  ┃ ┣ dashboard/
//  ┃ ┃ ┣ layout.tsx
//  ┃ ┃ ┣ page.tsx
//  ┃ ┃ ┣ patients/
//  ┃ ┃ ┃ ┗ page.tsx
//  ┃ ┃ ┣ lab/
//  ┃ ┃ ┃ ┗ page.tsx
//  ┃ ┃ ┣ appointments/
//  ┃ ┃ ┃ ┗ page.tsx
//  ┃ ┃ ┣ billing/