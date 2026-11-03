// server/app.js
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');

const config = require('./config/env');
const corsOptions = require('./config/cors');
const logger = require('./utils/logger');
const sanitize = require('./middleware/sanitize');
const noStore = require('./middleware/noStore');
const { globalLimiter, authLimiter } = require('./middleware/rateLimiters');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const { sendSuccess } = require('./utils/response');

const app = express();

app.disable('x-powered-by'); // don't advertise "Express"

// Behind a proxy (Render, Nginx...) every request looks like it comes from the proxy,
// so the rate limiter would treat all users as one person. This fixes that.
if (config.trustProxy > 0) app.set('trust proxy', config.trustProxy);

// An API serves JSON only, so the browser may load nothing from our responses
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
    },
  })
);
app.use(cors(corsOptions));

if (!config.isTest) {
  app.use(morgan('tiny', { stream: { write: (msg) => logger.http(msg.trim()) } }));
}

// Health check stays outside the rate limiter so monitoring tools are never blocked
app.get('/api/v1/health', (req, res) =>
  sendSuccess(res, { uptime: process.uptime(), timestamp: new Date().toISOString() }, 'API is running')
);

// Limit first, so abusive clients are stopped before we spend effort parsing their body
app.use('/api', globalLimiter);

app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());
app.use(sanitize);

// Feature routes
app.use('/api/v1/auth', authLimiter, noStore, require('./routes/auth.routes'));
app.use('/api/v1/users', require('./routes/user.routes'));
app.use('/api/v1/projects', require('./routes/project.routes'));
app.use('/api/v1/tasks', require('./routes/task.routes'));

// These two MUST be last
app.use(notFound);
app.use(errorHandler);

module.exports = app;