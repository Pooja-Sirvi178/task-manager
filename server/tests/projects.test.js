// server/tests/projects.test.js
const request = require('supertest');
const app = require('../app');
const Task = require('../models/Task');
const statsCache = require('../services/statsCache');
const db = require('./helpers/db');
const { createUser, auth } = require('./helpers/factory');

const api = '/api/v1';
let admin;
let manager;   // owns the projects in these tests
let stranger;  // another manager who is not involved
let member;
let outsider;  // a member who is not involved

beforeAll(async () => {
  await db.connect();
  await db.clear();
  admin = await createUser({ role: 'admin' });
  manager = await createUser({ role: 'manager' });
  stranger = await createUser({ role: 'manager' });
  member = await createUser({ role: 'member' });
  outsider = await createUser({ role: 'member' });
});
afterAll(() => db.disconnect());
beforeEach(async () => {
  await db.clear(['Project', 'Task', 'Comment', 'ActivityLog']);
  statsCache.clear();
});

const newProject = async (name = 'Website') => {
  const res = await request(app).post(`${api}/projects`).set(auth(manager)).send({ name });
  return res.body.data.project;
};
const addMember = (projectId, who) =>
  request(app)
    .post(`${api}/projects/${projectId}/members`)
    .set(auth(manager))
    .send({ userId: String(who.user._id) });

describe('POST /projects', () => {
  it('lets a manager create a project and become its owner', async () => {
    const res = await request(app).post(`${api}/projects`).set(auth(manager)).send({ name: 'Website' });
    expect(res.status).toBe(201);
    expect(res.body.data.project.owner._id).toBe(String(manager.user._id));
  });

  it('forbids members (403) and anonymous users (401)', async () => {
    expect((await request(app).post(`${api}/projects`).set(auth(member)).send({ name: 'Nope' })).status).toBe(403);
    expect((await request(app).post(`${api}/projects`).send({ name: 'Nope' })).status).toBe(401);
  });

  it('validates the name', async () => {
    const short = await request(app).post(`${api}/projects`).set(auth(manager)).send({ name: 'x' });
    expect(short.status).toBe(400);
    expect(short.body.errors.length).toBeGreaterThan(0);

    const html = await request(app).post(`${api}/projects`).set(auth(manager)).send({ name: '<b>Hack</b>' });
    expect(html.status).toBe(400);
  });

  it('rejects member ids that do not exist', async () => {
    const res = await request(app)
      .post(`${api}/projects`)
      .set(auth(manager))
      .send({ name: 'Website', members: ['507f1f77bcf86cd799439011'] });
    expect(res.status).toBe(400);
  });

  it('never lists the owner as a member', async () => {
    const res = await request(app)
      .post(`${api}/projects`)
      .set(auth(manager))
      .send({ name: 'Website', members: [String(manager.user._id), String(member.user._id)] });
    expect(res.status).toBe(201);
    expect(res.body.data.project.members).toHaveLength(1);
  });
});

describe('who can see a project', () => {
  it('shows it to the owner, added members and admins only', async () => {
    const project = await newProject();
    const idsFor = async (who) =>
      (await request(app).get(`${api}/projects`).set(auth(who))).body.data.items.map((p) => p._id);

    expect(await idsFor(member)).toEqual([]);
    await addMember(project._id, member);

    expect(await idsFor(member)).toEqual([project._id]);
    expect(await idsFor(manager)).toEqual([project._id]);
    expect(await idsFor(admin)).toEqual([project._id]);
    expect(await idsFor(stranger)).toEqual([]);
    expect(await idsFor(outsider)).toEqual([]);
  });

  it('hides it from uninvolved users with 404, not 403', async () => {
    const project = await newProject();
    for (const who of [stranger, outsider]) {
      const res = await request(app).get(`${api}/projects/${project._id}`).set(auth(who));
      expect(res.status).toBe(404);
    }
  });
});

describe('PATCH /projects/:id', () => {
  it('lets the owner and an admin rename it', async () => {
    const project = await newProject();
    const byOwner = await request(app).patch(`${api}/projects/${project._id}`).set(auth(manager)).send({ name: 'Renamed' });
    expect(byOwner.status).toBe(200);
    expect(byOwner.body.data.project.name).toBe('Renamed');

    const byAdmin = await request(app).patch(`${api}/projects/${project._id}`).set(auth(admin)).send({ name: 'By admin' });
    expect(byAdmin.status).toBe(200);
  });

  it('rejects an empty update', async () => {
    const project = await newProject();
    const res = await request(app).patch(`${api}/projects/${project._id}`).set(auth(manager)).send({});
    expect(res.status).toBe(400);
  });

  it('forbids members (403) and hides the project from other managers (404)', async () => {
    const project = await newProject();
    await addMember(project._id, member);
    expect((await request(app).patch(`${api}/projects/${project._id}`).set(auth(member)).send({ name: 'Hacked' })).status).toBe(403);
    expect((await request(app).patch(`${api}/projects/${project._id}`).set(auth(stranger)).send({ name: 'Hacked' })).status).toBe(404);
  });
});

describe('project members', () => {
  it('adds a member and refuses duplicates and the owner (409)', async () => {
    const project = await newProject();
    expect((await addMember(project._id, member)).status).toBe(200);
    expect((await addMember(project._id, member)).status).toBe(409);

    const owner = await request(app)
      .post(`${api}/projects/${project._id}/members`)
      .set(auth(manager))
      .send({ userId: String(manager.user._id) });
    expect(owner.status).toBe(409);
  });

  it('refuses a user that does not exist (400)', async () => {
    const project = await newProject();
    const res = await request(app)
      .post(`${api}/projects/${project._id}/members`)
      .set(auth(manager))
      .send({ userId: '507f1f77bcf86cd799439011' });
    expect(res.status).toBe(400);
  });

  it('does not let another manager change the members (404)', async () => {
    const project = await newProject();
    const res = await request(app)
      .post(`${api}/projects/${project._id}/members`)
      .set(auth(stranger))
      .send({ userId: String(member.user._id) });
    expect(res.status).toBe(404);
  });

  it('removes a member, and 404s when the user is not a member', async () => {
    const project = await newProject();
    await addMember(project._id, member);

    const ok = await request(app).delete(`${api}/projects/${project._id}/members/${member.user._id}`).set(auth(manager));
    expect(ok.status).toBe(200);

    const again = await request(app).delete(`${api}/projects/${project._id}/members/${member.user._id}`).set(auth(manager));
    expect(again.status).toBe(404);
  });
});

describe('DELETE /projects/:id', () => {
  it('soft-deletes the project and its tasks', async () => {
    const project = await newProject();
    await request(app).post(`${api}/tasks`).set(auth(manager)).send({ title: 'Design logo', project: project._id });

    const res = await request(app).delete(`${api}/projects/${project._id}`).set(auth(manager));
    expect(res.status).toBe(200);

    expect((await request(app).get(`${api}/projects/${project._id}`).set(auth(manager))).status).toBe(404);
    expect(await Task.countDocuments({ project: project._id, deletedAt: null })).toBe(0);
    expect(await Task.countDocuments({ project: project._id })).toBe(1); // still in the database
  });

  it('forbids members (403) and hides it from other managers (404)', async () => {
    const project = await newProject();
    await addMember(project._id, member);
    expect((await request(app).delete(`${api}/projects/${project._id}`).set(auth(member))).status).toBe(403);
    expect((await request(app).delete(`${api}/projects/${project._id}`).set(auth(stranger))).status).toBe(404);
  });
});

describe('listing, search and pagination', () => {
  it('paginates', async () => {
    await newProject('Alpha');
    await newProject('Beta');
    await newProject('Gamma');
    const res = await request(app).get(`${api}/projects`).query({ limit: 2, page: 2 }).set(auth(manager));
    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.pagination).toMatchObject({ page: 2, limit: 2, total: 3, pages: 2 });
  });

  it('searches case-insensitively and treats the text literally', async () => {
    await newProject('Website');
    await newProject('Web API');
    await newProject('Mobile');

    const found = await request(app).get(`${api}/projects`).query({ search: 'WEB' }).set(auth(manager));
    expect(found.body.data.items).toHaveLength(2);

    // ".*" would match everything if it were used as a regex
    const literal = await request(app).get(`${api}/projects`).query({ search: '.*' }).set(auth(manager));
    expect(literal.body.data.items).toHaveLength(0);
  });

  it('only allows sorting by whitelisted fields', async () => {
    const res = await request(app).get(`${api}/projects`).query({ sortBy: 'owner' }).set(auth(manager));
    expect(res.status).toBe(400);
  });
});