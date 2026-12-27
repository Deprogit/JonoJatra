/**
 * Fetches real OpenStreetMap road-following geometries via OSRM for:
 *  - All 7 non-Dhaka divisional cities' corridor edges -> data/cities/roads.json
 *  - Dhaka bus network edges & MRT Line 6 segments -> data/dhaka-routes.json
 *
 * Run: node scripts/fetch-city-roads.mjs
 */
import fs from 'node:fs';
import { cities } from '../data/cities/local.js';
import { stations } from '../assets/js/journey.js';

const busNet = JSON.parse(fs.readFileSync(new URL('../data/bus-network.json', import.meta.url), 'utf8'));
const dhakaStops = new Map();
for (const [k, [bn, en, lat, lon]] of Object.entries(busNet.stops)) dhakaStops.set(k, { bn, en, lat, lon });
for (const s of stations) dhakaStops.set('m' + s.id, { lat: s.lat, lon: s.lon, bn: s.bn, en: s.en });

function roundPt([lon, lat]) {
  return [Math.round(lat * 1e5) / 1e5, Math.round(lon * 1e5) / 1e5];
}

// Douglas-Peucker simplification in degrees (~0.00008 deg ≈ 8m) to keep offline bundle compact yet road-accurate.
function simplify(pts, eps = 0.00008) {
  if (pts.length <= 2) return pts;
  const [x1, y1] = pts[0];
  const [x2, y2] = pts[pts.length - 1];
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy || 1e-12;
  let maxDist = 0;
  let idx = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i];
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    const d = Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
    if (d > maxDist) {
      maxDist = d;
      idx = i;
    }
  }
  if (maxDist > eps) {
    return [...simplify(pts.slice(0, idx + 1), eps).slice(0, -1), ...simplify(pts.slice(idx), eps)];
  }
  return [pts[0], pts[pts.length - 1]];
}

async function fetchEdge(a, b, attempt = 0) {
  const url = `https://router.project-osrm.org/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?overview=full&geometries=geojson`;
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'JonoJatra-Build/0.6.6 (+https://github.com/Deprogit/JonoJatra)' },
      signal: AbortSignal.timeout(15000)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const coords = data?.routes?.[0]?.geometry?.coordinates;
    if (Array.isArray(coords) && coords.length >= 2) {
      const pts = simplify(coords.map(roundPt));
      // Pin exact start/end stop coordinates so routes connect cleanly to pins
      pts[0] = [Math.round(a.lat * 1e5) / 1e5, Math.round(a.lon * 1e5) / 1e5];
      pts[pts.length - 1] = [Math.round(b.lat * 1e5) / 1e5, Math.round(b.lon * 1e5) / 1e5];
      return pts;
    }
  } catch (err) {
    if (attempt < 2) {
      await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
      return fetchEdge(a, b, attempt + 1);
    }
    console.warn(`Fallback straight segment for ${a.bn || ''} -> ${b.bn || ''}: ${err.message}`);
  }
  return [
    [Math.round(a.lat * 1e5) / 1e5, Math.round(a.lon * 1e5) / 1e5],
    [Math.round(b.lat * 1e5) / 1e5, Math.round(b.lon * 1e5) / 1e5]
  ];
}

async function runBatch(items, worker, concurrency = 5) {
  const out = new Array(items.length);
  let cursor = 0;
  async function next() {
    while (cursor < items.length) {
      const i = cursor++;
      out[i] = await worker(items[i]);
      await new Promise((r) => setTimeout(r, 80));
    }
  }
  await Promise.all(Array.from({ length: concurrency }, next));
  return out;
}

// 1. Other 7 divisional cities
const cityTasks = [];
for (const [cityId, c] of Object.entries(cities)) {
  if (cityId === 'dhaka') continue;
  const seen = new Set();
  for (const line of c.lines) {
    for (let i = 0; i < line.length - 1; i++) {
      const u = Math.min(line[i], line[i + 1]);
      const v = Math.max(line[i], line[i + 1]);
      const key = `${u}-${v}`;
      if (seen.has(key)) continue;
      seen.add(key);
      cityTasks.push({ cityId, key, a: c.stops[u], b: c.stops[v] });
    }
  }
}

console.log(`Fetching ${cityTasks.length} road edges for 7 divisional cities...`);
const cityResults = await runBatch(cityTasks, async (t) => ({ ...t, pts: await fetchEdge(t.a, t.b) }), 5);
const cityRoads = {};
for (const r of cityResults) {
  if (!cityRoads[r.cityId]) cityRoads[r.cityId] = {};
  cityRoads[r.cityId][r.key] = r.pts;
}
fs.writeFileSync(new URL('../data/cities/roads.json', import.meta.url), JSON.stringify(cityRoads));
console.log('Wrote data/cities/roads.json:', fs.statSync(new URL('../data/cities/roads.json', import.meta.url)).size, 'bytes');

// 2. Dhaka bus & metro edges
const dhakaSeen = new Set();
const dhakaTasks = [];
for (const [, keys] of busNet.lines) {
  for (let i = 0; i < keys.length - 1; i++) {
    const u = keys[i] < keys[i + 1] ? keys[i] : keys[i + 1];
    const v = keys[i] < keys[i + 1] ? keys[i + 1] : keys[i];
    const key = `${u}|${v}`;
    if (dhakaSeen.has(key)) continue;
    dhakaSeen.add(key);
    dhakaTasks.push({ key, a: dhakaStops.get(u), b: dhakaStops.get(v) });
  }
}
for (let i = 0; i < stations.length - 1; i++) {
  const u = 'm' + i;
  const v = 'm' + (i + 1);
  const key = `${u}|${v}`;
  if (dhakaSeen.has(key)) continue;
  dhakaSeen.add(key);
  dhakaTasks.push({ key, a: dhakaStops.get(u), b: dhakaStops.get(v) });
}

console.log(`Fetching ${dhakaTasks.length} road edges for Dhaka bus & metro corridors...`);
const dhakaResults = await runBatch(dhakaTasks, async (t) => ({ ...t, pts: await fetchEdge(t.a, t.b) }), 5);
const dhakaRoads = {};
for (const r of dhakaResults) {
  dhakaRoads[r.key] = r.pts;
}
fs.writeFileSync(new URL('../data/dhaka-routes.json', import.meta.url), JSON.stringify(dhakaRoads));
console.log('Wrote data/dhaka-routes.json:', fs.statSync(new URL('../data/dhaka-routes.json', import.meta.url)).size, 'bytes');
