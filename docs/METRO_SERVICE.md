# MRT Line 6 schedule and station reports

The [Metro tab](../assets/js/metro.js) calculates estimates locally from [the service file](../data/metro-service.json). This is a planning model separate from the official transport directory. No operator telemetry is connected. The distributed file has no station reports or date exceptions.

## Basis and limits

The December 2026 planning snapshot uses terminal hours and recurring frequency bands reported by [Metro Dhaka](https://metrodhaka.com/schedule/) and [Dhaka Metro Live](https://dhakametro.live/en/timetable/). Both refer to the [DMTCL timetable](https://dmtcl.gov.bd/pages/static-pages/6922df5f933eb65569e218ed). Direct verification of the operator page was unavailable during implementation. Check [operator notices](https://dmtcl.gov.bd/) before relying on the last train, holiday service or a disruption. The revision is the app data revision, not the operator's publication date.

Each direction starts with the first terminal departure, advances by the applicable interval and stops at the last terminal departure. These calculations cannot establish the exact departure of an individual train. Intermediate station offsets and riding times use the [same model as the planner](MAP_SOURCES.md). The board uses Asia/Dhaka, even if the browser is in another time zone. A device clock error affects these calculations.

## Updating the service file

- Set **revision** to an ISO 8601 timestamp with an explicit offset. Older revisions cannot replace the stored timetable.
- Each day has two rows. The first is Uttara North toward Motijheel. The second is the reverse. Each row starts with the first and last departure in local HH:mm, followed by pairs of inclusive end time and interval in minutes. End times must increase and finish at the last departure.
- **weekday** covers Sunday through Thursday. Use separate **friday** and **saturday** rows. In **exceptions**, use a local YYYY-MM-DD key with a replacement pair of rows or null for a closed day. Review sources, effective dates and reuse terms before publication.
- Verify changes with `npm run check`. The cached base file supports first use offline after installation. When the visible Metro tab opens, reconnects, or refreshes, it requests the same-origin `data/metro-service.json?refresh=1` without the service worker cache. The app polls about every 30 seconds and recalculates the display every five seconds. The static site will return the same data until a maintainer publishes an update.

## Optional live integration

A hosting service can respond to the refresh URL with the full timetable plus **reports** from an authorized upstream provider. Keep provider credentials on the server. Return JSON with Cache-Control set to no-store. The browser sends no station selection or GPS coordinates in this request.

Each report needs a numeric **station** ID (0–15), **towards** (terminal ID 0 or 15), **observedAt**, **expiresAt**, and either a **departure** timestamp or **suspended** set to true. Use ISO 8601 with explicit offsets. Reports older than two minutes, already expired, in the future, on another platform, or predicting a departure more than one hour away are ignored. Never populate reports with interpolated times. Reports are excluded from saved timetable revisions and are not displayed offline.

For testing, [the browser smoke test](../scripts/smoke.mjs) injects a temporary report only on its loopback server.
