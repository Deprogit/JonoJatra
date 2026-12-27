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
  iosBannerDismissed: 'jonojatra.iosBannerDismissed.v1'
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
  const value = readRaw(KEYS.theme, 'auto');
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

export { readRaw, writeRaw };
