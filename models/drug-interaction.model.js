const mongoose = require('mongoose');

const DrugInteractionSchema = new mongoose.Schema(
  {
    drugA: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    drugB: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    description: {
      type: String,
      required: true,
    },
    severity: {
      type: String,
      enum: ['low', 'moderate', 'high', 'contraindicated'],
      required: true,
      lowercase: true,
    },
  },
  { timestamps: true }
);

// Prevent duplicate interactions (A+B or B+A)
DrugInteractionSchema.index(
  { drugA: 1, drugB: 1 },
  { unique: true }
);

module.exports = mongoose.model('DrugInteraction', DrugInteractionSchema);
