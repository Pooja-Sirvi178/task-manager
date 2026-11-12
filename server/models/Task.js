// server/models/Task.js
const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema(
  {
    title:       { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    project:     { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    assignee:    { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    status:      { type: String, enum: ['todo', 'in_progress', 'done'], default: 'todo' },
    priority:    { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    dueDate:     Date,
    deletedAt:   { type: Date, default: null },
  },
  { timestamps: true }
);

// Equality fields first, then the sort fields. Matches the sort used by task.service.js:
// { [sortBy]: direction, _id: 1 }. "Tasks of a project" and "tasks assigned to a user"
// are our two main list queries.
taskSchema.index({ project: 1, deletedAt: 1, createdAt: -1, _id: 1 });
taskSchema.index({ assignee: 1, deletedAt: 1, createdAt: -1, _id: 1 });

module.exports = mongoose.model('Task', taskSchema);