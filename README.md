# SnowGo · 雪行手册

Personal snowboard trip planner inspired by [Go Fish](https://github.com/shuofeng666/-), using independent data modules and a mobile-first field-guide interface.

## Run
Node 20+ (no npm dependencies):
```sh
npm start
# open http://localhost:3000
npm test
```
Vercel: import repository as an Other/static project; no build step or API keys required. The /api/reports serverless function handles public official reports. GitHub Pages alone cannot execute the official-report API.

## Features
- All 14 2026–27 Snow Pass partners, separate nearby candidate catalog (44 resorts total), favorites, map, 2/2.5/3-hour road-time filters, optional browser location (Albany default).
- Live Open-Meteo seven-day model data for approximate resort coordinates: new snowfall, rain, temperature, gusts, modeled ground snow depth. Big Snow excluded from outdoor weather calculations.
- OSRM public routing estimates, not live traffic or winter road safety. Distant pass resorts remain visible. Nearby candidates without a routing response are explicitly labeled unverified; catalog is not exhaustive.
- Official report adapters: Belleayre, Gore, Whiteface (printable ORDA report), Oak, Monarch, Ski Butternut and Mount Southington. Explicit numeric counts only, names when present in ORDA alt attributes. Missing or old reports are not considered confirmed open. Other resorts link to official sites; automatic parsing not yet implemented.
- No fabricated live numbers; timestamps and source links. Weather risk flags are heuristics, not a safety recommendation.
- Favorites stored locally; no accounts or API keys. Device location used only after explicit button click; coordinates sent to OSRM and navigation provider if requested.

## Sources
- [Snow Pass official 2026–27 roster](https://mysnowpass.com/snow-pass/), verified Dec 2 2026; partner rules may change.
- [Open-Meteo forecast](https://open-meteo.com/en/docs), weather data attribution Open-Meteo (CC BY 4.0; check hosted API terms for commercial use).
- [OSRM](https://project-osrm.org/), [OpenStreetMap](https://www.openstreetmap.org/copyright); public demo routing is best effort, use a dedicated instance for production traffic.
- [OpenSkiMap](https://openskimap.org/), useful for future comprehensive resort/terrain discovery (not live operational status).
- [Liftie](https://github.com/pirxpilot/liftie), candidate for additional adapters; not integrated.
- Map: Leaflet + OpenStreetMap public tiles. Observe provider usage policies.

## Maintenance
`resorts.js`: roster, approximate coordinates, official URLs and adapter selection. `api/reports.js`: source-specific parsers, 36-hour conservative freshness heuristic. `app.js`: UI, weather and routing. `styles.css`: interface. Unit tests use representative synthetic HTML, not live pages. Confirm actual resort page markup and coordinates before relying on results. Forecast availability and CORS depend on upstream services. No live deployment or automated data coverage beyond the listed adapters is implied.

## Ticket comparisons (v0.2)
`prices.js` stores published 2026–27 official reference rates checked 2026-12-03. Five resorts have numerical prices; unknown rates sort last. Adult, beginner, student and date selection. Pass date checks do not confirm remaining visits, reservations, fees or opening. Dynamic pricing and unverified holiday schedules require direct verification. No live price scraping yet.
