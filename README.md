# JonoJatra · জনযাত্রা

[বাংলা](README.bn.md) · [Contribute](CONTRIBUTING.md) · [Data sources](docs/MAP_SOURCES.md) · [Release notes](CHANGELOG.md)

JonoJatra is a Bangla-first public transport planner for Bangladesh. Compare bus and metro journeys in Dhaka, explore all 64 districts and find links to operator services. The app runs in your browser and can work offline after the first successful load.

Use **লোকাল** for Dhaka or the sample networks in Rajshahi, Chattogram, Sylhet, Khulna, Barishal, Rangpur and Mymensingh. The city selection persists on this device. Switch to **আন্তঃজেলা** for district and terminal search, fare ranges, connections and map comparisons. Try Rajshahi to Chattogram, Rajshahi to Dhaka or Dhaka to Cox’s Bazar. [Travel data and assumptions](docs/TRAVEL.md) explains the sample corridors and distance-based fallback for other pairs.

**Public beta v0.6.5** covers 26 selected bus services and 16 MRT Line 6 stations across 107 planning points. Try Mirpur 1 → Motijheel and switch between the fastest route and the cheaper direct bus.

Times, fares and walking distances are estimates. Bus directions without explicit evidence are assumed reversible and can omit stops. Confirm current operations with the operator. District boundaries and links do not establish nationwide routing or verified timetables. External services need internet access. See [privacy](PRIVACY.md) before sharing a trip.

## Plan a daily trip

In Dhaka, use **কম হাঁটা** to prioritize estimated walking distance or **সরাসরি যান** for a single ride. Access walks are still possible. **ফেরার পথ দেখুন** searches in the other direction. **আমার যাতায়াত** combines pinned places, saved routes and a commuting budget. Set a target arrival time to include preparation and extra transfer minutes.

During guidance, enable GPS and **নামার আগে সংকেত** to get a proximity warning for the current ride. Keep the app visible, advance through the steps and confirm the stop yourself. Select a suggested nearby stop to replan from there. Alerts depend on the device and can be missed.

Under passenger services, open **যাত্রার তথ্য ও অফলাইন প্যাকেজ** for coverage, approximate terminal searches and downloadable city JSON references. The app still updates its own cache automatically. In intercity planning, expand **টার্মিনাল পর্যন্ত ও পরের পথ** to add local legs where names match. The combined budget only includes selected segments and excludes additional terminal buffers.

## Run locally

From a checkout with Node.js 22.13 or newer, run `npm run dev` and open [localhost](http://127.0.0.1:8080/). No install step is needed to serve the app. Alternatively, use `php -S 127.0.0.1:8080` from the project root. Use HTTP on localhost or HTTPS on a host so the service worker can run.

## Use the maps offline

Open the app online and wait for the check mark confirming both maps are stored. Use **আবার চেষ্টা করুন** to retry an interrupted download. Reconnecting also retries missing layers. Clearing browser data or losing cached files requires another online visit.

Under **এলাকা**, select a district to see its boundary and directory coverage. Choose Dhaka and **ঢাকার বাস ও মেট্রো দেখুন** to open all 107 planning points. Use the map menu to isolate a bus service or MRT Line 6, zoom in and tap a stop to see connecting services. Select **যাত্রাপথ** to return to your itinerary. Detailed paths use mapped streets and tracks where available. Actual operator routes and boarding points can differ.

## Plan a metro trip

Open **মেট্রো** and search in English or Bangla. Choose **শুরু** for the start or **গন্তব্য** for the destination. Enter selects the first match, alternating between the start and destination. You can also use the dropdowns, station pins, GPS or saved trips. The selected pair stays in the URL.

The [Line 6 board](docs/METRO_SERVICE.md) estimates departures and arrivals in Dhaka time. It checks the app's schedule file approximately every 30 seconds while visible. The current release has no live operator feed. Confirm disruptions, holiday changes and last trains with DMTCL.

## Find nearby stops

**আমার অবস্থান** takes one location fix for the start of a trip. **কাছের স্টপ · GPS** keeps up to five nearby bus or metro stops current. The metro tab offers up to three stations. Both lists use straight-line distances within 2 km. The blue circle reflects the device's reported uncertainty. Fixes older than 15 seconds or less precise than 100 m are withheld. In metro guidance, a station change requires your confirmation.

Use HTTPS or localhost, allow location access and keep the app visible. Offline updates depend on the device supplying location fixes. Close the list or turn GPS off to stop tracking.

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
