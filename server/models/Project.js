// server/models/Project.js
const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema(
  {
    name:        { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    owner:       { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    members:     [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    deletedAt:   { type: Date, default: null },
  },
  { timestamps: true }
);

// "Projects I own" and "projects I am a member of" (the two sides of the $or in project.service.js)
projectSchema.index({ owner: 1, deletedAt: 1, createdAt: -1, _id: 1 });
projectSchema.index({ members: 1, deletedAt: 1, createdAt: -1, _id: 1 });

module.exports = mongoose.model('Project', projectSchema);