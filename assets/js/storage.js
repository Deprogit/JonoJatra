/**
 * Safe localStorage persistence helper for JonoJatra.
 * Gracefully degrades if storage is blocked or unavailable.
 */

const KEYS = {
  savedIds: 'jonojatra.saved.v1',
  theme: 'jonojatra.theme.v1',
  bilingual: 'jonojatra.bilingual.v1',
  iosBannerDismissed: 'jonojatra.iosBannerDismissed.v1'
};

function readRaw(key, fallback) {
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
    return true;
  } catch {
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
