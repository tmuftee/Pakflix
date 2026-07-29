# Pakflix

A [Stremio](https://www.stremio.com/) catalog addon that surfaces **trending
Pakistani movies and TV shows**. It scrapes IMDb's advanced title search
(filtered to `country_of_origin=PK`, sorted by popularity/"MOVIEmeter") to
build two catalogs, then enriches each title with full metadata (poster,
description, cast, genres) from [Cinemeta](https://github.com/Stremio/stremio-addon-sdk),
Stremio's own open metadata service, so the addon works standalone.

## Catalogs

- **Trending Pakistani Movies** (`movie` type)
- **Trending Pakistani Shows** (`series` type)

## How it works

1. `src/scraper.js` fetches `https://www.imdb.com/search/title/` with
   `title_type=feature|tv_series&country_of_origin=PK&sort=moviemeter,asc`
   and parses the result list with `cheerio` into `{ imdbId, name, year,
   poster, imdbRating }`.
2. `src/cache.js` caches each catalog's scrape result in memory for 6 hours
   (`TRENDING_CACHE_TTL` env var, in seconds) so IMDb isn't hit on every
   catalog request, and stale data is served if a re-scrape fails.
3. `src/addon.js` wires the scraper into a `stremio-addon-sdk`
   `addonBuilder`, exposing `catalog` and `meta` resources.
4. `src/cinemeta.js` fills in full details (description, cast, background
   art, etc.) for the meta/detail view via Cinemeta's public JSON API,
   keyed by the same IMDb ID.

## Running locally

```bash
npm install
npm start
```

The addon serves its manifest at `http://127.0.0.1:7000/manifest.json`.

To install it in the Stremio app, open Stremio, go to the addon search bar
and paste that URL, or open it directly:

```
stremio://127.0.0.1:7000/manifest.json
```

## Configuration

| Env var                | Default | Description                                   |
| ----------------------- | ------- | ---------------------------------------------- |
| `PORT`                  | `7000`  | HTTP port the addon server listens on          |
| `TRENDING_CACHE_TTL`    | `21600` | Seconds to cache each scraped catalog (6h)     |

## Deploying

This is a plain Node.js HTTP server, so it can be deployed anywhere that
runs Node (Render, Fly.io, Railway, a VPS, etc.) — just set `PORT` and run
`npm start`. Once deployed, install it in Stremio using
`https://<your-domain>/manifest.json`.

## Notes & caveats

- IMDb's HTML structure can change at any time; if the catalogs come back
  empty, check `src/scraper.js`'s selectors against IMDb's current markup.
- IMDb may rate-limit or block requests from data-center IPs/hosting
  providers. If you see repeated scrape failures in the logs when deployed,
  consider adding a delay/retry or routing through a proxy.
- This project scrapes a public web page for personal/educational use.
  Scraping is subject to IMDb's Conditions of Use — review them before
  deploying this publicly or at scale.
