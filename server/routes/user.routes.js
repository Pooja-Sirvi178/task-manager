// server/routes/user.routes.js
const router = require('express').Router();
const ctrl = require('../controllers/user.controller');
const validate = require('../middleware/validate');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const { ROLES } = require('../config/roles');
const { updateRoleSchema } = require('../validations/user.validation');

// Every route in this file: logged in AND admin
router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/', ctrl.listUsers);
router.patch('/:id/role', validate(updateRoleSchema), ctrl.updateRole);

module.exports = router;