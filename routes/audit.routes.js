const express = require('express');
const { getAudits, getAudit } = require('../controllers/audit.controller');
const { protect, authorize } = require('../middlewares/auth.middleware');

const router = express.Router();

// All audit endpoints require authentication and admin role
router.use(protect);
router.use(authorize('admin'));

router.get('/', getAudits);
router.get('/:id', getAudit);

module.exports = router;
