// server/tests/helpers/factory.js
const User = require('../../models/User');
const { signAccessToken } = require('../../utils/tokens');

let counter = 0;

// Creates a real user in the test database and a valid access token for it.
// Skipping the login request keeps tests fast.
exports.createUser = async (overrides = {}) => {
  counter += 1;
  const user = await User.create({
    name: `Test User ${counter}`,
    email: `user${counter}@test.com`,
    password: 'Test1234',
    role: 'member',
    ...overrides,
  });
  return { user, token: signAccessToken(user) };
};

// Usage: request(app).get('/api/v1/tasks').set(auth(someone))
exports.auth = (who) => ({ Authorization: `Bearer ${who.token}` });

// Returns "refreshToken=abc..." (only the name=value part) from a Set-Cookie header
exports.cookieOf = (res) => {
  const header = (res.headers['set-cookie'] || []).find((c) => c.startsWith('refreshToken='));
  return header ? header.split(';')[0] : null;
};