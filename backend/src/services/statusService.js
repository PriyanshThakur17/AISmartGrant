const { logAudit } = require('./auditService');

/**
 * Legal status transitions map.
 */
const TRANSITIONS = {
  DRAFT: ['SUBMITTED'],
  SUBMITTED: ['AI_ASSESSED', 'ASSIGNED', 'REJECTED'],
  AI_ASSESSED: ['ASSIGNED', 'REJECTED'],
  ASSIGNED: ['UNDER_REVIEW', 'APPROVED', 'REJECTED'],
  UNDER_REVIEW: ['NEEDS_INFORMATION', 'APPROVED', 'REJECTED'],
  NEEDS_INFORMATION: ['UNDER_REVIEW', 'SUBMITTED', 'REJECTED'],
  APPROVED: [],
  REJECTED: [],
};

const canTransition = (currentStatus, newStatus) => {
  const allowed = TRANSITIONS[currentStatus];
  if (!allowed) return false;
  return allowed.includes(newStatus);
};

const transitionStatus = async (proposal, newStatus, actorId) => {
  if (!canTransition(proposal.status, newStatus)) {
    return { ok: false, reason: `Cannot transition from ${proposal.status} to ${newStatus}` };
  }
  const oldStatus = proposal.status;
  proposal.status = newStatus;
  await proposal.save();
  await logAudit(actorId, 'STATUS_TRANSITION', 'Proposal', proposal._id, {
    from: oldStatus,
    to: newStatus,
  });
  return { ok: true };
};

module.exports = { TRANSITIONS, canTransition, transitionStatus };
