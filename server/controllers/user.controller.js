// server/controllers/user.controller.js
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const userService = require('../services/user.service');

exports.listUsers = asyncHandler(async (req, res) => {
  sendSuccess(res, await userService.list(req.validatedQuery));
});

exports.createUser = asyncHandler(async (req, res) => {
  const user = await userService.create(req.user, req.body);
  sendSuccess(res, { user }, 'Employee created', 201);
});

exports.updateUser = asyncHandler(async (req, res) => {
  const user = await userService.update(req.user, req.params.id, req.body);
  sendSuccess(res, { user }, 'Employee updated');
});

exports.updateRole = asyncHandler(async (req, res) => {
  const user = await userService.changeRole(req.user, req.params.id, req.body.role);
  sendSuccess(res, { user }, 'Role updated');
});

exports.updateStatus = asyncHandler(async (req, res) => {
  const user = await userService.setActive(req.user, req.params.id, req.body.isActive);
  sendSuccess(res, { user }, req.body.isActive ? 'Employee activated' : 'Employee deactivated');
});

exports.deleteUser = asyncHandler(async (req, res) => {
  const result = await userService.remove(req.user, req.params.id);
  sendSuccess(res, result, 'Employee deleted');
});

exports.directory = asyncHandler(async (req, res) => {
  const users = await userService.directory(req.validatedQuery);
  sendSuccess(res, { users });
});