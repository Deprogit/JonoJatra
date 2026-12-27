import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  toBengaliDigits,
  formatDateBn,
  escapeHtml,
  detectIosSafari,
  getDistrictsByDivision,
  filterRecords,
  computeCoverageSummary
} from '../assets/js/data-engine.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const locations = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/locations.json'), 'utf8'));
const dataset = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/transport-records.json'), 'utf8'));

test('toBengaliDigits converts ASCII numerals accurately', () => {
  assert.equal(toBengaliDigits(64), '৬৪');
  assert.equal(toBengaliDigits('2026-12-26'), '২০২৬-১২-২৬');
  assert.equal(toBengaliDigits('০/8'), '০/৮');
});

test('formatDateBn handles ISO dates, year-only dates, and nulls with custom unknown labels', () => {
  assert.equal(formatDateBn('2026-12-26'), '২৬ ডিসেম্বর ২০২৬');
  assert.match(formatDateBn('2022'), /২০২২ সাল/);
  assert.equal(formatDateBn(null, 'অজানা'), 'অজানা');
  assert.equal(formatDateBn(null, 'অযাচাইকৃত'), 'অযাচাইকৃত');
});

test('escapeHtml neutralizes HTML special characters', () => {
  assert.equal(
    escapeHtml('<script>alert("x") & \'y\'</script>'),
    '&lt;script&gt;alert(&quot;x&quot;) &amp; &#39;y&#39;&lt;/script&gt;'
  );
});

test('detectIosSafari identifies iPhone/iPad Safari and excludes Chrome/standalone/desktop', () => {
  const iphoneSafari =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
  const iphoneChrome =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/123.0.6312.52 Mobile/15E148 Safari/604.1';
  const macDesktopSafari =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15';

  assert.equal(detectIosSafari({ userAgent: iphoneSafari, platform: 'iPhone', maxTouchPoints: 5, standalone: false }), true);
  assert.equal(detectIosSafari({ userAgent: iphoneSafari, platform: 'iPhone', maxTouchPoints: 5, standalone: true }), false);
  assert.equal(detectIosSafari({ userAgent: iphoneChrome, platform: 'iPhone', maxTouchPoints: 5, standalone: false }), false);
  assert.equal(detectIosSafari({ userAgent: macDesktopSafari, platform: 'MacIntel', maxTouchPoints: 0, standalone: false }), false);
  assert.equal(detectIosSafari({ userAgent: macDesktopSafari, platform: 'MacIntel', maxTouchPoints: 5, standalone: false }), true);
});

test('getDistrictsByDivision filters districts accurately', () => {
  assert.equal(getDistrictsByDivision(locations, 'all').length, 64);
  assert.equal(getDistrictsByDivision(locations, 'dhaka').length, 13);
  assert.equal(getDistrictsByDivision(locations, 'rajshahi').length, 8);
  assert.equal(getDistrictsByDivision(locations, 'sylhet').length, 4);
});

test('filterRecords supports district, division, mode, status, saved, and source title/org search', () => {
  const rajshahiWithNational = filterRecords(dataset.records, locations, {
    districtId: 'rajshahi',
    includeNational: true
  });
  assert.ok(rajshahiWithNational.some((r) => r.id === 'rajshahi-local-auto-rickshaw-gap'));
  assert.ok(rajshahiWithNational.some((r) => r.id === 'bangladesh-interdistrict-bus-brta'));

  const rajshahiLocalOnly = filterRecords(dataset.records, locations, {
    districtId: 'rajshahi',
    includeNational: false
  });
  assert.deepEqual(
    rajshahiLocalOnly.map((r) => r.id),
    ['rajshahi-local-auto-rickshaw-gap']
  );

  const staleOnly = filterRecords(dataset.records, locations, { status: 'stale' });
  assert.deepEqual(
    staleOnly.map((r) => r.id),
    ['dhaka-metro-rail-mrt6-dmtcl']
  );

  const queryRailway = filterRecords(dataset.records, locations, { query: 'E-Ticketing' });
  assert.ok(queryRailway.some((r) => r.id === 'bangladesh-railway-nationwide'));

  const trainMode = filterRecords(dataset.records, locations, { modeId: 'train' });
  assert.deepEqual(
    trainMode.map((r) => r.id),
    ['bangladesh-railway-nationwide', 'dhaka-railway-hubs-br']
  );

  const dhakaLocalOnly = filterRecords(dataset.records, locations, {
    districtId: 'dhaka',
    includeNational: false
  });
  assert.ok(dhakaLocalOnly.some((r) => r.id === 'dhaka-rapid-pass-dtca'));
  assert.ok(dhakaLocalOnly.some((r) => r.id === 'dhaka-district-upazilas-portal'));

  const savedOnly = filterRecords(dataset.records, locations, {
    onlySaved: true,
    savedIds: ['dhaka-metro-bus-brta']
  });
  assert.deepEqual(
    savedOnly.map((r) => r.id),
    ['dhaka-metro-bus-brta']
  );
});

test('computeCoverageSummary reports honest counts including guidance items and verified-date count', () => {
  const summary = computeCoverageSummary(dataset.records, locations);
  assert.equal(summary.totalDivisions, 8);
  assert.equal(summary.totalDistricts, 64);
  assert.equal(summary.verifiedFareEntriesCount, 0);
  assert.equal(summary.verifiedRouteEntriesCount, 0);
  assert.equal(summary.verifiedScheduleEntriesCount, 0);
  assert.equal(summary.districtsWithVerifiedRecord, 0);
  assert.equal(summary.countsByStatus.verified, 0);
  assert.equal(summary.recordsWithVerifiedDateCount, 3);
  assert.ok(summary.guidanceItemsCount >= dataset.records.length);
  assert.equal(summary.divisionBreakdown.length, 8);
});
