import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { APP_VERSION, validateDataset } from '../assets/js/data-engine.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, relPath), 'utf8'));
}

test('locations.json contains all 8 divisions and 64 unique districts of Bangladesh', () => {
  const locations = readJson('data/locations.json');
  assert.equal(locations.divisions.length, 8, 'Expected 8 divisions');
  assert.equal(locations.districts.length, 64, 'Expected 64 districts');

  const divisionIds = new Set(locations.divisions.map((d) => d.id));
  const districtIds = new Set(locations.districts.map((d) => d.id));
  assert.equal(divisionIds.size, 8);
  assert.equal(districtIds.size, 64);

  for (const dist of locations.districts) {
    assert.ok(divisionIds.has(dist.divisionId), `Unknown divisionId for ${dist.id}`);
  }
});

test('transport-records.json passes strict schema, per-item provenance, and non-fabrication rules', () => {
  const locations = readJson('data/locations.json');
  const modes = readJson('data/modes.json');
  const dataset = readJson('data/transport-records.json');

  const result = validateDataset({ locations, modes, dataset });
  assert.equal(result.valid, true, `Validation errors:\n${result.errors.join('\n')}`);
});

test('bundled release metadata separates dataset update date from app version', () => {
  const dataset = readJson('data/transport-records.json');
  assert.equal(dataset.dataDelivery.mode, 'bundled-release');
  assert.equal(dataset.dataDelivery.isLive, false);
  assert.match(dataset.lastDataUpdatedDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.notEqual(dataset.datasetVersion, APP_VERSION, 'datasetVersion should be distinct from APP_VERSION');
});

test('every record and every guidance item exposes organization, title, link, publication date, verification date, and data update date', () => {
  const dataset = readJson('data/transport-records.json');
  for (const record of dataset.records) {
    assert.ok(record.source.organizationBn && record.source.organizationEn, `${record.id} missing source organization`);
    assert.ok(record.source.titleBn && record.source.titleEn, `${record.id} missing source title`);
    assert.ok('originalUrl' in record.source, `${record.id} missing originalUrl`);
    assert.ok('publicationOrEffectiveDate' in record.source, `${record.id} missing publicationOrEffectiveDate`);
    assert.ok('lastVerifiedDate' in record, `${record.id} missing lastVerifiedDate`);
    assert.match(record.lastDataUpdatedDate, /^\d{4}-\d{2}-\d{2}$/, `${record.id} invalid lastDataUpdatedDate`);
    assert.ok(record.coverage && record.coverage.labelBn && record.coverage.gapsBn.length > 0, `${record.id} missing coverage gaps`);
    assert.ok(record.scheduleInfo && record.scheduleInfo.status === 'unavailable' && Array.isArray(record.scheduleInfo.entries), `${record.id} missing honest scheduleInfo`);
    assert.equal(record.scheduleInfo.entries.length, 0, `${record.id} should not contain fabricated schedules without reuse clearance`);

    assert.ok(record.guidanceItems.length >= 1, `${record.id} must include guidanceItems`);
    for (const item of record.guidanceItems) {
      assert.ok(item.sourceOrganizationBn && item.sourceTitleBn, `${item.id} missing source org/title`);
      assert.ok('originalUrl' in item, `${item.id} missing originalUrl`);
      assert.ok('publicationOrEffectiveDate' in item, `${item.id} missing publicationOrEffectiveDate`);
      assert.ok('lastVerifiedDate' in item, `${item.id} missing lastVerifiedDate`);
      assert.match(item.lastDataUpdatedDate, /^\d{4}-\d{2}-\d{2}$/, `${item.id} missing lastDataUpdatedDate`);
    }
  }
});

test('official BRTA URLs, DMTCL stale notice, Bangladesh Railway portal check, and Rajshahi gap are accurately represented', () => {
  const dataset = readJson('data/transport-records.json');
  const byId = new Map(dataset.records.map((r) => [r.id, r]));

  const dhakaBus = byId.get('dhaka-metro-bus-brta');
  assert.equal(dhakaBus.source.originalUrl, 'https://brta.gov.bd/pages/static-pages/6922de89933eb65569e1b600');
  assert.equal(dhakaBus.verificationStatus, 'source-linked');
  assert.equal(dhakaBus.lastVerifiedDate, null);
  assert.equal(dhakaBus.fareInfo.entries.length, 0);

  const interdistrict = byId.get('bangladesh-interdistrict-bus-brta');
  assert.equal(interdistrict.source.originalUrl, 'https://brta.gov.bd/pages/static-pages/6922de1b933eb65569e184a9');
  assert.equal(interdistrict.scope, 'national');
  assert.equal(interdistrict.lastVerifiedDate, null);

  const metro = byId.get('dhaka-metro-rail-mrt6-dmtcl');
  assert.equal(metro.verificationStatus, 'stale');
  assert.equal(metro.source.publicationOrEffectiveDate, '2022');
  assert.equal(metro.lastVerifiedDate, null);

  const railway = byId.get('bangladesh-railway-nationwide');
  assert.equal(railway.source.originalUrl, 'https://eticket.railway.gov.bd');
  assert.equal(railway.lastVerifiedDate, '2026-12-26');
  assert.equal(railway.source.reuseTermsStatus, 'not-cleared');
  assert.equal(railway.fareInfo.entries.length, 0);

  const rajshahiAuto = byId.get('rajshahi-local-auto-rickshaw-gap');
  assert.equal(rajshahiAuto.verificationStatus, 'gap');
  assert.equal(rajshahiAuto.source.originalUrl, null);
  assert.equal(rajshahiAuto.lastVerifiedDate, null);

  const rapidPass = byId.get('dhaka-rapid-pass-dtca');
  assert.equal(rapidPass.source.originalUrl, 'https://www.rapidpass.com.bd');
  assert.equal(rapidPass.verificationStatus, 'source-linked');
  assert.equal(rapidPass.lastVerifiedDate, '2026-12-27');

  const dhakaRail = byId.get('dhaka-railway-hubs-br');
  assert.equal(dhakaRail.source.originalUrl, 'https://railway.gov.bd');
  assert.equal(dhakaRail.lastVerifiedDate, '2026-12-27');

  for (const [id, expectedUrl] of [
    ['dhaka-brtc-city-expressway-bus', 'https://brtc.gov.bd'],
    ['dhaka-nagar-paribahan-dtca', 'https://dtca.gov.bd'],
    ['dhaka-sadarghat-river-port-biwta', 'https://biwta.gov.bd'],
    ['dhaka-district-upazilas-portal', 'https://www.dhaka.gov.bd'],
    ['dhaka-under-construction-mrt-dmtcl', 'https://dmtcl.gov.bd'],
    ['dhaka-proposed-monorail-dtca', 'https://dtca.gov.bd']
  ]) {
    const rec = byId.get(id);
    assert.ok(rec, `Missing Dhaka District government record: ${id}`);
    assert.equal(rec.source.originalUrl, expectedUrl);
    assert.equal(rec.verificationStatus, 'source-linked');
    assert.equal(rec.lastVerifiedDate, null);
    assert.equal(rec.fareInfo.entries.length, 0);
  }
});

test('validator rejects fabricated fares or unverified records claiming verified status', () => {
  const locations = readJson('data/locations.json');
  const modes = readJson('data/modes.json');

  const badDataset = {
    lastDataUpdatedDate: '2026-12-26',
    dataDelivery: { mode: 'bundled-release', isLive: false },
    records: [
      {
        id: 'fake-verified-record',
        titleBn: 'ভুয়া যাচাইকৃত রেকর্ড',
        titleEn: 'Fake verified record',
        scope: 'district',
        divisionId: 'dhaka',
        districtIds: ['dhaka'],
        modeId: 'bus-city',
        verificationStatus: 'verified',
        coverage: { level: 'limited', labelBn: 'Limited', labelEn: 'Limited', gapsBn: [] },
        lastVerifiedDate: null,
        lastVerificationNoteBn: 'none',
        lastDataUpdatedDate: '2026-12-26',
        source: {
          organizationBn: 'Test',
          organizationEn: 'Test',
          titleBn: 'Test Doc',
          titleEn: 'Test Doc',
          originalUrl: 'https://brta.gov.bd',
          publicationOrEffectiveDate: null,
          publicationDateNoteBn: 'none',
          reuseTermsStatus: 'unverified',
          reuseTermsCheckedDate: null,
          reuseTermsNoteBn: 'Not cleared'
        },
        fareInfo: {
          status: 'verified',
          summaryBn: 'Test',
          summaryEn: 'Test',
          entries: [
            {
              id: 'f1',
              labelBn: 'Test',
              amountBdt: 20,
              verificationStatus: 'verified',
              sourceOrganizationBn: 'Test',
              sourceOrganizationEn: 'Test',
              sourceTitleBn: 'Test',
              sourceTitleEn: 'Test',
              originalUrl: 'https://brta.gov.bd',
              publicationOrEffectiveDate: null,
              lastVerifiedDate: null,
              lastDataUpdatedDate: '2026-12-26'
            }
          ]
        },
        routes: { status: 'gap', summaryBn: 'Gap', summaryEn: 'Gap', entries: [] },
        scheduleInfo: {
          status: 'verified',
          summaryBn: 'Fake',
          summaryEn: 'Fake',
          officialPortalLabelBn: 'Test',
          officialPortalUrl: 'https://brta.gov.bd',
          publicationOrEffectiveDate: null,
          lastVerifiedDate: null,
          lastDataUpdatedDate: '2026-12-26',
          entries: [
            {
              id: 's1',
              labelBn: 'Fake departure',
              timingBn: '08:00',
              verificationStatus: 'verified',
              sourceOrganizationBn: 'Test',
              sourceOrganizationEn: 'Test',
              sourceTitleBn: 'Test',
              sourceTitleEn: 'Test',
              originalUrl: 'https://brta.gov.bd',
              publicationOrEffectiveDate: null,
              lastVerifiedDate: null,
              lastDataUpdatedDate: '2026-12-26'
            }
          ]
        },
        guidanceItems: []
      }
    ]
  };

  const result = validateDataset({ locations, modes, dataset: badDataset });
  assert.equal(result.valid, false);
  assert.ok(result.errors.length >= 3);
});
