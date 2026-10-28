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

// Indexes on fields we filter by most
taskSchema.index({ project: 1, status: 1 });
taskSchema.index({ assignee: 1, dueDate: 1 });

module.exports = mongoose.model('Task', taskSchema);