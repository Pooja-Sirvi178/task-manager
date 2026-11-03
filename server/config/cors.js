// server/config/cors.js
const config = require('./env');

module.exports = {
  origin(origin, callback) {
    // No Origin header = Postman, curl, server-to-server. CORS is a browser rule, so allow.
    if (!origin || config.clientOrigins.includes(origin)) return callback(null, true);
    return callback(null, false); // browser will block the response
  },
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 600, // browsers may cache the preflight answer for 10 minutes
};