# Pakflix

A [Stremio](https://www.stremio.com/) catalog addon that surfaces **trending
Pakistani movies and TV shows**. It uses [TMDB](https://www.themoviedb.org/)'s
official `/discover` API (filtered to `with_origin_country=PK`, sorted by
popularity) as the primary source, and supplements it with an IMDb scrape
(`country_of_origin=PK`, sorted by "MOVIEmeter") to fill in Pakistani TV
dramas that TMDB's catalog tends to be thin on. Every title is normalized
down to its IMDb ID and enriched with full metadata (poster, description,
cast, genres) from [Cinemeta](https://github.com/Stremio/stremio-addon-sdk),
Stremio's own open metadata service, so results stay compatible with the
rest of the Stremio ecosystem (stream addons like Torrentio key off IMDb
IDs) and the addon works standalone.

## Catalogs

- **Trending Pakistani Movies** (`movie` type)
- **Trending Pakistani Shows** (`series` type)

## How it works

1. `src/tmdb.js` calls TMDB's `/discover/movie` and `/discover/tv` with
   `with_origin_country=PK&sort_by=popularity.desc`, then resolves each
   result's IMDb ID via TMDB's `external_ids` endpoint. This is the primary,
   reliable source and only runs if a TMDB credential is configured (see
   below); if not, the addon transparently falls back to IMDb-only.
2. `src/scraper.js` fetches `https://www.imdb.com/search/title/` with
   `title_type=feature|tv_series&country_of_origin=PK&sort=moviemeter,asc`
   and parses the result list with `cheerio` into `{ imdbId, name, year,
   poster, imdbRating }`. This runs unconditionally and its results are
   merged in after TMDB's, de-duplicated by IMDb ID, to catch dramas TMDB
   is missing.
3. `src/cache.js` caches each catalog's merged result in memory for 6 hours
   (`TRENDING_CACHE_TTL` env var, in seconds) so neither source is hit on
   every catalog request, and stale data is served if a re-fetch fails.
4. `src/addon.js` wires everything into a `stremio-addon-sdk`
   `addonBuilder`, exposing `catalog` and `meta` resources.
5. `src/cinemeta.js` fills in full details (description, cast, background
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

| Env var                | Default | Description                                                          |
| ----------------------- | ------- | ---------------------------------------------------------------------- |
| `PORT`                  | `7000`  | HTTP port the addon server listens on                                |
| `TRENDING_CACHE_TTL`    | `21600` | Seconds to cache each merged catalog (6h)                            |
| `TMDB_API_KEY`          | unset   | TMDB v3 API key. Enables the TMDB source when set.                   |
| `TMDB_ACCESS_TOKEN`     | unset   | TMDB v4 read access token (Bearer auth). Takes priority over the key. |
| `TRENDING_YEARS_BACK`   | `3`     | Only include titles released/first-aired within this many years.     |

Get a free TMDB key/token at https://www.themoviedb.org/settings/api (no
approval wait for the v3 API key). Without either one set, the addon still
works, it just falls back to IMDb-only.

`TRENDING_YEARS_BACK` exists because both TMDB's `popularity` and IMDb's
`MOVIEmeter` rank by current interest, not recency — an old title with a
sustained or nostalgic fanbase can outrank something that came out this
month. Both sources are filtered to only consider titles released (or, for
TV, first aired) within this window before being ranked, so the catalogs
read as "trending now" instead of "popular of all time". Raise it (e.g. `5`)
if you'd rather see more results at the cost of some older titles creeping
back in — this also affects long-running dramas that started airing before
the window, since the filter looks at the *first* air date, not whether the
show is still active.

## Deploying

### Vercel (free tier)

The repo already includes `api/index.js` and `vercel.json`, which adapt the
addon to Vercel's serverless model using `stremio-addon-sdk`'s built-in
`getRouter` (the same pattern documented in the SDK's own deployment guide,
`node_modules/stremio-addon-sdk/docs/deploying/now.md`). See the step-by-step
guide below.

### Anywhere else (long-running Node process)

For a plain Node.js host (Render, Fly.io, Railway, a VPS, etc.) — just set
`PORT` and run `npm start`. Once deployed, install it in Stremio using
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
- On Vercel, `src/cache.js`'s in-memory cache only lives as long as a given
  serverless instance stays warm — it isn't shared across concurrent
  invocations and resets on cold starts. That's fine here (worst case is an
  extra scrape), but don't rely on it for anything that needs a durable
  cache.
