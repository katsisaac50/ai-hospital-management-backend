const express = require('express');
const { askAI, getAIHistory } = require('../controllers/ai.controller');
const { protect, authorize } = require('../middlewares/auth.middleware');
const advancedResults = require('../utils/advancedResults');
const router = express.Router();

router.use(protect);

router
  .route('/')
  .get(authorize('admin', 'doctor', 'receptionist'), getAIHistory )
  .post(askAI);

module.exports = router;