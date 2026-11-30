const request = require('supertest');
const app = require('../src/index');
const User = require('../src/models/User');
const Proposal = require('../src/models/Proposal');
const Notification = require('../src/models/Notification');
const Review = require('../src/models/Review');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../src/config');
const path = require('path');
const fs = require('fs');
require('./setup');

describe('End-to-End Demo Path Smoke Test (Blueprint Spec)', () => {
  let applicantA_Token, applicantA_Id;
  let applicantB_Token, applicantB_Id;
  let reviewerToken, reviewerId;
  let adminToken, adminId;
  let sampleDocPath;

  beforeAll(() => {
    sampleDocPath = path.join(__dirname, 'e2e-project-spec.pdf');
    fs.writeFileSync(sampleDocPath, '%PDF-1.4 sample proposal project document');
  });

  afterAll(() => {
    if (fs.existsSync(sampleDocPath)) {
      fs.unlinkSync(sampleDocPath);
    }
  });

  it('executes full end-to-end lifecycle meeting all acceptance criteria', async () => {
    const passwordHash = await bcrypt.hash('Password123!', 10);

    // 1. Register Applicant A
    const regA = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Dr. Alice Applicant',
        email: 'alice.e2e@university.edu',
        password: 'Password123!',
      });
    expect(regA.statusCode).toBe(201);
    applicantA_Token = regA.body.data.token;
    applicantA_Id = regA.body.data.user._id;

    // 2. Register Applicant B
    const regB = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Dr. Bob Competitor',
        email: 'bob.e2e@otherlab.edu',
        password: 'Password123!',
      });
    expect(regB.statusCode).toBe(201);
    applicantB_Token = regB.body.data.token;
    applicantB_Id = regB.body.data.user._id;

    // 3. Create Admin & Reviewer users
    const revUser = await User.create({
      name: 'Prof. Carol Reviewer',
      email: 'carol.reviewer@e2e.edu',
      passwordHash,
      role: 'reviewer',
    });
    reviewerId = revUser._id.toString();
    reviewerToken = jwt.sign({ id: reviewerId, role: 'reviewer', email: revUser.email }, config.jwtSecret);

    const admUser = await User.create({
      name: 'Dean Dan Admin',
      email: 'dan.admin@e2e.edu',
      passwordHash,
      role: 'admin',
    });
    adminId = admUser._id.toString();
    adminToken = jwt.sign({ id: adminId, role: 'admin', email: admUser.email }, config.jwtSecret);

    // 4. Applicant A creates draft proposal
    const draftRes = await request(app)
      .post('/api/proposals')
      .set('Authorization', `Bearer ${applicantA_Token}`)
      .send({
        title: 'Neural Photonic Accelerator Architecture',
        description: 'Pioneering energy-efficient optical compute systems for machine intelligence.',
        category: 'Computer Science & AI',
        grantType: 'RESEARCH',
        budget: 150000,
        duration: 24,
        teamSize: 4,
        teamExperience: 6.5,
        expectedROI: 180,
        innovationScore: 9,
        riskLevel: 'LOW',
        previousProjects: 3,
      });

    expect(draftRes.statusCode).toBe(201);
    const proposalId = draftRes.body.data.proposal._id;
    expect(draftRes.body.data.proposal.status).toBe('DRAFT');

    // 5. Applicant A uploads local document
    const uploadRes = await request(app)
      .post(`/api/proposals/${proposalId}/documents`)
      .set('Authorization', `Bearer ${applicantA_Token}`)
      .attach('file', sampleDocPath);

    expect(uploadRes.statusCode).toBe(201);
    const documentId = uploadRes.body.data.document._id;
    expect(uploadRes.body.data.document.storageKey).toBeDefined();

    // 6. Security Check: Applicant B CANNOT view or download Applicant A's data
    const bViewRes = await request(app)
      .get(`/api/proposals/${proposalId}`)
      .set('Authorization', `Bearer ${applicantB_Token}`);
    expect(bViewRes.statusCode).toBe(403);

    const bDocRes = await request(app)
      .get(`/api/documents/${documentId}/download`)
      .set('Authorization', `Bearer ${applicantB_Token}`);
    expect(bDocRes.statusCode).toBe(403);

    // 7. Applicant A submits proposal
    const submitRes = await request(app)
      .post(`/api/proposals/${proposalId}/submit`)
      .set('Authorization', `Bearer ${applicantA_Token}`);
    expect(submitRes.statusCode).toBe(200);

    // Status is transitioned and submission recorded
    expect(['SUBMITTED', 'AI_ASSESSED', 'ASSIGNED']).toContain(submitRes.body.data.proposal.status);
    expect(submitRes.body.data.proposal.submittedAt).toBeDefined();

    // 8. Admin assigns Reviewer Carol
    const assignRes = await request(app)
      .post(`/api/proposals/${proposalId}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reviewerId });

    expect(assignRes.statusCode).toBe(200);
    expect(assignRes.body.data.proposal.assignedReviewerId).toBe(reviewerId);
    expect(assignRes.body.data.proposal.status).toBe('ASSIGNED');

    // 9. Reviewer inspects proposal and requests clarification
    const commentRes = await request(app)
      .post(`/api/proposals/${proposalId}/comments`)
      .set('Authorization', `Bearer ${reviewerToken}`)
      .send({ text: 'Please clarify silicon fab wafer availability and testing equipment access.' });
    expect(commentRes.statusCode).toBe(201);

    // 10. Applicant responds to inquiry
    const replyRes = await request(app)
      .post(`/api/proposals/${proposalId}/comments`)
      .set('Authorization', `Bearer ${applicantA_Token}`)
      .send({ text: 'Access is secured through university cleanroom facility Tier-1 partnership.' });
    expect(replyRes.statusCode).toBe(201);

    // 11. Reviewer records APPROVED decision with mandatory rationale
    const decisionRes = await request(app)
      .post(`/api/proposals/${proposalId}/decision`)
      .set('Authorization', `Bearer ${reviewerToken}`)
      .send({
        decision: 'APPROVED',
        rationale: 'Exceptional proposal with groundbreaking potential in optical neural computing. Budget and risk are well managed.',
      });

    expect(decisionRes.statusCode).toBe(200);
    expect(decisionRes.body.data.proposal.status).toBe('APPROVED');
    expect(decisionRes.body.data.review.decision).toBe('APPROVED');

    // 12. Verify in-app notification recorded for Applicant A
    const notifications = await Notification.find({
      userId: applicantA_Id,
      proposalId,
    });
    expect(notifications.length).toBeGreaterThanOrEqual(1);

    // 13. Applicant downloads final Decision PDF
    const pdfRes = await request(app)
      .get(`/api/proposals/${proposalId}/decision-pdf`)
      .set('Authorization', `Bearer ${applicantA_Token}`);

    expect(pdfRes.statusCode).toBe(200);
    expect(pdfRes.header['content-type']).toContain('application/pdf');
    expect(pdfRes.body.length).toBeGreaterThan(1000);
  });
});
