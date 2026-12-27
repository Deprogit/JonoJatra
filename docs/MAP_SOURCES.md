# JonoJatra map and journey sources

## Districts

[data/district-map.json](../data/district-map.json) is adapted from [geoBoundaries gbOpen BGD ADM2](https://www.geoboundaries.org/api/current/gbOpen/BGD/ADM2/), boundary ID BGD-ADM2-16705992, representing 2020. Credit Bangladesh Bureau of Statistics and OCHA ROAP, [source dataset](https://data.humdata.org/dataset/administrative-boundaries-of-bangladesh-as-of-2015), [CC BY 3.0 IGO](https://creativecommons.org/licenses/by/3.0/igo/).

The [simplified boundary snapshot](https://www.geoboundaries.org/data/snapshots/1c423398df24ddf6e730b116567d2181c9782778d0459c3f3b76ca2f9f12b6bc/gbOpen/BGD/ADM2/geoBoundaries-BGD-ADM2_simplified.geojson) was converted to SVG path strings. Each polygon ring is closed independently with even-odd fill. Coordinates are rounded to integer units after projecting longitude as (lon − 88) × 910 and latitude as (27 − lat) × 1000. District spellings were reconciled with locations.json. Labels identify areas, not station positions. These generalized shapes are for discovery.

## Metro pilot

[Station data](../assets/js/journey.js) is a separate reference layer. Names, approximate coordinates and sequence are for browsing the Uttara North–Motijheel corridor. The station references panel links to the individual English Wikipedia station articles using each English name and the suffix “metro station”. Credit [Wikipedia contributors](https://en.wikipedia.org/wiki/MRT_Line_6), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Coordinates were rounded. For Bijoy Sarani, the article longitude conflicted with mapped station locations. This point instead uses [node 10294553601](https://www.openstreetmap.org/node/10294553601), © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL](https://opendatacommons.org/licenses/odbl/1-0/).

The diagram shows station order only. Nearby uses straight-line distances to approximate station points. It does not measure walking distance, confirm accessibility or assert that a station is open. Precise coordinates are not stored or sent to a routing service. Saved trips use endpoint identifiers on this device.

The [DMTCL fare page](https://dmtcl.gov.bd/pages/static-pages/6922df5a933eb65569e2169f) and [timetable](https://dmtcl.gov.bd/pages/static-pages/6922df5f933eb65569e218ed) were checked by page title. The planner links out to the operator. Published fares, schedules and live service notices are not copied into the bundle. The existing transport record review policy remains in effect.

## Release checks

Run `node --test`. For each update, check renamed districts, island shapes, stop order, coordinate conflicts and linked sources. Keep endpoint identifiers stable across releases. Increment the worker cache version and matching asset test when publishing changes. Test offline reloads after the service worker has installed. If the optional map is unavailable, users can still search the directory.


## Dhaka street layer

[data/dhaka.json](../data/dhaka.json) contains a cropped, simplified streets and transport extract. © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Tiles by [OpenFreeMap](https://openfreemap.org/) and [OpenMapTiles](https://openmaptiles.org/). Source snapshot `20261220_080001_pt`, zoom 12 tiles x 3074–3078, y 1767–1770, with zoom 11 outer coverage x 1535–1541 and y 883–885. Features were grouped by drawing style, converted into local path coordinates at 1024 units per tile and clipped when drawn. The JSON is the complete derived database for this layer.

The metro overlay connects approximate station points in order. It is a visual guide, without track geometry, operating status or street-level instructions. Rail stations and ferry terminals in the optional layer are map features. Check with the operator before relying on a connection. Walking and other external direction links open Google Maps. Location checks are initiated by the passenger, and GPS suggestions require confirmation before changing journey progress. The device's coordinates are never written to saved trips or included in shared links.

## Bus and metro planning in v0.6

[Selected Dhaka services](../data/bus-network.json) are a separate community reference layer adapted from [Muhtashim Shahrier's 2025 stop sequences and coordinates](https://github.com/muhtashimshahrier/dhaka-bus-access-heatmap/tree/d9b22bc5f2d4a67793d9b73c97aaedce2857179f/data). [MIT notice](BUS-LICENSE.txt). Geocoding and additional area references including Airport, Azampur and Khilkhet include © OpenStreetMap contributors, ODbL as above. The modified JSON is available here for reuse under ODbL with the accompanying MIT notice.

The app uses 47 selected Greater Dhaka bus service segments (covering Dhaka city, Gazipur, Tongi, Savar, Ashulia, Dhamrai, Narayanganj, Demra, Purbachal, Keraniganj, Nawabganj, and Dohar) and 16 metro stations, covering 199 distinct planning points. Incorrect geocodes and outlying stops were omitted. Shared bus and metro names use a common interchange point. Stop sequences can omit intermediate stops. The router assumes reversibility only for legacy entries. The data has not been field-checked for current operations, boarding sides, footpaths, accessibility, actual route lengths or operating hours.

## Routing and cost assumptions

The [router](../assets/js/router.js) searches up to three boardings. It keeps alternatives by elapsed minutes, single-ticket cost, transfers and walking distance. Choices highlight fastest, lowest fare and fewest changes. Ties can share a representative service. A journey can start or finish on foot from any stop within 1 km of a pin. Named bus stops within 500 m of a metro station can connect on foot at either end or between modes. Limits use straight-line distance. Walking estimates add 25% and assume 4 km/h. No street connectivity, entrance or crossing is verified.

Each boarding adds a wait (bus 10 minutes, MRT 6). Each change adds 4 minutes separately from the wait and any walking. Ride times are rounded per boarding. These estimates assume service is running. They do not use live traffic, departure times or closures.

- Bus distance sums consecutive stop distances plus 18%. The [September 2026 diesel city bus rate](https://www.bssnews.net/news/427466) is applied at BDT 2.70/km, rounded to the nearest taka with a model minimum of BDT 10 per bus. Vehicle class and individual operator exceptions are unavailable. Light, normal and heavy traffic use illustrative speeds of 15, 10 and 6 km/h. These affect routing and time only.
- MRT distances add 10% to successive station distances. The baseline uses the [reported per-kilometre rate](https://www.bssnews.net/news-flash/80988), rounded to ten taka and bounded by BDT 20 and 100. The model corrects 18 underestimated pairs using fare facts compared with [MetroPoth](https://metropoth.com/blog/dhaka-metro-rail-fare-chart) and [Metro Rail Dhaka](https://metroraildhaka.com/fares/). These are secondary references, separate from the official directory. Review all pairs again if station IDs, geography or tariffs change.
- The full-line ride is modeled at 35 minutes using the [published journey estimate](https://metroraildhaka.com/fares/). Half is distributed by distance and half by station intervals. This interpolation accounts for varying stop spacing. The combined planner and MRT view share the same model. The pass comparison applies 10% only to the metro fare. Student guidance is conditional and excluded from ranking.

## Direction review

A legacy bus entry contains the service name and a list of stop keys. Both directions are unconfirmed. A third field can supply the complete array of allowed directions. Each object has an ordered `stops` array. One object means one-way, and a second object describes the actual return sequence. The first list remains the outward reference. Explicit directions replace all inferred ones.

For a reviewed direction, supply both `source` (public evidence reference) and `reviewed` (YYYY-MM-DD). Omit both for unconfirmed directions. The review applies only to that stop order. Fares, times, boarding sides and walking connections require separate evidence.

1. Start with Mirpur 1 to Motijheel. Record the vehicle name, terminal, boarding side, ordered stops, date and public evidence for each direction in the route correction issue. Omit personal details.
2. Check reuse permission and compare the proposed sequence with the current stops. Confirm reverse-only stops separately. Leave unresolved services unconfirmed.
3. Include the evidence and reviewer in the pull request. Run the routing tests and check the network map, boarding direction, interchange and return journey offline before merging.
4. On release, refresh the service worker revision and confirm the coverage panel reflects the reviewed directions. Reopen the issue if newer observations conflict.
