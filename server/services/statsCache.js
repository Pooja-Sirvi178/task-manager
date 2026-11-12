// server/services/statsCache.js
// Cache for the task counts shown on a project page.
// Key = project + "scope": managers see counts for all tasks ('all'), members only their own (user id).
const TTLCache = require('../utils/cache');

const cache = new TTLCache({ ttlMs: 30 * 1000, maxEntries: 1000 });
const keyOf = (projectId, scope) => `stats:${projectId}:${scope}`;

exports.wrap = (projectId, scope, compute) => cache.wrap(keyOf(projectId, scope), compute);

// Call this whenever a task or a project member changes. The 30 s TTL is only a safety net.
exports.invalidateProject = (projectId) => cache.deleteByPrefix(`stats:${projectId}:`);

exports.clear = () => cache.clear();