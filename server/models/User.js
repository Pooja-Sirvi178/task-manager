const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
    {
        name : {type: String, required: true, trim: true},
        email: {type: String, required: true, unique: true, lowercase: true},
        password: {type: String, required: true, select: false},
        role: {type: String, enum: ['admin', 'manager', 'member'], default: 'member'},
        isActive: {type: Boolean, default: true},
        deletedAt: {type: Date, default: null},
    },
    {timestamps: true}
);

module.exports = mongoose.model('User', useSchema);