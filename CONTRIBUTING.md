# Contributing to JonoJatra · অবদান রাখুন

Thank you for your interest in contributing to **JonoJatra**! Contributions are welcome in **Bangla or English**, and you do not need to write code to improve transit accuracy.

Please read our [Code of Conduct](CODE_OF_CONDUCT.md) before participating. Report security vulnerabilities privately via [SECURITY.md](SECURITY.md).

---

## Ways to Contribute

- **Report a wrong stop, fare, or service:** Open a [Route correction](https://github.com/Deprogit/JonoJatra/issues/new?template=route-correction.yml) issue.
- **Propose a new route or local corridor:** Open a [New route](https://github.com/Deprogit/JonoJatra/issues/new?template=new-route.yml) issue.
- **Report a bug or accessibility issue:** Open a [Bug report](https://github.com/Deprogit/JonoJatra/issues/new?template=bug.yml) issue.
- **Improve code, tests, offline UX, or documentation:** Submit a pull request following the workflow below.

---

## Local Development Setup

**Prerequisites:** Node.js `>=22.13` (see [.nvmrc](.nvmrc)). No database or external build toolchain is required to run the app.

```sh
# 1. Fork and clone your repository
git clone https://github.com/<your-username>/JonoJatra.git
cd JonoJatra

# 2. Start the local dev server (no npm install required)
npm run dev
# Open http://127.0.0.1:8080/

# 3. Install dev dependencies for full validation and browser smoke tests
npm ci --ignore-scripts
npx playwright install chromium

# 4. Run the full verification suite
npm run check
```

| Command | Purpose |
| --- | --- |
| `npm run dev` | Serve the app locally at `http://127.0.0.1:8080/` |
| `npm test` | Run dependency-free Node unit tests (`tests/*.test.mjs`) |
| `npm run validate` | Validate JSON, record schema, JS syntax, versions, YAML, and Markdown links |
| `npm run build` | Build the static bundle into `dist/` with content-hashed service worker revision |
| `npm run smoke` | Run end-to-end mobile + offline Playwright tests against `dist/` |
| `npm run check` | Run `test`, `validate`, `build`, and `smoke` in sequence |

---

## Transport Data & Evidence Guidelines · তথ্য যাচাই

JonoJatra follows a strict **no-fabrication and explicit-provenance** policy:

1. **Include verifiable details:** Provide the district, service/operator name, direction, ordered stop list, and observation date. Clearly mark uncertain stops and note any return-journey differences.
2. **Check reuse permissions:** Link the primary source and state its reuse license or terms. If copying permission is unclear, submit the link only—never copy government PDFs or fare tables without cleared reuse terms. Keep personal field observations separate from official records.
3. **Follow the data workflows:**
   - Official directory records ([data/transport-records.json](data/transport-records.json)): follow [docs/UPDATE_WORKFLOW.md](docs/UPDATE_WORKFLOW.md) and update [docs/PROVENANCE_AND_REVIEW.md](docs/PROVENANCE_AND_REVIEW.md).
   - Dhaka planner routes ([data/bus-network.json](data/bus-network.json)): review [docs/MAP_SOURCES.md](docs/MAP_SOURCES.md) and follow the [direction review procedure](docs/MAP_SOURCES.md#direction-review).
   - Intercity or city map rebuilds: follow [docs/TRAVEL.md](docs/TRAVEL.md) and update attribution dates in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
4. **Never submit personal data:** Omit private home addresses, live GPS logs, phone numbers, or personal ticket photos.

---

## Pull Request Workflow · কোড জমা

1. Create a focused branch from `main` (for example `fix/metro-fare-label` or `feat/sylhet-stops`). Keep one logical change per pull request.
2. Match existing formatting (`.editorconfig`: UTF-8, LF line endings, 2-space indentation) and keep runtime assets local (no external CDN scripts or stylesheets).
3. If you add a required runtime asset, include it in [sw.js](sw.js) `PRECACHE_URLS` (and verify [scripts/site.mjs](scripts/site.mjs) bundles it).
4. Add or update unit tests for logic or data changes, and run `npm run check`.
5. For UI changes, check narrow mobile viewports (`390px`), Bangla typography, keyboard navigation/focus, dark/high-contrast modes, and offline reloads.
6. Complete the [pull request template](.github/PULL_REQUEST_TEMPLATE.md), noting test results and any skipped checks.

---

## Licensing

By submitting original code or documentation, you agree to license your contributions under the [MIT License](LICENSE). Any third-party data, geometry, or media must clearly state its original license and attribution in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

---

## বাংলা সারসংক্ষেপ

বাংলা বা ইংরেজিতে অবদান রাখতে পারবেন। কোড না লিখেও **New issue** থেকে ভুল স্টপ, ভাড়া সংশোধন, নতুন রুট বা ত্রুটি জানাতে পারবেন। কোড বা ডেটা পরিবর্তনের জন্য নিজের ফর্কে আলাদা শাখা তৈরি করুন, একবারে একটি পরিবর্তন পাঠান, প্রয়োজনমতো টেস্ট যোগ করুন এবং `npm run check` চালিয়ে ফলাফল PR-এ লিখুন। ব্যক্তিগত অবস্থান, ফোন নম্বর ও টিকিটের ছবি কখনোই যুক্ত করবেন না।
