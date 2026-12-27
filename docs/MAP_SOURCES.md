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

The app uses 26 selected bus service segments and 16 metro stations, covering 107 distinct planning points. Incorrect geocodes and outlying stops were omitted. Shared bus and metro names use a common interchange point. Stop sequences may omit intermediate stops and are assumed reversible. The data has not been field-checked for current operations, boarding sides, footpaths, accessibility, actual route lengths or operating hours.

The journey planner considers up to three rides. Coordinates connect to the nearest six candidate points within one kilometre straight-line distance. The travel model assumes 4 km/h walking, 10 km/h bus travel, 2.5 minutes per metro interval, waits of 10 minutes per bus and 6 minutes per metro and 4 minutes per transfer. It increases straight-line segment lengths by 25% for walking, 18% for bus and 10% for metro. These are planning assumptions. Bus fares use the [reported September 2026 diesel city bus tariff](https://www.bssnews.net/news/427466), rounded to whole taka, with a minimum per boarding. Metro estimates use the [reported per-kilometre rate](https://www.bssnews.net/news-flash/80988) rounded to ten taka within a 20–100 taka range. No operator fare table is reproduced. Discounts, premium services and special fares are excluded.

GPS tracking is opt-in and remains on the device. End the journey or leave the planner to stop it. For this planner, saved endpoints are limited to public stop identifiers. Arbitrary pins and personal GPS coordinates are never persisted.
