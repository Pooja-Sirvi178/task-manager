// server/routes/user.routes.js
const router = require('express').Router();
const ctrl = require('../controllers/user.controller');
const validate = require('../middleware/validate');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const { ROLES } = require('../config/roles');
const {
  updateRoleSchema, directoryQuerySchema, createUserSchema,
  updateUserSchema, updateStatusSchema, listUsersQuerySchema,
} = require('../validations/user.validation');

router.use(authenticate);

// Admin and manager: small searchable list for picking project members
router.get('/directory', authorize(ROLES.ADMIN, ROLES.MANAGER), validate(directoryQuerySchema, 'query'), ctrl.directory);

// Everything below is admin only
router.use(authorize(ROLES.ADMIN));

router.get('/', validate(listUsersQuerySchema, 'query'), ctrl.listUsers);
router.post('/', validate(createUserSchema), ctrl.createUser);
router.patch('/:id', validate(updateUserSchema), ctrl.updateUser);
router.patch('/:id/role', validate(updateRoleSchema), ctrl.updateRole);
router.patch('/:id/status', validate(updateStatusSchema), ctrl.updateStatus);
router.delete('/:id', ctrl.deleteUser);

module.exports = router;