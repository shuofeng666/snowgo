# SnowGo · 雪行手册

Personal snowboard trip planner inspired by [Go Fish](https://github.com/shuofeng666/-), using independent data modules and a mobile-first field-guide interface.

## Run
Node 22 (no npm dependencies):
```sh
npm start
# open http://localhost:3000
npm test
```
Vercel: explicit Other/static framework and npm run build producing dist (vercel.json). Root API functions remain separate; no keys required for weather/journal guest mode. Local-only Node server lives in scripts/local-server.cjs. Browser entry is snowgo.js, not app.js, to avoid automatic Node entrypoint detection. The /api/reports serverless function handles public official reports. GitHub Pages alone cannot execute the official-report API.

## Features
- All 14 2026–27 Snow Pass partners, separate nearby candidate catalog (44 resorts total), favorites, map, 2/2.5/3-hour road-time filters, optional browser location (Albany default).
- Whole US: `resorts-us.js` adds every other operating US downhill ski area with at least one lift (464, from OpenStreetMap via OpenSkiMap, © OpenStreetMap contributors, ODbL). Regenerate with `node scripts/us-resorts.cjs ski_areas.geojson`; run `supabase/resorts-us.sql` so check-ins at them are accepted. They get map pins, weather (nearby ones on load, far ones when opened), stamps and medals, but no official report adapter, and they are never sent to the OpenAI daily report (Snow Pass partners only).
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
`resorts.js`: roster, approximate coordinates, official URLs and adapter selection. `api/reports.js`: source-specific parsers, 36-hour conservative freshness heuristic. `snowgo.js`: UI, weather and routing. `styles.css`: interface. Unit tests use representative synthetic HTML, not live pages. Confirm actual resort page markup and coordinates before relying on results. Forecast availability and CORS depend on upstream services. No live deployment or automated data coverage beyond the listed adapters is implied.

## Ticket comparisons (v0.2)
`prices.js` stores published 2026–27 official reference rates checked 2026-12-03. Five resorts have numerical prices; unknown rates sort last. Adult, beginner, student and date selection. Pass date checks do not confirm remaining visits, reservations, fees or opening. Dynamic pricing and unverified holiday schedules require direct verification. No live price scraping yet.

## Snow season journal and friends (v0.3)
Guest journal works locally, separate from signed-in journal. Check-ins count unique resort/date, +10 points, distinct mountain stamps and track self-reported free redemptions (2 per 2026–27 partner). No automatic deduction or official provider synchronization. Delete erroneous visits. Pass date rules are an initial check only.

### Cloud setup (required for account / friends / photos / live location)
SnowGo shares the Go Fish Supabase project by default (`api/cloud-config.js` falls back to Go Fish's public URL and publishable key; `SNOWGO_SUPABASE_URL` / `SNOWGO_SUPABASE_PUBLISHABLE_KEY` in Vercel override it). One login works for both apps. Every SnowGo table and function is prefixed `sg_`, so nothing collides with Go Fish's tables, and Row Level Security keeps each user to their own rows.
1. In that Supabase project's SQL Editor, run `supabase/schema.sql` once (safe to re-run). It creates the `sg_` tables, including the optional `photo` column on check-ins.
2. Under Authentication → URL Configuration → Redirect URLs, add the SnowGo production URL (e.g. `https://snowgo-swart.vercel.app/**`) so email login links return to SnowGo, not Go Fish.
3. Test two separate accounts: invite/accept, photo share/revoke, private journal, same-resort sharing and stop, different-resort rejection, expired locations, removal of friends. No two-account integration test has been performed yet.

Check-in photos sync with the account when the `photo` column exists; otherwise they stay on the device. Guests' photos are stored only on the device.

Location uses opt-in foreground browser GPS, approximately 5km from resort center and <=200m accuracy, uploads at most every 15s, fetches same-resort mutual sharing friends every 15s, max 2h. Server checks both users' fresh locations (2min) and accepted friendship. No public map or location history; one latest position per user, expired rows are hidden and removed on later share writes (configure scheduled deletion for guaranteed cleanup). Best effort stop on background/close; if network fails server hides old position after two minutes. This is an approximate radius, not a verified ski boundary or emergency service. Photos compressed to JPEG without original metadata, shared with accepted friends only, delete available; friends could save copies. Initial photo storage is limited compressed DB data (20 latest per feed), suitable for small-scale testing only. Account guest data does not silently merge. Before production use, run RLS tests against a real database and verify email deliverability, GPS permissions and actual resort boundaries. Never expose admin keys.

Ticket cards show the local or signed-in journal balance after successful load; no official redemption sync. Cloud config rejects secret/service-role keys. Location polling failures clear displayed markers. Sharing cannot restart until previous stop completes.

## Interface v0.3.2
Refined against Go Fish's actual index.html/styles.css: fixed centered hand-lettered bilingual topbar, level chip and XP line, full-screen map with floating locate, four-tab pill bar with raised central camera/check-in action, sticky segmented filters, compact stamped resort list, real stamp collection for pass partners, bottom sheets for details and check-in. Retains SnowGo data modules and guest/cloud workflows. No real trail-map geometry added in this UI revision. Browser and device verification still required.

## Interaction v0.3.3
Launch logo and restore existing Supabase session; otherwise show email login or explicit persistent device guest choice. Guest mode works when cloud is unconfigured; returning guests go directly to map. Map is the first screen, all resort markers remain available and refreshes do not reset its camera. Single native scrolling container per page; asynchronous list refresh defers during touches/scrolling. Detail sheet has an explicit viewport-relative height, independent scrolling, visible fallback content, and automatic data updates. Login and iOS device testing remain necessary.

## Map and operation states v0.3.4
Map pins encode dated official operation (green open, red closed, amber planned, gray unknown/recent unconfirmed); pass and night skiing are separate icon annotations. Map date and list date synchronized. Filters include Snow Pass, potential date eligibility/free balance, night facilities and operation state. Night facilities/hours are official-source reference data for 8 resorts checked 2026-12-03, not a live night-session guarantee. Date-limited opening notices for Gore, Belleayre and Whiteface expire automatically; no predicted opening converted to actual operation. ORDA print-report fallback to main official report; not guaranteed upstream access. Source URLs in app. No map view reset during weather refresh.

Recent confirmed operation is shown with an outlined green marker, distinct from solid green same-day official reports. Verified dated Whiteface opening notice can indicate recent operation for two days only; daily opening remains unconfirmed. Pass availability filter requires loaded personal journal balance. Map filter controls permit native horizontal scrolling.

## v0.4 interaction-first
Map quick filters and date stepper, optional advanced filters and legend, route-confirmed radius filter, single-tap mountain preview then tabbed details (overview/weather/trails/tickets). Forecast and pass dates are tappable; ticket types change quotes in place. Sources/limitations remain accessible through collapsed notes. Check-in returns to passport. Data coverage and Supabase configuration remain unchanged; no full trail map or live night session guarantees.

## Snow report coverage update
Added official Killington and Okemo daily report adapters, date-limited verified Dec 2 snapshots for Whiteface, Okemo and Killington (visible for at most one subsequent day), and Sugarbush's announced Dec 3 opening plan. Snapshot data stays labeled with original report date; no claim of today's opening. Quick open filter includes both same-day and recent reports; exact status filter still available. OpenSnow requires commercial partner credentials; Icecoast offers a personal-project free tier, but is not connected. No API credentials obtained or purchased.

## Mountain mode v0.5
Tap the mountain icon on a resort preview or the Mountain Map action in overview/trails. Draws OSM downhill ways and lifts from a fixed 5 km resort-centre query, on demand only, cache 24h in browser and CDN; small personal-use pilot, not a production map backend. Data © OpenStreetMap contributors ODbL. For growth, prebuild regional extracts from licensed OpenSkiData/OpenSkiMap downloads instead of using shared Overpass infrastructure. Never uses restricted OpenSkiMap vector tiles. Features are mapped way segments, not necessarily unique named trails or resort-boundary membership. Difficulty is OSM classification; line selection shows name and today-only exact report-name match, unknown status otherwise; open-only filter does not infer closures. No navigable/safe-route computation. GPS one-shot, device only, not uploaded. My Epic/Killington official app links for supported resorts, no invented queue times. Upstream may fail; official source and OpenSkiMap links remain available. 

## Optional Icecoast pilot
Set ICECOAST_API_KEY only in Vercel server-side environment variables after verifying your account's API access, permitted app use and quota. Killington only (verified slug); on-demand, 12h CDN and process cache, not a hard global quota guarantee. No automatic polling or pass data import. Trail/lift inventory list remains available even when OSM geometry fails; exact unique name matches only, same local day and <12h observation required for current opening. Older reports visibly labeled. Wait data absent. No key included in repo. Test without key returns 503 intentionally. OSM pilot switches to Private.coffee public Overpass GET endpoint; upstream availability unverified.

## Shared daily Snow Pass report
Most pass resorts are read directly and for free from their official pages by `api/reports.js`. Only Gore, Belleayre and Whiteface (ORDA sites behind a Cloudflare bot check) use paid OpenAI web search, through `api/daily-report.js` (logic in `lib/daily-report.js`). Override the list with the Vercel env var `SNOWGO_AI_RESORTS=gore,belleayre,whiteface`.

`OPENAI_API_KEY` is a Vercel Production secret, server-side only. **Paid lookups are off by default**: there is no cron, and the endpoint never calls OpenAI unless `SNOWGO_REPORT_DAYS` is set (e.g. `2,5`). Instead the report is filled by hand about every 3 days and saved with `sg_save_daily_report`. The result is saved in the Supabase table `sg_daily_report` (run `supabase/daily-report.sql` once), and every other request, deploy or CDN cache miss reads that saved copy instead of calling OpenAI. Reports from an earlier day are shown as not current in the app. Each resort gets one request with at most one web search, restricted to its official domain. The default model is `gpt-6.1-terra`; override it with `OPENAI_MODEL`. Failures are logged as `[daily-report]` and listed per resort under `errors`.

A resort is marked open, closed or planned only when a dated official source explicitly supports that state; missing evidence stays unknown. The app treats a report from a previous day as not current. When a directly read official report is old, the app shows its last update time instead of "read failed".

## Image-first redesign (v0.6)
Modeled on Go Fish: the snow page is a grid of resort stamp cards (ring colour = today's status, ✓ = checked in, your check-in photo replaces the stamp art). Stamps are drawn in code by `stamps.js` (unique colour and ridge per resort, no copyrighted photos). The passport shows grey dashed stamps until a check-in inks them with the date. Check-ins can carry an optional photo, compressed to a small JPEG and stored only on this device (`localStorage`, not uploaded or synced to the account). The passport adds a season calendar (photo or stamp on each ski day; tap a day for its stamps) and a medal wall: 8 medals with bronze/silver/gold/platinum tiers, plus an XP level (visit +100, new resort +500, photo +50, medal tiers +500/1,000/2,500/5,000; level L needs 500×(L−1)×L XP), all computed from visits in `journal.js`.
