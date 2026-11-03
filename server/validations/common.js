// server/validations/common.js
const Joi = require('joi');

exports.objectId = Joi.string().hex().length(24);

exports.pagination = {
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
};

// Rejects < and > so HTML/script tags cannot be stored in names and titles
exports.safeText = () => Joi.string().trim().pattern(/^[^<>]*$/, 'no HTML tags');