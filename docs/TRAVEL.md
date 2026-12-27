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
- The generator snaps district centres to the main connected road network, then runs directed Dijkstra with highway-class weights and a ferry penalty. Distances use the original road geometry. Shared paths are simplified to about 25 m for display. Coordinates are stored in tenths of district SVG units. Check the reported snap offsets when rebuilding.
- These paths model travel between towns. They omit turn restrictions, live closures and individual bus operators' stops. Highlighted places along the road are nearby landmarks. Ferry availability needs local confirmation. Rail and flight lines are schematic. Generic fares and durations use rough rates applied to road and ferry lengths.
- Cards compare the low end of each fare range and the sum of leg durations. The comfort card favors fewer changes among premium options. When priorities coincide, the same option may win more than once.

## Sample references

Route and order-of-magnitude checks used [Rajshahi–Chattogram buses](https://smartroutebd.com/en/buses/inter-city/rajshahi-to-chattogram?operator=shyamoli-nr-travels), [Rajshahi–Dhaka comparisons](https://unseenbd.com/en/route/rajshahi-to-dhaka), [Dhaka–Chattogram rail](https://www.ghuredekhabangladesh.com/en/train/dhaka-chattogram), [Cox’s Bazar rail](https://insidedhaka.com/others/dhaka-coxs-bazar-train-service/) and [Rajshahi–Chattogram flights](https://www.trip.com/flights/airport-rjh-cgp/). The samples are rounded planning scenarios. Check [Bangladesh Railway](https://eticket.railway.gov.bd/) and [Biman](https://www.biman-airlines.com/) for the actual travel date.

## যাচাই

সড়কপথে জেলার কেন্দ্রের কাছাকাছি রাস্তা ধরে আনুমানিক দূরত্ব দেখানো হয়। বাসভেদে পথ বদলাতে পারে। ট্রেন ও বিমানের সংযোগ প্রতীকী।

জেলা ও শহরের মানচিত্রে নাম, পথে পড়া এলাকা ও বদলের স্থান দেখানো হয়েছে। এই তথ্য থেকে নির্দিষ্ট দিনে সরাসরি যানবাহন, আসন বা ভাড়া নিশ্চিত করা যায় না। যাত্রার আগে কাউন্টার, ঘাট বা অপারেটরের সঙ্গে মিলিয়ে নিন।
