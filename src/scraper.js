const axios = require('axios');
const cheerio = require('cheerio');
const { recentCutoffDate } = require('./recency');

const IMDB_SEARCH_URL = 'https://www.imdb.com/search/title/';

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'Accept-Language': 'en-US,en;q=0.9',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8'
};

// Stremio catalog "type" -> IMDb advanced search "title_type" param.
const TITLE_TYPE_BY_STREMIO_TYPE = {
  movie: 'feature',
  series: 'tv_series'
};

function parseYear(text) {
  const match = (text || '').match(/\d{4}/);
  return match ? match[0] : undefined;
}

function parseRating(text) {
  const value = parseFloat((text || '').trim());
  return Number.isFinite(value) ? value : undefined;
}

// IMDb's search-result markup (2024+ "ipc-*" design system). Kept in one
// place so a future IMDb redesign only needs updates here.
function parseResults($, type) {
  const items = [];

  $('li.ipc-metadata-list-summary-item').each((_, el) => {
    const node = $(el);

    const link = node.find('a.ipc-title-link-wrapper').first();
    const href = link.attr('href') || '';
    const idMatch = href.match(/tt\d+/);
    if (!idMatch) return;

    const rawTitle = node.find('h3.ipc-title__text').first().text();
    const name = rawTitle.replace(/^\d+\.\s*/, '').trim();
    if (!name) return;

    const metadataItems = node.find('span.dli-title-metadata-item');
    const year = parseYear(metadataItems.first().text());

    const poster = node.find('img.ipc-image').first().attr('src');
    const ratingText = node.find('span.ipc-rating-star--rating').first().text();
    const imdbRating = parseRating(ratingText);

    items.push({
      imdbId: idMatch[0],
      type,
      name,
      year,
      poster,
      imdbRating
    });
  });

  return items;
}

/**
 * Scrapes IMDb's advanced title search for the most popular ("trending")
 * Pakistani movies or TV series.
 */
async function fetchTrending(type, { count = 100 } = {}) {
  const titleType = TITLE_TYPE_BY_STREMIO_TYPE[type];
  if (!titleType) {
    throw new Error(`Unsupported catalog type: ${type}`);
  }

  // Same recency window as the TMDB source - without it, MOVIEmeter surfaces
  // old titles with a sustained/nostalgic fanbase alongside genuinely
  // trending ones.
  const releaseDateFrom = recentCutoffDate();
  const url = `${IMDB_SEARCH_URL}?title_type=${titleType}&country_of_origin=PK&release_date=${releaseDateFrom},&sort=moviemeter,asc&count=${count}`;
  const { data: html } = await axios.get(url, { headers: HEADERS, timeout: 15000 });

  const $ = cheerio.load(html);
  const items = parseResults($, type);

  if (!items.length) {
    throw new Error(`No results parsed from IMDb for type=${type} - the page markup may have changed`);
  }

  return items;
}

module.exports = { fetchTrending };
