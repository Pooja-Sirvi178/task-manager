// server/middleware/trustedOrigin.js
const AppError = require('../utils/AppError');
const config = require('../config/env');

// Extra CSRF defense for endpoints that use the refresh cookie.
// Browsers always send an Origin header on POST. If it is present and not ours, refuse.
module.exports = (req, res, next) => {
  const { origin } = req.headers;
  if (origin && !config.clientOrigins.includes(origin)) {
    return next(new AppError('Origin not allowed', 403));
  }
  next();
};