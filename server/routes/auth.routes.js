// server/routes/auth.routes.js
const router = require('express').Router();
const ctrl = require('../controllers/auth.controller');
const validate = require('../middleware/validate');
const authenticate = require('../middleware/authenticate');
const trustedOrigin = require('../middleware/trustedOrigin');
const { loginLimiter } = require('../middleware/rateLimiters');
const { registerSchema, loginSchema } = require('../validations/auth.validation');

router.post('/register', validate(registerSchema), ctrl.register);
router.post('/login', loginLimiter, validate(loginSchema), ctrl.login);
router.post('/refresh', trustedOrigin, ctrl.refresh); // uses the cookie
router.post('/logout', trustedOrigin, ctrl.logout);   // uses the cookie
router.get('/me', authenticate, ctrl.me);

module.exports = router;