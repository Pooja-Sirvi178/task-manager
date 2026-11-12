// server/tests/auth.test.js
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../app');
const config = require('../config/env');
const User = require('../models/User');
const db = require('./helpers/db');
const { createUser, auth, cookieOf } = require('./helpers/factory');

const api = '/api/v1/auth';
const creds = { name: 'Ravi', email: 'ravi@test.com', password: 'Test1234' };

beforeAll(() => db.connect());
afterAll(() => db.disconnect());
beforeEach(() => db.clear());

describe('POST /auth/register', () => {
  it('creates a member, returns a token and sets an httpOnly refresh cookie', async () => {
    const res = await request(app).post(`${api}/register`).send(creds);
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('member');
    expect(res.body.data.user.password).toBeUndefined();
    expect(res.body.data.accessToken).toEqual(expect.any(String));
    expect(cookieOf(res)).toMatch(/^refreshToken=/);
    expect(res.headers['set-cookie'][0]).toMatch(/HttpOnly/i);
  });

  it('stores only a hash of the password', async () => {
    await request(app).post(`${api}/register`).send(creds);
    const saved = await User.findOne({ email: creds.email }).select('+password');
    expect(saved.password).not.toBe(creds.password);
    expect(saved.password).toMatch(/^\$2[aby]\$/);
  });

  it('ignores a role sent by the client', async () => {
    const res = await request(app).post(`${api}/register`).send({ ...creds, role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('member');
  });

  it('rejects a duplicate email with 409, even with different letter case', async () => {
    await request(app).post(`${api}/register`).send(creds);
    const res = await request(app).post(`${api}/register`).send({ ...creds, email: 'RAVI@Test.com' });
    expect(res.status).toBe(409);
  });

  it('rejects a weak password with 400 and a list of problems', async () => {
    const res = await request(app).post(`${api}/register`).send({ ...creds, password: 'abc' });
    expect(res.status).toBe(400);
    expect(res.body.errors.length).toBeGreaterThan(0);
  });

  it('rejects HTML tags in the name', async () => {
    const res = await request(app).post(`${api}/register`).send({ ...creds, name: '<b>Ravi</b>' });
    expect(res.status).toBe(400);
  });
});

describe('POST /auth/login', () => {
  beforeEach(async () => {
    await createUser({ email: 'ravi@test.com', password: 'Test1234' });
  });

  it('logs in with the right password', async () => {
    const res = await request(app).post(`${api}/login`).send({ email: 'ravi@test.com', password: 'Test1234' });
    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe('ravi@test.com');
    expect(res.body.data.accessToken).toEqual(expect.any(String));
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const wrong = await request(app).post(`${api}/login`).send({ email: 'ravi@test.com', password: 'Wrong1234' });
    const unknown = await request(app).post(`${api}/login`).send({ email: 'nobody@test.com', password: 'Wrong1234' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.message).toBe(unknown.body.message);
  });

  it('refuses a deactivated account', async () => {
    await User.updateOne({ email: 'ravi@test.com' }, { isActive: false });
    const res = await request(app).post(`${api}/login`).send({ email: 'ravi@test.com', password: 'Test1234' });
    expect(res.status).toBe(401);
  });
});

describe('GET /auth/me', () => {
  it('needs a token', async () => {
    const res = await request(app).get(`${api}/me`);
    expect(res.status).toBe(401);
  });

  it('rejects a garbage token', async () => {
    const res = await request(app).get(`${api}/me`).set('Authorization', 'Bearer not-a-token');
    expect(res.status).toBe(401);
  });

  it('rejects a token signed with another secret', async () => {
    const { user } = await createUser();
    const forged = jwt.sign({ sub: user._id.toString(), role: 'admin' }, 'some-other-secret');
    const res = await request(app).get(`${api}/me`).set('Authorization', `Bearer ${forged}`);
    expect(res.status).toBe(401);
  });

  it('rejects an expired token', async () => {
    const { user } = await createUser();
    const expired = jwt.sign(
      { sub: user._id.toString(), role: user.role, exp: Math.floor(Date.now() / 1000) - 60 },
      config.jwt.accessSecret
    );
    const res = await request(app).get(`${api}/me`).set('Authorization', `Bearer ${expired}`);
    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Token expired');
  });

  it('returns the user for a valid token', async () => {
    const who = await createUser();
    const res = await request(app).get(`${api}/me`).set(auth(who));
    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe(who.user.email);
  });

  it('stops working immediately when the account is deactivated', async () => {
    const who = await createUser();
    await request(app).get(`${api}/me`).set(auth(who)).expect(200);

    await User.updateOne({ _id: who.user._id }, { isActive: false });

    const res = await request(app).get(`${api}/me`).set(auth(who));
    expect(res.status).toBe(401);
  });
});

describe('refresh tokens', () => {
  it('needs a cookie', async () => {
    const res = await request(app).post(`${api}/refresh`);
    expect(res.status).toBe(401);
  });

  it('rotates the token, and reuse of an old one revokes everything', async () => {
    const reg = await request(app).post(`${api}/register`).send(creds);
    const first = cookieOf(reg);

    const refreshed = await request(app).post(`${api}/refresh`).set('Cookie', first);
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.data.accessToken).toEqual(expect.any(String));
    const second = cookieOf(refreshed);
    expect(second).not.toBe(first);

    // Someone replays the OLD cookie: refused, and the session is shut down
    const reuse = await request(app).post(`${api}/refresh`).set('Cookie', first);
    expect(reuse.status).toBe(401);

    // Even the newest cookie no longer works
    const after = await request(app).post(`${api}/refresh`).set('Cookie', second);
    expect(after.status).toBe(401);
  });

  it('logout makes the refresh cookie useless', async () => {
    const reg = await request(app).post(`${api}/register`).send(creds);
    const cookie = cookieOf(reg);

    const out = await request(app).post(`${api}/logout`).set('Cookie', cookie);
    expect(out.status).toBe(200);

    const res = await request(app).post(`${api}/refresh`).set('Cookie', cookie);
    expect(res.status).toBe(401);
  });
});