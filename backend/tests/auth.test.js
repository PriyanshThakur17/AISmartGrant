const request = require('supertest');
const app = require('../src/index');
require('./setup');

describe('Auth Endpoints', () => {
  const applicantData = {
    name: 'Alice Applicant',
    email: 'alice@example.com',
    password: 'Password123!',
  };

  it('should register a new applicant successfully', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send(applicantData);

    expect(res.statusCode).toBe(201);
    expect(res.body.data).toBeDefined();
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.user).toBeDefined();
    expect(res.body.data.user.email).toBe('alice@example.com');
    expect(res.body.data.user.role).toBe('applicant');
    expect(res.body.data.user.passwordHash).toBeUndefined();
  });

  it('should reject registration with duplicate email', async () => {
    await request(app).post('/api/auth/register').send(applicantData);
    const res = await request(app).post('/api/auth/register').send(applicantData);

    expect(res.statusCode).toBe(409);
    expect(res.body.error.code).toBe('DUPLICATE_EMAIL');
  });

  it('should reject self-registration with admin or reviewer role', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Hacker',
        email: 'hacker@example.com',
        password: 'Password123!',
        role: 'admin',
      });

    // Still creates applicant or ignores role
    expect(res.statusCode).toBe(201);
    expect(res.body.data.user.role).toBe('applicant');
  });

  it('should login with valid credentials', async () => {
    await request(app).post('/api/auth/register').send(applicantData);

    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: applicantData.email,
        password: applicantData.password,
      });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.user.email).toBe(applicantData.email);
  });

  it('should reject login with wrong password', async () => {
    await request(app).post('/api/auth/register').send(applicantData);

    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: applicantData.email,
        password: 'WrongPassword!',
      });

    expect(res.statusCode).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('should return current user with valid token on GET /api/auth/me', async () => {
    const regRes = await request(app).post('/api/auth/register').send(applicantData);
    const token = regRes.body.data.token;

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.user.email).toBe(applicantData.email);
  });

  it('should reject GET /api/auth/me without token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.statusCode).toBe(401);
  });
});
