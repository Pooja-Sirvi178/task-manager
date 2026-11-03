// server/services/access.js
const { ROLES } = require('../config/roles');

// Works with ObjectIds, strings and populated documents
const idEquals = (a, b) => {
  if (!a || !b) return false;
  return (a._id ?? a).toString() === (b._id ?? b).toString();
};

const isAdmin = (user) => user.role === ROLES.ADMIN;

const canManageProject = (user, project) => isAdmin(user) || idEquals(project.owner, user._id);

const isParticipant = (project, userId) =>
  idEquals(project.owner, userId) || project.members.some((m) => idEquals(m, userId));

module.exports = { idEquals, isAdmin, canManageProject, isParticipant };