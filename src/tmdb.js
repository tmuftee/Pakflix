const axios = require('axios');
const { recentCutoffDate } = require('./recency');

const TMDB_BASE = 'https://api.themoviedb.org/3';
const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/w500';

// Stremio catalog "type" -> TMDB "media type" path segment.
const TMDB_MEDIA_TYPE = {
  movie: 'movie',
  series: 'tv'
};

function isConfigured() {
  return Boolean(process.env.TMDB_API_KEY || process.env.TMDB_ACCESS_TOKEN);
}

function client() {
  const apiKey = process.env.TMDB_API_KEY;
  const accessToken = process.env.TMDB_ACCESS_TOKEN;
  if (!apiKey && !accessToken) {
    throw new Error('TMDB_API_KEY or TMDB_ACCESS_TOKEN is not set');
  }

  return axios.create({
    baseURL: TMDB_BASE,
    timeout: 10000,
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
    params: !accessToken && apiKey ? { api_key: apiKey } : undefined
  });
}

// Runs `fn` over `items` with at most `limit` requests in flight at once,
// so resolving external IDs for a page of results doesn't fire 40 requests
// simultaneously.
async function mapWithConcurrency(items, limit, fn) {
  const results = new Array(items.length);
  let cursor = 0;

  async function worker() {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await fn(items[index]);
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

function parseYear(dateStr) {
  return dateStr ? dateStr.slice(0, 4) : undefined;
}

/**
 * Discovers the most popular Pakistani-origin titles via TMDB's official
 * /discover API, then resolves each result's IMDb ID (TMDB's external_ids
 * endpoint) so the output stays compatible with Cinemeta and the rest of
 * the Stremio ecosystem, which keys almost everything off IMDb IDs.
 */
async function fetchTrending(type, { limit = 40 } = {}) {
  const mediaType = TMDB_MEDIA_TYPE[type];
  if (!mediaType) {
    throw new Error(`Unsupported catalog type: ${type}`);
  }

  // Restrict to recent releases *before* ranking by popularity, so an old
  // title with a sustained/nostalgic fanbase doesn't crowd out this year's
  // trending titles.
  const dateParam = mediaType === 'movie' ? 'primary_release_date.gte' : 'first_air_date.gte';

  const http = client();
  const { data } = await http.get(`/discover/${mediaType}`, {
    params: {
      with_origin_country: 'PK',
      sort_by: 'popularity.desc',
      include_adult: false,
      page: 1,
      [dateParam]: recentCutoffDate()
    }
  });

  const candidates = (data.results || []).slice(0, limit);

  const resolved = await mapWithConcurrency(candidates, 8, async (item) => {
    try {
      const { data: external } = await http.get(`/${mediaType}/${item.id}/external_ids`);
      if (!external.imdb_id) return null;

      return {
        imdbId: external.imdb_id,
        type,
        name: item.title || item.name,
        year: parseYear(item.release_date || item.first_air_date),
        poster: item.poster_path ? `${TMDB_IMAGE_BASE}${item.poster_path}` : undefined,
        imdbRating: item.vote_average ? Number(item.vote_average.toFixed(1)) : undefined
      };
    } catch (err) {
      return null;
    }
  });

  return resolved.filter(Boolean);
}

module.exports = { fetchTrending, isConfigured };
