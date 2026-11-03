// server/services/auth.service.js
const bcrypt = require('bcrypt');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const tokens = require('../utils/tokens');
const activity = require('./activity.service');

// A fake hash, created once, used when the email does not exist
let dummyHash;
const getDummyHash = async () => {
  if (!dummyHash) dummyHash = await bcrypt.hash('not-a-real-password', 12);
  return dummyHash;
};

// Create both tokens and save the refresh token hash (this rotates it)
const issueTokens = async (user) => {
  const accessToken = tokens.signAccessToken(user);
  const refreshToken = tokens.signRefreshToken(user);
  await User.updateOne({ _id: user._id }, { refreshTokenHash: tokens.hashToken(refreshToken) });
  return { user, accessToken, refreshToken };
};

exports.register = async ({ name, email, password }) => {
  // role is NOT taken from input: always the default 'member'
  // A duplicate email throws code 11000, which errorHandler turns into 409
  const user = await User.create({ name, email, password });
  await activity.record(user._id, 'user.registered', 'User', user._id);
  return issueTokens(user);
};

exports.login = async ({ email, password }) => {
  const user = await User.findOne({ email, deletedAt: null }).select('+password');

  // Always run exactly one bcrypt comparison, so response time does not reveal
  // whether the email exists
  const hash = user ? user.password : await getDummyHash();
  const passwordOk = await bcrypt.compare(password, hash);

  if (!user || !user.isActive || !passwordOk) {
    throw new AppError('Invalid email or password', 401); // same message for every case
  }

  await activity.record(user._id, 'user.login', 'User', user._id);
  return issueTokens(user);
};

exports.refresh = async (refreshToken) => {
  if (!refreshToken) throw new AppError('Refresh token missing', 401);

  const payload = tokens.verifyRefreshToken(refreshToken);
  const user = await User.findOne({
    _id: payload.sub, deletedAt: null, isActive: true,
  }).select('+refreshTokenHash');

  // If the token is not the latest one we issued, it was reused: revoke everything
  if (!user || user.refreshTokenHash !== tokens.hashToken(refreshToken)) {
    if (user) await User.updateOne({ _id: user._id }, { refreshTokenHash: null });
    throw new AppError('Invalid refresh token', 401);
  }
  return issueTokens(user);
};

exports.logout = async (refreshToken) => {
  if (!refreshToken) return;
  try {
    const payload = tokens.verifyRefreshToken(refreshToken);
    await User.updateOne({ _id: payload.sub }, { refreshTokenHash: null });
  } catch {
    // Invalid or expired token: nothing to revoke, logout still succeeds
  }
};