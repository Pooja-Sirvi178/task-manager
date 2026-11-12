// server/validations/user.validation.js
const Joi = require('joi');
const { ROLE_LIST } = require('../config/roles');
const { pagination, safeText } = require('./common');
const { passwordRule } = require('./auth.validation');

exports.updateRoleSchema = Joi.object({
  role: Joi.string().valid(...ROLE_LIST).required(),
});

exports.directoryQuerySchema = Joi.object({
  search: Joi.string().trim().max(100).allow(''),
});

exports.createUserSchema = Joi.object({
  name: safeText().min(2).max(50).required(),
  email: Joi.string().trim().lowercase().email().required(),
  password: passwordRule,
  role: Joi.string().valid(...ROLE_LIST).default('member'),
});

exports.updateUserSchema = Joi.object({
  name: safeText().min(2).max(50),
  email: Joi.string().trim().lowercase().email(),
}).min(1);

exports.updateStatusSchema = Joi.object({
  isActive: Joi.boolean().required(),
});

exports.listUsersQuerySchema = Joi.object({
  ...pagination,
  search: Joi.string().trim().max(100).allow(''),
  role: Joi.string().valid(...ROLE_LIST),
  status: Joi.string().valid('active', 'inactive'),
});