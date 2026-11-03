// server/tests/access.test.js
const mongoose = require('mongoose');
const { canManageProject, isParticipant } = require('../services/access');

const id = () => new mongoose.Types.ObjectId();

describe('access helpers', () => {
  const owner = { _id: id(), role: 'manager' };
  const admin = { _id: id(), role: 'admin' };
  const member = { _id: id(), role: 'member' };
  const stranger = { _id: id(), role: 'manager' };
  const project = { owner: owner._id, members: [member._id] };

  it('owner and admin can manage', () => {
    expect(canManageProject(owner, project)).toBe(true);
    expect(canManageProject(admin, project)).toBe(true);
  });

  it('member and stranger cannot manage', () => {
    expect(canManageProject(member, project)).toBe(false);
    expect(canManageProject(stranger, project)).toBe(false);
  });

  it('participants are owner + members only', () => {
    expect(isParticipant(project, owner._id)).toBe(true);
    expect(isParticipant(project, member._id)).toBe(true);
    expect(isParticipant(project, stranger._id)).toBe(false);
  });
});