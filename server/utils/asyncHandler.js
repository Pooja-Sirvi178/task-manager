// server/utils/asyncHandler.js
// Wraps async controllers so you never need try/catch in every function.
// Any error automatically goes to the global error handler.
module.exports = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);