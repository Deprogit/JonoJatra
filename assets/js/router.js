import { stations } from './journey.js';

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
