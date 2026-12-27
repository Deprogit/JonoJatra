/**
 * OpenStreetMap high-resolution road tile layer + road geometry helpers.
 * Works seamlessly online (live OSM tiles z8..z18) and gracefully degrades offline
 * using bundled vector tiles and pre-fetched OSM road geometries.
 */

import networks from '../../data/cities/streets.js';

export function streetEdge(city,a,b,mode='bus'){
  const key=s=>s?.key??(Number.isInteger(s?.id)?'m'+s.id:null);
  const net=networks[mode==='metro'?'metro':mode==='walk'?city+'Walk':city];
  const ids=net?.[1][key(a)+'|'+key(b)];
  if(!ids)return null;
  const points=[];
  for(const i of ids)points.push(...net[0][i].slice(points.length?1:0));
  return points;
}

export function focalZoom(rect,initial,zoom,x,y){
  const unit=initial.u, next=unit*initial.zoom/zoom;
  const cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
  return [zoom,initial.dx+(initial.midX-cx)*unit-(x-cx)*next,
    initial.dy+(initial.midY-cy)*unit-(y-cy)*next];
}

const TILE_URL = (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
const MAX_CACHE = 180;
const imageCache = new Map();
const liveRouteCache = new Map();

export function lonToTileX(lon, z) {
  return Math.floor(((lon + 180) / 360) * 2 ** z);
}

export function latToTileY(lat, z) {
  const rad = (lat * Math.PI) / 180;
  return Math.floor(((1 - Math.asinh(Math.tan(rad)) / Math.PI) / 2) * 2 ** z);
}

export function tileBounds(z, x, y) {
  const n = 2 ** z;
  const west = (x / n) * 360 - 180;
  const east = ((x + 1) / n) * 360 - 180;
  const north = (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI;
  const south = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + 1)) / n))) * 180) / Math.PI;
  return { north, south, west, east };
}

function getCachedImage(z, x, y, onReady) {
  const key = `${z}/${x}/${y}`;
  if (imageCache.has(key)) {
    const entry = imageCache.get(key);
    imageCache.delete(key);
    imageCache.set(key, entry);
    return entry;
  }
  if (navigator.onLine === false) return null;
  const img = new Image();
  img.decoding = 'async';
  // Send default Referer so tile.openstreetmap.org requests comply with OSM's Tile Usage Policy.
  const entry = { img, ready: false, failed: false };
  img.onload = () => {
    entry.ready = true;
    onReady?.();
  };
  img.onerror = () => {
    entry.failed = true;
  };
  img.src = TILE_URL(z, x, y);
  imageCache.set(key, entry);
  if (imageCache.size > MAX_CACHE) {
    const oldest = imageCache.keys().next().value;
    imageCache.delete(oldest);
  }
  return entry;
}

/**
 * Draws crisp OSM street tiles onto Dhaka's Web Mercator canvas (#streets).
 * World units are zoom-12 pixels (1024 units/tile) anchored at tx0=3074, ty0=1767.
 */
export function drawCanvasRoadTiles(ctx, { w, h, cx, cy, scale, onLoad, limit=18 }) {
  if (!w || !h || !scale || navigator.onLine === false) return;
  // At scale=1, 1 zoom-12 tile (1024 world units) is 1024 CSS px = 4x a 256px tile => z14.
  const exactZ = 12 + Math.log2(scale * 4 * Math.min(1.5, devicePixelRatio || 1));
  const z = Math.max(12, Math.min(limit, Math.round(exactZ)));
  const factor = 2 ** (z - 12);
  const tileWorld = 1024 / factor;
  const leftWorld = cx - w / (2 * scale);
  const rightWorld = cx + w / (2 * scale);
  const topWorld = cy - h / (2 * scale);
  const bottomWorld = cy + h / (2 * scale);

  const minTx = Math.floor((3074 + leftWorld / 1024) * factor);
  const maxTx = Math.floor((3074 + rightWorld / 1024) * factor);
  const minTy = Math.floor((1767 + topWorld / 1024) * factor);
  const maxTy = Math.floor((1767 + bottomWorld / 1024) * factor);

  const count = (maxTx - minTx + 1) * (maxTy - minTy + 1);
  if(count>42&&z>12)return drawCanvasRoadTiles(ctx,{w,h,cx,cy,scale,onLoad,limit:z-1});
  if (count > 42 || count <= 0) return;

  const sizePx = tileWorld * scale;
  for (let tx = minTx; tx <= maxTx; tx++) {
    for (let ty = minTy; ty <= maxTy; ty++) {
      const worldX = (tx / factor - 3074) * 1024;
      const worldY = (ty / factor - 1767) * 1024;
      const sx = w / 2 + (worldX - cx) * scale;
      const sy = h / 2 + (worldY - cy) * scale;
      const entry = getCachedImage(z, tx, ty, onLoad);
      if (entry?.ready) {
        ctx.drawImage(entry.img, sx, sy, sizePx + 0.6, sizePx + 0.6);
      } else if (z > 12) {
        // Show already-cached parent tile while zoomed tile loads for zero flicker
        const pz = z - 1;
        const pKey = `${pz}/${tx >> 1}/${ty >> 1}`;
        const parent = imageCache.get(pKey);
        if (parent?.ready) {
          const half = parent.img.width / 2;
          const ox = (tx & 1) * half;
          const oy = (ty & 1) * half;
          ctx.drawImage(parent.img, ox, oy, half, half, sx, sy, sizePx + 0.6, sizePx + 0.6);
        }
      }
    }
  }
}

/**
 * Syncs an SVG <g class="osm-tile-layer"> with live OSM street tiles for
 * equirectangular projected SVGs (#sample-map and #area-plan).
 * Returns the computed OSM zoom level so callers can style overlays when zoomed in.
 */
export function syncSvgRoadTiles(svg, { viewBox, project, minZoom = 9, maxZoom = 17, active = true }) {
  const ns = svg.namespaceURI;
  let layer = svg.querySelector('g.osm-tile-layer');
  const [vx, vy, vw, vh] = viewBox;
  const pxW = svg.clientWidth || 550;
  // Invert project: x = (lon - 88) * 910, y = (27 - lat) * 1000
  const west = vx / 910 + 88;
  const east = (vx + vw) / 910 + 88;
  const north = 27 - vy / 1000;
  const south = 27 - (vy + vh) / 1000;
  const degPerPx = (east - west) / Math.max(1, pxW);
  const rawZ = Math.log2(360 / (256 * Math.max(1e-7, degPerPx)));
  const z = Math.max(minZoom, Math.min(maxZoom, Math.round(rawZ)));

  if (!active || navigator.onLine === false || rawZ < minZoom - 0.5) {
    if (layer) layer.replaceChildren();
    return { z, visible: false };
  }

  if (!layer) {
    layer = document.createElementNS(ns, 'g');
    layer.setAttribute('class', 'osm-tile-layer');
    layer.setAttribute('pointer-events', 'none');
    svg.prepend(layer);
  }

  const maxIdx = 2 ** z - 1;
  const minTx = Math.max(0, Math.min(maxIdx, lonToTileX(west, z)));
  const maxTx = Math.max(0, Math.min(maxIdx, lonToTileX(east, z)));
  const minTy = Math.max(0, Math.min(maxIdx, latToTileY(north, z)));
  const maxTy = Math.max(0, Math.min(maxIdx, latToTileY(south, z)));

  const count = (maxTx - minTx + 1) * (maxTy - minTy + 1);
  if(count>36&&z>minZoom)return syncSvgRoadTiles(svg,{viewBox,project,minZoom,maxZoom:z-1,active});
  if (count > 36 || count <= 0) {
    layer.replaceChildren();
    return { z, visible: false };
  }

  const needed = new Set();
  const existing = new Map();
  for (const child of [...layer.children]) {
    existing.set(child.dataset.tile, child);
  }

  for (let tx = minTx; tx <= maxTx; tx++) {
    for (let ty = minTy; ty <= maxTy; ty++) {
      const key = `${z}/${tx}/${ty}`;
      needed.add(key);
      if (existing.has(key)) continue;
      const b = tileBounds(z, tx, ty);
      const [x0, y0] = project({ lat: b.north, lon: b.west });
      const [x1, y1] = project({ lat: b.south, lon: b.east });
      const img = document.createElementNS(ns, 'image');
      img.dataset.tile = key;
      img.setAttribute('x', x0);
      img.setAttribute('y', y0);
      img.setAttribute('width', (x1-x0)*1.001);
      img.setAttribute('height', (y1-y0)*1.001);
      img.setAttribute('preserveAspectRatio', 'none');
      img.onerror=()=>{img.style.display='none';};
      img.setAttribute('href', TILE_URL(z, tx, ty));
      layer.append(img);
    }
  }

  for (const [key, node] of existing) {
    if (!needed.has(key)) node.remove();
  }
  return { z, visible: true };
}

/**
 * Expands a sequence of stops into road-following {lat, lon} coordinates using
 * a pre-fetched edge map (e.g. data/dhaka-routes.json or data/cities/roads.json).
 */
export function expandRoadPoints(stops, getEdge) {
  if (!stops || stops.length < 2 || !getEdge) return stops || [];
  const out = [];
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    const pts = getEdge(a, b);
    if (pts && pts.length >= 2) {
      const last=out.at(-1);
      const start = last&&last.lat===pts[0][0]&&last.lon===pts[0][1]?1:0;
      for (let j = start; j < pts.length; j++) {
        out.push({ lat: pts[j][0], lon: pts[j][1] });
      }
    } else {
      if (!out.length) out.push(a);
      out.push(b);
    }
  }
  return out.length ? out : stops;
}

/**
 * Fetches live OSRM road geometry for arbitrary point-to-point routes when online.
 * Cached in memory; returns null if offline or unavailable.
 */
export async function fetchLiveRoadRoute(a, b, profile = 'driving') {
  if (navigator.onLine === false || !a || !b) return null;
  const key = `${profile}:${a.lat.toFixed(4)},${a.lon.toFixed(4)}->${b.lat.toFixed(4)},${b.lon.toFixed(4)}`;
  if (liveRouteCache.has(key)) return liveRouteCache.get(key);
  try {
    const url = `https://router.project-osrm.org/route/v1/${profile}/${a.lon},${a.lat};${b.lon},${b.lat}?overview=full&geometries=geojson`;
    const res = await fetch(url, { signal: AbortSignal.timeout(5000), referrerPolicy: 'no-referrer' });
    if (!res.ok) return null;
    const data = await res.json();
    const coords = data?.routes?.[0]?.geometry?.coordinates;
    if (Array.isArray(coords) && coords.length >= 2) {
      const pts = coords.map(([lon, lat]) => ({ lat, lon }));
      liveRouteCache.set(key, pts);
      return pts;
    }
  } catch {
    // Graceful offline / timeout fallback
  }
  return null;
}
