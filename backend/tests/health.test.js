/**
 * Backend health check tests.
 */

const request = require('supertest');
const app = require('../src/index');

describe('GET /api/health', () => {
  it('should return 200 with status ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.data).toBeDefined();
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.service).toBe('smart-grant-backend');
    expect(res.body.data.timestamp).toBeDefined();
  });
});

describe('GET /api/nonexistent', () => {
  it('should return 404 with error object', async () => {
    const res = await request(app).get('/api/nonexistent');
    expect(res.statusCode).toBe(404);
    expect(res.body.error).toBeDefined();
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
