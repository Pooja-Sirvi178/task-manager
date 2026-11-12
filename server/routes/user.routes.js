// server/routes/user.routes.js
const router = require('express').Router();
const ctrl = require('../controllers/user.controller');
const validate = require('../middleware/validate');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const { ROLES } = require('../config/roles');
const { updateRoleSchema, directoryQuerySchema } = require('../validations/user.validation');

router.use(authenticate);

// Admin and manager: small searchable list for picking project members
router.get('/directory', authorize(ROLES.ADMIN, ROLES.MANAGER), validate(directoryQuerySchema, 'query'), ctrl.directory);

// Admin only
router.get('/', authorize(ROLES.ADMIN), ctrl.listUsers);
router.patch('/:id/role', authorize(ROLES.ADMIN), validate(updateRoleSchema), ctrl.updateRole);

module.exports = router;