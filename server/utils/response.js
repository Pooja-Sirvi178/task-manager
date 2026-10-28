// server/utils/response.js
// One standard response format for the entire API (Step 7).
exports.sendSuccess = (res, data = null, message = 'Success', statusCode = 200) => res.status(statusCode).json({success: true, message, data}); 