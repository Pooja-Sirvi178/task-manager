// server/tests/employees.test.js
const request = require('supertest');
const app = require('../app');
const User = require('../models/User');
const Project = require('../models/Project');
const Task = require('../models/Task');
const ActivityLog = require('../models/ActivityLog');
const statsCache = require('../services/statsCache');
const db = require('./helpers/db');
const { createUser, auth, cookieOf } = require('./helpers/factory');

const api = '/api/v1';
let admin;
let manager;
let member;
let counter = 0;

beforeAll(async () => {
  await db.connect();
  await db.clear();
  admin = await createUser({ role: 'admin' });
  manager = await createUser({ role: 'manager' });
  member = await createUser({ role: 'member' });
});
afterAll(() => db.disconnect());
beforeEach(async () => {
  await db.clear(['Project', 'Task', 'ActivityLog']);
  statsCache.clear();
});

// A new, valid employee body with a unique email each time
const fresh = (overrides = {}) => {
  counter += 1;
  return { name: 'Anita Rao', email: `emp${counter}@company.com`, password: 'Welcome123', role: 'manager', ...overrides };
};
const create = (body = fresh(), who = admin) => request(app).post(`${api}/users`).set(auth(who)).send(body);
const login = (email, password) => request(app).post(`${api}/auth/login`).send({ email, password });
const mkProject = async (owner, name = 'Website') =>
  (await request(app).post(`${api}/projects`).set(auth(owner)).send({ name })).body.data.project;

describe('POST /users', () => {
  it('lets an admin add an employee who can then log in', async () => {
    const body = fresh();
    const res = await create(body);
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('manager');
    expect(res.body.data.user.password).toBeUndefined();

    expect((await login(body.email, body.password)).status).toBe(200);

    const log = await ActivityLog.findOne({ action: 'user.created' });
    expect(String(log.entityId)).toBe(res.body.data.user._id);
  });

  it('defaults to the member role', async () => {
    const res = await create(fresh({ role: undefined }));
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('member');
  });

  it('rejects a duplicate email, even with different letter case', async () => {
    const body = fresh();
    await create(body);
    const res = await create({ ...body, email: body.email.toUpperCase() });
    expect(res.status).toBe(409);
  });

  it('validates the input', async () => {
    expect((await create(fresh({ password: 'abc' }))).status).toBe(400);
    expect((await create(fresh({ name: '<b>x</b>' }))).status).toBe(400);
    expect((await create(fresh({ role: 'superuser' }))).status).toBe(400);
  });

  it('forbids managers (403), members (403) and anonymous users (401)', async () => {
    expect((await create(fresh(), manager)).status).toBe(403);
    expect((await create(fresh(), member)).status).toBe(403);
    expect((await request(app).post(`${api}/users`).send(fresh())).status).toBe(401);
  });
});

describe('GET /users filters', () => {
  it('searches, and filters by role and status', async () => {
    await createUser({ name: 'Zelda Search', role: 'manager' });
    await createUser({ name: 'Other Person', isActive: false });
    const get = (query) => request(app).get(`${api}/users`).query(query).set(auth(admin));

    expect((await get({ search: 'zelda' })).body.data.items).toHaveLength(1);
    expect((await get({ search: 'zelda', role: 'manager' })).body.data.items).toHaveLength(1);
    expect((await get({ search: 'zelda', role: 'member' })).body.data.items).toHaveLength(0);
    expect((await get({ search: 'other person', status: 'inactive' })).body.data.items).toHaveLength(1);
    expect((await get({ search: 'other person', status: 'active' })).body.data.items).toHaveLength(0);
    expect((await get({ status: 'banana' })).status).toBe(400);
  });
});

describe('PATCH /users/:id', () => {
  it('updates name and email', async () => {
    const target = await createUser();
    const res = await request(app)
      .patch(`${api}/users/${target.user._id}`)
      .set(auth(admin))
      .send({ name: 'New Name', email: 'new.name@company.com' });
    expect(res.status).toBe(200);
    expect(res.body.data.user.name).toBe('New Name');
    expect(res.body.data.user.email).toBe('new.name@company.com');
  });

  it('refuses an email that is already taken (409)', async () => {
    const target = await createUser();
    const res = await request(app)
      .patch(`${api}/users/${target.user._id}`)
      .set(auth(admin))
      .send({ email: member.user.email });
    expect(res.status).toBe(409);
  });

  it('rejects an empty update, HTML in the name, and unknown users', async () => {
    const target = await createUser();
    const patch = (id, body) => request(app).patch(`${api}/users/${id}`).set(auth(admin)).send(body);
    expect((await patch(target.user._id, {})).status).toBe(400);
    expect((await patch(target.user._id, { name: '<script>x</script>' })).status).toBe(400);
    expect((await patch('507f1f77bcf86cd799439011', { name: 'Ghost User' })).status).toBe(404);
  });

  it('forbids managers', async () => {
    const target = await createUser();
    const res = await request(app).patch(`${api}/users/${target.user._id}`).set(auth(manager)).send({ name: 'Hacked' });
    expect(res.status).toBe(403);
  });
});

describe('PATCH /users/:id/status', () => {
  it('deactivating ends access at once and revokes sessions; reactivating restores access', async () => {
    const who = await createUser({ email: 'status.test@company.com' }); // password: Test1234
    const first = await login(who.user.email, 'Test1234');
    expect(cookieOf(first)).toMatch(/^refreshToken=/);
    await request(app).get(`${api}/auth/me`).set(auth(who)).expect(200);

    const off = await request(app).patch(`${api}/users/${who.user._id}/status`).set(auth(admin)).send({ isActive: false });
    expect(off.status).toBe(200);
    expect(off.body.data.user.isActive).toBe(false);

    expect((await request(app).get(`${api}/auth/me`).set(auth(who))).status).toBe(401);
    expect((await login(who.user.email, 'Test1234')).status).toBe(401);
    const saved = await User.findById(who.user._id).select('+refreshTokenHash');
    expect(saved.refreshTokenHash).toBeNull();

    const on = await request(app).patch(`${api}/users/${who.user._id}/status`).set(auth(admin)).send({ isActive: true });
    expect(on.status).toBe(200);
    expect((await login(who.user.email, 'Test1234')).status).toBe(200);

    const actions = (await ActivityLog.find({ entityId: who.user._id })).map((l) => l.action);
    expect(actions).toEqual(expect.arrayContaining(['user.deactivated', 'user.activated']));
  });

  it('does not let an admin deactivate themselves, and validates the body', async () => {
    const self = await request(app).patch(`${api}/users/${admin.user._id}/status`).set(auth(admin)).send({ isActive: false });
    expect(self.status).toBe(400);

    const bad = await request(app).patch(`${api}/users/${member.user._id}/status`).set(auth(admin)).send({});
    expect(bad.status).toBe(400);
  });
});

describe('DELETE /users/:id', () => {
  it('ends access, hides the user and frees the email address', async () => {
    const who = await createUser({ email: 'leaver@company.com' });
    const res = await request(app).delete(`${api}/users/${who.user._id}`).set(auth(admin));
    expect(res.status).toBe(200);
    expect(res.body.data.projectsTransferred).toBe(0);

    expect((await request(app).get(`${api}/auth/me`).set(auth(who))).status).toBe(401);
    expect((await login('leaver@company.com', 'Test1234')).status).toBe(401);

    const list = await request(app).get(`${api}/users`).query({ search: 'leaver' }).set(auth(admin));
    expect(list.body.data.items).toHaveLength(0);

    // The same address can be used again (rehire)
    expect((await create(fresh({ email: 'leaver@company.com' }))).status).toBe(201);

    const log = await ActivityLog.findOne({ action: 'user.deleted' });
    expect(log.meta).toMatchObject({ name: who.user.name, projectsTransferred: 0 });
  });

  it('removes the person from projects, unassigns tasks and hands their projects to the admin', async () => {
    const target = await createUser({ role: 'manager' });
    const boss = await createUser({ role: 'manager' });
    const owned = await mkProject(target, 'Targets project');
    const bosses = await mkProject(boss, 'Bosses project');

    await request(app)
      .post(`${api}/projects/${bosses._id}/members`)
      .set(auth(boss))
      .send({ userId: String(target.user._id) })
      .expect(200);
    const task = (
      await request(app)
        .post(`${api}/tasks`)
        .set(auth(boss))
        .send({ title: 'Review plan', project: bosses._id, assignee: String(target.user._id) })
    ).body.data.task;

    const res = await request(app).delete(`${api}/users/${target.user._id}`).set(auth(admin));
    expect(res.status).toBe(200);
    expect(res.body.data.projectsTransferred).toBe(1);

    expect(String((await Project.findById(owned._id)).owner)).toBe(String(admin.user._id));
    expect((await Project.findById(bosses._id)).members.map(String)).not.toContain(String(target.user._id));
    expect((await Task.findById(task._id)).assignee).toBeNull();
  });

  it('does not let an admin delete themselves', async () => {
    const res = await request(app).delete(`${api}/users/${admin.user._id}`).set(auth(admin));
    expect(res.status).toBe(400);
  });

  it('answers 404 for unknown or already deleted users and 400 for a malformed id', async () => {
    const who = await createUser();
    await request(app).delete(`${api}/users/${who.user._id}`).set(auth(admin)).expect(200);
    expect((await request(app).delete(`${api}/users/${who.user._id}`).set(auth(admin))).status).toBe(404);
    expect((await request(app).delete(`${api}/users/507f1f77bcf86cd799439011`).set(auth(admin))).status).toBe(404);
    expect((await request(app).delete(`${api}/users/abc`).set(auth(admin))).status).toBe(400);
  });

  it('forbids managers and members', async () => {
    const who = await createUser();
    expect((await request(app).delete(`${api}/users/${who.user._id}`).set(auth(manager))).status).toBe(403);
    expect((await request(app).delete(`${api}/users/${who.user._id}`).set(auth(member))).status).toBe(403);
  });
});