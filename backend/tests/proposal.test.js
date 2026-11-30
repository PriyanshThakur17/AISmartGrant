const request = require('supertest');
const app = require('../src/index');
const User = require('../src/models/User');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../src/config');
require('./setup');

describe('Proposal Lifecycle & Ownership', () => {
  let applicantToken;
  let applicantId;
  let otherApplicantToken;
  let otherApplicantId;

  beforeEach(async () => {
    // Create applicant 1
    const passwordHash = await bcrypt.hash('Password123!', 10);
    const u1 = await User.create({
      name: 'Applicant One',
      email: 'applicant1@example.com',
      passwordHash,
      role: 'applicant',
    });
    applicantId = u1._id.toString();
    applicantToken = jwt.sign({ id: applicantId, role: 'applicant', email: u1.email }, config.jwtSecret);

    // Create applicant 2
    const u2 = await User.create({
      name: 'Applicant Two',
      email: 'applicant2@example.com',
      passwordHash,
      role: 'applicant',
    });
    otherApplicantId = u2._id.toString();
    otherApplicantToken = jwt.sign({ id: otherApplicantId, role: 'applicant', email: u2.email }, config.jwtSecret);
  });

  it('should allow applicant to create a draft proposal', async () => {
    const res = await request(app)
      .post('/api/proposals')
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({
        title: 'AI Smart Project',
        description: 'A cutting edge AI grant project',
        budget: 50000,
        duration: 12,
        teamSize: 5,
        teamExperience: 4,
        expectedROI: 200,
        innovationScore: 8,
        riskLevel: 'LOW',
        previousProjects: 3,
        grantType: 'RESEARCH',
      });

    expect(res.statusCode).toBe(201);
    expect(res.body.data.proposal).toBeDefined();
    expect(res.body.data.proposal.status).toBe('DRAFT');
    expect(res.body.data.proposal.title).toBe('AI Smart Project');
  });

  it('should filter proposal list scoped to applicant', async () => {
    // Create a proposal for applicant 1
    await request(app)
      .post('/api/proposals')
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({ title: 'Proposal 1', budget: 10000 });

    // Create a proposal for applicant 2
    await request(app)
      .post('/api/proposals')
      .set('Authorization', `Bearer ${otherApplicantToken}`)
      .send({ title: 'Proposal 2', budget: 20000 });

    // Applicant 1 should only see their own proposal
    const res = await request(app)
      .get('/api/proposals')
      .set('Authorization', `Bearer ${applicantToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.proposals.length).toBe(1);
    expect(res.body.data.proposals[0].title).toBe('Proposal 1');
  });

  it('should prevent applicant from viewing another applicant proposal', async () => {
    const createRes = await request(app)
      .post('/api/proposals')
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({ title: 'Private Proposal', budget: 10000 });

    const proposalId = createRes.body.data.proposal._id;

    const res = await request(app)
      .get(`/api/proposals/${proposalId}`)
      .set('Authorization', `Bearer ${otherApplicantToken}`);

    expect(res.statusCode).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('should allow applicant to update their own draft', async () => {
    const createRes = await request(app)
      .post('/api/proposals')
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({ title: 'Initial Title', budget: 10000 });

    const proposalId = createRes.body.data.proposal._id;

    const res = await request(app)
      .patch(`/api/proposals/${proposalId}`)
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({ title: 'Updated Title', budget: 15000 });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.proposal.title).toBe('Updated Title');
  });

  it('should submit draft proposal and transition status to SUBMITTED', async () => {
    const createRes = await request(app)
      .post('/api/proposals')
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({
        title: 'Ready for Review',
        description: 'Complete submission description',
        budget: 50000,
      });

    const proposalId = createRes.body.data.proposal._id;

    const res = await request(app)
      .post(`/api/proposals/${proposalId}/submit`)
      .set('Authorization', `Bearer ${applicantToken}`);

    expect(res.statusCode).toBe(200);
    expect(['SUBMITTED', 'AI_ASSESSED', 'ASSIGNED']).toContain(res.body.data.proposal.status);
    expect(res.body.data.proposal.submittedAt).toBeDefined();
  });

  it('should prevent applicant from updating proposal once submitted', async () => {
    const createRes = await request(app)
      .post('/api/proposals')
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({
        title: 'Ready for Review',
        description: 'Complete submission description',
        budget: 50000,
      });

    const proposalId = createRes.body.data.proposal._id;

    await request(app)
      .post(`/api/proposals/${proposalId}/submit`)
      .set('Authorization', `Bearer ${applicantToken}`);

    const res = await request(app)
      .patch(`/api/proposals/${proposalId}`)
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({ title: 'Should Fail Edit' });

    expect(res.statusCode).toBe(400);
    expect(res.body.error.code).toBe('INVALID_STATUS');
  });
});
