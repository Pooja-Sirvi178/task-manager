// server/validations/auth.validation.js
const Joi = require('joi');
const { safeText } = require('./common');

// bcrypt only uses the first 72 bytes, so we cap the length
const password = Joi.string()
  .min(8)
  .max(72)
  .pattern(/[A-Za-z]/, 'letter')
  .pattern(/\d/, 'number')
  .required()
  .messages({
    'string.pattern.name': 'Password must contain at least one {#name}',
  });

exports.registerSchema = Joi.object({
  name: safeText().min(2).max(50).required(),
  email: Joi.string().trim().lowercase().email().required(),
  password,
});

exports.loginSchema = Joi.object({
  email: Joi.string().trim().lowercase().email().required(),
  password: Joi.string().max(72).required(),
});

exports.passwordRule = password;