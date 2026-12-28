# JonoJatra · জনযাত্রা

[![Verify and deploy](https://github.com/Deprogit/JonoJatra/actions/workflows/release.yml/badge.svg)](https://github.com/Deprogit/JonoJatra/actions/workflows/release.yml)
[![CodeQL](https://github.com/Deprogit/JonoJatra/actions/workflows/codeql.yml/badge.svg)](https://github.com/Deprogit/JonoJatra/actions/workflows/codeql.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js >=22.13](https://img.shields.io/badge/node-%3E%3D22.13-brightgreen.svg)](package.json)

[বাংলা সংস্করণ](README.bn.md) · [Live App (GitHub Pages)](https://deprogit.github.io/JonoJatra/) · [Contributing](CONTRIBUTING.md) · [Data Sources](docs/MAP_SOURCES.md) · [Support](SUPPORT.md) · [Changelog](CHANGELOG.md)

**JonoJatra** is a Bangla-first, offline-capable Progressive Web App (PWA) for public transport planning and verified source discovery across Bangladesh. Compare bus and MRT Line 6 journeys in Dhaka, explore sample local networks across all 8 divisional cities, compare intercity road/rail/air routes across all 64 districts, and browse official operator portals—with zero backend and zero runtime CDN dependencies.

> **Public beta v0.6.7:** Covers 47 selected Greater Dhaka bus services (Dhaka city, Gazipur, Tongi, Savar, Ashulia, Dhamrai, Narayanganj, Demra, Purbachal, Keraniganj, Nawabganj, and Dohar) and 16 MRT Line 6 stations across 199 planning points, a featured top Dhaka easiest Metro/Monorail option, expanded 66-stop networks in Chattogram and Rajshahi (with authentic intra-city Easy Bike & Battery Rickshaw vs upazila CNG/Leguna/Bus routing), sample networks for all 8 divisional cities, a 1-tap Dhaka under-construction MRT & proposed Monorail map, and 64-district intercity route & directory coverage. Try **Mirpur 1 → Motijheel** to compare the easiest MRT Line 6 route against a cheaper direct bus.

> **Data transparency & limitations:** Times, fares, and walking distances are estimates. Bus directions without explicit evidence are assumed reversible and can omit intermediate stops. Official government portals are linked directly rather than scraped or copied without cleared reuse terms. Always confirm live schedules, fares, and disruptions with the operator. See [PRIVACY.md](PRIVACY.md) before sharing a trip.

---

## Features

- **Local transit planner (`লোকাল`):** Plan Dhaka bus + MRT Line 6 journeys (up to 3 legs with walking connections, traffic modes, lower-walking and direct-only filters) and explore sample networks in Rajshahi, Chattogram, Sylhet, Khulna, Barishal, Rangpur, and Mymensingh.
- **Intercity planner (`আন্তঃজেলা`):** Search all 64 districts and terminals in Bangla or English, compare road, Bangladesh Railway (timetable 54, 80 directional runs), and air options, add matching local terminal legs, and calculate group/return budgets.
- **MRT Line 6 board (`মেট্রো`):** Offline departure and arrival estimates in `Asia/Dhaka` time, bilingual station search, Banglish aliases, and under-construction MRT / proposed Monorail overlays.
- **Offline-first maps & GPS:** Offline 64-district and Dhaka vector layers, optional online OpenStreetMap street tiles, foreground-only nearby stop search (within 2 km, `<=100 m` accuracy, `<15 s` age), and proximity alighting reminders.
- **Commuter & accessibility tools:** Saved routes, Home/Office shortcuts, monthly commute budget, Bangla speech output, shareable offline PNG route cards, large-text mode, high-contrast mode, and light/dark themes.

---

## Quick Start

### Run Locally

Requires **Node.js 22.13+** (or PHP). No install or build step is needed to serve the app locally:

```sh
git clone https://github.com/Deprogit/JonoJatra.git
cd JonoJatra
npm run dev
```

Open [http://127.0.0.1:8080/](http://127.0.0.1:8080/). Alternatively, run `php -S 127.0.0.1:8080` from the repository root. Use HTTP on localhost or HTTPS when deployed so the Service Worker can register.

### Run Tests & Full Verification

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm run check
```

- `npm test` — dependency-free unit tests (`tests/*.test.mjs`) using Node's built-in test runner.
- `npm run validate` — validates JSON files, `data/schema.json`, JS syntax, version sync, YAML workflows/templates, and all Markdown links.
- `npm run build` — builds the static bundle in `dist/` with a content-hashed Service Worker revision.
- `npm run smoke` — runs end-to-end Playwright checks (mobile viewport, route selection, GPS, map recovery, offline reload, and in-app PWA update). Linux CI runners may need `npx playwright install --with-deps chromium`.

---

## Project Structure

| Path | Description |
| --- | --- |
| `index.html`, `offline.html`, `manifest.webmanifest`, `sw.js` | PWA entry points, manifest, and Service Worker |
| `assets/js/` | Modular ES modules: app controller (`app.js`), router (`router.js`), maps (`explore.js`, `map-tiles.js`, `road-map.js`), metro (`metro.js`), GPS (`gps.js`), commute/planning (`trips.js`, `compare.js`, `planning.js`, `commute.js`), storage (`storage.js`) |
| `assets/css/`, `assets/fonts/`, `assets/icons/` | Stylesheets, local Noto Sans Bengali font, and PWA icons |
| `data/` | Bundled transit records (`transport-records.json`, `schema.json`), locations, Dhaka bus/metro networks, divisional city stoppages, and intercity corridors/timetables |
| `scripts/` | Dev server (`serve.mjs`), build (`build.mjs`), validator (`validate.mjs`), Playwright smoke suite (`smoke.mjs`), and OSM data preparation scripts |
| `tests/` | Dependency-free Node unit and data-integrity test suites |
| `docs/` | [Map sources](docs/MAP_SOURCES.md), [travel assumptions](docs/TRAVEL.md), [metro schedule model](docs/METRO_SERVICE.md), [provenance log](docs/PROVENANCE_AND_REVIEW.md), [update workflow](docs/UPDATE_WORKFLOW.md), and [release checklist](docs/RELEASE.md) |

---

## Using Key Flows

### Daily Trips & Commute Tools
In Dhaka, use **কম হাঁটা** to prioritize lower walking distance or **সরাসরি যান** for a single ride (access walks are still permitted). **ফেরার পথ দেখুন** reverses the journey, and **আমার যাতায়াত** combines pinned Home/Office stops, saved routes, and a monthly budget. During guidance, enable GPS and **নামার আগে সংকেত** for a proximity reminder; keep the app visible and confirm your stop manually.

### Offline Maps & Nearby Stops
Open the app online once and wait for the check mark confirming both bundled maps are cached (use **আবার চেষ্টা করুন** if a download was interrupted). Under **এলাকা**, select any district to inspect coverage or open Greater Dhaka's 199 planning points. **আমার অবস্থান** takes a single location fix; **কাছের স্টপ · GPS** tracks up to 5 stops within 2 km (3 stations in Metro) while visible and stops immediately when closed or hidden.

### Metro Line 6 Board
Open **মেট্রো** and search in English, Bangla, or Banglish. Pressing Enter selects the top match and alternates between origin and destination. The [Line 6 board](docs/METRO_SERVICE.md) computes schedules locally in `Asia/Dhaka` time and polls `data/metro-service.json?refresh=1` about every 30 seconds while visible. Confirm holiday service and disruptions with DMTCL.

---

## Contributing, Governance & Policies

Contributions are welcome in **Bangla or English**—including non-code route corrections and field verifications.

- [CONTRIBUTING.md](CONTRIBUTING.md) — setup, coding conventions, transport evidence rules, and PR checklist
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — community standards (Contributor Covenant v2.1)
- [SECURITY.md](SECURITY.md) — supported versions and private vulnerability reporting
- [PRIVACY.md](PRIVACY.md) — offline storage, GPS handling, and external service disclosures
- [SUPPORT.md](SUPPORT.md) — where to ask questions and file issue reports
- [docs/RELEASE.md](docs/RELEASE.md) — release and rollback checklist

---

## License & Credits

Original code and documentation are licensed under the [MIT License](LICENSE). Third-party map databases, OpenStreetMap derived geometries (ODbL 1.0), geoBoundaries district shapes (CC BY 3.0 IGO), Wikipedia station references (CC BY-SA 4.0), bus network data, and bundled fonts carry their own notices in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
