import { distance } from './router.js';
import { toBengaliDigits as bn } from './data-engine.js';

const maxAge = 15000;
const maxAccuracy = 100;
export const searching = 'GPS অবস্থান খোঁজা হচ্ছে…';

export function readFix(position, now = Date.now()) {
  const { latitude: lat, longitude: lon, accuracy } = position.coords;
  const time = position.timestamp;
  if (![lat, lon, accuracy, time].every(Number.isFinite) || Math.abs(lat) > 90 ||
      Math.abs(lon) > 180 || accuracy < 0 || time > now + 1000 || now - time >= maxAge) return null;
  return { lat, lon, accuracy, time };
}

export function nearby(point, stops, limit = 5) {
  return [...stops].map(stop => ({ stop, km: distance(point, stop) }))
    .filter(item => item.km <= 2)
    .sort((a, b) => a.km - b.km).slice(0, limit);
}

export function canConfirm(point, matches) {
  const [first, second] = matches;
  return !!first && point.accuracy <= maxAccuracy &&
    first.km * 1000 + point.accuracy <= 250 &&
    (!second || (second.km - first.km) * 1000 > point.accuracy * 2);
}

export const formatDistance = km => km < 1
  ? bn(Math.round(km * 1000)) + ' মি' : bn(km.toFixed(2)) + ' কিমি';
export const precision = p => 'GPS ±' + bn(Math.ceil(p.accuracy)) + ' মি';
export function nearbyText(point, matches) {
  if (!matches.length) return precision(point) + ' · ২ কিমির মধ্যে তালিকাভুক্ত স্টপ নেই।';
  const uncertain = matches.length > 1 && (matches[1].km - matches[0].km) * 1000 <= point.accuracy * 2;
  return precision(point) + ' · সরল দূরত্ব' + (uncertain ? ' · কাছের স্টপের ক্রম অনিশ্চিত' : '');
}

// One foreground subscription shared by the planner, nearby views and guidance.
// Discard queued callbacks after cancellation, including a late permission result.
let active;
export const tracking = button => active?.button === button;
export function stopGPS() {
  if (!active) return;
  const session = active;
  active = null;
  clearTimeout(session.timer);
  if (session.id != null) navigator.geolocation.clearWatch(session.id);
  session.button.setAttribute('aria-pressed', 'false');
  session.close();
}

export function track(button, update, message, close, once = false) {
  stopGPS();
  const session = { button, close, time: -Infinity };
  active = session;
  button.setAttribute('aria-pressed', 'true');
  message(searching);
  function fail(text) {
    if (active !== session) return;
    stopGPS();
    message(text);
  }
  function expire(delay) {
    clearTimeout(session.timer);
    session.timer = setTimeout(() => {
      if (active !== session) return;
      if (once) return fail('নির্ভুল অবস্থান পাওয়া যায়নি। ম্যাপে বা তালিকায় বাছুন।');
      message('নতুন GPS সংকেতের অপেক্ষায়…');
    }, delay);
  }
  if (!navigator.geolocation) return fail('এই ব্রাউজারে অবস্থান পাওয়া যায়নি। তালিকা থেকে বাছুন।');
  expire(maxAge);
  try {
    session.id = navigator.geolocation.watchPosition(position => {
      if (active !== session) return;
      const point = readFix(position);
      if (!point || point.time <= session.time) return;
      session.time = point.time;
      if (point.accuracy > maxAccuracy) {
        message(precision(point) + ' · সংকেত দুর্বল। আরও নির্ভুল অবস্থানের অপেক্ষায়…');
        return;
      }
      if (once) stopGPS();
      else expire(maxAge - (Date.now() - point.time));
      update(point);
    }, error => {
      if (active !== session) return;
      if (error.code === 1) return fail('অবস্থানের অনুমতি নেই। ব্রাউজারে অনুমতি দিন বা তালিকা থেকে বাছুন।');
      const text = error.code === 3 ? 'GPS সময়সীমা পেরিয়েছে।' : 'GPS সংকেত পাওয়া যায়নি।';
      if (once) fail(text);
      else message(text + ' আবার খোঁজা হচ্ছে…');
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 12000 });
  } catch {
    fail('GPS চালু করা যায়নি। অবস্থানের অনুমতি যাচাই করুন।');
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopGPS(); });
  window.addEventListener('pagehide', stopGPS);
}
