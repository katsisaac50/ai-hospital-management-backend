const express = require('express');
const { askAI, getAIHistory, getAISessions, searchAISessions} = require('../controllers/ai.controller');
const { getPatientContext } = require ("../controllers/ai.context.controller.js");

const { protect, authorize } = require('../middlewares/auth.middleware');

const router = express.Router();

// Protect all routes below
router.use(protect);

// Admin, doctor, and receptionist can view chat history
router
  .route('/')
  .get(authorize('admin', 'doctor', 'receptionist'), getAIHistory)
  .post(askAI);
  
router.get("/sessions", protect, getAISessions);
router.get("/search", protect, searchAISessions);
router.get("/context/:patientId", getPatientContext);
// GET /api/v1/ai/search?query=lab results for anemia

module.exports = router;
