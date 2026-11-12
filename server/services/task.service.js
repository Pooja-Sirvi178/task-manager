// server/services/task.service.js
const Task = require('../models/Task');
const Project = require('../models/Project');
const AppError = require('../utils/AppError');
const { escapeRegex } = require('../utils/regex');
const { buildMeta } = require('../utils/pagination');
const activity = require('./activity.service');
const statsCache = require('./statsCache'); // CACHE
const { isAdmin, canManageProject, isParticipant, idEquals } = require('./access');

const POPULATE = [
  { path: 'project', select: 'name' },
  { path: 'assignee', select: 'name email' },
];

const assertAssignable = (project, userId) => {
  if (userId && !isParticipant(project, userId)) {
    throw new AppError('Assignee must be the owner or a member of the project', 400);
  }
};

// Loads a task + its project and works out what this user may do with it.
// Not allowed to see it? Same 404 as "does not exist".
const getWithAccess = async (user, id) => {
  const task = await Task.findOne({ _id: id, deletedAt: null });
  if (!task) throw new AppError('Task not found', 404);

  const project = await Project.findOne({ _id: task.project, deletedAt: null });
  if (!project) throw new AppError('Task not found', 404);

  const manage = canManageProject(user, project);
  if (!manage && !idEquals(task.assignee, user._id)) throw new AppError('Task not found', 404);

  return { task, project, manage };
};

exports.create = async (user, data) => {
  const project = await Project.findOne({ _id: data.project, deletedAt: null });
  if (!project) throw new AppError('Project not found', 404);
  if (!canManageProject(user, project)) {
    throw new AppError('Only the project owner or an admin can create tasks', 403);
  }
  assertAssignable(project, data.assignee);

  const task = await Task.create(data);
  statsCache.invalidateProject(project._id); // CACHE
  await activity.record(user._id, 'task.created', 'Task', task._id, { title: task.title, project: project._id });
  if (task.assignee) {
    await activity.record(user._id, 'task.assigned', 'Task', task._id, { to: task.assignee });
  }
  return task.populate(POPULATE);
};

exports.list = async (user, q) => {
  const and = [{ deletedAt: null }];

  // Visibility: admin sees all. Others see tasks of projects they own + tasks assigned to them.
  if (!isAdmin(user)) {
    const ownedIds = await Project.distinct('_id', { owner: user._id, deletedAt: null });
    and.push({ $or: [{ project: { $in: ownedIds } }, { assignee: user._id }] });
  }

  // Filters from the query string (already validated)
  if (q.project) and.push({ project: q.project });
  if (q.assignee) and.push({ assignee: q.assignee });
  if (q.status) and.push({ status: q.status });
  if (q.priority) and.push({ priority: q.priority });
  if (q.search) and.push({ title: { $regex: escapeRegex(q.search), $options: 'i' } });
  if (q.dueAfter || q.dueBefore) {
    const range = {};
    if (q.dueAfter) range.$gte = q.dueAfter;
    if (q.dueBefore) range.$lte = q.dueBefore;
    and.push({ dueDate: range });
  }

  const filter = { $and: and };
  const sort = { [q.sortBy]: q.order === 'asc' ? 1 : -1, _id: 1 };

  const [items, total] = await Promise.all([
    Task.find(filter).sort(sort).skip((q.page - 1) * q.limit).limit(q.limit).populate(POPULATE),
    Task.countDocuments(filter),
  ]);
  return { items, pagination: buildMeta(q.page, q.limit, total) };
};

exports.getById = async (user, id) => {
  const { task } = await getWithAccess(user, id);
  return task.populate(POPULATE);
};

exports.update = async (user, id, changes) => {
  const { task, project, manage } = await getWithAccess(user, id);

  // Server-side rule: people who don't manage the project may change status only
  if (!manage && Object.keys(changes).some((field) => field !== 'status')) {
    throw new AppError('You can only update the status of your own tasks', 403);
  }
  if ('assignee' in changes) assertAssignable(project, changes.assignee);

  task.set(changes);
  const modified = task.modifiedPaths(); // only fields whose value really changed
  if (modified.length === 0) return task.populate(POPULATE);

  await task.save();
  statsCache.invalidateProject(task.project); // CACHE

  // Audit trail: one entry per kind of change
  if (modified.includes('status')) {
    await activity.record(user._id, 'task.status_changed', 'Task', task._id, { to: task.status });
  }
  if (modified.includes('assignee')) {
    await activity.record(user._id, 'task.assigned', 'Task', task._id, { to: task.assignee });
  }
  const others = modified.filter((f) => f !== 'status' && f !== 'assignee');
  if (others.length) {
    await activity.record(user._id, 'task.updated', 'Task', task._id, { fields: others });
  }
  return task.populate(POPULATE);
};

exports.remove = async (user, id) => {
  const { task, manage } = await getWithAccess(user, id);
  if (!manage) throw new AppError('Only the project owner or an admin can delete tasks', 403);

  task.deletedAt = new Date();
  await task.save();
  statsCache.invalidateProject(task.project); // CACHE
  await activity.record(user._id, 'task.deleted', 'Task', task._id, { title: task.title });
};