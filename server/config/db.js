// server/config/db.js
const mongoose = require('mongoose');
const config = require('./env');
const logger = require('../utils/logger');

const connectDB = async () => {
  // In production, indexes are built by "npm run db:sync-indexes" during deployment
  await mongoose.connect(config.mongoUri, { autoIndex: !config.isProd });
  logger.info(`MongoDB connected: ${mongoose.connection.host}`);
};

module.exports = connectDB;