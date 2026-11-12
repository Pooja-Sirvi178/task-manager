// server/tests/tasks.test.js
const request = require('supertest');
const app = require('../app');
const Task = require('../models/Task');
const ActivityLog = require('../models/ActivityLog');
const statsCache = require('../services/statsCache');
const db = require('./helpers/db');
const { createUser, auth } = require('./helpers/factory');

const api = '/api/v1';
let admin;
let manager;
let stranger;
let member;
let outsider;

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

const newProject = async () => {
  const res = await request(app).post(`${api}/projects`).set(auth(manager)).send({ name: 'Website' });
  return res.body.data.project;
};
const addMember = (projectId, who) =>
  request(app)
    .post(`${api}/projects/${projectId}/members`)
    .set(auth(manager))
    .send({ userId: String(who.user._id) });
// A project that already has `member` in it
const setup = async () => {
  const project = await newProject();
  await addMember(project._id, member);
  return project;
};
// Returns the raw response, so tests can check status codes too
const newTask = (project, fields = {}) =>
  request(app)
    .post(`${api}/tasks`)
    .set(auth(manager))
    .send({ title: 'Design logo', project: project._id, ...fields });
const titlesOf = (res) => res.body.data.items.map((t) => t.title);

describe('POST /tasks', () => {
  it('creates a task assigned to a member and writes the audit trail', async () => {
    const project = await setup();
    const res = await newTask(project, { assignee: String(member.user._id), priority: 'high' });
    expect(res.status).toBe(201);
    expect(res.body.data.task.assignee.name).toBe(member.user.name);
    expect(res.body.data.task.priority).toBe('high');

    const actions = (await ActivityLog.find({ entityType: 'Task' })).map((l) => l.action);
    expect(actions).toEqual(expect.arrayContaining(['task.created', 'task.assigned']));
  });

  it('forbids members (403)', async () => {
    const project = await setup();
    const res = await request(app)
      .post(`${api}/tasks`)
      .set(auth(member))
      .send({ title: 'Sneaky task', project: project._id });
    expect(res.status).toBe(403);
  });

  it('forbids a manager who does not own the project (403)', async () => {
    const project = await setup();
    const res = await request(app)
      .post(`${api}/tasks`)
      .set(auth(stranger))
      .send({ title: 'Sneaky task', project: project._id });
    expect(res.status).toBe(403);
  });

  it('only accepts assignees who are part of the project (400)', async () => {
    const project = await setup();
    const res = await newTask(project, { assignee: String(outsider.user._id) });
    expect(res.status).toBe(400);
  });

  it('returns 404 for a project that does not exist', async () => {
    const res = await request(app)
      .post(`${api}/tasks`)
      .set(auth(manager))
      .send({ title: 'Orphan task', project: '507f1f77bcf86cd799439011' });
    expect(res.status).toBe(404);
  });

  it('validates the input', async () => {
    const project = await setup();
    expect((await newTask(project, { dueDate: 'tomorrow' })).status).toBe(400);
    expect((await newTask(project, { title: '<script>x</script>' })).status).toBe(400);
    expect((await newTask(project, { priority: 'urgent' })).status).toBe(400);
  });
});

describe('who sees which tasks', () => {
  it('shows members only their own tasks', async () => {
    const project = await setup();
    await newTask(project, { title: 'Mine', assignee: String(member.user._id) });
    await newTask(project, { title: 'Not mine' });

    expect(titlesOf(await request(app).get(`${api}/tasks`).set(auth(member)))).toEqual(['Mine']);
    expect(titlesOf(await request(app).get(`${api}/tasks`).set(auth(manager))).sort()).toEqual(['Mine', 'Not mine']);
    expect(titlesOf(await request(app).get(`${api}/tasks`).set(auth(admin))).sort()).toEqual(['Mine', 'Not mine']);
    expect(titlesOf(await request(app).get(`${api}/tasks`).set(auth(outsider)))).toEqual([]);
    expect(titlesOf(await request(app).get(`${api}/tasks`).set(auth(stranger)))).toEqual([]);
  });

  it('answers 404 for tasks the person may not see', async () => {
    const project = await setup();
    const task = (await newTask(project)).body.data.task; // not assigned to the member

    expect((await request(app).get(`${api}/tasks/${task._id}`).set(auth(member))).status).toBe(404);
    expect((await request(app).get(`${api}/tasks/${task._id}`).set(auth(outsider))).status).toBe(404);
    expect((await request(app).get(`${api}/tasks/${task._id}`).set(auth(manager))).status).toBe(200);
  });
});

describe('PATCH /tasks/:id', () => {
  it('lets a member change the status of their own task and logs it', async () => {
    const project = await setup();
    const task = (await newTask(project, { assignee: String(member.user._id) })).body.data.task;

    const res = await request(app).patch(`${api}/tasks/${task._id}`).set(auth(member)).send({ status: 'done' });
    expect(res.status).toBe(200);
    expect(res.body.data.task.status).toBe('done');

    const log = await ActivityLog.findOne({ action: 'task.status_changed' });
    expect(log.meta).toEqual({ to: 'done' });
    expect(String(log.user)).toBe(String(member.user._id));
  });

  it('does not let a member change anything except status (403)', async () => {
    const project = await setup();
    const task = (await newTask(project, { assignee: String(member.user._id) })).body.data.task;

    const res = await request(app).patch(`${api}/tasks/${task._id}`).set(auth(member)).send({ title: 'New title' });
    expect(res.status).toBe(403);
  });

  it("hides other people's tasks from members (404)", async () => {
    const project = await setup();
    const task = (await newTask(project)).body.data.task;
    const res = await request(app).patch(`${api}/tasks/${task._id}`).set(auth(member)).send({ status: 'done' });
    expect(res.status).toBe(404);
  });

  it('lets the owner edit everything, including unassigning', async () => {
    const project = await setup();
    const task = (await newTask(project, { assignee: String(member.user._id) })).body.data.task;

    const res = await request(app)
      .patch(`${api}/tasks/${task._id}`)
      .set(auth(manager))
      .send({ title: 'Better title', assignee: null });
    expect(res.status).toBe(200);
    expect(res.body.data.task.title).toBe('Better title');
    expect(res.body.data.task.assignee).toBeNull();
  });

  it('refuses to assign someone outside the project (400)', async () => {
    const project = await setup();
    const task = (await newTask(project)).body.data.task;
    const res = await request(app)
      .patch(`${api}/tasks/${task._id}`)
      .set(auth(manager))
      .send({ assignee: String(outsider.user._id) });
    expect(res.status).toBe(400);
  });

  it('rejects an empty update (400)', async () => {
    const project = await setup();
    const task = (await newTask(project)).body.data.task;
    const res = await request(app).patch(`${api}/tasks/${task._id}`).set(auth(manager)).send({});
    expect(res.status).toBe(400);
  });
});

describe('DELETE /tasks/:id', () => {
  it('forbids members, lets the owner delete, then the task is gone', async () => {
    const project = await setup();
    const task = (await newTask(project, { assignee: String(member.user._id) })).body.data.task;

    expect((await request(app).delete(`${api}/tasks/${task._id}`).set(auth(member))).status).toBe(403);
    expect((await request(app).delete(`${api}/tasks/${task._id}`).set(auth(manager))).status).toBe(200);
    expect((await request(app).get(`${api}/tasks/${task._id}`).set(auth(manager))).status).toBe(404);
  });
});

describe('filtering, sorting and pagination', () => {
  it('filters by status and priority', async () => {
    const project = await setup();
    await newTask(project, { title: 'Task A', status: 'todo', priority: 'high' });
    await newTask(project, { title: 'Task B', status: 'done', priority: 'high' });
    await newTask(project, { title: 'Task C', status: 'done', priority: 'low' });

    const res = await request(app)
      .get(`${api}/tasks`)
      .query({ status: 'done', priority: 'high' })
      .set(auth(manager));
    expect(titlesOf(res)).toEqual(['Task B']);
  });

  it('filters by assignee and project', async () => {
    const project = await setup();
    await newTask(project, { title: 'Task A', assignee: String(member.user._id) });
    await newTask(project, { title: 'Task B' });

    const byAssignee = await request(app).get(`${api}/tasks`).query({ assignee: String(member.user._id) }).set(auth(manager));
    expect(titlesOf(byAssignee)).toEqual(['Task A']);

    const byProject = await request(app).get(`${api}/tasks`).query({ project: project._id }).set(auth(manager));
    expect(byProject.body.data.items).toHaveLength(2);
  });

  it('searches titles case-insensitively and literally', async () => {
    const project = await setup();
    await newTask(project, { title: 'Design logo' });
    await newTask(project, { title: 'Write copy' });

    const found = await request(app).get(`${api}/tasks`).query({ search: 'DESIGN' }).set(auth(manager));
    expect(titlesOf(found)).toEqual(['Design logo']);

    const literal = await request(app).get(`${api}/tasks`).query({ search: '.*' }).set(auth(manager));
    expect(literal.body.data.items).toHaveLength(0);
  });

  it('filters by due date range', async () => {
    const project = await setup();
    await newTask(project, { title: 'Task early', dueDate: '2026-11-10' });
    await newTask(project, { title: 'Task late', dueDate: '2026-11-20' });
    await newTask(project, { title: 'Task none' });

    const res = await request(app).get(`${api}/tasks`).query({ dueAfter: '2026-11-15' }).set(auth(manager));
    expect(titlesOf(res)).toEqual(['Task late']);
  });

  it('sorts and paginates', async () => {
    const project = await setup();
    await newTask(project, { title: 'Task B' });
    await newTask(project, { title: 'Task A' });
    await newTask(project, { title: 'Task C' });

    const sorted = await request(app).get(`${api}/tasks`).query({ sortBy: 'title', order: 'asc' }).set(auth(manager));
    expect(titlesOf(sorted)).toEqual(['Task A', 'Task B', 'Task C']);

    const page2 = await request(app)
      .get(`${api}/tasks`)
      .query({ sortBy: 'title', order: 'asc', limit: 2, page: 2 })
      .set(auth(manager));
    expect(titlesOf(page2)).toEqual(['Task C']);
    expect(page2.body.data.pagination).toMatchObject({ page: 2, limit: 2, total: 3, pages: 2 });
  });

  it('only allows sorting by whitelisted fields', async () => {
    const res = await request(app).get(`${api}/tasks`).query({ sortBy: 'password' }).set(auth(manager));
    expect(res.status).toBe(400);
  });
});

describe('keeping data consistent', () => {
  it('unassigns a member from their tasks when they leave the project', async () => {
    const project = await setup();
    const task = (await newTask(project, { assignee: String(member.user._id) })).body.data.task;

    await request(app).delete(`${api}/projects/${project._id}/members/${member.user._id}`).set(auth(manager));

    expect((await Task.findById(task._id)).assignee).toBeNull();
    expect((await request(app).get(`${api}/projects/${project._id}`).set(auth(member))).status).toBe(404);
  });

  it('hides the tasks of a deleted project', async () => {
    const project = await setup();
    await newTask(project, { assignee: String(member.user._id) });
    await request(app).delete(`${api}/projects/${project._id}`).set(auth(manager));

    expect((await request(app).get(`${api}/tasks`).set(auth(manager))).body.data.items).toHaveLength(0);
    expect((await request(app).get(`${api}/tasks`).set(auth(member))).body.data.items).toHaveLength(0);
  });

  it('keeps the project stats correct: the cache is cleared on every change', async () => {
    const project = await setup();
    const task = (await newTask(project, { assignee: String(member.user._id) })).body.data.task;
    await newTask(project); // unassigned

    const stats = async (who) =>
      (await request(app).get(`${api}/projects/${project._id}`).set(auth(who))).body.data.taskStats;

    expect(await stats(manager)).toEqual({ todo: 2, in_progress: 0, done: 0 });
    expect(await stats(manager)).toEqual({ todo: 2, in_progress: 0, done: 0 }); // second call: from the cache
    expect(await stats(member)).toEqual({ todo: 1, in_progress: 0, done: 0 });  // members count only their own

    await request(app).patch(`${api}/tasks/${task._id}`).set(auth(member)).send({ status: 'done' });

    expect(await stats(manager)).toEqual({ todo: 1, in_progress: 0, done: 1 });
    expect(await stats(member)).toEqual({ todo: 0, in_progress: 0, done: 1 });

    await request(app).delete(`${api}/tasks/${task._id}`).set(auth(manager));
    expect(await stats(manager)).toEqual({ todo: 1, in_progress: 0, done: 0 });
  });
});