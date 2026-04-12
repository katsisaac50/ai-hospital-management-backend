const DrugInteraction = require('../models/drug-interaction.model');

// ------------------------------
// GET ALL INTERACTIONS
// ------------------------------
exports.getAllInteractions = async (req, res) => {
  try {
    const interactions = await DrugInteraction.find().sort({ drugA: 1 });
    res.status(200).json({ success: true, count: interactions.length, data: interactions });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

// ------------------------------
// CREATE NEW INTERACTION
// ------------------------------
exports.createInteraction = async (req, res) => {
  try {
    let { drugA, drugB, description, severity } = req.body;

    if (!drugA || !drugB || !description || !severity) {
      return res.status(400).json({ success: false, message: "All fields are required." });
    }

    // Normalize for consistency
    drugA = drugA.trim().toLowerCase();
    drugB = drugB.trim().toLowerCase();

    // Prevent A+A or same drug interactions
    if (drugA === drugB) {
      return res.status(400).json({
        success: false,
        message: "A drug cannot interact with itself."
      });
    }

    // Check duplicates
    const exists = await DrugInteraction.findOne({ drugA, drugB });
    if (exists) {
      return res.status(400).json({ success: false, message: "Interaction already exists." });
    }

    const interaction = await DrugInteraction.create({
      drugA, drugB, description, severity
    });

    res.status(201).json({ success: true, data: interaction });
  } catch (error) {
    if (error.code === 11000) {
      // Unique index duplicate
      return res.status(400).json({
        success: false,
        message: "This drug interaction already exists."
      });
    }
    res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

// ------------------------------
// CHECK INTERACTION (A+B OR B+A)
// ------------------------------
exports.checkInteraction = async (req, res) => {
  try {
    let { drugA, drugB } = req.body;

    if (!drugA || !drugB)
      return res.status(400).json({ success: false, message: "drugA and drugB are required." });

    drugA = drugA.trim().toLowerCase();
    drugB = drugB.trim().toLowerCase();

    // Search both directions
    const interaction = await DrugInteraction.findOne({
      $or: [
        { drugA, drugB },
        { drugA: drugB, drugB: drugA }
      ]
    });

    if (!interaction) {
      return res.status(200).json({
        success: true,
        interaction: false,
        message: "No known interaction."
      });
    }

    res.status(200).json({
      success: true,
      interaction: true,
      data: interaction
    });

  } catch (error) {
    res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

// ------------------------------
// DELETE INTERACTION
// ------------------------------
exports.deleteInteraction = async (req, res) => {
  try {
    const interaction = await DrugInteraction.findByIdAndDelete(req.params.id);

    if (!interaction) {
      return res.status(404).json({ success: false, message: "Interaction not found" });
    }

    res.status(200).json({ success: true, message: "Interaction deleted successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};




// const DrugInteraction = require('../models/drug-interaction.model');
// const ErrorResponse = require('../utils/errorResponse');
// const asyncHandler = require('../utils/async');

// @desc    Get all drug interactions
// @route   GET /api/v1/interactions
// @access  Private
// exports.getAllInteractions = asyncHandler(async (req, res, next) => {
//   const interactions = await DrugInteraction.find();
//   res.status(200).json({
//     success: true,
//     count: interactions.length,
//     data: interactions,
//   });
// });


// @desc    Check drug interactions (supports GET and POST)
// @route   GET /api/v1/interactions/check?drug1=&drug2=
// @route   POST /api/v1/interactions/check  { drugs: [] }
// @access  Private
// exports.checkInteraction = asyncHandler(async (req, res, next) => {
//   let drug1, drug2;

//   // Support GET format
//   if (req.method === "GET") {
//     drug1 = req.query.drug1;
//     drug2 = req.query.drug2;

//     if (!drug1 || !drug2) {
//       return next(new ErrorResponse("Both drug1 and drug2 are required", 400));
//     }
//   }

//   // Support POST format: { drugs: ["a", "b"] }
//   if (req.method === "POST") {
//     const { drugs } = req.body;

//     if (!Array.isArray(drugs) || drugs.length < 2) {
//       return next(new ErrorResponse("At least two drug names are required", 400));
//     }

//     drug1 = drugs[0];
//     drug2 = drugs[1];
//   }

//   // Normalize
//   drug1 = drug1.trim().toLowerCase();
//   drug2 = drug2.trim().toLowerCase();

//   const interaction = await DrugInteraction.findOne({
//     $or: [
//       { drugA: drug1, drugB: drug2 },
//       { drugA: drug2, drugB: drug1 },
//     ],
//   });

//   // No interaction found
//   if (!interaction) {
//     return res.status(200).json({
//       success: true,
//       interaction: false,
//       message: "No known interaction found between the selected drugs",
//     });
//   }

//   // Interaction exists
//   res.status(200).json({
//     success: true,
//     interaction: true,
//     data: {
//       drugA: interaction.drugA,
//       drugB: interaction.drugB,
//       description: interaction.description,
//       severity: interaction.severity,
//     },
//   });
// });



// @desc    Check drug interactions (local DB)
// @route   POST /api/v1/interactions/check
// @access  Private
// exports.checkInteraction = asyncHandler(async (req, res, next) => {
  
//   const { drugs } = req.body;

//   if (!Array.isArray(drugs) || drugs.length < 2) {
//     return next(new ErrorResponse('At least two drug names are required', 400));
//   }

//   const normalized = drugs.map(d => d.trim().toLowerCase());

//   // Find all possible pairs
//   const pairs = [];
//   for (let i = 0; i < normalized.length; i++) {
//     for (let j = i + 1; j < normalized.length; j++) {
//       pairs.push([normalized[i], normalized[j]]);
//     }
//   }

//   const interactions = [];

//   // Search the DB for matching pairs
//   for (const [a, b] of pairs) {
//     const match = await DrugInteraction.findOne({
//       $or: [
//         { drugA: a, drugB: b },
//         { drugA: b, drugB: a },
//       ],
//     });

//     if (match) {
//       interactions.push(`${capitalize(match.drugA)} ↔ ${capitalize(match.drugB)}: ${match.description}`);
//     }
//   }
// console.log(interactions)
//   res.status(200).json({ interactions });
// });

// Helper function to capitalize first letter
// function capitalize(word) {
//   return word.charAt(0).toUpperCase() + word.slice(1);
// }

// @desc    Get a specific interaction by drug pair
// @route   GET /api/v1/interactions/check?drug1=ibuprofen&drug2=aspirin
// @access  Private
// exports.checkInteraction = asyncHandler(async (req, res, next) => {
//   const { drug1, drug2 } = req.query;

//   if (!drug1 || !drug2) {
//     return next(new ErrorResponse('Both drug1 and drug2 are required', 400));
//   }

//   const interaction = await DrugInteraction.findOne({
//     $or: [
//       { drugA: drug1.toLowerCase(), drugB: drug2.toLowerCase() },
//       { drugA: drug2.toLowerCase(), drugB: drug1.toLowerCase() },
//     ],
//   });

//   if (!interaction) {
//     return res.status(200).json({
//       success: true,
//       interaction: false,
//       message: 'No known interaction found between the selected drugs',
//     });
//   }

//   res.status(200).json({
//     success: true,
//     interaction: true,
//     data: {
//       drugA: interaction.drugA,
//       drugB: interaction.drugB,
//       description: interaction.description,
//       severity: interaction.severity,
//     },
//   });
// });

// @desc    Create a new drug interaction
// @route   POST /api/v1/interactions
// @access  Private
// exports.createInteraction = asyncHandler(async (req, res, next) => {
//   const { drugA, drugB, description, severity } = req.body;

//   if (!drugA || !drugB || !description) {
//     return next(new ErrorResponse('drugA, drugB, and description are required', 400));
//   }

//   const exists = await DrugInteraction.findOne({
//     $or: [
//       { drugA: drugA.toLowerCase(), drugB: drugB.toLowerCase() },
//       { drugA: drugB.toLowerCase(), drugB: drugA.toLowerCase() },
//     ],
//   });

//   if (exists) {
//     return next(new ErrorResponse('Interaction already exists between these drugs', 400));
//   }

//   const interaction = await DrugInteraction.create({
//     drugA: drugA.toLowerCase(),
//     drugB: drugB.toLowerCase(),
//     description,
//     severity,
//   });

//   res.status(201).json({
//     success: true,
//     data: interaction,
//   });
// });

// @desc    Delete a drug interaction by ID
// @route   DELETE /api/v1/interactions/:id
// @access  Private
// exports.deleteInteraction = asyncHandler(async (req, res, next) => {
//   const interaction = await DrugInteraction.findByIdAndDelete(req.params.id);

//   if (!interaction) {
//     return next(
//       new ErrorResponse(`Interaction not found with id of ${req.params.id}`, 404)
//     );
//   }

//   res.status(200).json({
//     success: true,
//     data: {},
//   });
// });
