// server/services/project.service.js
const Project = require('../models/Project');
const Task = require('../models/Task');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const { escapeRegex } = require('../utils/regex');
const { buildMeta } = require('../utils/pagination');
const activity = require('./activity.service');
const statsCache = require('./statsCache'); // CACHE
const { isAdmin, canManageProject, idEquals } = require('./access');

const POPULATE = [
  { path: 'owner', select: 'name email role' },
  { path: 'members', select: 'name email role' },
];

// Admin sees everything. Others see only projects they own or belong to.
const visibilityFilter = (user) =>
  isAdmin(user) ? {} : { $or: [{ owner: user._id }, { members: user._id }] };

// Every id must belong to a real, active user
const assertUsersExist = async (ids) => {
  const unique = [...new Set(ids.map(String))];
  if (unique.length === 0) return unique;
  const count = await User.countDocuments({ _id: { $in: unique }, deletedAt: null, isActive: true });
  if (count !== unique.length) {
    throw new AppError('One or more users do not exist or are inactive', 400);
  }
  return unique;
};

const findAccessible = async (user, id) => {
  const project = await Project.findOne({ _id: id, deletedAt: null, ...visibilityFilter(user) });
  if (!project) throw new AppError('Project not found', 404);
  return project;
};

const findManageable = async (user, id) => {
  const project = await findAccessible(user, id);
  if (!canManageProject(user, project)) {
    throw new AppError('Only the project owner or an admin can do this', 403);
  }
  return project;
};

exports.list = async (user, { page, limit, search, sortBy, order }) => {
  const filter = { deletedAt: null, ...visibilityFilter(user) };
  if (search) filter.name = { $regex: escapeRegex(search), $options: 'i' };

  const sort = { [sortBy]: order === 'asc' ? 1 : -1, _id: 1 }; // _id keeps paging stable

  const [items, total] = await Promise.all([
    Project.find(filter).sort(sort).skip((page - 1) * limit).limit(limit).populate(POPULATE),
    Project.countDocuments(filter),
  ]);
  return { items, pagination: buildMeta(page, limit, total) };
};

exports.create = async (user, { name, description, members = [] }) => {
  const ids = await assertUsersExist(members);
  const memberIds = ids.filter((id) => id !== user._id.toString()); // owner is not a "member"

  const project = await Project.create({ name, description, owner: user._id, members: memberIds });
  await activity.record(user._id, 'project.created', 'Project', project._id, { name });
  return project.populate(POPULATE);
};

exports.getById = async (user, id) => {
  const project = await findAccessible(user, id);
  const manage = canManageProject(user, project);

  // CACHE: task counts by status. People who don't manage the project only count their own tasks.
  // Cleared by every task or member change (see statsCache).
  const scope = manage ? 'all' : user._id.toString();
  const stats = await statsCache.wrap(project._id, scope, async () => {
    const match = { project: project._id, deletedAt: null };
    if (!manage) match.assignee = user._id;

    const rows = await Task.aggregate([
      { $match: match },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);
    const counts = { todo: 0, in_progress: 0, done: 0 };
    rows.forEach((r) => { counts[r._id] = r.count; });
    return counts;
  });

  await project.populate(POPULATE);
  return { project, taskStats: { ...stats } }; // a copy, so nobody can modify the cached object
};

exports.update = async (user, id, changes) => {
  const project = await findManageable(user, id);
  project.set(changes);
  await project.save();
  await activity.record(user._id, 'project.updated', 'Project', project._id, { fields: Object.keys(changes) });
  return project.populate(POPULATE);
};

exports.remove = async (user, id) => {
  const project = await findManageable(user, id);
  const now = new Date();
  project.deletedAt = now;
  await project.save();
  await Task.updateMany({ project: project._id, deletedAt: null }, { deletedAt: now }); // cascade
  statsCache.invalidateProject(project._id); // CACHE
  await activity.record(user._id, 'project.deleted', 'Project', project._id, { name: project.name });
};

exports.addMember = async (user, id, userId) => {
  const project = await findManageable(user, id);
  await assertUsersExist([userId]);

  if (idEquals(project.owner, userId) || project.members.some((m) => idEquals(m, userId))) {
    throw new AppError('User is already part of this project', 409);
  }
  project.members.push(userId);
  await project.save();
  await activity.record(user._id, 'project.updated', 'Project', project._id, { memberAdded: userId });
  return project.populate(POPULATE);
};

exports.removeMember = async (user, id, userId) => {
  const project = await findManageable(user, id);

  if (!project.members.some((m) => idEquals(m, userId))) {
    throw new AppError('User is not a member of this project', 404);
  }
  project.members.pull(userId);
  await project.save();

  // Accuracy: nobody should stay assigned to tasks in a project they left
  await Task.updateMany({ project: project._id, assignee: userId, deletedAt: null }, { assignee: null });
  statsCache.invalidateProject(project._id); // CACHE

  await activity.record(user._id, 'project.updated', 'Project', project._id, { memberRemoved: userId });
  return project.populate(POPULATE);
};