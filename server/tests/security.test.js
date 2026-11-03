// server/tests/security.test.js
const request = require('supertest');
const app = require('../app');
const config = require('../config/env');
const { clean } = require('../middleware/sanitize');

describe('security headers', () => {
  it('sets protective headers and hides x-powered-by', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});

describe('CORS', () => {
  it('allows the configured client origin', async () => {
    const origin = config.clientOrigins[0];
    const res = await request(app).get('/api/v1/health').set('Origin', origin);
    expect(res.headers['access-control-allow-origin']).toBe(origin);
  });

  it('does not allow other origins', async () => {
    const res = await request(app).get('/api/v1/health').set('Origin', 'http://evil.example');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('cookie endpoints', () => {
  it('rejects refresh from an untrusted origin', async () => {
    const res = await request(app).post('/api/v1/auth/refresh').set('Origin', 'http://evil.example');
    expect(res.statusCode).toBe(403);
  });

  it('sends no-store on auth responses', async () => {
    const res = await request(app).post('/api/v1/auth/refresh');
    expect(res.headers['cache-control']).toBe('no-store');
  });
});

describe('injection attempts', () => {
  it('rejects an operator object where a string is expected', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: { $gt: '' }, password: 'anything' });
    expect(res.statusCode).toBe(400);
  });

  it('rejects HTML tags in a name', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: '<script>alert(1)</script>', email: 'x@test.com', password: 'Test1234' });
    expect(res.statusCode).toBe(400);
  });

  it('rejects a body over the size limit with 413', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ pad: 'x'.repeat(20000) });
    expect(res.statusCode).toBe(413);
  });
});

describe('sanitize()', () => {
  it('removes operator keys and dotted keys', () => {
    const dirty = { email: { $gt: '' }, 'a.b': 1, ok: 'yes', list: [{ $where: 'x', fine: 1 }] };
    expect(clean(dirty)).toEqual({ email: {}, ok: 'yes', list: [{ fine: 1 }] });
  });

  it('removes prototype-pollution keys', () => {
    const dirty = JSON.parse('{"__proto__": {"admin": true}, "x": 1}');
    expect(clean(dirty)).toEqual({ x: 1 });
    expect({}.admin).toBeUndefined();
  });

  it('rejects very deep nesting', () => {
    let deep = {};
    for (let i = 0; i < 20; i++) deep = { a: deep };
    expect(() => clean(deep)).toThrow();
  });
});