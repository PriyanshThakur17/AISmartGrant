/**
 * proposalSubmissionService.js — Full proposal intake, AI assessment request, and auto-assignment pipeline.
 * Fully replaces n8n submission workflows.
 */

const http = require('http');
const https = require('https');
const Proposal = require('../models/Proposal');
const Prediction = require('../models/Prediction');
const config = require('../config');
const { transitionStatus } = require('./statusService');
const { logAudit } = require('./auditService');
const { assignReviewerAutomatically } = require('./reviewerAssignmentService');
const { sendNotification } = require('./notificationService');

/**
 * Helper to call AI service predict endpoint via native HTTP
 */
const requestAiPrediction = async (features) => {
  return new Promise((resolve) => {
    try {
      const url = new URL(`${config.aiServiceUrl}/predict`);
      const payload = JSON.stringify(features);

      const options = {
        hostname: url.hostname,
        port: url.port || (url.protocol === 'https:' ? 443 : 80),
        path: url.pathname,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload),
        },
        timeout: 65000,
      };

      const req = (url.protocol === 'https:' ? https : http).request(options, (res) => {
        let body = '';
        res.on('data', (chunk) => { body += chunk; });
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            try {
              resolve(JSON.parse(body));
            } catch {
              resolve(null);
            }
          } else {
            console.warn(`AI Service returned status ${res.statusCode}: ${body}`);
            resolve(null);
          }
        });
      });

      req.on('error', (err) => {
        console.warn('AI Service unavailable or timed out:', err.message);
        resolve(null);
      });

      req.on('timeout', () => {
        req.destroy();
        resolve(null);
      });

      req.write(payload);
      req.end();
    } catch (e) {
      console.warn('AI request exception:', e.message);
      resolve(null);
    }
  });
};

/**
 * Execute submission pipeline:
 * 1. Validate submission criteria
 * 2. Transition status DRAFT -> SUBMITTED
 * 3. Request AI evaluation & persist Prediction
 * 4. Transition SUBMITTED -> AI_ASSESSED
 * 5. Attempt deterministic reviewer auto-assignment
 * 6. Notify applicant & log audit
 */
const processProposalSubmission = async (proposalId, actorId, userRole = null) => {
  const proposal = await Proposal.findById(proposalId);
  if (!proposal) {
    throw new Error('Proposal not found');
  }

  const isOwner = proposal.applicantId.toString() === actorId;
  if (!isOwner) {
    throw new Error('Unauthorized: only the applicant who authored this proposal can submit it');
  }

  if (!proposal.title || !proposal.description) {
    throw new Error('Title and description are required for submission');
  }
  if (!proposal.budget || proposal.budget <= 0) {
    throw new Error('A positive budget is required for submission');
  }

  // Step 1: Transition to SUBMITTED
  const transition1 = await transitionStatus(proposal, 'SUBMITTED', actorId);
  if (!transition1.ok) {
    throw new Error(transition1.reason);
  }

  proposal.submittedAt = new Date();
  await proposal.save();

  // Step 2: Request AI Assessment
  const features = {
    title: proposal.title,
    budget: proposal.budget,
    duration: proposal.duration || 12,
    teamSize: proposal.teamSize || 3,
    teamExperience: proposal.teamExperience || 5.0,
    expectedROI: proposal.expectedROI || 100.0,
    innovationScore: proposal.innovationScore || 5.0,
    previousProjects: proposal.previousProjects || 1,
    category: proposal.category || 'Computer Science & AI',
    grantType: proposal.grantType || 'RESEARCH',
    riskLevel: proposal.riskLevel || 'LOW',
  };

  const aiResult = await requestAiPrediction(features);

  if (aiResult) {
    await Prediction.create({
      proposalId: proposal._id,
      modelVersion: aiResult.modelVersion || 'smart-grant-v1.0-ann',
      approvalProbability: aiResult.approvalProbability,
      priority: aiResult.priority,
      predictedCategory: aiResult.predictedCategory,
      riskScore: aiResult.riskScore,
      explanation: aiResult.explanation || {},
    });

    // Transition to AI_ASSESSED
    await transitionStatus(proposal, 'AI_ASSESSED', actorId);
  }

  // Step 3: Reviewer allocation
  try {
    await assignReviewerAutomatically(proposal._id, actorId);
  } catch (assignErr) {
    console.warn('Auto-assignment warning (proposal remains queued):', assignErr.message);
  }

  // Step 4: Notifications & Audit
  await sendNotification({
    userId: proposal.applicantId,
    proposalId: proposal._id,
    type: 'SUBMISSION_CONFIRMED',
    message: `Your proposal "${proposal.title}" has been successfully submitted and processed.`,
  });

  await logAudit(actorId, 'PROPOSAL_SUBMITTED_AND_PROCESSED', 'Proposal', proposal._id, {
    hasAiPrediction: Boolean(aiResult),
    status: proposal.status,
  });

  // Reload updated proposal
  const updatedProposal = await Proposal.findById(proposal._id)
    .populate('applicantId', 'name email')
    .populate('assignedReviewerId', 'name email');

  return updatedProposal;
};

module.exports = { processProposalSubmission };
