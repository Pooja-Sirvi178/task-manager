// server/app.js
const fs = require('fs');
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const swaggerUi = require('swagger-ui-express');
const YAML = require('yaml');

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

// The built React app: present inside the Docker image, absent in local development
const publicDir = path.join(__dirname, 'public');
const serveClient = fs.existsSync(path.join(publicDir, 'index.html'));

app.disable('x-powered-by');
if (config.trustProxy > 0) app.set('trust proxy', config.trustProxy);

// API docs: on in development and tests, off in production unless ENABLE_DOCS=true.
// Mounted first, because this page needs a looser Content-Security-Policy than the API.
if (!config.isProd || config.enableDocs) {
  const spec = YAML.parse(fs.readFileSync(path.join(__dirname, 'docs', 'openapi.yaml'), 'utf8'));
  app.use(
    '/api/docs',
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"], // Swagger UI needs this, and only this page gets it
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          upgradeInsecureRequests: null,
        },
      },
    }),
    swaggerUi.serve,
    swaggerUi.setup(spec, { customSiteTitle: 'Task Manager API', swaggerOptions: { persistAuthorization: true } })
  );
}

// API answers are JSON, so the browser may load nothing from them.
// Pages (the React app) may load their own scripts, styles and images, and nothing else.
// (HTTPS is enforced by the host, so "upgrade-insecure-requests" is off: it breaks http://localhost tests.)
const apiHelmet = helmet({
  contentSecurityPolicy: {
    directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"], upgradeInsecureRequests: null },
  },
});
const pageHelmet = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"], // React inline style attributes
      imgSrc: ["'self'", 'data:'],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
      upgradeInsecureRequests: null,
    },
  },
});
app.use((req, res, next) => (req.path.startsWith('/api') ? apiHelmet : pageHelmet)(req, res, next));

app.use(cors(corsOptions));
app.use(compression());

// Static files of the React app. Vite adds a hash to files in /assets, so those can be cached for a year;
// everything else (index.html) must always be re-checked.
if (serveClient) {
  app.use(
    express.static(publicDir, {
      index: false,
      setHeaders: (res, filePath) => {
        const hashed = filePath.includes(`${path.sep}assets${path.sep}`);
        res.setHeader('Cache-Control', hashed ? 'public, max-age=31536000, immutable' : 'no-cache');
      },
    })
  );
}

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

// Any other GET that is not an API call gets the React app (client-side routing, e.g. /projects/123)
if (serveClient) {
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
    return res.sendFile(path.join(publicDir, 'index.html'), { headers: { 'Cache-Control': 'no-cache' } });
  });
}

// These two MUST be last
app.use(notFound);
app.use(errorHandler);

module.exports = app;