// models/ComponentDoc.model.js
const mongoose = require("mongoose");

const ComponentDocSchema = new mongoose.Schema({
  path: String,
  exportName: String,
  props: [String],
  text: String,              // raw content chunk
//   embedding: { type: [Number], index: "vector", dimensions: 3072, similarity: "cosine" },

  content: String,
  type: String, // "component", "route", "model", etc.
  embedding: {
    type: [Number],
    index: "vector",
    dimensions: 1536, // if using text-embedding-3-small
    similarity: "cosine",
  },
});

module.exports = mongoose.model("ComponentDoc", ComponentDocSchema);