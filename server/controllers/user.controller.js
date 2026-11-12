// server/controllers/user.controller.js
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const userService = require('../services/user.service');

exports.listUsers = asyncHandler(async (req, res) => {
  // Pagination with safe limits (Step 7 and 9)
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
  sendSuccess(res, await userService.list({ page, limit }));
});

exports.updateRole = asyncHandler(async (req, res) => {
  const user = await userService.changeRole(req.user, req.params.id, req.body.role);
  sendSuccess(res, { user }, 'Role updated');
});

exports.directory = asyncHandler(async (req, res) => {
  const users = await userService.directory(req.validatedQuery);
  sendSuccess(res, { users });
});