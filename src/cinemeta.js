const axios = require('axios');

const CINEMETA_BASE = 'https://v3-cinemeta.strem.io/meta';

/**
 * Cinemeta is Stremio's own open metadata addon. We use it to enrich the
 * bare IMDb ID + title we scraped into a full Stremio meta object
 * (description, cast, genres, background art, etc.) for the meta handler,
 * so Pakflix works standalone even without Cinemeta installed separately.
 */
async function fetchCinemetaMeta(type, imdbId) {
  const url = `${CINEMETA_BASE}/${type}/${imdbId}.json`;
  const { data } = await axios.get(url, { timeout: 10000 });
  return data && data.meta ? data.meta : null;
}

module.exports = { fetchCinemetaMeta };
