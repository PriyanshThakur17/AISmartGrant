const fs = require('fs');
const path = require('path');
const Proposal = require('../models/Proposal');
const Review = require('../models/Review');
const Prediction = require('../models/Prediction');
const User = require('../models/User');
const { success, error } = require('../utils/response');
const { transitionStatus } = require('../services/statusService');
const { logAudit } = require('../services/auditService');
const { processProposalSubmission } = require('../services/proposalSubmissionService');
const { recordDecision } = require('../services/decisionService');
const { generateDecisionPdf } = require('../services/documentService');

/**
 * POST /api/proposals
 * Applicant creates a DRAFT proposal.
 */
const createProposal = async (req, res) => {
  try {
    const fields = [
      'title', 'description', 'category', 'budget', 'duration',
      'teamSize', 'teamExperience', 'expectedROI', 'innovationScore',
      'riskLevel', 'previousProjects', 'grantType',
    ];
    const data = {};
    fields.forEach((f) => {
      if (req.body[f] !== undefined) data[f] = req.body[f];
    });
    data.applicantId = req.user.id;
    data.status = 'DRAFT';

    const proposal = await Proposal.create(data);
    await logAudit(req.user.id, 'PROPOSAL_CREATED', 'Proposal', proposal._id, { title: proposal.title });

    return success(res, { proposal }, 201);
  } catch (err) {
    console.error('createProposal error:', err);
    return error(res, 'INTERNAL_ERROR', 'Failed to create proposal.', 500);
  }
};

/**
 * GET /api/proposals
 * Role-scoped with pagination and status filter.
 */
const getProposals = async (req, res) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20;
    const skip = (page - 1) * limit;

    const filter = {};

    // Role-scoped filtering
    if (req.user.role === 'applicant') {
      filter.applicantId = req.user.id;
    } else if (req.user.role === 'reviewer') {
      filter.assignedReviewerId = req.user.id;
    }
    // admin sees all

    // Optional status filter
    if (req.query.status) {
      filter.status = req.query.status;
    }

    const [proposals, total] = await Promise.all([
      Proposal.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('applicantId', 'name email')
        .populate('assignedReviewerId', 'name email'),
      Proposal.countDocuments(filter),
    ]);

    const proposalIds = proposals.map((p) => p._id);
    const predictions = await Prediction.find({ proposalId: { $in: proposalIds } }).lean();
    const predMap = {};
    predictions.forEach((pred) => {
      predMap[pred.proposalId.toString()] = pred;
    });

    const proposalsWithAI = proposals.map((p) => {
      const obj = p.toObject();
      obj.prediction = predMap[p._id.toString()] || null;
      return obj;
    });

    return success(res, { proposals: proposalsWithAI }, 200, { page, limit, total });
  } catch (err) {
    console.error('getProposals error:', err);
    return error(res, 'INTERNAL_ERROR', 'Failed to fetch proposals.', 500);
  }
};

/**
 * GET /api/proposals/:id
 * Read if authorized (own proposal, assigned reviewer, or admin).
 */
const getProposal = async (req, res) => {
  try {
    const proposal = await Proposal.findById(req.params.id)
      .populate('applicantId', 'name email')
      .populate('assignedReviewerId', 'name email')
      .populate('documentRefs');

    if (!proposal) {
      return error(res, 'NOT_FOUND', 'Proposal not found.', 404);
    }

    // Object-level permission check
    const isOwner = proposal.applicantId._id.toString() === req.user.id;
    const isAssignedReviewer = proposal.assignedReviewerId &&
      proposal.assignedReviewerId._id.toString() === req.user.id;
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAssignedReviewer && !isAdmin) {
      return error(res, 'FORBIDDEN', 'You do not have access to this proposal.', 403);
    }

    return success(res, { proposal });
  } catch (err) {
    console.error('getProposal error:', err);
    return error(res, 'INTERNAL_ERROR', 'Failed to fetch proposal.', 500);
  }
};

/**
 * PUT / PATCH /api/proposals/:id
 * Applicant can edit own DRAFT. Admin can edit certain fields.
 */
const updateProposal = async (req, res) => {
  try {
    const proposal = await Proposal.findById(req.params.id);
    if (!proposal) {
      return error(res, 'NOT_FOUND', 'Proposal not found.', 404);
    }

    const isOwner = proposal.applicantId.toString() === req.user.id;
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return error(res, 'FORBIDDEN', 'You do not have access to this proposal.', 403);
    }

    // Applicant can only edit DRAFT proposals
    if (isOwner && !isAdmin && proposal.status !== 'DRAFT') {
      return error(res, 'INVALID_STATUS', 'Only DRAFT proposals can be edited.', 400);
    }

    const editableFields = [
      'title', 'description', 'category', 'budget', 'duration',
      'teamSize', 'teamExperience', 'expectedROI', 'innovationScore',
      'riskLevel', 'previousProjects', 'grantType',
    ];

    editableFields.forEach((f) => {
      if (req.body[f] !== undefined) proposal[f] = req.body[f];
    });

    await proposal.save();
    await logAudit(req.user.id, 'PROPOSAL_UPDATED', 'Proposal', proposal._id, { fields: Object.keys(req.body) });

    return success(res, { proposal });
  } catch (err) {
    console.error('updateProposal error:', err);
    return error(res, 'INTERNAL_ERROR', 'Failed to update proposal.', 500);
  }
};

/**
 * POST /api/proposals/:id/submit
 * Triggers full submission workflow: intake validation, AI evaluation, and auto-assignment.
 */
const submitProposal = async (req, res) => {
  try {
    const updated = await processProposalSubmission(req.params.id, req.user.id, req.user.role);
    return success(res, { proposal: updated });
  } catch (err) {
    console.error('submitProposal error:', err);
    const status = err.message.includes('Unauthorized') ? 403 :
                   err.message.includes('not found') ? 404 : 400;
    return error(res, 'SUBMISSION_ERROR', err.message, status);
  }
};

/**
 * POST /api/proposals/:id/assign
 * Admin explicitly assigns a reviewer.
 */
const assignReviewer = async (req, res) => {
  try {
    const proposal = await Proposal.findById(req.params.id);
    if (!proposal) {
      return error(res, 'NOT_FOUND', 'Proposal not found.', 404);
    }

    const { reviewerId } = req.body;

    const reviewer = await User.findById(reviewerId);
    if (!reviewer || reviewer.role !== 'reviewer') {
      return error(res, 'INVALID_REVIEWER', 'Specified user is not a valid reviewer.', 400);
    }

    if (proposal.status === 'SUBMITTED' || proposal.status === 'AI_ASSESSED') {
      const result = await transitionStatus(proposal, 'ASSIGNED', req.user.id);
      if (!result.ok) {
        return error(res, 'INVALID_TRANSITION', result.reason, 400);
      }
    }

    proposal.assignedReviewerId = reviewerId;
    await proposal.save();

    let review = await Review.findOne({ proposalId: proposal._id });
    if (!review) {
      review = await Review.create({
        proposalId: proposal._id,
        reviewerId: reviewerId,
      });
    } else {
      review.reviewerId = reviewerId;
      await review.save();
    }

    await logAudit(req.user.id, 'REVIEWER_ASSIGNED', 'Proposal', proposal._id, { reviewerId });

    return success(res, { proposal });
  } catch (err) {
    console.error('assignReviewer error:', err);
    return error(res, 'INTERNAL_ERROR', 'Failed to assign reviewer.', 500);
  }
};

/**
 * POST /api/proposals/:id/comments
 * Reviewer/admin on assigned proposal, or applicant on own proposal.
 */
const addComment = async (req, res) => {
  try {
    const proposal = await Proposal.findById(req.params.id);
    if (!proposal) {
      return error(res, 'NOT_FOUND', 'Proposal not found.', 404);
    }

    const isOwner = proposal.applicantId.toString() === req.user.id;
    const isAssignedReviewer = proposal.assignedReviewerId &&
      proposal.assignedReviewerId.toString() === req.user.id;
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAssignedReviewer && !isAdmin) {
      return error(res, 'FORBIDDEN', 'You do not have access to comment on this proposal.', 403);
    }

    let review = await Review.findOne({ proposalId: proposal._id });
    if (!review) {
      review = await Review.create({
        proposalId: proposal._id,
        reviewerId: req.user.id,
      });
    }

    review.comments.push({
      text: req.body.text,
      authorId: req.user.id,
    });
    await review.save();

    await logAudit(req.user.id, 'COMMENT_ADDED', 'Proposal', proposal._id, { text: req.body.text.substring(0, 100) });

    return success(res, { review }, 201);
  } catch (err) {
    console.error('addComment error:', err);
    return error(res, 'INTERNAL_ERROR', 'Failed to add comment.', 500);
  }
};

/**
 * POST /api/proposals/:id/decision
 * Reviewer (assigned) or admin records final decision + rationale.
 */
const makeDecision = async (req, res) => {
  try {
    const { decision, rationale } = req.body;
    const result = await recordDecision({
      proposalId: req.params.id,
      actorId: req.user.id,
      userRole: req.user.role,
      decision,
      rationale,
    });

    return success(res, result);
  } catch (err) {
    console.error('makeDecision error:', err);
    const isForbidden = err.message.includes('Unauthorized') || err.message.includes('permission');
    const status = isForbidden ? 403 : err.message.includes('not found') ? 404 : 400;
    const code = isForbidden ? 'FORBIDDEN' : 'DECISION_ERROR';
    return error(res, code, err.message, status);
  }
};

/**
 * GET /api/proposals/:id/prediction
 */
const getPrediction = async (req, res) => {
  try {
    const proposal = await Proposal.findById(req.params.id);
    if (!proposal) return error(res, 'NOT_FOUND', 'Proposal not found.', 404);

    const isOwner = proposal.applicantId.toString() === req.user.id;
    const isAssigned = proposal.assignedReviewerId && proposal.assignedReviewerId.toString() === req.user.id;
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAssigned && !isAdmin) {
      return error(res, 'FORBIDDEN', 'Access denied.', 403);
    }

    const prediction = await Prediction.findOne({ proposalId: proposal._id });
    return success(res, { prediction });
  } catch (err) {
    return error(res, 'INTERNAL_ERROR', 'Failed to fetch prediction.', 500);
  }
};

/**
 * GET /api/proposals/:id/review
 */
const getReview = async (req, res) => {
  try {
    const proposal = await Proposal.findById(req.params.id);
    if (!proposal) return error(res, 'NOT_FOUND', 'Proposal not found.', 404);

    const isOwner = proposal.applicantId.toString() === req.user.id;
    const isAssigned = proposal.assignedReviewerId && proposal.assignedReviewerId.toString() === req.user.id;
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAssigned && !isAdmin) {
      return error(res, 'FORBIDDEN', 'Access denied.', 403);
    }

    const review = await Review.findOne({ proposalId: proposal._id })
      .populate('reviewerId', 'name email')
      .populate('comments.authorId', 'name email');
    return success(res, { review });
  } catch (err) {
    return error(res, 'INTERNAL_ERROR', 'Failed to fetch review.', 500);
  }
};

/**
 * GET /api/proposals/:id/decision-pdf
 * Stream final generated decision report PDF
 */
const getDecisionPdf = async (req, res) => {
  try {
    const proposal = await Proposal.findById(req.params.id);
    if (!proposal) return error(res, 'NOT_FOUND', 'Proposal not found.', 404);

    const isOwner = proposal.applicantId.toString() === req.user.id;
    const isAssigned = proposal.assignedReviewerId && proposal.assignedReviewerId.toString() === req.user.id;
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAssigned && !isAdmin) {
      return error(res, 'FORBIDDEN', 'Access denied.', 403);
    }

    if (proposal.status !== 'APPROVED' && proposal.status !== 'REJECTED') {
      return error(res, 'DECISION_NOT_FINAL', 'Decision PDF is only available for finalized proposals.', 400);
    }

    const review = await Review.findOne({ proposalId: proposal._id });
    const prediction = await Prediction.findOne({ proposalId: proposal._id });

    const pdfPath = await generateDecisionPdf({ proposal, review, prediction });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="Decision_Report_${proposal._id}.pdf"`);

    const stream = fs.createReadStream(pdfPath);
    stream.pipe(res);
  } catch (err) {
    console.error('getDecisionPdf error:', err);
    return error(res, 'INTERNAL_ERROR', 'Failed to generate decision PDF.', 500);
  }
};

/**
 * DELETE /api/proposals/:id  (Admin only)
 * Hard-deletes a proposal and all related documents, predictions, reviews, audit logs.
 */
const deleteProposal = async (req, res) => {
  try {
    const proposal = await Proposal.findById(req.params.id);
    if (!proposal) return error(res, 'NOT_FOUND', 'Proposal not found.', 404);

    const Prediction = require('../models/Prediction');
    const Review     = require('../models/Review');
    const Document   = require('../models/Document');
    const AuditLog   = require('../models/AuditLog');
    const Notification = require('../models/Notification');

    await Promise.all([
      Prediction.deleteMany({ proposalId: proposal._id }),
      Review.deleteMany({ proposalId: proposal._id }),
      Document.deleteMany({ proposalId: proposal._id }),
      AuditLog.deleteMany({ resourceId: proposal._id }),
      Notification.deleteMany({ proposalId: proposal._id }),
    ]);

    await proposal.deleteOne();

    await logAudit(req.user._id, 'PROPOSAL_DELETED', 'Proposal', proposal._id, { title: proposal.title });

    return success(res, { message: `Proposal "${proposal.title}" deleted successfully.` });
  } catch (err) {
    console.error('deleteProposal error:', err);
    return error(res, 'INTERNAL_ERROR', 'Failed to delete proposal.', 500);
  }
};

module.exports = {
  createProposal,
  getProposals,
  getProposal,
  updateProposal,
  submitProposal,
  assignReviewer,
  addComment,
  makeDecision,
  getPrediction,
  getReview,
  getDecisionPdf,
  deleteProposal,
};
