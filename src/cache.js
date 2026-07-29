const NodeCache = require('node-cache');

// Trending lists don't need to be refetched on every request; default to a
// 6 hour TTL so we don't hammer IMDb. Override with TRENDING_CACHE_TTL (seconds).
const ttlSeconds = parseInt(process.env.TRENDING_CACHE_TTL, 10) || 6 * 60 * 60;

const cache = new NodeCache({ stdTTL: ttlSeconds, checkperiod: 600, useClones: false });

module.exports = cache;
