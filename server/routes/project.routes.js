// server/routes/project.routes.js
const router = require('express').Router();
const ctrl = require('../controllers/project.controller');
const validate = require('../middleware/validate');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const { ROLES } = require('../config/roles');
const {
  createProjectSchema, updateProjectSchema, addMemberSchema, projectQuerySchema,
} = require('../validations/project.validation');

const canManage = authorize(ROLES.ADMIN, ROLES.MANAGER);

router.use(authenticate); // everything below needs a login

router.get('/', validate(projectQuerySchema, 'query'), ctrl.list);
router.post('/', canManage, validate(createProjectSchema), ctrl.create);

router.get('/:id', ctrl.getOne);
router.patch('/:id', canManage, validate(updateProjectSchema), ctrl.update);
router.delete('/:id', canManage, ctrl.remove);

router.post('/:id/members', canManage, validate(addMemberSchema), ctrl.addMember);
router.delete('/:id/members/:userId', canManage, ctrl.removeMember);

module.exports = router;