// server/app.js
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression'); // NEW
const morgan = require('morgan');
const cookieParser = require('cookie-parser');

const config = require('./config/env');
const corsOptions = require('./config/cors');
const logger = require('./utils/logger');
const sanitize = require('./middleware/sanitize');
const noStore = require('./middleware/noStore');
const { globalLimiter } = require('./middleware/rateLimiters');
const { authLimiter } = require('./middleware/rateLimiters');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const { sendSuccess } = require('./utils/response');

const app = express();

app.disable('x-powered-by');

if (config.trustProxy > 0) app.set('trust proxy', config.trustProxy);

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
    },
  })
);
app.use(cors(corsOptions));
app.use(compression()); // NEW: smaller responses = faster pages

if (!config.isTest) {
  app.use(morgan('tiny', { stream: { write: (msg) => logger.http(msg.trim()) } }));
}

app.get('/api/v1/health', (req, res) =>
  sendSuccess(res, { uptime: process.uptime(), timestamp: new Date().toISOString() }, 'API is running')
);

app.use('/api', globalLimiter);

app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());
app.use(sanitize);

app.use('/api/v1/auth', authLimiter, noStore, require('./routes/auth.routes'));
app.use('/api/v1/users', require('./routes/user.routes'));
app.use('/api/v1/projects', require('./routes/project.routes'));
app.use('/api/v1/tasks', require('./routes/task.routes'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;