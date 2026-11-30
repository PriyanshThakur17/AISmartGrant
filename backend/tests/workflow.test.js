const request = require('supertest');
const app = require('../src/index');
const User = require('../src/models/User');
const Proposal = require('../src/models/Proposal');
const Notification = require('../src/models/Notification');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../src/config');
const { assignReviewerAutomatically } = require('../src/services/reviewerAssignmentService');
const { generateDecisionPdf } = require('../src/services/documentService');
const fs = require('fs');
require('./setup');

describe('Backend Workflow Services (No n8n)', () => {
  let applicantToken, applicantId;
  let reviewerToken, reviewerId;
  let reviewer2Token, reviewer2Id;
  let adminToken, adminId;

  beforeEach(async () => {
    const passwordHash = await bcrypt.hash('Password123!', 10);

    const appUser = await User.create({
      name: 'Applicant User',
      email: 'applicant@workflow.test',
      passwordHash,
      role: 'applicant',
    });
    applicantId = appUser._id.toString();
    applicantToken = jwt.sign({ id: applicantId, role: 'applicant', email: appUser.email }, config.jwtSecret);

    const rev1 = await User.create({
      name: 'Reviewer One',
      email: 'rev1@workflow.test',
      passwordHash,
      role: 'reviewer',
    });
    reviewerId = rev1._id.toString();
    reviewerToken = jwt.sign({ id: reviewerId, role: 'reviewer', email: rev1.email }, config.jwtSecret);

    const rev2 = await User.create({
      name: 'Reviewer Two',
      email: 'rev2@workflow.test',
      passwordHash,
      role: 'reviewer',
    });
    reviewer2Id = rev2._id.toString();
    reviewer2Token = jwt.sign({ id: reviewer2Id, role: 'reviewer', email: rev2.email }, config.jwtSecret);

    const admUser = await User.create({
      name: 'Admin User',
      email: 'admin@workflow.test',
      passwordHash,
      role: 'admin',
    });
    adminId = admUser._id.toString();
    adminToken = jwt.sign({ id: adminId, role: 'admin', email: admUser.email }, config.jwtSecret);
  });

  describe('Reviewer Auto-Assignment Service', () => {
    it('should assign reviewer with least active workload', async () => {
      // Give reviewer 1 an existing active proposal
      await Proposal.create({
        applicantId,
        title: 'Active Case',
        status: 'ASSIGNED',
        assignedReviewerId: reviewerId,
        budget: 50000,
      });

      // New proposal to be auto-assigned
      const newProp = await Proposal.create({
        applicantId,
        title: 'New Candidate Proposal',
        status: 'SUBMITTED',
        budget: 75000,
      });

      // Assign automatically
      const assigned = await assignReviewerAutomatically(newProp._id);

      // Should choose reviewer 2 because their workload is 0 vs reviewer 1's 1
      expect(assigned).toBeDefined();
      expect(assigned._id.toString()).toBe(reviewer2Id);

      const reloaded = await Proposal.findById(newProp._id);
      expect(reloaded.status).toBe('ASSIGNED');
      expect(reloaded.assignedReviewerId.toString()).toBe(reviewer2Id);
    });

    it('should queue in admin pool when no eligible reviewers exist', async () => {
      // Disable all reviewers
      await User.updateMany({ role: 'reviewer' }, { isActive: false });

      const newProp = await Proposal.create({
        applicantId,
        title: 'Orphan Proposal',
        status: 'SUBMITTED',
        budget: 25000,
      });

      const assigned = await assignReviewerAutomatically(newProp._id);
      expect(assigned).toBeNull();

      const reloaded = await Proposal.findById(newProp._id);
      expect(reloaded.assignedReviewerId).toBeNull();
    });
  });

  describe('Document PDF Generation Service', () => {
    it('should generate a valid PDF file on disk', async () => {
      const prop = await Proposal.create({
        applicantId,
        title: 'Robotics Exploration Architecture',
        category: 'Computer Science & AI',
        grantType: 'RESEARCH',
        budget: 120000,
        status: 'APPROVED',
      });

      const review = {
        decision: 'APPROVED',
        rationale: 'Outstanding research plan with immense scientific feasibility.',
        decidedAt: new Date(),
      };

      const pdfPath = await generateDecisionPdf({ proposal: prop, review });
      expect(fs.existsSync(pdfPath)).toBe(true);

      const stats = fs.statSync(pdfPath);
      expect(stats.size).toBeGreaterThan(1000); // Valid PDF > 1KB

      // Clean up test generated file
      fs.unlinkSync(pdfPath);
    });
  });

  describe('Decision Service & Notification Flow', () => {
    it('should finalize decision, generate PDF, and record in-app notification', async () => {
      const prop = await Proposal.create({
        applicantId,
        title: 'Deep Learning for Clean Energy',
        status: 'ASSIGNED',
        assignedReviewerId: reviewerId,
        budget: 90000,
      });

      const res = await request(app)
        .post(`/api/proposals/${prop._id}/decision`)
        .set('Authorization', `Bearer ${reviewerToken}`)
        .send({
          decision: 'APPROVED',
          rationale: 'Exemplary project design with robust environmental methodology.',
        });

      expect(res.statusCode).toBe(200);
      expect(res.body.data.proposal.status).toBe('APPROVED');

      // Verify notification recorded for applicant
      const notif = await Notification.findOne({
        userId: applicantId,
        proposalId: prop._id,
      });
      expect(notif).toBeDefined();
      expect(notif.type).toBe('PROPOSAL_DECIDED');
      expect(notif.message).toContain('approved');
    });

    it('should reject decision missing mandatory rationale', async () => {
      const prop = await Proposal.create({
        applicantId,
        title: 'Deep Learning for Clean Energy',
        status: 'ASSIGNED',
        assignedReviewerId: reviewerId,
        budget: 90000,
      });

      const res = await request(app)
        .post(`/api/proposals/${prop._id}/decision`)
        .set('Authorization', `Bearer ${reviewerToken}`)
        .send({
          decision: 'APPROVED',
          rationale: '   ', // Blank
        });

      expect(res.statusCode).toBe(422);
    });

    it('should stream decision PDF on GET /api/proposals/:id/decision-pdf', async () => {
      const prop = await Proposal.create({
        applicantId,
        title: 'Deep Learning for Clean Energy',
        status: 'ASSIGNED',
        assignedReviewerId: reviewerId,
        budget: 90000,
      });

      // Finalize decision first
      await request(app)
        .post(`/api/proposals/${prop._id}/decision`)
        .set('Authorization', `Bearer ${reviewerToken}`)
        .send({
          decision: 'APPROVED',
          rationale: 'Exemplary project design with robust environmental methodology.',
        });

      // Download PDF
      const pdfRes = await request(app)
        .get(`/api/proposals/${prop._id}/decision-pdf`)
        .set('Authorization', `Bearer ${applicantToken}`);

      expect(pdfRes.statusCode).toBe(200);
      expect(pdfRes.header['content-type']).toContain('application/pdf');
    });
  });
});
