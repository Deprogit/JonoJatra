/**
 * Safe localStorage persistence helper for JonoJatra.
 * Gracefully degrades if storage is blocked or unavailable.
 */

const KEYS = {
  savedIds: 'jonojatra.saved.v1',
  theme: 'jonojatra.theme.v1',
  bilingual: 'jonojatra.bilingual.v1',
  textSize: 'jonojatra.textSize.v1',
  highContrast: 'jonojatra.contrast.v1',
  welcomeDismissed: 'jonojatra.welcomeDismissed.v1',
  homeStop: 'jonojatra.homeStop.v1',
  workStop: 'jonojatra.workStop.v1',
  recentTrips: 'jonojatra.recentTrips.v1',
  iosBannerDismissed: 'jonojatra.iosBannerDismissed.v1',
  lastLocalTrip: 'jonojatra.lastLocal.v1',
  lastCityTrips: 'jonojatra.lastCityTrips.v1',
  lastMetroTrip: 'jonojatra.lastMetro.v1',
  lastIntercityTrip: 'jonojatra.lastIntercity.v1',
  savedCityTrips: 'jonojatra.citySaved.v1',
  recentCityTrips: 'jonojatra.cityRecent.v1'
};

const memory = new Map();
function readRaw(key, fallback) {
  if (memory.has(key)) return memory.get(key);
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? fallback : raw;
  } catch {
    return fallback;
  }
}

function writeRaw(key, value) {
  try {
    window.localStorage.setItem(key, value);
    memory.delete(key);
    return true;
  } catch {
    memory.set(key, value);
    window.dispatchEvent(new Event("temporary-storage"));
    return false;
  }
}

export function getSavedIds() {
  const raw = readRaw(KEYS.savedIds, '[]');
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function setSavedIds(ids) {
  return writeRaw(KEYS.savedIds, JSON.stringify(Array.from(new Set(ids))));
}

export function toggleSavedId(id) {
  const current = new Set(getSavedIds());
  if (current.has(id)) {
    current.delete(id);
  } else {
    current.add(id);
  }
  const next = Array.from(current);
  setSavedIds(next);
  return next;
}

export function getThemePreference() {
  const value = readRaw(KEYS.theme, 'dark');
  return value === 'light' || value === 'dark' ? value : 'auto';
}

export function setThemePreference(theme) {
  return writeRaw(KEYS.theme, theme);
}

export function getBilingualPreference() {
  return readRaw(KEYS.bilingual, 'false') === 'true';
}

export function setBilingualPreference(enabled) {
  return writeRaw(KEYS.bilingual, enabled ? 'true' : 'false');
}

export function isIosBannerDismissed() {
  return readRaw(KEYS.iosBannerDismissed, 'false') === 'true';
}

export function dismissIosBanner() {
  return writeRaw(KEYS.iosBannerDismissed, 'true');
}

export function getTextSizePreference() {
  const value = readRaw(KEYS.textSize, 'normal');
  return value === 'large' ? 'large' : 'normal';
}

export function setTextSizePreference(size) {
  return writeRaw(KEYS.textSize, size === 'large' ? 'large' : 'normal');
}

export function getHighContrastPreference() {
  return readRaw(KEYS.highContrast, 'false') === 'true';
}

export function setHighContrastPreference(enabled) {
  return writeRaw(KEYS.highContrast, enabled ? 'true' : 'false');
}

export function isWelcomeDismissed() {
  return readRaw(KEYS.welcomeDismissed, 'false') === 'true';
}

export function dismissWelcome() {
  return writeRaw(KEYS.welcomeDismissed, 'true');
}

export function getPinnedStop(role) {
  const key = role === 'work' ? KEYS.workStop : KEYS.homeStop;
  const val = readRaw(key, '');
  return typeof val === 'string' && val ? val : null;
}

export function setPinnedStop(role, stopKey) {
  const key = role === 'work' ? KEYS.workStop : KEYS.homeStop;
  return writeRaw(key, stopKey || '');
}

export function getRecentTrips() {
  try {
    const parsed = JSON.parse(readRaw(KEYS.recentTrips, '[]'));
    return Array.isArray(parsed)
      ? parsed.filter((p) => Array.isArray(p) && p.length === 2 && typeof p[0] === 'string' && typeof p[1] === 'string').slice(0, 5)
      : [];
  } catch {
    return [];
  }
}

export function pushRecentTrip(fromKey, toKey) {
  if (!fromKey || !toKey || fromKey === toKey) return getRecentTrips();
  const list = getRecentTrips().filter(([a, b]) => !(a === fromKey && b === toKey));
  list.unshift([fromKey, toKey]);
  const trimmed = list.slice(0, 5);
  writeRaw(KEYS.recentTrips, JSON.stringify(trimmed));
  return trimmed;
}

export function clearRecentTrips() {
  writeRaw(KEYS.recentTrips, '[]');
  return [];
}

function validPlaceEntry(entry) {
  if (entry === null) return true;
  if (!entry || typeof entry !== 'object') return false;
  if (typeof entry.key === 'string' && entry.key) return true;
  return typeof entry.bn === 'string' && Number.isFinite(entry.lat) && Number.isFinite(entry.lon);
}

export function getLastLocalTrip() {
  try {
    const parsed = JSON.parse(readRaw(KEYS.lastLocalTrip, 'null'));
    if (Array.isArray(parsed) && parsed.length === 2 && parsed.every(validPlaceEntry)) {
      return parsed;
    }
  } catch {
    // Ignore malformed cache
  }
  return [null, null];
}

export function setLastLocalTrip(fromEntry, toEntry) {
  return writeRaw(KEYS.lastLocalTrip, JSON.stringify([fromEntry ?? null, toEntry ?? null]));
}

export function getLastCityTrip(cityId) {
  if (typeof cityId !== 'string' || !cityId) return ['', ''];
  try {
    const parsed = JSON.parse(readRaw(KEYS.lastCityTrips, '{}'));
    const entry = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed[cityId] : null;
    if (Array.isArray(entry) && entry.length === 2 && entry.every((v) => typeof v === 'string')) {
      return entry;
    }
  } catch {
    // Ignore malformed cache
  }
  return ['', ''];
}

export function setLastCityTrip(cityId, fromVal, toVal) {
  if (typeof cityId !== 'string' || !cityId) return false;
  let all = {};
  try {
    const parsed = JSON.parse(readRaw(KEYS.lastCityTrips, '{}'));
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) all = parsed;
  } catch {
    all = {};
  }
  all[cityId] = [typeof fromVal === 'string' ? fromVal : '', typeof toVal === 'string' ? toVal : ''];
  return writeRaw(KEYS.lastCityTrips, JSON.stringify(all));
}

export function getLastMetroTrip() {
  try {
    const parsed = JSON.parse(readRaw(KEYS.lastMetroTrip, 'null'));
    if (
      Array.isArray(parsed) &&
      parsed.length === 2 &&
      parsed.every((v) => v === null || (Number.isInteger(v) && v >= 0))
    ) {
      return parsed;
    }
  } catch {
    // Ignore malformed cache
  }
  return [null, null];
}

export function setLastMetroTrip(fromId, toId) {
  return writeRaw(
    KEYS.lastMetroTrip,
    JSON.stringify([Number.isInteger(fromId) ? fromId : null, Number.isInteger(toId) ? toId : null])
  );
}

export function getLastIntercityTrip() {
  try {
    const parsed = JSON.parse(readRaw(KEYS.lastIntercityTrip, 'null'));
    if (Array.isArray(parsed) && parsed.length === 2 && parsed.every((v) => typeof v === 'string')) {
      return parsed;
    }
  } catch {
    // Ignore malformed cache
  }
  return ['', ''];
}

export function setLastIntercityTrip(fromId, toId) {
  return writeRaw(
    KEYS.lastIntercityTrip,
    JSON.stringify([typeof fromId === 'string' ? fromId : '', typeof toId === 'string' ? toId : ''])
  );
}

export function getSavedCityTrips() {
  try {
    const parsed = JSON.parse(readRaw(KEYS.savedCityTrips, '[]'));
    return Array.isArray(parsed)
      ? parsed.filter(
          (item) =>
            Array.isArray(item) &&
            item.length === 3 &&
            typeof item[0] === 'string' &&
            typeof item[1] === 'string' &&
            typeof item[2] === 'string' &&
            item[0] &&
            item[1] !== item[2]
        )
      : [];
  } catch {
    return [];
  }
}

export function setSavedCityTrips(list) {
  return writeRaw(KEYS.savedCityTrips, JSON.stringify(list));
}

export function toggleSavedCityTrip(cityId, fromIdx, toIdx) {
  const current = getSavedCityTrips();
  const idx = current.findIndex(([c, a, b]) => c === cityId && a === fromIdx && b === toIdx);
  if (idx >= 0) current.splice(idx, 1);
  else current.push([cityId, String(fromIdx), String(toIdx)]);
  setSavedCityTrips(current);
  return current;
}

export function getRecentCityTrips(cityId) {
  if (typeof cityId !== 'string' || !cityId) return [];
  try {
    const parsed = JSON.parse(readRaw(KEYS.recentCityTrips, '{}'));
    const list = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed[cityId] : [];
    return Array.isArray(list)
      ? list
          .filter((p) => Array.isArray(p) && p.length === 2 && typeof p[0] === 'string' && typeof p[1] === 'string')
          .slice(0, 5)
      : [];
  } catch {
    return [];
  }
}

export function pushRecentCityTrip(cityId, fromIdx, toIdx) {
  if (!cityId || fromIdx === '' || toIdx === '' || fromIdx === toIdx) return getRecentCityTrips(cityId);
  let all = {};
  try {
    const parsed = JSON.parse(readRaw(KEYS.recentCityTrips, '{}'));
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) all = parsed;
  } catch {
    all = {};
  }
  const prev = Array.isArray(all[cityId]) ? all[cityId] : [];
  const next = prev.filter(([a, b]) => !(a === fromIdx && b === toIdx));
  next.unshift([String(fromIdx), String(toIdx)]);
  all[cityId] = next.slice(0, 5);
  writeRaw(KEYS.recentCityTrips, JSON.stringify(all));
  return all[cityId];
}

export function clearRecentCityTrips(cityId) {
  if (!cityId) return [];
  let all = {};
  try {
    const parsed = JSON.parse(readRaw(KEYS.recentCityTrips, '{}'));
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) all = parsed;
  } catch {
    all = {};
  }
  all[cityId] = [];
  writeRaw(KEYS.recentCityTrips, JSON.stringify(all));
  return [];
}

export { readRaw, writeRaw };
