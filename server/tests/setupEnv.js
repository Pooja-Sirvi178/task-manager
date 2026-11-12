// server/tests/setupEnv.js
// Runs before every test file (see "setupFiles" in package.json)
require('dotenv').config({ quiet: true });

process.env.NODE_ENV = 'test';
// Tests delete data, so they ALWAYS use their own database
process.env.MONGO_URI = process.env.MONGO_URI_TEST || 'mongodb://localhost:27017/task-manager-test';
process.env.JWT_ACCESS_SECRET ||= 'test-access-secret-0123456789abcdef';
process.env.JWT_REFRESH_SECRET ||= 'test-refresh-secret-0123456789abcdef';
process.env.CLIENT_URL ||= 'http://localhost:5173';