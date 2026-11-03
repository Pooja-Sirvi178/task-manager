// server/utils/regex.js
// User text in a search must never be treated as a regex pattern
exports.escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');