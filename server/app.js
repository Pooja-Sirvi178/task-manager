const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');

const config = require('./config/env');
const logger = require('./utils/logger');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const {sendSuccess} = require('./utils/response');

const app = express();

//Security basics
app.use(helmet());
app.use(cors({ origin: config.clientUrl, credentials: true}));

//Body parsing with a size limit
app.use(express.json({ limit: '10kb'}));

//Request logging goes through our logger
if(!config.isTest) {
    app.use(morgan('tiny', {stream: {write: (msg) => logger.http(msg.trim())}}));
}

app.get('/api/v1/health', (req, res) => sendSuccess(res, {uptime: process.uptime(), timestamp: new Date().toISOString()}, 'API is running'));

// Feature routes will be mounted here in later phases:
// app.use('/api/v1/auth', require('./routes/auth.routes'));

// These two MUST be last
app.use(notFound);
app.use(errorHandler);

module.exports = app;