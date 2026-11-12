// server/models/ActivityLog.js
const mongoose = require('mongoose');

const activityLogSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    action: {
      type: String,
      required: true,
      enum: [
        'user.registered', 'user.login', 'user.created', 'user.updated',
        'user.role_changed', 'user.deactivated', 'user.activated', 'user.deleted',
        'project.created', 'project.updated', 'project.deleted',
        'task.created', 'task.updated', 'task.assigned', 'task.status_changed', 'task.deleted',
        'comment.created',
      ],
    },
    entityType: { type: String, required: true, enum: ['User', 'Project', 'Task', 'Comment'] },
    entityId: { type: mongoose.Schema.Types.ObjectId, required: true },
    meta: { type: Object, default: {} }, // e.g. { from: 'todo', to: 'done' }
  },
  { timestamps: { createdAt: true, updatedAt: false } } // logs are never edited
);

activityLogSchema.index({ user: 1, createdAt: -1 });
activityLogSchema.index({ entityType: 1, entityId: 1 });

module.exports = mongoose.model('ActivityLog', activityLogSchema);