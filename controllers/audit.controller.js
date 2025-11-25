const Audit = require('../models/audit.model');
const asyncHandler = require('../utils/async');
const ErrorResponse = require('../utils/errorResponse');

// @desc    Get audits with pagination and filters
// @route   GET /api/v1/audits
// @access  Private (admin)
exports.getAudits = asyncHandler(async (req, res, next) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 20;
  const { resourceType, user, action, start, end } = req.query;

  const query = {};
  if (resourceType) query.resourceType = resourceType;
  if (user) query.user = user;
  if (action) query.action = action;
  if (start || end) {
    query.createdAt = {};
    if (start) query.createdAt.$gte = new Date(start);
    if (end) query.createdAt.$lte = new Date(end);
  }

  const skip = (page - 1) * limit;
  const [total, audits] = await Promise.all([
    Audit.countDocuments(query),
    Audit.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('user', 'name email role'),
  ]);

  res.status(200).json({
    success: true,
    count: audits.length,
    total,
    page,
    pages: Math.ceil(total / limit),
    data: audits,
  });
});

// @desc    Get single audit entry
// @route   GET /api/v1/audits/:id
// @access  Private (admin)
exports.getAudit = asyncHandler(async (req, res, next) => {
  const audit = await Audit.findById(req.params.id).populate('user', 'name email role');

  if (!audit) {
    return next(new ErrorResponse(`Audit not found with id of ${req.params.id}`, 404));
  }

  res.status(200).json({ success: true, data: audit });
});
