const mongoose = require('mongoose');
const config = require('./env');
const logger = require('../utils/logger');

const connectDB = async() => {
    await mongoose.connect(config.mongoUri);
    logger.info(`MongoDB connected: ${mongoose.connection.host}`);
};

module.exports = connectDB;