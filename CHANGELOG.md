# Changelog

All notable changes to **JonoJatra** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.6.7] - 2026-12-28

### Added
- Featured top **Dhaka Easiest Metro / Monorail Option** (`#choices .featured-metro` / `.featured-future`, `easiestMetroRoute`, `buildMetroAssistedTrip`, `matchingFutureRail`, and `#preference` `সহজ মেট্রো পথ` mode) highlighting the lowest-transfer operational MRT Line 6 journey—including smart feeder + MRT Line 6 routing across Greater Dhaka (Ashulia, Savar, Gazipur, Airport, Badda, Gulshan, Old Dhaka, Sayedabad, Narayanganj) to bypass traffic jams—with time saved vs bus, MRT/Rapid Pass 10% note, 1-tap filter switch, and clearly-badged non-operational future MRT/Monorail map previews where MRT-6 does not yet reach.
- Dedicated **Reserve Easy Bike (`rauto`)** mode (up to 5 passengers) and **Upazila Leguna / Mahindra (`leguna`)** routing for Rajshahi upazilas (`data/cities/local.js`, `assets/js/options.js`, `assets/js/compare.js`).

### Changed
- Updated Rajshahi public transportation rules to reflect real-world local transit: **inside Rajshahi city** only **Shared Easy Bike** (RCC maroon/green two-shift system), **Battery Rickshaw**, and **Reserve Easy Bike** are offered (removing ride-sharing bike/car, intra-city CNG, leguna, and city bus), while **Upazila CNG, Leguna/Mahindra, Reserve CNG, and Upazila Bus** apply exclusively to Rajshahi's 9 upazila routes (covering all 20 upazila/outer stops) with updated Bangla passenger guides and safety notes (`data/cities/local.js`, `assets/js/options.js`, `data/safety.js`).

### Fixed
- Fixed overlapping map overlay controls on mobile and expanded maps by stacking `#city-route-pill` + `#map-legend` inside a flex container (`.map-bottom-left`), right-aligning `#city-right-controls` so zoom/GPS buttons never collide with the legend, and stacking `#sample-map` status output + `#sample-legend` inside `.sample-bottom-stack` (`index.html`, `assets/css/travel.css`).
- Restricted student half-fare guidance and estimates exclusively to Dhaka City bus journeys, removing the student half-fare toggle and prompts from divisional city fare calculators and non-Dhaka / outer-suburban bus legs (`index.html`, `assets/js/compare.js`, `assets/js/trips.js`).

## [0.6.6] - 2026-12-28

### Added
- Expanded Chattogram from 20 to 66 stoppages across 9 corridors (`data/cities/local.js`, `data/cities/roads.json`, `data/cities/streets.js`), covering full city junctions, hospitals, markets, port/CEPZ/Patenga/Airport, Karnaphuli Tunnel, CU, CUET, IIUC, and Sitakunda, Hathazari, Raozan, Boalkhali, Karnaphuli, Patiya, and Anwara upazilas with Banglish search aliases and updated passenger guides.
- Dedicated 1-tap **Dhaka Under-Construction MRT & Proposed Monorail Map** (`#btn-future-map`, `#future-map-bar`, `#show-future-network` in Explore, and color-coded `#map-legend.future`) overlaying operational MRT Line 6 (solid teal), under-construction MRT lines (dashed), planned MRT lines, proposed Monorail priority corridors (dotted), and merged multimodal interchange hubs (`FUTURE_INTERCHANGES`).
- Expanded Greater Dhaka planning network from 107 to 199 stoppages and 26 to 47 bus services (`data/bus-network.json`), covering Old Dhaka, West/North/East Dhaka, Gazipur & Tongi (`Chowrasta`, `Joydebpur`, `DUET`, `Board Bazar`, `Konabari`, `Pubail`), Savar/Ashulia/Dhamrai (`Gabtoli`, `Hemayetpur`, `Savar`, `Jahangirnagar University`, `Nabinagar`, `Baipail`, `DEPZ`), Narayanganj/Demra/Purbachal (`Signboard`, `Chittagong Road`, `Kanchpur`, `Fatullah`, `Chashara`, `300ft`, `Kanchan Bridge`), and Keraniganj/Nawabganj/Dohar with bundled OSM road geometries (`data/dhaka-routes.json`) and Banglish search aliases.
- Standard open-source project configuration: `.github/ISSUE_TEMPLATE/config.yml`, issue auto-labels, `.github/CODEOWNERS`, `.github/dependabot.yml`, `.github/workflows/codeql.yml`, `.nvmrc`, and [SUPPORT.md](SUPPORT.md).
- OSM/ODbL attribution for `data/cities/roads.json` and `data/dhaka-routes.json` in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
- Expanded Markdown link validation and `package-lock.json` version parity checks in [scripts/validate.mjs](scripts/validate.mjs).
- Offline service worker precaching for `LICENSE`, `docs/MAP_SOURCES.md`, and `assets/fonts/OFL.txt`.

### Changed
- Standardized [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) (Contributor Covenant v2.1), [SECURITY.md](SECURITY.md), [CONTRIBUTING.md](CONTRIBUTING.md), [README.md](README.md), and [README.bn.md](README.bn.md).
- Synced [docs/PROVENANCE_AND_REVIEW.md](docs/PROVENANCE_AND_REVIEW.md) with `v0.6.5` and `0.4.0-data` (including all 8 Dhaka District government records).
- Updated `assets/js/map-tiles.js` so OpenStreetMap tile requests send the default `Referer` header in line with OSM's Tile Usage Policy.
- Enforced consistent LF line endings in `.gitattributes`.

### Fixed
- Removed unused `data/intercity/corridors.js` from the repository and static build.
- Replaced hardcoded XAMPP-only `file://` error copy in `assets/js/app.js` with generic local server instructions.
- Fixed missing `target="_blank" rel="noopener"` attributes in `index.html`, replaced inline `onclick` in `offline.html`, and fixed an Arabic comma typo in `assets/js/planning.js`.

## [0.6.5] - 2026-12-27

### Added
- Bangla and English district/terminal search, frequent route shortcuts, and section jump controls between map, fare comparison, and step directions.
- Street-level offline road paths, local walking paths, continuous MRT Line 6 alignment, and estimated rail alignments for 59 intercity corridors.
- Offline train finder covering 80 directional Bangladesh Railway services ([timetable 54](docs/TRAVEL.md), effective 10 March 2025), weekly off-days, Dhaka overnight connections, and SMS tracking drafts.
- Commuter budget calculator, departure/arrival time planner, lower-walking and direct-only Dhaka options, local terminal connections, foreground GPS arrival alerts, and map-accessible Bangla safety guidance.

## [0.6.4] - 2026-12-27

### Added
- All 61 direct highway-connected Dhaka ↔ District bus routes (`data/intercity/routes.js`) with BRTA-calibrated Non-AC & AC fare ranges, Dhaka departure terminals, operators, and an offline searchable directory (`#bus-directory`).
- 58 nationwide Bangladesh Railway intercity routes, 45 rail-connected district hubs, post-May 2024 fares (including 15% AC VAT and Padma Bridge routes), and an offline searchable railway directory (`#railway-directory`).
- Dhaka under-construction & planned Metro Rail lines and DTCA–BUET proposed Monorail priority routes (`data/future-rail.js`) with interactive map overlays.
- 8 official Dhaka District government records (`datasetVersion: 0.4.0-data`) in `data/transport-records.json`.
- Prominent in-app `↻ আপডেট যাচাই করুন` controls with inline status feedback in the Services tab, footer, and install dialog.

### Changed
- Updated PWA application name (`manifest.webmanifest` and iOS web app title) to `JonoJatra - জনযাত্রা`.

## [0.6.3] - 2026-12-27

### Added
- Non-blocking floating in-app update banner (`নতুন আপডেট প্রস্তুত!`) showing the incoming version with 1-tap update and dismiss actions.
- Manual update check control in Settings alongside automatic background checks on tab resume, reconnection, and periodic intervals.

### Changed
- Updated `sw.js` to wait for user confirmation on upgrades (while activating immediately on first install) and cleanly reload on `skip-waiting`.

## [0.6.2] - 2026-12-27

### Added
- Larger full-bleed mobile and desktop maps with 1-tap full-screen expand mode, pinch-to-zoom, double-tap zoom, and floating GPS controls.
- Interactive transit place cards on Dhaka, divisional city, and intercity maps showing local modes, corridors, estimated fares, and quick route actions.
- Expanded Rajshahi coverage from 17 to 66 stoppages across city junctions, universities, hospitals, bypasses, and all 9 upazilas with bundled OSM road geometry.

### Changed
- Recalibrated local and upazila fares (`cityFareProfiles`) across Rajshahi and all divisional cities, switching >15 km Rajshahi upazila routes to upazila bus and shared CNG/Mahindra modes.

## [0.6.1] - 2026-12-27

### Added
- English and Bangla setup guides, issue/PR templates, MIT license, and third-party attribution notices.
- Schema validation, Playwright mobile browser smoke tests, offline reload tests, and GitHub Pages deployment workflow.
- Content-hashed service worker cache revisions generated at build time, keeping dataset review dates independent of app releases.

## [0.6.0] - 2026-12-26

### Added
- Combined selected Dhaka bus services and MRT Line 6 planner with alternative routes, estimated fares, and step-by-step guidance.
- Offline district and Dhaka map layers, district coverage explorer, and local saved trips.

[Unreleased]: https://github.com/Deprogit/JonoJatra/compare/v0.6.7...HEAD
[0.6.7]: https://github.com/Deprogit/JonoJatra/compare/v0.6.6...v0.6.7
[0.6.6]: https://github.com/Deprogit/JonoJatra/compare/v0.6.5...v0.6.6
[0.6.5]: https://github.com/Deprogit/JonoJatra/compare/v0.6.4...v0.6.5
[0.6.4]: https://github.com/Deprogit/JonoJatra/compare/v0.6.3...v0.6.4
[0.6.3]: https://github.com/Deprogit/JonoJatra/compare/v0.6.2...v0.6.3
[0.6.2]: https://github.com/Deprogit/JonoJatra/compare/v0.2.0-mvp...v0.6.2
[0.6.1]: https://github.com/Deprogit/JonoJatra/releases/tag/v0.6.1
[0.6.0]: https://github.com/Deprogit/JonoJatra/releases/tag/v0.6.0
