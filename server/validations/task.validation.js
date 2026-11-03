// server/validations/task.validation.js
const Joi = require('joi');
const { objectId, pagination, safeText } = require('./common');

const STATUSES = ['todo', 'in_progress', 'done'];
const PRIORITIES = ['low', 'medium', 'high'];

exports.createTaskSchema = Joi.object({
  title: safeText().min(2).max(150).required(),
  description: Joi.string().trim().max(2000).allow(''),
  project: objectId.required(),
  assignee: objectId.allow(null),
  status: Joi.string().valid(...STATUSES),
  priority: Joi.string().valid(...PRIORITIES),
  dueDate: Joi.date().iso().allow(null),
});

// "project" is not allowed here: a task cannot be moved to another project
exports.updateTaskSchema = Joi.object({
  title: safeText().min(2).max(150),
  description: Joi.string().trim().max(2000).allow(''),
  assignee: objectId.allow(null),
  status: Joi.string().valid(...STATUSES),
  priority: Joi.string().valid(...PRIORITIES),
  dueDate: Joi.date().iso().allow(null),
}).min(1);

exports.taskQuerySchema = Joi.object({
  ...pagination,
  project: objectId,
  assignee: objectId,
  status: Joi.string().valid(...STATUSES),
  priority: Joi.string().valid(...PRIORITIES),
  search: Joi.string().trim().max(100),
  dueAfter: Joi.date().iso(),
  dueBefore: Joi.date().iso(),
  sortBy: Joi.string().valid('createdAt', 'updatedAt', 'dueDate', 'title').default('createdAt'),
  order: Joi.string().valid('asc', 'desc').default('desc'),
});