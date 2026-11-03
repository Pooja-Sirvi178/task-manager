// server/middleware/noStore.js
// Auth responses contain tokens: never let browsers or proxies cache them
module.exports = (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
};