const { addonBuilder } = require('stremio-addon-sdk');
const { fetchTrending } = require('./scraper');
const { fetchCinemetaMeta } = require('./cinemeta');
const cache = require('./cache');

const manifest = {
  id: 'community.pakflix.trending',
  version: '1.0.0',
  name: 'Pakflix',
  description: 'Trending Pakistani movies and TV shows, scraped live from IMDb.',
  logo: 'https://em-content.zobj.net/source/microsoft-teams/363/flag-pakistan_1f1f5-1f1f0.png',
  resources: ['catalog', 'meta'],
  types: ['movie', 'series'],
  idPrefixes: ['tt'],
  catalogs: [
    { type: 'movie', id: 'pk_trending_movies', name: 'Trending Pakistani Movies' },
    { type: 'series', id: 'pk_trending_series', name: 'Trending Pakistani Shows' }
  ],
  behaviorHints: { configurable: false }
};

// Maps our catalog ids to the scraper's notion of type, and doubles as a
// guard against handling requests for catalogs we didn't declare.
const CATALOG_TYPE = {
  pk_trending_movies: 'movie',
  pk_trending_series: 'series'
};

const builder = new addonBuilder(manifest);

async function getTrending(type) {
  const cacheKey = `trending:${type}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  try {
    const items = await fetchTrending(type, { count: 100 });
    cache.set(cacheKey, items);
    return items;
  } catch (err) {
    console.error(`[pakflix] scrape failed for type=${type}: ${err.message}`);
    // Serve stale data rather than an empty catalog if we have any.
    return cache.get(cacheKey) || [];
  }
}

function toCatalogPreview(item) {
  return {
    id: item.imdbId,
    type: item.type,
    name: item.name,
    poster: item.poster,
    releaseInfo: item.year,
    imdbRating: item.imdbRating != null ? String(item.imdbRating) : undefined
  };
}

builder.defineCatalogHandler(async ({ type, id, extra }) => {
  const resolvedType = CATALOG_TYPE[id];
  if (!resolvedType || resolvedType !== type) {
    return { metas: [] };
  }

  const items = await getTrending(resolvedType);
  const skip = parseInt(extra && extra.skip, 10) || 0;
  const metas = items.slice(skip, skip + 100).map(toCatalogPreview);

  return { metas };
});

builder.defineMetaHandler(async ({ type, id }) => {
  if (!/^tt\d+$/.test(id)) {
    return { meta: null };
  }

  const cacheKey = `meta:${type}:${id}`;
  const cached = cache.get(cacheKey);
  if (cached) return { meta: cached };

  try {
    const meta = await fetchCinemetaMeta(type, id);
    if (meta) cache.set(cacheKey, meta);
    return { meta: meta || null };
  } catch (err) {
    console.error(`[pakflix] meta lookup failed for ${id}: ${err.message}`);
    return { meta: null };
  }
});

module.exports = builder.getInterface();
