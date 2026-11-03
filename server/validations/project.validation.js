// server/validations/project.validation.js
const Joi = require('joi');
const { objectId, pagination, safeText } = require('./common');

exports.createProjectSchema = Joi.object({
  name: safeText().min(2).max(100).required(),
  description: Joi.string().trim().max(1000).allow(''),
  members: Joi.array().items(objectId).unique().max(50).default([]),
});

exports.updateProjectSchema = Joi.object({
  name: safeText().min(2).max(100),
  description: Joi.string().trim().max(1000).allow(''),
}).min(1); // at least one field must be sent

exports.addMemberSchema = Joi.object({
  userId: objectId.required(),
});

exports.projectQuerySchema = Joi.object({
  ...pagination,
  search: Joi.string().trim().max(100),
  sortBy: Joi.string().valid('createdAt', 'updatedAt', 'name').default('createdAt'),
  order: Joi.string().valid('asc', 'desc').default('desc'),
});