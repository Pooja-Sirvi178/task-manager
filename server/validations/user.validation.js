const Joi = require('joi');
const {ROLE_LIST} = require('../config/roles');

exports.updateRoleSchema = Joi.object({
    role: Joi.string().valid(...ROLE_LIST).required()
});

exports.directoryQuerySchema = Joi.object({
  search: Joi.string().trim().max(100).allow(''),
});