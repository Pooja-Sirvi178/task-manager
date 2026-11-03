const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { verifyAccessToken } = require('../utils/tokens');

// Question: WHO are you?
module.exports = asyncHandler(async (req, res, next) => {
    const header = req.headers.authorization || '';
    if(!header.startsWith('Bearer ')) throw new AppError('Authentication required', 401);

    const payload = verifyAccessToken(header.slice(7)); // errors handled globally (401)

    // Check the DB on every request: a deleted or deactivated user loses access immediately
    const user = await User.findOne({_id: payload.sub, deletedAt: null, isActive: true});
    if(!user) throw new AppError('Account not found or disabled', 401);

    req.user = user;
    next();
});