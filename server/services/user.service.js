// server/services/user.service.js
const User = require('../models/User');
const AppError = require('../utils/AppError');
const activity = require('./activity.service');
const { escapeRegex } = require('../utils/regex');

exports.list = async ({ page, limit }) => {
  const filter = { deletedAt: null };
  const [items, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    User.countDocuments(filter),
  ]);
  return { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
};

exports.changeRole = async (actor, targetId, role) => {
  // Prevent an admin from locking themselves out
  if (actor._id.toString() === targetId) {
    throw new AppError('You cannot change your own role', 400);
  }
  const user = await User.findOne({ _id: targetId, deletedAt: null });
  if (!user) throw new AppError('User not found', 404);

  const previous = user.role;
  user.role = role;
  await user.save();
  await activity.record(actor._id, 'user.role_changed', 'User', user._id, { from: previous, to: role });
  return user;
};

exports.directory = async ({ search }) => {
  const filter = { deletedAt: null, isActive: true };
  if (search) {
    const rx = { $regex: escapeRegex(search), $options: 'i' };
    filter.$or = [{ name: rx }, { email: rx }];
  }
  return User.find(filter).select('name email role').sort({ name: 1 }).limit(20);
};