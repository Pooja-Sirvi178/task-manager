// server/routes/task.routes.js
const router = require('express').Router();
const ctrl = require('../controllers/task.controller');
const validate = require('../middleware/validate');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const { ROLES } = require('../config/roles');
const {
  createTaskSchema, updateTaskSchema, taskQuerySchema,
} = require('../validations/task.validation');

const canManage = authorize(ROLES.ADMIN, ROLES.MANAGER);

router.use(authenticate);

router.get('/', validate(taskQuerySchema, 'query'), ctrl.list);
router.post('/', canManage, validate(createTaskSchema), ctrl.create);

router.get('/:id', ctrl.getOne);
// No role check here on purpose: members may update the status of their own tasks.
// The service decides exactly which fields each person may change.
router.patch('/:id', validate(updateTaskSchema), ctrl.update);
router.delete('/:id', canManage, ctrl.remove);

module.exports = router;