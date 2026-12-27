# JonoJatra | Map and product plan

Proposed roadmap for the Bengali-first, offline-capable PWA. The first release should answer **“What transport information can I trust for this district?”** A later release can answer **“How do I get there?”** once the necessary journey data exists.

## Start with a district map

The v0.3 bundle lists 8 divisions and 64 districts. Of 13 records, five are tied directly to three districts, five describe division-wide gaps and three are national. There are no populated fare, route or timetable entries, verified hub coordinates or district polygons.

Use a lightweight, locally bundled interactive map of Bangladesh alongside the existing list. Districts are selectable areas. Shading describes **information coverage**, never service availability. A national railway link must not make every district appear served. Keep the directory available while boundary data is being reviewed.

## The first minute on mobile

1. Open to **কোথায় যাতায়াতের তথ্য খুঁজছেন?** with a search field, recent saved information and a **মানচিত্র | তালিকা** switch. Move release metrics below results. Keep the offline indicator and data date visible.
2. Type **ঢাকা** or **Dhaka**, or tap the map. Match the location directory independently of transport records so every district can be found. Show **ঢাকা জেলা** and **ঢাকা বিভাগ** as distinct choices. Selecting a division zooms to its districts.
3. Selecting a district highlights its outline and opens a bottom sheet. Show the district name, local result count and transport filters. Keep enough of the map visible to change selection. Offer explicit expand and collapse buttons alongside drag gestures.
4. Open a card to see what is known, which facts are missing, the source, review date and actions **সংরক্ষণ করুন** and **মূল উৎস দেখুন**. Back returns to the same map position, filters and scroll position.
5. On desktop, keep the results beside the map. Both layouts share the same selection. Panning alone never changes the results. Remember the preferred view when storage works.

### Example selected state using the current bundle

```text
  [ ঢাকা জেলা                       × ]
  [ মানচিত্র ]  [ তালিকা ]       অফলাইন

       Bangladesh district map
       Dhaka boundary highlighted
       [ + ] [ − ] [ পুরো দেশ ]

  ───────── ঢাকা জেলা · ৩টি তথ্য ─────────
  [ সব ] [ বাস ] [ মেট্রোরেল ] [ স্থানীয় ]

  ঢাকা মেট্রো এলাকার বাস ও মিনিবাস
  উৎসের লিংক আছে · ভাড়া যাচাই বাকি

  মেট্রোরেল · এমআরটি লাইন-৬
  ২০২২ সালের নোটিশ · বর্তমান তথ্য যাচাই বাকি

  স্থানীয় পরিবহন · তথ্য সংগ্রহ বাকি
  ────────────────────────────────────
  জাতীয় উৎস (৩)                     ▾
```

When offline, keep source details readable and explain that opening the original site needs internet. A saved item stores a reference to the bundled record. It does not download the linked website.

## Rules for trustworthy results

| Situation | What the user sees |
| --- | --- |
| A district has a verified direct record | **যাচাইকৃত তথ্য আছে**. Label each fare, route and schedule separately. |
| Only source links, stale or unverified direct records exist | **যাচাই বাকি**. Show the reason on the card. Never present a historical notice as today's schedule. |
| Only gap records or no direct records exist | **স্থানীয় তথ্য এখনো যোগ করা হয়নি**. Offer relevant division and national sources separately. |
| Filters hide all local matches | **এই ফিল্টারে কোনো ফল পাওয়া যায়নি** with a reset action that keeps the district selected. |
| Geometry fails to load | Switch to the searchable district list with the current filters intact. |

Use the first applicable coverage row for the legend. Base it on direct records before filtering. Label the legend **জেলার তথ্যের অবস্থা**. Pair colors with patterns and text. A selected outline is independent of coverage. Show filtered counts in the sheet. Gap notices never count as available services.

## Delivery order and release gates

### 1. Prepare the existing app

- Make the national toggle consistent across all locations, divisions and districts. Group national and division results separately. Keep saved selections in memory if persistence fails and explain they will expire.
- Scope service-worker cleanup to this installation's cache names. Check hidden controls in both themes. Test the app alongside a second PWA on the same origin.
- Use one selection state for search, map, directory and list. Distinguish division and district IDs in links, for example `#district=dhaka&mode=all`. Support browser Back and direct opening offline after first load.
- **Release gate** — all 64 districts are searchable in both languages and changing views preserves the same results.

### 2. Ship the offline coverage map

- Obtain a reusable district boundary dataset. Record publisher, source URL, edition, attribution, redistribution and simplification rights, reviewer and review date following [the review process](PROVENANCE_AND_REVIEW.md). Hold publication until approved.
- Join geometry to [locations.json](../data/locations.json) by reviewed district ID. Validate 64 unique IDs, no missing or extra districts, correct division membership and preservation of islands and multipart districts. Visually review borders at phone and desktop sizes.
- Generate a simplified SVG at build time with a path per district. Use a local JS module for selection, zoom and pan. This first version needs no remote tile requests, geocoder, account or location permission.
- Derive coverage in [data-engine.js](../assets/js/data-engine.js). Wire it into [app.js](../assets/js/app.js) and the existing directory. Cache the reviewed map and attribution with [sw.js](../sw.js). Keep a map failure from blocking installation of the core list.
- Provide visible focus, a keyboard-accessible district picker, screen-reader announcements, reduced motion and at least 44 × 44 CSS pixel controls. Allow zoom for small districts. Never require a precise tap or a drag.
- **Release gate** — after initial setup, reload in airplane mode, select Dhaka, read a saved source and switch to a district without direct records. Repeat with the map missing. Target at most 250 KB compressed for additional map assets and under 200 ms from selection to results on a representative budget Android phone.

### 3. Pilot verified places in Dhaka

Start with one corridor, proposed MRT Line 6. The existing 2022 notice is insufficient. Review current station names, coordinates, entrances, service status and reuse terms. Store stable stop IDs, bilingual names, district IDs, coordinates, source and review dates. Treat station centers and accessible entrances as different places.

Introduce **আমার কাছাকাছি** only after verified points exist. Ask for location on tap, calculate distance locally and discard precise coordinates after use. Offer manual station search when denied or inaccurate. Label distances as straight-line estimates. Show a street map only after selecting a provider with suitable attribution, privacy and offline terms.

**Release gate** — every published point has a reviewed source and position. A person can identify a station and understand whether its timetable and fare are available without granting location access.

### 4. Add journey planning when data supports it

Offer **কোথা থেকে** and **কোথায় যাবেন** for supported corridors. Begin with direct journeys. Require verified stop order, direction, service calendars and exceptions. Publish fare and duration only when backed by applicable data. Draw routes only from reviewed geometry. If coverage is incomplete, explain which part is missing and link to official guidance. Add transfers after interchange and walking connections are validated.

## How to decide whether the map helps

Run a proposed eight-person usability pilot with Bengali speakers including first-time and low-bandwidth users. Alternate whether people start in map or list view. Record task completion, time and misunderstandings without storing precise locations.

| Task | Proposed launch target |
| --- | --- |
| Find a Dhaka bus source | At least 7 of 8 succeed unaided within 30 seconds |
| Interpret a district with no local records | All 8 understand that transport may still exist |
| Decide whether the 2022 metro notice confirms today's service | All 8 recognize that it does not |
| Retrieve a saved source offline | At least 7 of 8 succeed unaided |

If the map slows common searches, keep search and list as the default and offer the map as an alternate view. Review these outcomes before investing in a street map or routing.
