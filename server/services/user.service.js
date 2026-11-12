// server/services/user.service.js
const User = require('../models/User');
const Project = require('../models/Project');
const Task = require('../models/Task');
const AppError = require('../utils/AppError');
const { escapeRegex } = require('../utils/regex');
const { buildMeta } = require('../utils/pagination');
const activity = require('./activity.service');
const statsCache = require('./statsCache');

const findActive = async (id) => {
  const user = await User.findOne({ _id: id, deletedAt: null });
  if (!user) throw new AppError('User not found', 404);
  return user;
};

// Admins cannot lock themselves out, so there is always one admin left
const notSelf = (actor, id, message) => {
  if (actor._id.toString() === String(id)) throw new AppError(message, 400);
};

exports.list = async ({ page, limit, search, role, status }) => {
  const filter = { deletedAt: null };
  if (role) filter.role = role;
  if (status) filter.isActive = status === 'active';
  if (search) {
    const rx = { $regex: escapeRegex(search), $options: 'i' };
    filter.$or = [{ name: rx }, { email: rx }];
  }

  const [items, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1, _id: 1 }).skip((page - 1) * limit).limit(limit),
    User.countDocuments(filter),
  ]);
  return { items, pagination: buildMeta(page, limit, total) };
};

exports.create = async (actor, { name, email, password, role }) => {
  const user = await User.create({ name, email, password, role }); // duplicate email -> 409 (errorHandler)
  await activity.record(actor._id, 'user.created', 'User', user._id, { role });
  return user;
};

exports.update = async (actor, id, changes) => {
  const user = await findActive(id);
  user.set(changes);
  const fields = user.modifiedPaths();
  if (fields.length === 0) return user;

  await user.save(); // duplicate email -> 409
  await activity.record(actor._id, 'user.updated', 'User', user._id, { fields });
  return user;
};

exports.changeRole = async (actor, targetId, role) => {
  notSelf(actor, targetId, 'You cannot change your own role');
  const user = await findActive(targetId);

  const previous = user.role;
  user.role = role;
  await user.save();
  await activity.record(actor._id, 'user.role_changed', 'User', user._id, { from: previous, to: role });
  return user;
};

exports.setActive = async (actor, id, isActive) => {
  notSelf(actor, id, 'You cannot deactivate or activate your own account');
  const user = await findActive(id);
  if (user.isActive === isActive) return user;

  // Deactivating also revokes the refresh token, so no session survives
  await User.updateOne({ _id: user._id }, { isActive, ...(isActive ? {} : { refreshTokenHash: null }) });
  user.isActive = isActive;

  await activity.record(actor._id, isActive ? 'user.activated' : 'user.deactivated', 'User', user._id);
  return user;
};

exports.remove = async (actor, id) => {
  notSelf(actor, id, 'You cannot delete your own account');
  const user = await findActive(id);

  // Find the affected projects BEFORE changing anything (needed to clear the stats cache)
  const [memberOf, ownedIds, taskProjects] = await Promise.all([
    Project.distinct('_id', { members: user._id, deletedAt: null }),
    Project.distinct('_id', { owner: user._id, deletedAt: null }),
    Task.distinct('project', { assignee: user._id, deletedAt: null }),
  ]);

  // 1. Lock the account first: access ends immediately.
  //    The email is replaced so the address can be used again (the unique index would block it).
  await User.updateOne(
    { _id: user._id },
    { deletedAt: new Date(), isActive: false, refreshTokenHash: null, email: `${user._id}@deleted.invalid` }
  );

  // 2. Leave every project
  await Project.updateMany({ members: user._id }, { $pull: { members: user._id } });

  // 3. Their projects go to the admin who deleted them (and the admin stops being a "member" of them)
  await Project.updateMany(
    { owner: user._id, deletedAt: null },
    { $set: { owner: actor._id }, $pull: { members: actor._id } }
  );

  // 4. Their tasks become unassigned
  await Task.updateMany({ assignee: user._id, deletedAt: null }, { assignee: null });

  // Cached task counts of every touched project are now out of date
  new Set([...memberOf, ...ownedIds, ...taskProjects].map(String)).forEach((projectId) =>
    statsCache.invalidateProject(projectId)
  );

  await activity.record(actor._id, 'user.deleted', 'User', user._id, {
    name: user.name,
    projectsTransferred: ownedIds.length,
  });
  return { projectsTransferred: ownedIds.length };
};

// Small searchable list for picking project members (admin and manager)
exports.directory = async ({ search }) => {
  const filter = { deletedAt: null, isActive: true };
  if (search) {
    const rx = { $regex: escapeRegex(search), $options: 'i' };
    filter.$or = [{ name: rx }, { email: rx }];
  }
  return User.find(filter).select('name email role').sort({ name: 1 }).limit(20);
};