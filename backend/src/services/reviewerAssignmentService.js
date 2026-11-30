/**
 * reviewerAssignmentService.js — Deterministic, workload-aware reviewer allocator.
 * Replaces n8n assignment workflows.
 */

const User = require('../models/User');
const Proposal = require('../models/Proposal');
const Review = require('../models/Review');
const { transitionStatus } = require('./statusService');
const { logAudit } = require('./auditService');
const { sendNotification } = require('./notificationService');

/**
 * Assign an eligible reviewer based on workload and availability.
 * If no reviewer is available, leaves the proposal in admin queue.
 */
const assignReviewerAutomatically = async (proposalId, actorId = null) => {
  const proposal = await Proposal.findById(proposalId);
  if (!proposal) {
    throw new Error('Proposal not found');
  }

  // Find all active reviewers
  const eligibleReviewers = await User.find({ role: 'reviewer', isActive: true });
  if (!eligibleReviewers || eligibleReviewers.length === 0) {
    console.log(`ℹ️ No eligible reviewer found. Proposal ${proposal._id} queued for admin.`);
    return null;
  }

  // Compute workload for each reviewer (count active cases)
  const activeProposals = await Proposal.find({
    assignedReviewerId: { $in: eligibleReviewers.map((r) => r._id) },
    status: { $in: ['ASSIGNED', 'UNDER_REVIEW', 'NEEDS_INFORMATION'] },
  });

  const workloadCounts = {};
  eligibleReviewers.forEach((r) => {
    workloadCounts[r._id.toString()] = 0;
  });
  activeProposals.forEach((p) => {
    const revId = p.assignedReviewerId.toString();
    if (workloadCounts[revId] !== undefined) {
      workloadCounts[revId]++;
    }
  });

  // Pick reviewer with the minimum active workload (deterministic sort by workload then ID)
  eligibleReviewers.sort((a, b) => {
    const loadA = workloadCounts[a._id.toString()] || 0;
    const loadB = workloadCounts[b._id.toString()] || 0;
    if (loadA !== loadB) return loadA - loadB;
    return a._id.toString().localeCompare(b._id.toString());
  });

  const chosenReviewer = eligibleReviewers[0];

  // Transition proposal status to ASSIGNED
  if (proposal.status === 'SUBMITTED' || proposal.status === 'AI_ASSESSED') {
    await transitionStatus(proposal, 'ASSIGNED', actorId || proposal.applicantId);
  }

  proposal.assignedReviewerId = chosenReviewer._id;
  await proposal.save();

  // Create review record
  let review = await Review.findOne({ proposalId: proposal._id });
  if (!review) {
    review = await Review.create({
      proposalId: proposal._id,
      reviewerId: chosenReviewer._id,
    });
  } else {
    review.reviewerId = chosenReviewer._id;
    await review.save();
  }

  // Audit log & notification
  await logAudit(actorId || chosenReviewer._id, 'AUTO_ASSIGNED_REVIEWER', 'Proposal', proposal._id, {
    reviewerId: chosenReviewer._id.toString(),
    reviewerEmail: chosenReviewer.email,
  });

  await sendNotification({
    userId: chosenReviewer._id,
    proposalId: proposal._id,
    type: 'PROPOSAL_ASSIGNED',
    message: `You have been allocated a new proposal for review: "${proposal.title}".`,
  });

  return chosenReviewer;
};

module.exports = { assignReviewerAutomatically };
