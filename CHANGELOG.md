# Changelog

## 0.6.5 · Detailed routes, train connections and commuter tools

- Search for districts and terminals in Bangla or English, pick a frequent route and jump between the map, fare comparison and directions.
- Zoom into detailed offline road routes, local walking paths and MRT Line 6. Explore estimated rail alignments for 59 intercity corridors.
- Check 80 directional train services, weekly closures and overnight connections. Open an SMS draft for train tracking.
- Plan a group budget, calculate departure or arrival time, compare lower-walking and direct journeys, and add supported local connections to terminals.
- Use optional GPS reminders before getting off and open Bangla safety guidance from the map.

The train finder uses [Bangladesh Railway timetable 54](docs/TRAVEL.md), effective 10 March 2025. Check current service, prices and seats before travel. Map paths are estimates. Safety tips are general guidance, and GPS reminders can be missed.

## 0.6.4 · Dhaka–all districts bus & Bangladesh Railway fares, Dhaka future MRT/Monorail, Dhaka govt records & update controls

- Added **all 61 direct highway-connected Dhaka ↔ District bus routes** (`data/intercity/routes.js`) with BRTA-calibrated 2025–26 Non-AC & AC fares, accurate Dhaka departure terminals (`গাবতলী`, `সায়েদাবাদ`, `যাত্রাবাড়ী`, `মহাখালী` in `assets/js/options.js`), major bus operators, and an offline searchable **ঢাকা থেকে সব জেলার বাস রুট ও সর্বশেষ ভাড়া** directory (`#bus-directory`) in the Services tab with division filters and 1-tap map view.
- Added **58 nationwide Bangladesh Railway intercity routes** (`data/intercity/routes.js`), **45 rail-connected district hubs** (`data/intercity/hubs.js`), and **latest post-May 2024 fares** (including 15% AC VAT and Padma Bridge direct routes such as Jahanabad & Ruposhi Bangla Express) with an offline searchable **বাংলাদেশ রেলওয়ে · সব আন্তঃজেলা রুট ও সর্বশেষ ভাড়া** directory in the Services tab and 1-tap map view.
- Added **Dhaka under-construction & planned Metro Rail lines** (`MRT Line 6 Kamalapur extension`, `MRT Line 1 Airport & Purbachal`, `MRT Line 5 North & South`, `MRT Line 2`, `MRT Line 4`) and **DTCA–BUET proposed Dhaka Monorail priority routes** (`MR-9`, `MR-18`, `MR-6` + 18-route masterplan summary) in `data/future-rail.js`, with interactive dashed map overlays, status badges, and station lists inside the Dhaka Metro view.
- Added **8 official Dhaka District government records** (`datasetVersion: 0.4.0-data`) in `data/transport-records.json` covering DTCA Rapid Pass (`rapidpass.com.bd`), BRTC (`brtc.gov.bd`), DTCA Nagar Paribahan & Monorail (`dtca.gov.bd`), DMTCL under-construction MRT lines (`dmtcl.gov.bd`), Bangladesh Railway Dhaka hubs (`railway.gov.bd`), BIWTA Sadarghat (`biwta.gov.bd`, helpline `16113`), and Dhaka District + all 5 Upazilas (`dhaka.gov.bd`).
- Added prominent in-app `↻ আপডেট যাচাই করুন` ("Check for updates") controls with live inline version & status feedback inside the Services tab (`#app-update-card`), site footer, and Install/App guide dialog alongside Settings.
- Updated the PWA application name (`manifest.webmanifest` and iOS web app title) to **`JonoJatra - জনযাত্রা`**.

## 0.6.3 · In-app update notifications & 1-tap PWA updates

- Added a non-blocking floating in-app update banner (`নতুন আপডেট প্রস্তুত!`) displaying the incoming release version with 1-tap `এখনই আপডেট করুন` and `পরে` actions.
- Added a manual `আপডেট যাচাই করুন` button in the Settings menu alongside automatic background checks on tab resume, reconnection, and periodic intervals.
- Updated `sw.js` to wait for user confirmation on upgrades (while activating immediately on first-ever install) and cleanly activate + reload on `skip-waiting`.

## 0.6.2 · Interactive maps, Rajshahi city & upazila coverage, calibrated fares

- Upgraded mobile and desktop maps to larger full-bleed views with 1-tap full-screen expand mode, mobile sheet handle, 2-finger pinch-to-zoom, double-tap zoom, and floating GPS location buttons.
- Added Google Maps-style interactive transit place cards on Dhaka, divisional city, and intercity maps showing local transport modes, serving lines, corridor links, estimated fares, and one-tap start/destination/walking actions.
- Expanded Rajshahi from 17 to 66 stoppages covering major city junctions, Varendra University (permanent campus), Khorkhori Bypass, Belpukur Bypass, hospitals/colleges, and all 9 Rajshahi Upazilas with bundled OpenStreetMap road geometry and Banglish search aliases.
- Recalibrated local and upazila fares (`cityFareProfiles`) across Rajshahi and all divisional cities to align with current RCC/BRTA and street transport rates, and switched >15 km Rajshahi upazila routes to upazila bus & shared CNG/Mahindra modes.

## 0.6.1 · Public beta release

- Added English and Bangla setup instructions, contribution forms, project licensing and third-party notices.
- Added schema checks, mobile browser coverage, offline reload tests and a GitHub Pages workflow.
- Generate the deployed cache revision from the bundled files. Keep the dataset review date independent of app releases.

## 0.6.0 · Local development milestone

- Combined selected Dhaka buses and MRT Line 6 in the planner with alternative routes, estimated fares and journey guidance.
- Added offline map layers, district exploration and saved trips.
