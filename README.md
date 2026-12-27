# JonoJatra · জনযাত্রা

[বাংলা](README.bn.md) · [Contribute](CONTRIBUTING.md) · [Data sources](docs/MAP_SOURCES.md) · [Release notes](CHANGELOG.md)

JonoJatra is a Bangla-first public transport planner for Bangladesh. Compare bus and metro journeys in Dhaka, explore all 64 districts and find links to operator services. The app runs in your browser and can work offline after the first successful load.

**Public beta candidate v0.6.1** covers 26 selected bus services and 16 MRT Line 6 stations across 107 planning points. Try Mirpur 1 → Motijheel and switch between the fastest route and the cheaper direct bus.

Times, fares and walking distances are estimates. The network assumes reversible routes and may omit stops. Confirm current operations with the operator. District boundaries and links do not establish nationwide routing or verified timetables. External services need internet access. See [privacy](PRIVACY.md) before sharing a trip.

## Run locally

From a checkout with Node.js 22.13 or newer, run `npm run dev` and open [localhost](http://127.0.0.1:8080/). No install step is needed to serve the app. Alternatively, use `php -S 127.0.0.1:8080` from the project root. Use HTTP on localhost or HTTPS on a host so the service worker can run.

## Verify a change

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm run check
```

Run `node --test` for the dependency-free unit suite. The full check adds schema and file validation, builds the static site in `dist/`, then tests route selection and an offline reload at a mobile viewport. Linux runners may need `npx playwright install --with-deps chromium`.

## How it works

- [Application controller](assets/js/app.js) connects the directory, settings and [map explorer](assets/js/explore.js).
- [Trip UI](assets/js/trips.js) uses the [router](assets/js/router.js) and [station references](assets/js/journey.js). The router evaluates up to three rides with estimated walking connections.
- [Directory records](data/transport-records.json) use a separate [schema](data/schema.json) and [review process](docs/PROVENANCE_AND_REVIEW.md).
- [Local storage](assets/js/storage.js) holds preferences and saved items. The [service worker](sw.js) caches the app and tries both maps independently.

## Help improve coverage

Report a missing stop or route in Bangla or English. Include the direction, evidence and date. See the [contribution guide](CONTRIBUTING.md), [conduct guidelines](CODE_OF_CONDUCT.md), [security policy](SECURITY.md) and [release checklist](docs/RELEASE.md).

Next priorities are checking direction-specific routes with riders, improving walking connections and testing accessibility on lower-cost phones.

## License

Original code and documentation are [MIT licensed](LICENSE). See [third-party notices](THIRD_PARTY_NOTICES.md) for the map databases, station references, bus data and font.
