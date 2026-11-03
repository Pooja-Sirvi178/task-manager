// server/controllers/task.controller.js
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const service = require('../services/task.service');

exports.list = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.list(req.user, req.validatedQuery));
});

exports.create = asyncHandler(async (req, res) => {
  const task = await service.create(req.user, req.body);
  sendSuccess(res, { task }, 'Task created', 201);
});

exports.getOne = asyncHandler(async (req, res) => {
  sendSuccess(res, { task: await service.getById(req.user, req.params.id) });
});

exports.update = asyncHandler(async (req, res) => {
  const task = await service.update(req.user, req.params.id, req.body);
  sendSuccess(res, { task }, 'Task updated');
});

exports.remove = asyncHandler(async (req, res) => {
  await service.remove(req.user, req.params.id);
  sendSuccess(res, null, 'Task deleted');
});