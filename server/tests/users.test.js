// server/tests/users.test.js
const request = require('supertest');
const app = require('../app');
const ActivityLog = require('../models/ActivityLog');
const db = require('./helpers/db');
const { createUser, auth } = require('./helpers/factory');

const api = '/api/v1';
let admin;
let manager;
let member;

beforeAll(async () => {
  await db.connect();
  await db.clear();
  admin = await createUser({ role: 'admin' });
  manager = await createUser({ role: 'manager' });
  member = await createUser({ role: 'member' });
});
afterAll(() => db.disconnect());
beforeEach(() => db.clear(['ActivityLog']));

describe('GET /users (admin only)', () => {
  it('lets an admin list users with pagination', async () => {
    const res = await request(app).get(`${api}/users`).query({ page: 1, limit: 2 }).set(auth(admin));
    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(2);
    expect(res.body.data.pagination.total).toBeGreaterThanOrEqual(3);
  });

  it('caps the page size at 100', async () => {
    const res = await request(app).get(`${api}/users`).query({ limit: 1000 }).set(auth(admin));
    expect(res.body.data.pagination.limit).toBe(100);
  });

  it('never exposes password data', async () => {
    const res = await request(app).get(`${api}/users`).set(auth(admin));
    const json = JSON.stringify(res.body);
    expect(json).not.toMatch(/password/i);
    expect(json).not.toMatch(/refreshTokenHash/);
  });

  it('forbids managers and members (403) and anonymous users (401)', async () => {
    expect((await request(app).get(`${api}/users`).set(auth(manager))).status).toBe(403);
    expect((await request(app).get(`${api}/users`).set(auth(member))).status).toBe(403);
    expect((await request(app).get(`${api}/users`)).status).toBe(401);
  });
});

describe('GET /users/directory', () => {
  it('lets a manager search users and returns only safe fields', async () => {
    await createUser({ name: 'Anita Rao' });
    const res = await request(app).get(`${api}/users/directory`).query({ search: 'anita' }).set(auth(manager));
    expect(res.status).toBe(200);
    expect(res.body.data.users).toHaveLength(1);
    expect(Object.keys(res.body.data.users[0]).sort()).toEqual(['_id', 'email', 'name', 'role']);
  });

  it('forbids members', async () => {
    const res = await request(app).get(`${api}/users/directory`).set(auth(member));
    expect(res.status).toBe(403);
  });
});

describe('PATCH /users/:id/role', () => {
  it('changes a role, and the old token gets the new role on the next request', async () => {
    const target = await createUser();
    const create = () => request(app).post(`${api}/projects`).set(auth(target)).send({ name: 'Mine' });

    expect((await create()).status).toBe(403); // member

    const res = await request(app)
      .patch(`${api}/users/${target.user._id}/role`)
      .set(auth(admin))
      .send({ role: 'manager' });
    expect(res.status).toBe(200);

    expect((await create()).status).toBe(201); // same token, now a manager

    const log = await ActivityLog.findOne({ action: 'user.role_changed' });
    expect(log.meta).toEqual({ from: 'member', to: 'manager' });
  });

  it('does not let an admin change their own role', async () => {
    const res = await request(app)
      .patch(`${api}/users/${admin.user._id}/role`)
      .set(auth(admin))
      .send({ role: 'member' });
    expect(res.status).toBe(400);
  });

  it('rejects an unknown role (400), a malformed id (400) and a missing user (404)', async () => {
    const target = await createUser();
    const url = `${api}/users/${target.user._id}/role`;
    expect((await request(app).patch(url).set(auth(admin)).send({ role: 'superuser' })).status).toBe(400);
    expect((await request(app).patch(`${api}/users/abc/role`).set(auth(admin)).send({ role: 'member' })).status).toBe(400);
    expect(
      (await request(app).patch(`${api}/users/507f1f77bcf86cd799439011/role`).set(auth(admin)).send({ role: 'member' })).status
    ).toBe(404);
  });

  it('forbids managers', async () => {
    const target = await createUser();
    const res = await request(app)
      .patch(`${api}/users/${target.user._id}/role`)
      .set(auth(manager))
      .send({ role: 'admin' });
    expect(res.status).toBe(403);
  });
});