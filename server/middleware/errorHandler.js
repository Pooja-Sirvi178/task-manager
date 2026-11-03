// server/middleware/errorHandler.js
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');
const config = require('../config/env');

// Convert known library errors into clean AppErrors
const normalize = (err) => {
  if (err instanceof AppError) return err;

  if (err.name === 'CastError') {
    return new AppError(`Invalid ${err.path}: ${err.value}`, 400);
  }
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'value';
    return new AppError(`${field} already exists`, 409);
  }
  if (err.name === 'ValidationError' && err.errors) {
    const details = Object.values(err.errors).map((e) => e.message);
    return new AppError('Validation failed', 400, details);
  }
  if (err.name === 'JsonWebTokenError') return new AppError('Invalid token', 401);
  if (err.name === 'TokenExpiredError') return new AppError('Token expired', 401);
  if (err.type === 'entity.parse.failed') return new AppError('Invalid JSON body', 400);
    // Errors from libraries that follow the http-errors convention (e.g. body too large -> 413)
  if (err.expose && err.statusCode >= 400 && err.statusCode < 500) {
    return new AppError(err.message, err.statusCode);
  }


  return err; // unknown error = real bug
};

// eslint-disable-next-line no-unused-vars
module.exports = (err, req, res, next) => {
  const error = normalize(err);
  const statusCode = error.statusCode || 500;

  // Log everything. Bugs (5xx) as errors, user mistakes (4xx) as warnings.
  const logMessage = `${req.method} ${req.originalUrl} -> ${statusCode} ${error.message}`;
  if (statusCode >= 500) logger.error(logMessage, { stack: err.stack });
  else logger.warn(logMessage);

  res.status(statusCode).json({
    success: false,
    // Never leak internal details of real bugs to the user
    message: error.isOperational ? error.message : 'Internal server error',
    ...(error.details && { errors: error.details }),
    ...(!config.isProd && { stack: err.stack }), // stack trace only in development
  });
};