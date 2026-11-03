// server/middleware/rateLimiters.js
const { rateLimit } = require('express-rate-limit');
const AppError = require('../utils/AppError');
const config = require('../config/env');

const make = (options) =>
  rateLimit({
    standardHeaders: 'draft-7', // sends RateLimit headers so clients know their budget
    legacyHeaders: false,
    skip: () => config.isTest,  // tests would otherwise hit the limits
    handler: (req, res, next) =>
      next(new AppError('Too many requests, please try again later', 429)),
    ...options,
  });

// Everything under /api: generous, stops floods
exports.globalLimiter = make({ windowMs: 15 * 60 * 1000, limit: 300 });

// All auth routes: stops account spam and token hammering
exports.authLimiter = make({ windowMs: 15 * 60 * 1000, limit: 30 });

// Login only: counts FAILED attempts (successful logins are not counted)
exports.loginLimiter = make({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
});