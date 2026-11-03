// server/services/activity.service.js
const ActivityLog = require('../models/ActivityLog');
const logger = require('../utils/logger');

// Logging must never break the real request, so errors are swallowed here
exports.record = async (user, action, entityType, entityId, meta = {}) => {
  try {
    await ActivityLog.create({ user, action, entityType, entityId, meta });
  } catch (err) {
    logger.error(`Activity log failed: ${err.message}`);
  }
};