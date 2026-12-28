import { stations, route as metroRoute } from './journey.js';

export const transferMinutes = 4;
const busSpeeds = { light: 15, normal: 10, heavy: 6 };

// Proximity estimates only. See docs/MAP_SOURCES.md for model assumptions.
export function distance(a, b) {
  const rad = Math.PI / 180;
  const d = Math.sin((a.lat - b.lat) * rad / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((a.lon - b.lon) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(d));
}

// Station IDs are ordered north to south. These pairs cross a fare band
// that the geographical approximation misses. Keep fares separate from timing.
const fareCorrections = new Map([
  ['2-5', 30], ['2-7', 40], ['2-10', 60], ['3-7', 30], ['3-10', 50],
  ['3-15', 80], ['4-9', 40], ['4-11', 50], ['4-14', 70], ['6-11', 40],
  ['6-13', 50], ['7-12', 40], ['7-14', 50], ['8-15', 50], ['9-13', 30],
  ['9-14', 40], ['10-14', 30], ['11-15', 30]
]);
const railKm = [0];
for (let i = 1; i < stations.length; i++) {
  railKm.push(railKm[i - 1] + distance(stations[i - 1], stations[i]) * 1.10);
}

export function metroEstimate(from, to) {
  if (![from, to].every(id => Number.isInteger(id) && stations[id]) || from === to) return null;
  const a = Math.min(from, to), b = Math.max(from, to);
  const km = railKm[b] - railKm[a];
  const fare = fareCorrections.get(a + '-' + b) ?? Math.min(100, Math.max(20, Math.round(km / 2) * 10));
  // Split the 35-minute end-to-end estimate between distance and station intervals.
  const ride = Math.round(35 * ((b - a) / (stations.length - 1) + km / railKm.at(-1)) / 2);
  return { km, fare, ride, wait: 6, minutes: ride + 6 };
}

export function busEstimate(km, traffic = 'normal') {
  const speed = Object.hasOwn(busSpeeds, traffic) ? busSpeeds[traffic] : busSpeeds.normal;
  const fare = Math.max(10, Math.round(km * 2.70));
  const ride = Math.ceil(km * 60 / speed);
  return { km, fare, ride, wait: 10, minutes: ride + 10 };
}

// Legacy entries are estimates in both directions. Explicit entries are exhaustive.
export function directions([name,keys,services]) {
  const rows=services ?? [{stops:keys},{stops:[...keys].reverse()}];
  if(!Array.isArray(rows)||!rows.length)throw new Error('Missing directions for '+name);
  for(const row of rows){
    if(!Array.isArray(row.stops)||row.stops.length<2||new Set(row.stops).size!==row.stops.length)
      throw new Error('Invalid stop sequence for '+name);
    if(row.source!=null||row.reviewed!=null){
      if(typeof row.source!=='string'||!row.source.trim()||!/^\d{4}-\d{2}-\d{2}$/.test(row.reviewed)||
        !Number.isFinite(Date.parse(row.reviewed))||new Date(row.reviewed).toISOString().slice(0,10)!==row.reviewed)
        throw new Error('Invalid review for '+name);
    }
  }
  return rows.map(row=>({
    name, keys:row.stops,
    review:row.source && row.reviewed ? {source:row.source,date:row.reviewed} : null
  }));
}

export function network(data) {
  const stops = new Map(stations.map(s => ['m' + s.id, { ...s, key: 'm' + s.id }]));
  for (const [key, [bn, en, lat, lon]] of Object.entries(data.stops)) {
    stops.set(key, { key, bn, en, lat, lon });
  }
  const edges = new Map([...stops.keys()].map(key => [key, []]));
  const metro = stations.map(s => 'm' + s.id);
  for (const entry of [['MRT Line 6', metro], ...data.lines]) {
    const rail = entry[1] === metro;
    for (const {name,keys:sequence,review} of directions(entry)) {
      const line = sequence.map(key => stops.get(key));
      for (let i = 0; i < line.length - 1; i++) {
        let km = 0;
        for (let j = i + 1; j < line.length; j++) {
          if (!rail) km += distance(line[j - 1], line[j]) * 1.18;
          const estimate = rail ? metroEstimate(line[i].id, line[j].id) : busEstimate(km);
          edges.get(line[i].key).push({
            name, mode: rail ? 'metro' : 'bus', stops: line.slice(i, j + 1),
            direction: line.at(-1), review, ...estimate
          });
        }
      }
    }
  }
  // Allow short walks between separate bus stops and MRT stations.
  const links = new Map();
  for (const s of stops.values()) {
    links.set(s.key, [...stops.values()].filter(t =>
      (s.id === undefined) !== (t.id === undefined) && distance(s, t) <= 0.5));
  }
  return { stops, edges, links };
}

function walk(a, b) {
  const km = distance(a, b) * 1.25;
  return { mode: 'walk', name: 'হাঁটা', stops: [a, b], km, minutes: Math.ceil(km * 15), fare: 0, wait: 0 };
}

function access(net, place) {
  const stop = net.stops.get(place.key);
  if (stop) return [stop, ...net.links.get(stop.key)];
  return [...net.stops.values()].filter(s => distance(s, place) <= 1);
}

function extend(prev, leg, change = 0) {
  return {
    walkKm: prev.walkKm + (leg.mode === 'walk' ? leg.km : 0),
    legs: [...prev.legs, leg], fare: prev.fare + leg.fare,
    minutes: prev.minutes + leg.minutes + change, changes: prev.changes + (change ? 1 : 0)
  };
}

function dominates(a, b) {
  return a.walkKm <= b.walkKm && a.minutes <= b.minutes && a.fare <= b.fare && a.changes <= b.changes;
}

// Preserve intermediate time/fare tradeoffs. Equivalent costs use the first path.
function insert(list, trip) {
  if (list.some(other => dominates(other, trip))) return;
  for (let i = list.length - 1; i >= 0; i--) {
    if (dominates(trip, list[i])) list.splice(i, 1);
  }
  list.push(trip);
}

export function findTrips(net, from, to, mode = 'all', traffic = 'normal', {directOnly=false,lessWalking=false}={}) {
  if (!from || !to || distance(from, to) < 0.015) return [];
  const ends = new Set(access(net, to).map(s => s.key));
  const blank = { walkKm: 0, legs: [], minutes: 0, fare: 0, changes: 0 };
  const results = [];
  let frontier = access(net, from).map(s =>
    s.key === from.key ? blank : extend(blank, walk(from, s)));

  for (let round = 0; round < (directOnly ? 1 : 3) && frontier.length; round++) {
    const next = new Map();
    for (const prev of frontier) {
      const last = prev.legs.at(-1);
      const at = last?.stops.at(-1) ?? net.stops.get(from.key);
      const boards = round && mode === 'all' ? [at, ...net.links.get(at.key)] : [at];
      for (const stop of boards) {
        const approach = stop === at ? prev : extend(prev, walk(at, stop));
        for (const edge of net.edges.get(stop.key)) {
          if (mode !== 'all' && edge.mode !== mode) continue;
          if (round && (last.name === edge.name || (stop !== at && last.mode === edge.mode))) continue;
          const end = edge.stops.at(-1);
          if (round === 2 && !ends.has(end.key)) continue;
          if (end.key === from.key || end.key === at.key) continue;
          const leg = edge.mode === 'bus' && traffic !== 'normal'
            ? { ...edge, ...busEstimate(edge.km, traffic) } : edge;
          const trip = extend(approach, leg, round ? transferMinutes : 0);
          if (results.some(r => dominates(r, trip))) continue;
          if (ends.has(end.key)) {
            insert(results, end.key === to.key ? trip : extend(trip, walk(end, to)));
          }
          if (directOnly || round === 2 || end.key === to.key) continue;
          // Incoming service determines the next legal boarding.
          const key = end.key + ':' + leg.name;
          if (!next.has(key)) next.set(key, []);
          insert(next.get(key), trip);
        }
      }
    }
    frontier = [...next.values()].flat();
  }
  return results.sort((a, b) => (lessWalking ? a.walkKm-b.walkKm : 0) || a.minutes - b.minutes || a.fare - b.fare || a.changes - b.changes);
}

export function easiestMetroRoute(trips) {
  const metroTrips = (trips || []).filter(t => t.legs?.some(l => l.mode === 'metro'));
  if (!metroTrips.length) return null;
  return metroTrips.toSorted((a, b) =>
    a.changes - b.changes ||
    (a.walkKm || 0) - (b.walkKm || 0) ||
    a.minutes - b.minutes ||
    a.fare - b.fare
  )[0];
}

function buildFeederLegs(net, p1, p2, traffic) {
  const d = distance(p1, p2);
  if (p1.key && p2.key && p1.key === p2.key || d < 0.05) return [];
  if (d <= 0.55) return [walk(p1, p2)];
  const km = d * 1.25;
  const isShort = km <= 3.5;
  const speed = isShort
    ? ({ light: 13, normal: 11, heavy: 9 }[traffic] || 11)
    : ({ light: 20, normal: 15, heavy: 10 }[traffic] || 15);
  const wait = isShort ? 3 : 6;
  const ride = Math.ceil(km * 60 / speed);
  const fare = isShort
    ? Math.max(20, Math.round((10 + 14 * km) / 5) * 5)
    : Math.max(15, Math.round((km * 3.2) / 5) * 5);
  const high = isShort
    ? Math.max(fare + 5, Math.ceil((fare * 1.25) / 5) * 5)
    : Math.max(fare + 10, Math.ceil((fare * 1.4) / 5) * 5);
  const feeder = {
    mode: isShort ? 'rickshaw' : 'leguna',
    name: isShort ? 'রিকশা / অটো ফিডার' : 'ফিডার বাস / লেগুনা / অটো',
    stops: [p1, p2],
    km,
    fare,
    high,
    ride,
    wait,
    minutes: ride + wait
  };
  if (net?.stops?.has(p1.key) && net?.stops?.has(p2.key)) {
    const directBus = findTrips(net, p1, p2, 'bus', traffic, { directOnly: true })[0];
    if (directBus && directBus.minutes <= feeder.minutes * 1.35) {
      return directBus.legs.map(l => ({
        ...l,
        high: l.mode === 'bus' ? Math.ceil(l.fare * 1.15) : l.fare
      }));
    }
  }
  return [feeder];
}

export function buildMetroAssistedTrip(net, from, to, traffic = 'normal') {
  if (!net || !from || !to) return null;
  const dDirect = distance(from, to);
  if (dDirect < 1.2) return null;
  const mrtStops = stations.map(s => net.stops.get('m' + s.id)).filter(Boolean);
  if (mrtStops.length < 2) return null;
  const HUB_IDS = new Set([0, 3, 5, 8, 10, 12, 14, 15]);
  const near = pt => mrtStops
    .map(s => ({ stop: s, km: distance(pt, s), penalty: HUB_IDS.has(s.id) ? 0 : 1.2 }))
    .sort((a, b) => (a.km + a.penalty) - (b.km + b.penalty))
    .slice(0, 3);
  const fromCandidates = near(from);
  const toCandidates = near(to);
  let best = null;
  let bestScore = Infinity;
  for (const a of fromCandidates) {
    if (a.km > 18) continue;
    for (const b of toCandidates) {
      if (b.km > 18 || a.stop.id === b.stop.id) continue;
      const dRail = distance(a.stop, b.stop);
      if (dRail < 1.5) continue;
      if (a.km + b.km >= dDirect * 1.1) continue;
      const est = metroEstimate(a.stop.id, b.stop.id);
      if (!est) continue;
      const railStops = metroRoute(a.stop.id, b.stop.id).map(s => net.stops.get('m' + s.id)).filter(Boolean);
      const access = buildFeederLegs(net, from, a.stop, traffic);
      const egress = buildFeederLegs(net, b.stop, to, traffic);
      const metroLeg = {
        mode: 'metro',
        name: 'এমআরটি লাইন ৬',
        stops: railStops,
        direction: railStops.at(-1),
        ...est,
        high: est.fare
      };
      const legs = [...access, metroLeg, ...egress];
      const rides = legs.filter(l => l.mode !== 'walk');
      const changes = Math.max(0, rides.length - 1);
      const walkKm = legs.reduce((s, l) => s + (l.mode === 'walk' ? l.km : 0), 0);
      const fare = legs.reduce((s, l) => s + l.fare, 0);
      const high = legs.reduce((s, l) => s + (l.high ?? l.fare), 0);
      const minutes = legs.reduce((s, l) => s + l.minutes, 0) + changes * transferMinutes;
      const km = legs.reduce((s, l) => s + l.km, 0);
      const candidate = {
        legs,
        walkKm,
        fare,
        high,
        minutes,
        km,
        changes,
        group: 1,
        assistedMetro: true,
        note: 'নিকটতম চালু এমআরটি লাইন ৬ স্টেশন সংযুক্ত ফিডার + মেট্রো পথ — ঢাকার যানজট এড়িয়ে দ্রুত ও আরামদায়ক যাত্রার জন্য।'
      };
      const score = minutes + (HUB_IDS.has(a.stop.id) ? 0 : 6) + (HUB_IDS.has(b.stop.id) ? 0 : 6);
      if (
        !best ||
        score < bestScore ||
        (score === bestScore && (candidate.changes < best.changes || candidate.fare < best.fare))
      ) {
        best = candidate;
        bestScore = score;
      }
    }
  }
  return best;
}

export function matchingFutureRail(a, b, lines, maxKm = 1.6) {
  if (!a || !b || !Array.isArray(lines) || !lines.length) return null;
  const statusRank = { 'under-construction': 0, planned: 1, 'proposed-monorail': 2 };
  let best = null;
  for (const line of lines) {
    if (!line?.stops || line.stops.length < 2) continue;
    let bestA = null, bestB = null;
    for (let i = 0; i < line.stops.length; i++) {
      const s = line.stops[i];
      const da = distance(a, s);
      const db = distance(b, s);
      if (!bestA || da < bestA.km) bestA = { stop: s, index: i, km: da };
      if (!bestB || db < bestB.km) bestB = { stop: s, index: i, km: db };
    }
    if (!bestA || !bestB || bestA.index === bestB.index) continue;
    if (bestA.km > maxKm || bestB.km > maxKm) continue;
    const candidate = {
      line,
      fromStop: bestA.stop,
      toStop: bestB.stop,
      stopsCount: Math.abs(bestB.index - bestA.index),
      accessKm: bestA.km + bestB.km,
      rank: statusRank[line.status] ?? 3
    };
    if (!best || candidate.rank < best.rank || (candidate.rank === best.rank && candidate.accessKm < best.accessKm)) {
      best = candidate;
    }
  }
  return best;
}
