// server/controllers/auth.controller.js
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const config = require('../config/env');
const authService = require('../services/auth.service');

const COOKIE_NAME = 'refreshToken';

const cookieOptions = {
  httpOnly: true,                 // JavaScript cannot read it (protects against XSS theft)
  secure: config.isProd,          // HTTPS only in production
  sameSite: 'strict',             // not sent on cross-site requests (CSRF protection)
  path: '/api/v1/auth',           // only sent to auth routes
  maxAge: 7 * 24 * 60 * 60 * 1000, // keep in sync with JWT_REFRESH_EXPIRES
};

const sendAuth = (res, { user, accessToken, refreshToken }, message, status = 200) => {
  res.cookie(COOKIE_NAME, refreshToken, cookieOptions);
  return sendSuccess(res, { user, accessToken }, message, status);
};

exports.register = asyncHandler(async (req, res) => {
  sendAuth(res, await authService.register(req.body), 'Registered successfully', 201);
});

exports.login = asyncHandler(async (req, res) => {
  sendAuth(res, await authService.login(req.body), 'Logged in successfully');
});

exports.refresh = asyncHandler(async (req, res) => {
  sendAuth(res, await authService.refresh(req.cookies[COOKIE_NAME]), 'Token refreshed');
});

exports.logout = asyncHandler(async (req, res) => {
  await authService.logout(req.cookies[COOKIE_NAME]);
  res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: undefined });
  sendSuccess(res, null, 'Logged out');
});

exports.me = asyncHandler(async (req, res) => {
  sendSuccess(res, { user: req.user });
});