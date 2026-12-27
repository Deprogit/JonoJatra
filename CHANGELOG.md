# Changelog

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
