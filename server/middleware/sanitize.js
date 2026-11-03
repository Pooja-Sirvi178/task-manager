// server/middleware/sanitize.js
const AppError = require('../utils/AppError');

const MAX_DEPTH = 10;

// Keys that MongoDB treats as operators ($gt, $where...), dotted paths, or prototype tricks
const isDangerousKey = (key) =>
  key.startsWith('$') || key.includes('.') ||
  key === '__proto__' || key === 'constructor' || key === 'prototype';

const clean = (value, depth = 0) => {
  if (depth > MAX_DEPTH) throw new AppError('Request body is nested too deeply', 400);

  if (Array.isArray(value)) return value.map((v) => clean(v, depth + 1));

  if (value && typeof value === 'object') {
    const out = {};
    for (const [key, val] of Object.entries(value)) {
      if (isDangerousKey(key)) continue; // drop it silently
      out[key] = clean(val, depth + 1);
    }
    return out;
  }
  return value;
};

// Express 5: req.query is read-only and re-parsed on each access, so only the body is
// cleaned here. Query strings are protected by the simple parser plus Joi validation.
module.exports = (req, res, next) => {
  if (req.body && typeof req.body === 'object') req.body = clean(req.body);
  next();
};

module.exports.clean = clean;