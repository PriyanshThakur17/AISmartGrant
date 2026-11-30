const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const Proposal = require('../models/Proposal');
const User = require('../models/User');
const { success, error } = require('../utils/response');

router.use(authenticate);
router.use(authorize('admin'));

/**
 * GET /api/admin/analytics
 * Platform KPIs, category breakdown, reviewer caseloads, and triage queue.
 */
router.get('/analytics', async (req, res) => {
  try {
    const [
      proposalsByStatus,
      usersByRole,
      recentProposals,
      categoryAgg,
      fundingAgg,
      unassignedProposals,
      reviewersList,
    ] = await Promise.all([
      Proposal.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      User.aggregate([
        { $group: { _id: '$role', count: { $sum: 1 } } },
      ]),
      Proposal.find()
        .sort({ createdAt: -1 })
        .limit(10)
        .populate('applicantId', 'name email')
        .select('title status createdAt applicantId budget category'),
      Proposal.aggregate([
        { $group: { _id: '$category', count: { $sum: 1 }, totalBudget: { $sum: '$budget' } } },
      ]),
      Proposal.aggregate([
        {
          $group: {
            _id: null,
            totalRequested: { $sum: '$budget' },
            totalApproved: {
              $sum: {
                $cond: [{ $eq: ['$status', 'APPROVED'] }, '$budget', 0],
              },
            },
          },
        },
      ]),
      Proposal.find({ status: { $in: ['SUBMITTED', 'AI_ASSESSED'] } })
        .sort({ createdAt: 1 })
        .populate('applicantId', 'name email')
        .select('title status createdAt applicantId budget category'),
      User.find({ role: 'reviewer', isActive: true }).select('name email _id'),
    ]);

    // Convert aggregation arrays to objects
    const statusCounts = {};
    proposalsByStatus.forEach((item) => { statusCounts[item._id] = item.count; });

    const roleCounts = {};
    usersByRole.forEach((item) => { roleCounts[item._id] = item.count; });

    const categoryDistribution = categoryAgg.map((item) => ({
      category: item._id || 'Unassigned',
      count: item.count,
      totalBudget: item.totalBudget || 0,
    }));

    // Reviewer workloads calculation
    const reviewerIds = reviewersList.map((r) => r._id);
    const activeReviewsAgg = await Proposal.aggregate([
      {
        $match: {
          assignedReviewerId: { $in: reviewerIds },
          status: { $in: ['ASSIGNED', 'UNDER_REVIEW', 'NEEDS_INFORMATION'] },
        },
      },
      { $group: { _id: '$assignedReviewerId', activeCount: { $sum: 1 } } },
    ]);

    const activeMap = {};
    activeReviewsAgg.forEach((a) => {
      activeMap[a._id.toString()] = a.activeCount;
    });

    const reviewerWorkloads = reviewersList.map((rev) => ({
      _id: rev._id,
      name: rev.name,
      email: rev.email,
      activeCases: activeMap[rev._id.toString()] || 0,
    }));

    return success(res, {
      proposalsByStatus: statusCounts,
      usersByRole: roleCounts,
      recentProposals,
      categoryDistribution,
      unassignedProposals,
      reviewerWorkloads,
      financials: {
        totalRequested: fundingAgg[0]?.totalRequested || 0,
        totalApproved: fundingAgg[0]?.totalApproved || 0,
      },
    });
  } catch (err) {
    console.error('Analytics error:', err);
    return error(res, 'INTERNAL_ERROR', 'Failed to fetch analytics.', 500);
  }
});

/**
 * GET /api/admin/reviewers
 * Returns list of active reviewers for assignment dropdowns.
 */
router.get('/reviewers', async (req, res) => {
  try {
    const reviewers = await User.find({ role: 'reviewer', isActive: true }).select('name email _id');
    return success(res, { reviewers });
  } catch (err) {
    return error(res, 'INTERNAL_ERROR', 'Failed to fetch reviewers.', 500);
  }
});

/**
 * POST /api/admin/reviewers
 * Admin creates a new certified peer reviewer.
 */
router.post('/reviewers', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email) {
      return error(res, 'VALIDATION_ERROR', 'Reviewer name and email are required.', 422);
    }
    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return error(res, 'DUPLICATE_EMAIL', 'A user with this email already exists.', 409);
    }

    const tempPassword = password && password.trim().length >= 6 ? password.trim() : 'Reviewer1234!';
    const passwordHash = await bcrypt.hash(tempPassword, 10);

    const reviewer = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      passwordHash,
      role: 'reviewer',
      isActive: true,
    });

    return success(res, { reviewer: { _id: reviewer._id, name: reviewer.name, email: reviewer.email, role: reviewer.role } }, 201);
  } catch (err) {
    console.error('Create reviewer error:', err);
    return error(res, 'INTERNAL_ERROR', 'Failed to create reviewer account.', 500);
  }
});

/**
 * DELETE /api/admin/reviewers/:id
 * Admin removes a reviewer and safely unassigns active proposals back to the triage queue.
 */
router.delete('/reviewers/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const reviewer = await User.findOne({ _id: id, role: 'reviewer' });
    if (!reviewer) {
      return error(res, 'NOT_FOUND', 'Reviewer not found.', 404);
    }

    // Unassign any currently active proposals assigned to this reviewer
    await Proposal.updateMany(
      { assignedReviewerId: id, status: { $in: ['ASSIGNED', 'UNDER_REVIEW', 'NEEDS_INFORMATION'] } },
      { assignedReviewerId: null, status: 'AI_ASSESSED' }
    );

    await User.deleteOne({ _id: id });
    return success(res, { message: 'Reviewer deleted successfully and active proposals returned to triage queue.' });
  } catch (err) {
    console.error('Delete reviewer error:', err);
    return error(res, 'INTERNAL_ERROR', 'Failed to delete reviewer.', 500);
  }
});

module.exports = router;
