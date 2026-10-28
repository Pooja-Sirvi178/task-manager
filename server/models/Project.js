const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema(
    {
        name : {type: String, required: true, trim: true},
        description: {type: String, default: ''},
        owner: {type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true},
        members: [{type: mongoose.Schema.Types.ObjectId, ref: 'User'}],
        deletedAt: {type: Date, default: null},
    },
    {timestamps: true}
);

projectSchema.index({owner: 1});
projectSchema.index({members: 1});

module.exports = mongoose.model('Project', projectSchema);