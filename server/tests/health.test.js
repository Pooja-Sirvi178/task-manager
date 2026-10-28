const request = require('supertest');
const app = require('../app');

describe('GET /api/v1/health', () => {
    if('returns success', async() => {
        const res = await request(app).get('/api/v1/health');
        expect(res.statusCode).toBe(200);
        expect(res.body.success).toBe(true);
    });
});

describe('Unknown route', () => {
  it('returns 404 in standard format', async () => {
    const res = await request(app).get('/api/v1/nothing-here');
    expect(res.statusCode).toBe(404);
    expect(res.body.success).toBe(false);
  });
});

