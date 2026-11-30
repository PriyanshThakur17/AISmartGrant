const request = require('supertest');
const app = require('../src/index');
const User = require('../src/models/User');
const Proposal = require('../src/models/Proposal');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../src/config');
const path = require('path');
const fs = require('fs');
require('./setup');

describe('File Upload & Download Authorization', () => {
  let applicantToken, applicantId;
  let unauthorizedToken;
  let testFilePath;

  beforeAll(() => {
    testFilePath = path.join(__dirname, 'test-doc.pdf');
    fs.writeFileSync(testFilePath, '%PDF-1.4 dummy pdf content for testing');
  });

  afterAll(() => {
    if (fs.existsSync(testFilePath)) {
      fs.unlinkSync(testFilePath);
    }
  });

  beforeEach(async () => {
    const passwordHash = await bcrypt.hash('Password123!', 10);

    const appUser = await User.create({
      name: 'Doc Owner',
      email: 'owner@example.com',
      passwordHash,
      role: 'applicant',
    });
    applicantId = appUser._id.toString();
    applicantToken = jwt.sign({ id: applicantId, role: 'applicant', email: appUser.email }, config.jwtSecret);

    const otherUser = await User.create({
      name: 'Unauth User',
      email: 'unauth@example.com',
      passwordHash,
      role: 'applicant',
    });
    unauthorizedToken = jwt.sign({ id: otherUser._id.toString(), role: 'applicant', email: otherUser.email }, config.jwtSecret);
  });

  it('should allow owner to upload document to proposal', async () => {
    const proposal = await Proposal.create({
      applicantId,
      title: 'Doc Proposal',
      budget: 10000,
    });

    const res = await request(app)
      .post(`/api/proposals/${proposal._id}/documents`)
      .set('Authorization', `Bearer ${applicantToken}`)
      .attach('file', testFilePath);

    expect(res.statusCode).toBe(201);
    expect(res.body.data.document).toBeDefined();
    expect(res.body.data.document.originalName).toBe('test-doc.pdf');
    expect(res.body.data.document.storageKey).toBeDefined();
  });

  it('should reject upload of disallowed file type', async () => {
    const proposal = await Proposal.create({
      applicantId,
      title: 'Doc Proposal',
      budget: 10000,
    });

    const exeFilePath = path.join(__dirname, 'test-malicious.exe');
    fs.writeFileSync(exeFilePath, 'MZdummyexe');

    try {
      const res = await request(app)
        .post(`/api/proposals/${proposal._id}/documents`)
        .set('Authorization', `Bearer ${applicantToken}`)
        .attach('file', exeFilePath);

      expect(res.statusCode).toBe(400);
      expect(res.body.error.code).toBe('INVALID_FILE_TYPE');
    } finally {
      if (fs.existsSync(exeFilePath)) {
        fs.unlinkSync(exeFilePath);
      }
    }
  });

  it('should prevent unauthorized user from downloading document', async () => {
    const proposal = await Proposal.create({
      applicantId,
      title: 'Doc Proposal',
      budget: 10000,
    });

    const uploadRes = await request(app)
      .post(`/api/proposals/${proposal._id}/documents`)
      .set('Authorization', `Bearer ${applicantToken}`)
      .attach('file', testFilePath);

    const docId = uploadRes.body.data.document._id;

    const res = await request(app)
      .get(`/api/documents/${docId}/download`)
      .set('Authorization', `Bearer ${unauthorizedToken}`);

    expect(res.statusCode).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('should allow owner to download their document', async () => {
    const proposal = await Proposal.create({
      applicantId,
      title: 'Doc Proposal',
      budget: 10000,
    });

    const uploadRes = await request(app)
      .post(`/api/proposals/${proposal._id}/documents`)
      .set('Authorization', `Bearer ${applicantToken}`)
      .attach('file', testFilePath);

    const docId = uploadRes.body.data.document._id;

    const res = await request(app)
      .get(`/api/documents/${docId}/download`)
      .set('Authorization', `Bearer ${applicantToken}`);

    expect(res.statusCode).toBe(200);
    expect(res.header['content-type']).toContain('application/pdf');
  });
});
