# Travel modes · যাত্রার ধরন

The release includes modeled examples alongside the Dhaka planner. The directory of official records remains separate. Every budget is in BDT. The comparisons cannot check seats, departures, through tickets or road conditions. Compare the operator's own ticket before paying.

## Local

The selector persists the city ID as `jonojatra.city`. The Dhaka tab owns the bus network, GPS, saved stop shortcuts, metro and street map. [Other cities](../data/cities/local.js) use their own illustrative stop sequences and point coordinates. Only stops within that city's lines can appear in that map. Each sample network needs connected lines with at most one interchange. Add a city's local name, stop list and service types, then run the city pair tests.

Dhaka transit estimates come from the [router](MAP_SOURCES.md). A displayed bus range allows an additional 15% for distance uncertainty. Metro amounts are unchanged. Other ride estimates use the vehicle minimum, cost per kilometre, speed and wait from the sample city module. Shared vehicles follow sample segments. Reserved vehicles and modeled Dhaka extras use endpoint distances with a detour allowance. The model includes a Dhaka congestion multiplier of 1.35 for supplemental road modes. These prices and operating assumptions are illustrative. The [Rajshahi local reporting](https://www.jugantor.com/country-news/1115592) describes fare variation for autos.

## Intercity

- [Hubs](../data/intercity/hubs.js) maps district IDs to approximate town centres and search aliases. Pins represent localities. Use the step panel for terminal names. Two terminals in one locality may share a marker.
- [Detailed corridors](../data/intercity/routes.js) contain hand-authored ranges and suggested operator enquiries. Road entries include kilometres, minutes, non-AC and AC ranges, waypoints and operators. Rail entries contain ranges in the order Shovon Chair, Snigdha and AC seat/berth. A missing class uses null. A class estimate does not guarantee that the named example train offers that class.
- A flight includes 90 minutes for the first check-in. Connections via Dhaka allow 120 minutes between flights, 90 minutes at the same rail hub or 150 minutes when switching terminals. Separate tickets, traffic and baggage can require more time. Surface travel to airports is excluded.
- The default road view uses [offline geometry](../data/intercity/roads.js) from © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), under ODbL 1.0. To rebuild, install Python packages `osmium` and `scipy`, download the [Bangladesh PBF](https://download.geofabrik.de/asia/bangladesh.html) and run `python scripts/prepare-roads.py bangladesh.osm.pbf`. Update the extract date in the notices and bump the service worker cache after refresh.
- The generator snaps district centres to the main connected road network, then runs directed Dijkstra with highway-class weights and a ferry penalty. Distances use the original road geometry. Overview paths use a 25 m simplification tolerance. Selected routes use a separate delta-encoded geometry with a simplification tolerance of about 1.3 m. These tolerances describe processing and do not guarantee positional accuracy. Check the reported snap offsets when rebuilding.
- These paths model travel between towns. They omit turn restrictions, live closures and individual bus operators' stops. Highlighted places along the road are nearby landmarks. Ferry availability needs local confirmation. Flight connections are schematic. Railway alignments show estimated routes between localities. Generic fares and durations use rough rates applied to road and ferry lengths.
- Cards compare the low end of each fare range and the sum of leg durations. The comfort card favors fewer changes among premium options. When priorities coincide, the same option may win more than once.

## Train finder and planning tools

The [offline train finder](../data/intercity/timetable.js) covers 80 directional terminal-to-terminal runs. Times and weekly closures come from Bangladesh Railway timetable 54, effective 10 March 2025 ([eastern zone](https://railway.gov.bd/pages/static-pages/691997bf933eb65569ddec51), [western zone](https://railway.gov.bd/pages/static-pages/691997b8933eb65569dde71d)). The board lists intermediate arrival and departure times for trains 701–704 from page 5 of the eastern timetable. Searches still use terminal pairs. No intermediate time is interpolated. Use a newer official notice or the ticket for actual travel. The finder is independent of the generic duration and fare cards.

Choose an origin, destination, date and earliest departure. Where the planner supports two train legs via Dhaka and the snapshot has no direct run, the finder pairs each departure with the earliest eligible onward train. It checks weekly closures on each leg's departure date, allows 90, 120 or 180 minutes to change, and excludes waits over 12 hours. Tickets must be checked separately. The [railway tracking instructions](https://railway.gov.bd/sites/default/files/files/railway.portal.gov.bd/page/234e838d_1b7e_4290_b5a7_e38abe133def/TTMS01.pdf) describe the SMS format. The app opens a draft and never sends a message itself. Charges and availability depend on the operator.

Arrival and departure calculations use the selected option's estimated duration. Intercity group totals assume full fares and transfer allowances per passenger. Return totals double the outbound range. No live inventory or discounts are inferred.

ট্রেনের সময়সূচি ১০ মার্চ ২০২৫ থেকে কার্যকর ৫৪ নং তালিকা থেকে নেওয়া। এটি সরাসরি চলাচলের তথ্য নয়। তারিখ ও সময় বেছে নিলে সাপ্তাহিক বন্ধ এবং ঢাকায় বদলের সময় মিলিয়ে সম্ভাব্য ট্রেন দেখা যায়। টিকিট কাটার আগে রেলওয়ের সঙ্গে মিলিয়ে নিন। এসএমএসের খসড়া পাঠালে চার্জ লাগতে পারে।

## Detailed maps and safety

Use the same PBF for all three builders. Run `python scripts/prepare-local.py bangladesh.osm.pbf` after editing local stops and `python scripts/prepare-rail.py bangladesh.osm.pbf` after editing railway corridors. Rebuild both highway files together with `scripts/prepare-roads.py`. Check snap offsets, rail distances and disconnected sections before shipping.

The local builder derives directed roads, short walking paths and a continuous MRT Line 6 alignment separately. Stops and pins are approximate and may sit off the mapped centreline. The intercity rail builder finds paths on the railway network near each town. Some stations are outside town centres. A short break near Srimangal on the Sylhet corridor is dotted. Travel estimates still come from the fare and schedule models. These paths cannot confirm the exact track or road used by a particular service.

Offline maps include the bundled route lines. Detailed background street tiles require internet access. Map zoom follows the cursor or pinch centre up to the native scale of zoom level 18.

The safety control shows mode-specific guidance, with no live incident or crime-rate feed. Emergency contacts and precautions can be checked against [Bangladesh Police](https://www.police.gov.bd/en/hot_line_number), [emergency services](https://www.gov.uk/foreign-travel-advice/bangladesh/getting-help) and [travel safety guidance](https://www.gov.uk/foreign-travel-advice/bangladesh/safety-and-security).

## Sample references

Route and order-of-magnitude checks used [Rajshahi–Chattogram buses](https://smartroutebd.com/en/buses/inter-city/rajshahi-to-chattogram?operator=shyamoli-nr-travels), [Rajshahi–Dhaka comparisons](https://unseenbd.com/en/route/rajshahi-to-dhaka), [Dhaka–Chattogram rail](https://www.ghuredekhabangladesh.com/en/train/dhaka-chattogram), [Cox’s Bazar rail](https://insidedhaka.com/others/dhaka-coxs-bazar-train-service/) and [Rajshahi–Chattogram flights](https://www.trip.com/flights/airport-rjh-cgp/). The samples are rounded planning scenarios. Check [Bangladesh Railway](https://eticket.railway.gov.bd/) and [Biman](https://www.biman-airlines.com/) for the actual travel date.

## যাচাই

সড়কপথে জেলার কেন্দ্রের কাছাকাছি রাস্তা ধরে আনুমানিক দূরত্ব দেখানো হয়। বাসভেদে পথ বদলাতে পারে। রেলপথ আনুমানিক। বিমানপথ প্রতীকী। অফলাইনে যাত্রাপথ দেখা যায়। রাস্তার বিস্তারিত পটভূমির জন্য ইন্টারনেট প্রয়োজন। মানচিত্রে নিরাপত্তা বোতাম চাপলে সাধারণ সতর্কতা ও জরুরি সেবার নম্বর পাবেন। এখানে অপরাধের সরাসরি খবর নেই।

জেলা ও শহরের মানচিত্রে নাম, পথে পড়া এলাকা ও বদলের স্থান দেখানো হয়েছে। এই তথ্য থেকে নির্দিষ্ট দিনে সরাসরি যানবাহন, আসন বা ভাড়া নিশ্চিত করা যায় না। যাত্রার আগে কাউন্টার, ঘাট বা অপারেটরের সঙ্গে মিলিয়ে নিন।
