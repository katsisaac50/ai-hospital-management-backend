/**
 * 🧠 Universal Embedding Script for RAG AI Assistant
 * Supports JS/TS/TSX + Markdown + PDF + TXT documents
 */

require("dotenv").config();
const path = require("path");
const fs = require("fs-extra");
const pdfParse = require("pdf-parse");
const mongoose = require("mongoose");
const OpenAI = require("openai");
const ComponentDoc = require("../models/ComponentDoc.model");

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const CHUNK_SIZE = 2000;

const DIRECTORIES = [
  path.join(__dirname, "../server"),
  path.join(__dirname, "../models"),
  path.join(__dirname, "../routes"),
  path.join(__dirname, "../../hospital-management-client/components"),
  path.join(__dirname, "../knowledge"), // 👈 New folder for hospital docs
];

// Connect to MongoDB
async function connectDB() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("✅ Connected to MongoDB");
}

// Recursively scan for supported files
function getFiles(dir, files = []) {
  if (!fs.existsSync(dir)) return files;
  const entries = fs.readdirSync(dir);
  for (const entry of entries) {
    const fullPath = path.join(dir, entry);
    const stats = fs.statSync(fullPath);
    if (stats.isDirectory()) {
      getFiles(fullPath, files);
    } else if (/\.(js|ts|tsx|md|pdf|txt)$/i.test(entry)) {
      files.push(fullPath);
    }
  }
  return files;
}

// Helper: chunk text
function chunkText(text, size = CHUNK_SIZE) {
  const chunks = [];
  for (let i = 0; i < text.length; i += size) {
    chunks.push(text.slice(i, i + size));
  }
  return chunks;
}

// Extract text content depending on file type
async function extractContent(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".pdf") {
    const buffer = await fs.readFile(filePath);
    const pdfData = await pdfParse(buffer);
    return pdfData.text;
  }
  if ([".md", ".txt", ".js", ".ts", ".tsx"].includes(ext)) {
    return await fs.readFile(filePath, "utf8");
  }
  return "";
}

// Determine file category
function determineType(filePath) {
  if (filePath.includes("component")) return "component";
  if (filePath.includes("model")) return "model";
  if (filePath.includes("route")) return "route";
  if (filePath.includes("controller")) return "controller";
  if (filePath.includes("knowledge")) return "knowledge";
  return "other";
}

async function embedFile(filePath) {
  const content = await extractContent(filePath);
  if (!content.trim()) return;

  const chunks = chunkText(content);
  const fileType = determineType(filePath);

  for (const chunk of chunks) {
    const response = await openai.embeddings.create({
      model: "text-embedding-3-small",
      input: chunk,
    });

    const embedding = response.data[0].embedding;

    await ComponentDoc.findOneAndUpdate(
      { path: filePath },
      { path: filePath, type: fileType, content: chunk, embedding },
      { upsert: true }
    );
  }

  console.log(`📘 Embedded ${filePath}`);
}

async function run() {
  await connectDB();

  for (const dir of DIRECTORIES) {
    const files = getFiles(dir);
    console.log(`\n📂 Scanning ${dir} (${files.length} files)`);

    for (const file of files) {
      await embedFile(file);
    }
  }

  console.log("\n✅ Embedding complete!");
  mongoose.connection.close();
}

run().catch((err) => {
  console.error("❌ Embedding error:", err);
  mongoose.connection.close();
});



// /**
//  * 📘 Embedding Script for RAG-based AI Assistant
//  * Scans your hospital system, chunks code, embeds with OpenAI, and saves to MongoDB
//  */

// require("dotenv").config();
// const path = require("path");
// const fs = require("fs-extra");
// const mongoose = require("mongoose");
// const OpenAI = require("openai");
// const ComponentDoc = require("../models/ComponentDoc.model");

// const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// const CHUNK_SIZE = 2000; // characters per chunk

// // Directories to scan
// const DIRECTORIES = [
//   path.join(__dirname, "../server"),
//   path.join(__dirname, "../models"),
//   path.join(__dirname, "../routes"),
//   path.join(__dirname, "../../hospital-management-client/components"),
// ];

// // Connect to MongoDB
// async function connectDB() {
//   await mongoose.connect(process.env.MONGO_URI);
//   console.log("✅ Connected to MongoDB");
// }

// // Recursively scan for code files
// function getFiles(dir, files = []) {
//   const entries = fs.readdirSync(dir);
//   for (const entry of entries) {
//     const fullPath = path.join(dir, entry);
//     const stats = fs.statSync(fullPath);
//     if (stats.isDirectory()) {
//       getFiles(fullPath, files);
//     } else if (/\.(js|ts|tsx)$/.test(entry)) {
//       files.push(fullPath);
//     }
//   }
//   return files;
// }

// // Chunk content safely
// function chunkText(text, size = CHUNK_SIZE) {
//   const chunks = [];
//   for (let i = 0; i < text.length; i += size) {
//     chunks.push(text.slice(i, i + size));
//   }
//   return chunks;
// }

// async function embedFile(filePath) {
//   const content = await fs.readFile(filePath, "utf8");
//   const chunks = chunkText(content);

//   const fileType = filePath.includes("component")
//     ? "component"
//     : filePath.includes("model")
//     ? "model"
//     : filePath.includes("route")
//     ? "route"
//     : filePath.includes("controller")
//     ? "controller"
//     : "other";

//   for (const chunk of chunks) {
//     const response = await openai.embeddings.create({
//       model: "text-embedding-3-small",
//       input: chunk,
//     });

//     const embedding = response.data[0].embedding;

//     await ComponentDoc.findOneAndUpdate(
//       { path: filePath },
//       { path: filePath, type: fileType, content: chunk, embedding },
//       { upsert: true }
//     );
//   }

//   console.log(`📄 Embedded ${filePath}`);
// }

// async function run() {
//   await connectDB();

//   for (const dir of DIRECTORIES) {
//     if (!fs.existsSync(dir)) continue;
//     const files = getFiles(dir);
//     console.log(`\n📂 Scanning ${dir} (${files.length} files)`);

//     for (const file of files) {
//       await embedFile(file);
//     }
//   }

//   console.log("\n✅ Embedding complete!");
//   mongoose.connection.close();
// }

// run().catch((err) => {
//   console.error("❌ Embedding error:", err);
//   mongoose.connection.close();
// });


// // scripts/embedDocs.js
// require("dotenv").config();
// const fs = require("fs");
// const path = require("path");
// const mongoose = require("mongoose");
// const OpenAI = require("openai");
// const ComponentDoc = require("../models/ComponentDoc.model");

// const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// const COMPONENT_DIRS = [
//   path.join(__dirname, "../models"),
//   path.join(__dirname, "../components"),
// ];

// (async () => {
//   await mongoose.connect(process.env.MONGO_URI);
//   console.log("✅ Connected to MongoDB");

//   for (const dir of COMPONENT_DIRS) {
//     const files = fs.readdirSync(dir).filter((f) => f.endsWith(".tsx") || f.endsWith(".js"));

//     for (const file of files) {
//       const filePath = path.join(dir, file);
//       const content = fs.readFileSync(filePath, "utf8");
//       const chunk = content.slice(0, 8000); // limit per file

//       const response = await openai.embeddings.create({
//         model: "text-embedding-3-small",
//         input: chunk,
//       });

//       const embedding = response.data[0].embedding;

//       await ComponentDoc.findOneAndUpdate(
//         { path: filePath },
//         { path: filePath, content: chunk, type: "component", embedding },
//         { upsert: true }
//       );

//       console.log(`📘 Embedded ${file}`);
//     }
//   }

//   console.log("✅ All files embedded!");
//   process.exit(0);
// })();
