const request = require('supertest');
const app = require('../src/index');
const User = require('../src/models/User');
const Proposal = require('../src/models/Proposal');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../src/config');
require('./setup');

describe('RBAC & Role Permissions', () => {
  let applicantToken, applicantId;
  let reviewerToken, reviewerId;
  let otherReviewerToken, otherReviewerId;
  let adminToken, adminId;

  beforeEach(async () => {
    const passwordHash = await bcrypt.hash('Password123!', 10);

    const appUser = await User.create({
      name: 'Applicant User',
      email: 'applicant@example.com',
      passwordHash,
      role: 'applicant',
    });
    applicantId = appUser._id.toString();
    applicantToken = jwt.sign({ id: applicantId, role: 'applicant', email: appUser.email }, config.jwtSecret);

    const revUser = await User.create({
      name: 'Reviewer User',
      email: 'reviewer@example.com',
      passwordHash,
      role: 'reviewer',
    });
    reviewerId = revUser._id.toString();
    reviewerToken = jwt.sign({ id: reviewerId, role: 'reviewer', email: revUser.email }, config.jwtSecret);

    const otherRevUser = await User.create({
      name: 'Other Reviewer User',
      email: 'otherreviewer@example.com',
      passwordHash,
      role: 'reviewer',
    });
    otherReviewerId = otherRevUser._id.toString();
    otherReviewerToken = jwt.sign({ id: otherReviewerId, role: 'reviewer', email: otherRevUser.email }, config.jwtSecret);

    const admUser = await User.create({
      name: 'Admin User',
      email: 'admin@example.com',
      passwordHash,
      role: 'admin',
    });
    adminId = admUser._id.toString();
    adminToken = jwt.sign({ id: adminId, role: 'admin', email: admUser.email }, config.jwtSecret);
  });

  it('should reject applicant trying to access admin analytics', async () => {
    const res = await request(app)
      .get('/api/admin/analytics')
      .set('Authorization', `Bearer ${applicantToken}`);

    expect(res.statusCode).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('should allow admin to access analytics', async () => {
    const res = await request(app)
      .get('/api/admin/analytics')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.proposalsByStatus).toBeDefined();
    expect(res.body.data.usersByRole).toBeDefined();
  });

  it('should reject applicant trying to assign a reviewer', async () => {
    const proposal = await Proposal.create({
      applicantId,
      title: 'Sample Prop',
      status: 'SUBMITTED',
      budget: 10000,
    });

    const res = await request(app)
      .post(`/api/proposals/${proposal._id}/assign`)
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({ reviewerId });

    expect(res.statusCode).toBe(403);
  });

  it('should allow admin to assign a reviewer to submitted proposal', async () => {
    const proposal = await Proposal.create({
      applicantId,
      title: 'Sample Prop',
      status: 'SUBMITTED',
      budget: 10000,
    });

    const res = await request(app)
      .post(`/api/proposals/${proposal._id}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reviewerId });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.proposal.status).toBe('ASSIGNED');
    expect(res.body.data.proposal.assignedReviewerId).toBe(reviewerId);
  });

  it('should reject decision by non-assigned reviewer', async () => {
    const proposal = await Proposal.create({
      applicantId,
      title: 'Assigned Prop',
      status: 'ASSIGNED',
      assignedReviewerId: reviewerId,
      budget: 10000,
    });

    const res = await request(app)
      .post(`/api/proposals/${proposal._id}/decision`)
      .set('Authorization', `Bearer ${otherReviewerToken}`)
      .send({ decision: 'APPROVED', rationale: 'Looks good to me' });

    expect(res.statusCode).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('should allow assigned reviewer to approve proposal with rationale', async () => {
    const proposal = await Proposal.create({
      applicantId,
      title: 'Assigned Prop',
      status: 'ASSIGNED',
      assignedReviewerId: reviewerId,
      budget: 10000,
    });

    const res = await request(app)
      .post(`/api/proposals/${proposal._id}/decision`)
      .set('Authorization', `Bearer ${reviewerToken}`)
      .send({ decision: 'APPROVED', rationale: 'Strong project with clear impact.' });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.proposal.status).toBe('APPROVED');
    expect(res.body.data.review.decision).toBe('APPROVED');
    expect(res.body.data.review.rationale).toBe('Strong project with clear impact.');
  });
});
