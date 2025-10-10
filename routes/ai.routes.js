const express = require('express');
const { askAI, getAIHistory } = require('../controllers/ai.controller');
const { protect, authorize } = require('../middlewares/auth.middleware');

const router = express.Router();

// Protect all routes below
router.use(protect);

// Admin, doctor, and receptionist can view chat history
router
  .route('/')
  .get(authorize('admin', 'doctor', 'receptionist'), getAIHistory)
  .post(askAI);

module.exports = router;
