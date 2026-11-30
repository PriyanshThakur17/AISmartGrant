/**
 * decisionService.js — Centralized decision management service.
 * Enforces permissions, mandatory rationale, status transitions, audit records,
 * PDF report generation, and applicant notifications without n8n.
 */

const Proposal = require('../models/Proposal');
const Review = require('../models/Review');
const Prediction = require('../models/Prediction');
const { transitionStatus } = require('./statusService');
const { logAudit } = require('./auditService');
const { sendNotification } = require('./notificationService');
const { generateDecisionPdf } = require('./documentService');

/**
 * Record a final peer review decision (APPROVED or REJECTED)
 */
const recordDecision = async ({ proposalId, actorId, userRole, decision, rationale }) => {
  if (!['APPROVED', 'REJECTED'].includes(decision)) {
    throw new Error('Decision must be either APPROVED or REJECTED');
  }

  if (!rationale || !rationale.trim()) {
    throw new Error('Mandatory rationale must be provided for the decision');
  }

  const proposal = await Proposal.findById(proposalId);
  if (!proposal) {
    throw new Error('Proposal not found');
  }

  // Permission check: assigned reviewer or admin
  const isAssigned = proposal.assignedReviewerId && proposal.assignedReviewerId.toString() === actorId;
  const isAdmin = userRole === 'admin';

  if (!isAssigned && !isAdmin) {
    throw new Error('Unauthorized: only the assigned reviewer or administrator may record a decision');
  }

  // Transition status
  const transitionResult = await transitionStatus(proposal, decision, actorId);
  if (!transitionResult.ok) {
    throw new Error(transitionResult.reason);
  }

  // Update Review record
  let review = await Review.findOne({ proposalId: proposal._id });
  if (!review) {
    review = await Review.create({
      proposalId: proposal._id,
      reviewerId: actorId,
    });
  }

  review.decision = decision;
  review.rationale = rationale;
  review.decidedAt = new Date();
  await review.save();

  // Audit log
  await logAudit(actorId, 'DECISION_FINALIZED', 'Proposal', proposal._id, {
    decision,
    rationaleLength: rationale.length,
  });

  // Load prediction if present
  const prediction = await Prediction.findOne({ proposalId: proposal._id });

  // Generate decision PDF (Idempotent / non-blocking: never roll back decision if PDF generation fails)
  try {
    await generateDecisionPdf({ proposal, review, prediction });
  } catch (pdfErr) {
    console.error('PDF generation warning (non-fatal):', pdfErr.message);
  }

  // Notify applicant
  try {
    await sendNotification({
      userId: proposal.applicantId,
      proposalId: proposal._id,
      type: 'PROPOSAL_DECIDED',
      message: `Your grant proposal "${proposal.title}" has been ${decision.toLowerCase()}. You can view the peer rationale and download the decision report.`,
    });
  } catch (notifErr) {
    console.error('Notification dispatch warning (non-fatal):', notifErr.message);
  }

  return { proposal, review };
};

module.exports = { recordDecision };
