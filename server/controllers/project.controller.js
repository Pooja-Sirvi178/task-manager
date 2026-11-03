// server/controllers/project.controller.js
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const service = require('../services/project.service');

exports.list = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.list(req.user, req.validatedQuery));
});

exports.create = asyncHandler(async (req, res) => {
  const project = await service.create(req.user, req.body);
  sendSuccess(res, { project }, 'Project created', 201);
});

exports.getOne = asyncHandler(async (req, res) => {
  sendSuccess(res, await service.getById(req.user, req.params.id));
});

exports.update = asyncHandler(async (req, res) => {
  const project = await service.update(req.user, req.params.id, req.body);
  sendSuccess(res, { project }, 'Project updated');
});

exports.remove = asyncHandler(async (req, res) => {
  await service.remove(req.user, req.params.id);
  sendSuccess(res, null, 'Project deleted');
});

exports.addMember = asyncHandler(async (req, res) => {
  const project = await service.addMember(req.user, req.params.id, req.body.userId);
  sendSuccess(res, { project }, 'Member added');
});

exports.removeMember = asyncHandler(async (req, res) => {
  const project = await service.removeMember(req.user, req.params.id, req.params.userId);
  sendSuccess(res, { project }, 'Member removed');
});