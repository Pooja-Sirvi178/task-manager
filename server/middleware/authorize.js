const AppError = require('../utils/AppError');

// Question: ARE YOU ALLOWED? Usage: authorize('admin', 'manager')
module.exports = (...allowedRoles) => (req, res, next) => {
  if (!req.user || !allowedRoles.includes(req.user.role)) {
    return next(new AppError('You do not have permission to do this', 403));
  }
  next();
};