/**
 * Pure data, filtering, provenance validation, formatting, and platform helpers for JonoJatra.
 * Dependency-free ES module usable in both browsers and Node.js tests.
 */

const BENGALI_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export const APP_VERSION = '0.6.6';

export const VALID_SCOPES = ['national', 'interdistrict', 'division', 'district', 'city'];
export const VALID_STATUSES = ['verified', 'source-linked', 'stale', 'unverified', 'gap'];
export const VALID_COVERAGE_LEVELS = ['none', 'limited', 'partial', 'verified-scope'];
export const VALID_REUSE_STATUSES = ['cleared', 'unverified', 'not-cleared', 'restricted', 'not-applicable'];
export const VALID_FARE_STATUSES = ['verified', 'not-imported', 'unverified-stale', 'gap'];
export const VALID_ROUTE_STATUSES = ['verified', 'partial', 'gap'];
export const VALID_SCHEDULE_STATUSES = ['verified', 'stale', 'unavailable'];

export const STATUS_META = {
  verified: {
    id: 'verified',
    labelBn: 'যাচাইকৃত',
    labelEn: 'Verified',
    shortBn: 'যাচাইকৃত',
    symbol: '✓',
    tone: 'verified',
    descriptionBn: 'সর্বশেষ সরকারি উৎস, তারিখ ও পুনর্ব্যবহারের শর্ত সরাসরি যাচাই করা হয়েছে।'
  },
  'source-linked': {
    id: 'source-linked',
    labelBn: 'অফিসিয়াল উৎস সংযুক্ত (ভাড়া আমদানি হয়নি)',
    labelEn: 'Official Source Linked (Fares Not Imported)',
    shortBn: 'উৎস সংযুক্ত',
    symbol: '↗',
    tone: 'source-linked',
    descriptionBn: 'সরকারি পোর্টাল যুক্ত আছে; পুনর্ব্যবহারের শর্ত ও সর্বশেষ প্রজ্ঞাপন যাচাই না হওয়া পর্যন্ত ভাড়ার সংখ্যা আমদানি করা হয়নি।'
  },
  stale: {
    id: 'stale',
    labelBn: 'পুরনো তথ্য — বর্তমান বৈধতা অযাচাইকৃত',
    labelEn: 'Stale — Current Validity Unverified',
    shortBn: 'পুরনো / অযাচাইকৃত',
    symbol: '⏱',
    tone: 'stale',
    descriptionBn: 'পূর্ববর্তী একটি নোটিশ পরিচিত, তবে বর্তমানে তা কার্যকর কি না যাচাই করা হয়নি।'
  },
  unverified: {
    id: 'unverified',
    labelBn: 'অযাচাইকৃত',
    labelEn: 'Unverified',
    shortBn: 'অযাচাইকৃত',
    symbol: '?',
    tone: 'unverified',
    descriptionBn: 'সরকারি উৎস বা তথ্য এখনো সরাসরি যাচাই সম্পন্ন হয়নি।'
  },
  gap: {
    id: 'gap',
    labelBn: 'তথ্য অনুপস্থিত (ডেটা গ্যাপ)',
    labelEn: 'Data Gap',
    shortBn: 'তথ্য অনুপস্থিত',
    symbol: '!',
    tone: 'gap',
    descriptionBn: 'এই এলাকা বা মাধ্যমের কোনো যাচাইকৃত সরকারি ভাড়া বা রুট ডেটা এখনো যুক্ত হয়নি।'
  }
};

export const COVERAGE_META = {
  none: {
    labelBn: 'কভারেজ নেই (ডেটা গ্যাপ)',
    labelEn: 'No coverage (Data gap)',
    tone: 'gap'
  },
  limited: {
    labelBn: 'সীমিত কভারেজ',
    labelEn: 'Limited coverage',
    tone: 'stale'
  },
  partial: {
    labelBn: 'আংশিক কভারেজ',
    labelEn: 'Partial coverage',
    tone: 'source-linked'
  },
  'verified-scope': {
    labelBn: 'নির্ধারিত পরিধিতে যাচাইকৃত',
    labelEn: 'Verified for stated scope',
    tone: 'verified'
  }
};

export const REUSE_META = {
  cleared: {
    labelBn: 'পুনর্ব্যবহারের শর্ত অনুমোদিত',
    labelEn: 'Reuse terms cleared'
  },
  unverified: {
    labelBn: 'পুনর্ব্যবহারের শর্ত অযাচাইকৃত (পিডিএফ/ডেটা অনুলিপি করা হয়নি)',
    labelEn: 'Reuse terms unverified (source PDF/table not copied)'
  },
  'not-cleared': {
    labelBn: 'উন্মুক্ত পুনর্ব্যবহার লাইসেন্স পাওয়া যায়নি — কেবল লিংক প্রদর্শিত',
    labelEn: 'No open reuse license confirmed — link only'
  },
  restricted: {
    labelBn: 'পুনর্ব্যবহার সীমিত — শুধুমাত্র মূল লিংক প্রদর্শিত',
    labelEn: 'Reuse restricted — link only'
  },
  'not-applicable': {
    labelBn: 'প্রযোজ্য নয় (কোনো অফিসিয়াল উৎস ডেটা যুক্ত হয়নি)',
    labelEn: 'Not applicable (no official source data imported)'
  }
};

export function toBengaliDigits(input) {
  return String(input ?? '').replace(/\d/g, (digit) => BENGALI_DIGITS[Number(digit)]);
}

export function formatDateBn(dateStr, unknownLabel = 'অজানা / অযাচাইকৃত') {
  if (!dateStr) return unknownLabel;
  if (/^\d{4}$/.test(dateStr)) {
    return `${toBengaliDigits(dateStr)} সাল (সঠিক তারিখ অজানা)`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [year, month, day] = dateStr.split('-');
    const monthsBn = [
      'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
      'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'
    ];
    const monthIndex = Number(month) - 1;
    const monthName = monthsBn[monthIndex] || month;
    return `${toBengaliDigits(Number(day))} ${monthName} ${toBengaliDigits(year)}`;
  }
  return toBengaliDigits(dateStr);
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Detect whether the user is running iOS / iPadOS Safari outside standalone PWA mode.
 */
export function detectIosSafari({
  userAgent = '',
  platform = '',
  maxTouchPoints = 0,
  standalone = false
} = {}) {
  if (standalone) return false;
  const ua = String(userAgent);
  const isIosDevice =
    /iPad|iPhone|iPod/i.test(ua) ||
    (String(platform) === 'MacIntel' && Number(maxTouchPoints) > 1);
  if (!isIosDevice) return false;

  const isWebKit = /WebKit/i.test(ua);
  const isOtherIosBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(ua);
  return isWebKit && !isOtherIosBrowser;
}

export function getDistrictsByDivision(locations, divisionId) {
  const districts = locations?.districts || [];
  if (!divisionId || divisionId === 'all') return districts;
  return districts.filter((d) => d.divisionId === divisionId);
}

export function findDistrictById(locations, districtId) {
  if (!districtId || districtId === 'all') return null;
  return (locations?.districts || []).find((d) => d.id === districtId) || null;
}

export function findDivisionById(locations, divisionId) {
  if (!divisionId || divisionId === 'all') return null;
  return (locations?.divisions || []).find((d) => d.id === divisionId) || null;
}

export function recordAppliesToLocation(record, locations, { divisionId = 'all', districtId = 'all', includeNational = true } = {}) {
  const isNational = record.scope === 'national' || record.scope === 'interdistrict';

  if (isNational && !includeNational) return false;
  if (districtId && districtId !== 'all') {
    const district = findDistrictById(locations, districtId);
    const parentDivisionId = district?.divisionId || null;

    if ((record.districtIds || []).includes(districtId)) return true;
    if (record.scope === 'division' && parentDivisionId && record.divisionId === parentDivisionId) return true;
    if (isNational && includeNational) return true;
    return false;
  }

  if (divisionId && divisionId !== 'all') {
    if (record.divisionId === divisionId) return true;
    if (isNational && includeNational) return true;
    return false;
  }

  return true;
}

export function filterRecords(records, locations, filters = {}) {
  const {
    query = '',
    divisionId = 'all',
    districtId = 'all',
    modeId = 'all',
    status = 'all',
    onlySaved = false,
    savedIds = [],
    includeNational = true
  } = filters;

  const normalizedQuery = String(query).trim().toLowerCase();
  const savedSet = new Set(savedIds);

  return (records || []).filter((record) => {
    if (onlySaved && !savedSet.has(record.id)) return false;
    if (modeId && modeId !== 'all' && record.modeId !== modeId) return false;
    if (status && status !== 'all' && record.verificationStatus !== status) return false;

    if (!recordAppliesToLocation(record, locations, { divisionId, districtId, includeNational })) {
      return false;
    }

    if (normalizedQuery) {
      const division = findDivisionById(locations, record.divisionId);
      const matchedDistricts = (record.districtIds || [])
        .map((id) => findDistrictById(locations, id))
        .filter(Boolean);

      const haystack = [
        record.id,
        record.titleBn,
        record.titleEn,
        record.cityOrAreaBn,
        record.cityOrAreaEn,
        record.source?.organizationBn,
        record.source?.organizationEn,
        record.source?.titleBn,
        record.source?.titleEn,
        record.source?.originalUrl,
        record.fareInfo?.summaryBn,
        record.fareInfo?.summaryEn,
        record.routes?.summaryBn,
        record.scheduleInfo?.summaryBn,
        record.scheduleInfo?.summaryEn,
        record.coverage?.labelBn,
        division?.nameBn,
        division?.nameEn,
        ...matchedDistricts.flatMap((d) => [d.nameBn, d.nameEn]),
        ...(record.keywords || []),
        ...(record.guidanceItems || []).flatMap((g) => [
          g.textBn,
          g.textEn,
          g.sourceOrganizationBn,
          g.sourceTitleBn
        ])
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      if (!haystack.includes(normalizedQuery)) return false;
    }

    return true;
  });
}

export function computeCoverageSummary(records, locations) {
  const allRecords = records || [];
  const divisions = locations?.divisions || [];
  const districts = locations?.districts || [];

  const countsByStatus = {
    verified: 0,
    'source-linked': 0,
    stale: 0,
    unverified: 0,
    gap: 0
  };

  let verifiedFareEntriesCount = 0;
  let verifiedRouteEntriesCount = 0;
  let verifiedScheduleEntriesCount = 0;
  let guidanceItemsCount = 0;
  let recordsWithVerifiedDateCount = 0;
  const directDistrictIds = new Set();
  const verifiedDistrictIds = new Set();

  for (const record of allRecords) {
    if (Object.hasOwn(countsByStatus, record.verificationStatus)) {
      countsByStatus[record.verificationStatus] += 1;
    }
    if (record.lastVerifiedDate) {
      recordsWithVerifiedDateCount += 1;
    }
    for (const entry of record.fareInfo?.entries || []) {
      if (entry.verificationStatus === 'verified') verifiedFareEntriesCount += 1;
    }
    for (const route of record.routes?.entries || []) {
      if (route.verificationStatus === 'verified') verifiedRouteEntriesCount += 1;
    }
    for (const sched of record.scheduleInfo?.entries || []) {
      if (sched.verificationStatus === 'verified') verifiedScheduleEntriesCount += 1;
    }
    guidanceItemsCount += (record.guidanceItems || []).length;

    for (const dId of record.districtIds || []) {
      directDistrictIds.add(dId);
      if (record.verificationStatus === 'verified') {
        verifiedDistrictIds.add(dId);
      }
    }
  }

  const divisionBreakdown = divisions.map((div) => {
    const divDistricts = districts.filter((d) => d.divisionId === div.id);
    const divRecords = allRecords.filter((r) => r.divisionId === div.id);
    const directRecordsByDistrict = new Map();

    for (const r of divRecords) {
      for (const dId of r.districtIds || []) {
        const list = directRecordsByDistrict.get(dId) || [];
        list.push(r);
        directRecordsByDistrict.set(dId, list);
      }
    }

    const districtStatuses = divDistricts.map((dist) => {
      const distRecords = directRecordsByDistrict.get(dist.id) || [];
      let status = 'gap';
      if (distRecords.some((r) => r.verificationStatus === 'verified')) {
        status = 'verified';
      } else if (distRecords.some((r) => r.verificationStatus === 'source-linked')) {
        status = 'source-linked';
      } else if (distRecords.some((r) => r.verificationStatus === 'stale')) {
        status = 'stale';
      } else if (distRecords.some((r) => r.verificationStatus === 'unverified')) {
        status = 'unverified';
      }
      return {
        ...dist,
        directRecordCount: distRecords.length,
        status
      };
    });

    return {
      ...div,
      districtCount: divDistricts.length,
      recordCount: divRecords.length,
      verifiedRecordCount: divRecords.filter((r) => r.verificationStatus === 'verified').length,
      districts: districtStatuses
    };
  });

  return {
    totalRecords: allRecords.length,
    countsByStatus,
    verifiedFareEntriesCount,
    verifiedRouteEntriesCount,
    verifiedScheduleEntriesCount,
    guidanceItemsCount,
    recordsWithVerifiedDateCount,
    totalDivisions: divisions.length,
    totalDistricts: districts.length,
    districtsWithDirectRecord: directDistrictIds.size,
    districtsWithVerifiedRecord: verifiedDistrictIds.size,
    divisionBreakdown
  };
}

function isIsoDate(val) {
  return typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val);
}

function isNullOrDateOrYear(val) {
  return val === null || isIsoDate(val) || (typeof val === 'string' && /^\d{4}$/.test(val));
}

function validateItemProvenance(item, label, errors) {
  if (!item.sourceOrganizationBn || !item.sourceOrganizationEn) {
    errors.push(`${label}: missing sourceOrganizationBn or sourceOrganizationEn.`);
  }
  if (!item.sourceTitleBn || !item.sourceTitleEn) {
    errors.push(`${label}: missing sourceTitleBn or sourceTitleEn.`);
  }
  if (item.originalUrl !== null) {
    if (typeof item.originalUrl !== 'string' || !/^https:\/\//.test(item.originalUrl)) {
      errors.push(`${label}: originalUrl must be null or an https:// URL.`);
    }
  }
  if (!isNullOrDateOrYear(item.publicationOrEffectiveDate)) {
    errors.push(`${label}: invalid publicationOrEffectiveDate "${item.publicationOrEffectiveDate}".`);
  }
  if (item.lastVerifiedDate !== null && !isIsoDate(item.lastVerifiedDate)) {
    errors.push(`${label}: lastVerifiedDate must be null or YYYY-MM-DD.`);
  }
  if (!isIsoDate(item.lastDataUpdatedDate)) {
    errors.push(`${label}: lastDataUpdatedDate must be YYYY-MM-DD.`);
  }
  if (!VALID_STATUSES.includes(item.verificationStatus)) {
    errors.push(`${label}: invalid verificationStatus "${item.verificationStatus}".`);
  }
}

/**
 * Validates locations, modes, and transport records against JonoJatra's transparency & integrity rules.
 */
export function validateDataset({ locations, modes, dataset }) {
  const errors = [];

  if (!locations || !Array.isArray(locations.divisions) || !Array.isArray(locations.districts)) {
    errors.push('locations.json must contain divisions and districts arrays.');
    return { valid: false, errors };
  }

  const divisionIds = new Set();
  for (const div of locations.divisions) {
    if (!div.id || !div.nameBn || !div.nameEn) {
      errors.push(`Invalid division entry: ${JSON.stringify(div)}`);
    }
    if (divisionIds.has(div.id)) {
      errors.push(`Duplicate division id: ${div.id}`);
    }
    divisionIds.add(div.id);
  }

  const districtIds = new Set();
  for (const dist of locations.districts) {
    if (!dist.id || !dist.nameBn || !dist.nameEn || !divisionIds.has(dist.divisionId)) {
      errors.push(`Invalid district entry or unknown divisionId: ${JSON.stringify(dist)}`);
    }
    if (districtIds.has(dist.id)) {
      errors.push(`Duplicate district id: ${dist.id}`);
    }
    districtIds.add(dist.id);
  }

  if (!modes || !Array.isArray(modes.modes) || modes.modes.length === 0) {
    errors.push('modes.json must contain a non-empty modes array.');
    return { valid: false, errors };
  }

  const modeIds = new Set(modes.modes.map((m) => m.id));

  if (!dataset || !Array.isArray(dataset.records)) {
    errors.push('transport-records.json must contain a records array.');
    return { valid: false, errors };
  }

  if (!isIsoDate(dataset.lastDataUpdatedDate)) {
    errors.push('Dataset must define lastDataUpdatedDate in YYYY-MM-DD format.');
  }
  if (!dataset.dataDelivery || dataset.dataDelivery.mode !== 'bundled-release' || dataset.dataDelivery.isLive !== false) {
    errors.push('Dataset dataDelivery must declare mode="bundled-release" and isLive=false.');
  }

  const recordIds = new Set();
  for (const record of dataset.records) {
    const prefix = `Record "${record.id || '(missing id)'}"`;
    if (!record.id || !/^[a-z0-9-]+$/.test(record.id)) {
      errors.push(`${prefix}: invalid id format.`);
    }
    if (recordIds.has(record.id)) {
      errors.push(`${prefix}: duplicate id.`);
    }
    recordIds.add(record.id);

    if (!record.titleBn || !record.titleEn) {
      errors.push(`${prefix}: missing titleBn or titleEn.`);
    }
    if (!VALID_SCOPES.includes(record.scope)) {
      errors.push(`${prefix}: invalid scope "${record.scope}".`);
    }
    if (!modeIds.has(record.modeId)) {
      errors.push(`${prefix}: unknown modeId "${record.modeId}".`);
    }
    if (!VALID_STATUSES.includes(record.verificationStatus)) {
      errors.push(`${prefix}: invalid verificationStatus "${record.verificationStatus}".`);
    }
    if (!record.coverage || !VALID_COVERAGE_LEVELS.includes(record.coverage.level) || !Array.isArray(record.coverage.gapsBn)) {
      errors.push(`${prefix}: missing or invalid coverage block.`);
    }
    if (record.lastVerifiedDate !== null && !isIsoDate(record.lastVerifiedDate)) {
      errors.push(`${prefix}: lastVerifiedDate must be null or YYYY-MM-DD.`);
    }
    if (!isIsoDate(record.lastDataUpdatedDate)) {
      errors.push(`${prefix}: lastDataUpdatedDate must be YYYY-MM-DD.`);
    }
    if (record.divisionId !== null && !divisionIds.has(record.divisionId)) {
      errors.push(`${prefix}: unknown divisionId "${record.divisionId}".`);
    }
    for (const dId of record.districtIds || []) {
      if (!districtIds.has(dId)) {
        errors.push(`${prefix}: unknown districtId "${dId}".`);
      }
    }

    const src = record.source;
    if (
      !src ||
      !src.organizationBn ||
      !src.organizationEn ||
      !src.titleBn ||
      !src.titleEn ||
      !VALID_REUSE_STATUSES.includes(src.reuseTermsStatus)
    ) {
      errors.push(`${prefix}: incomplete or invalid source metadata.`);
    }
    if (src?.originalUrl !== null && src?.originalUrl !== undefined) {
      if (typeof src.originalUrl !== 'string' || !/^https:\/\//.test(src.originalUrl)) {
        errors.push(`${prefix}: source.originalUrl must be null or an https:// URL.`);
      }
    }
    if (!isNullOrDateOrYear(src?.publicationOrEffectiveDate)) {
      errors.push(`${prefix}: invalid source.publicationOrEffectiveDate.`);
    }

    if (!record.fareInfo || !VALID_FARE_STATUSES.includes(record.fareInfo.status) || !Array.isArray(record.fareInfo.entries)) {
      errors.push(`${prefix}: invalid fareInfo structure.`);
    }
    if (!record.routes || !VALID_ROUTE_STATUSES.includes(record.routes.status) || !Array.isArray(record.routes.entries)) {
      errors.push(`${prefix}: invalid routes structure.`);
    }
    if (
      !record.scheduleInfo ||
      !VALID_SCHEDULE_STATUSES.includes(record.scheduleInfo.status) ||
      !Array.isArray(record.scheduleInfo.entries) ||
      !isIsoDate(record.scheduleInfo.lastDataUpdatedDate)
    ) {
      errors.push(`${prefix}: invalid scheduleInfo structure.`);
    }
    if (record.scheduleInfo?.officialPortalUrl !== null && record.scheduleInfo?.officialPortalUrl !== undefined) {
      if (typeof record.scheduleInfo.officialPortalUrl !== 'string' || !/^https:\/\//.test(record.scheduleInfo.officialPortalUrl)) {
        errors.push(`${prefix}: scheduleInfo.officialPortalUrl must be null or https:// URL.`);
      }
    }
    if (!Array.isArray(record.guidanceItems) || record.guidanceItems.length === 0) {
      errors.push(`${prefix}: must contain at least one guidanceItem with provenance.`);
    } else {
      for (const item of record.guidanceItems) {
        validateItemProvenance(item, `${prefix} guidanceItem "${item.id || '?'}"`, errors);
      }
    }

    for (const fare of record.fareInfo?.entries || []) {
      validateItemProvenance(fare, `${prefix} fareItem "${fare.id || '?'}"`, errors);
    }
    for (const route of record.routes?.entries || []) {
      validateItemProvenance(route, `${prefix} routeItem "${route.id || '?'}"`, errors);
    }
    for (const sched of record.scheduleInfo?.entries || []) {
      validateItemProvenance(sched, `${prefix} scheduleItem "${sched.id || '?'}"`, errors);
    }

    // Strict honesty rule: cannot claim verified status or import numeric fares/schedules without cleared reuse terms, official URL, and verified date
    if (record.verificationStatus === 'verified') {
      if (!src?.originalUrl || src?.reuseTermsStatus !== 'cleared' || !src?.publicationOrEffectiveDate || !record.lastVerifiedDate) {
        errors.push(`${prefix}: verificationStatus="verified" requires originalUrl, reuseTermsStatus="cleared", publicationOrEffectiveDate, and lastVerifiedDate.`);
      }
    }
    if ((record.fareInfo?.entries?.length || 0) > 0 && src?.reuseTermsStatus !== 'cleared') {
      errors.push(`${prefix}: fareInfo.entries cannot be populated while reuseTermsStatus is "${src?.reuseTermsStatus}".`);
    }
    if ((record.scheduleInfo?.entries?.length || 0) > 0 && src?.reuseTermsStatus !== 'cleared') {
      errors.push(`${prefix}: scheduleInfo.entries cannot be populated while reuseTermsStatus is "${src?.reuseTermsStatus}".`);
    }
  }

  return { valid: errors.length === 0, errors };
}
