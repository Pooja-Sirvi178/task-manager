// server/tests/authorize.test.js
const authorize = require('../middleware/authorize');

describe('authorize middleware', () => {
  it('allows a listed role', () => {
    const next = jest.fn();
    authorize('admin')({ user: { role: 'admin' } }, {}, next);
    expect(next).toHaveBeenCalledWith(); // called with no error
  });

  it('blocks other roles with 403', () => {
    const next = jest.fn();
    authorize('admin')({ user: { role: 'member' } }, {}, next);
    expect(next.mock.calls[0][0].statusCode).toBe(403);
  });

  it('blocks when there is no user', () => {
    const next = jest.fn();
    authorize('admin')({}, {}, next);
    expect(next.mock.calls[0][0].statusCode).toBe(403);
  });
});