const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const config = require('../config/env');

//jwtid makes every token unique, even if issued in the same second
exports.signAccessToken = (user) => 
    jwt.sign({ sub: user._id.toString(), role: user.role }, config.jwt.accessSecret, {
        expiresIn: config.jwt.accessExpires,
        jwtid: crypto.randomUUID(),
});

exports.signRefreshToken = (user) => 
    jwt.sign({ sub: user._id.toString() }, config.jwt.refreshSecret, {
        expiresIn: config.jwt.refreshExpires,
        jwtid: crypto.randomUUID(),
});

exports.verifyAccessToken = (token) => jwt.verify(token, config.jwt.accessSecret);
exports.verifyRefreshToken = (token) => jwt.verify(token, config.jwt.refreshSecret);

// We store only a hash of the refresh token, like a password
exports.hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');


