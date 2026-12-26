import {
  APP_VERSION,
  STATUS_META,
  COVERAGE_META,
  REUSE_META,
  toBengaliDigits,
  formatDateBn,
  escapeHtml,
  detectIosSafari,
  getDistrictsByDivision,
  findDistrictById,
  findDivisionById,
  filterRecords,
  computeCoverageSummary
} from './data-engine.js';

import {
  getSavedIds,
  toggleSavedId,
  getThemePreference,
  setThemePreference,
  getBilingualPreference,
  setBilingualPreference,
  isIosBannerDismissed,
  dismissIosBanner
} from './storage.js';

const state = {
  locations: null,
  modes: null,
  dataset: null,
  activeTab: 'records',
  filters: {
    query: '',
    divisionId: 'all',
    districtId: 'all',
    modeId: 'all',
    status: 'all',
    onlySaved: false,
    includeNational: true
  },
  savedIds: getSavedIds(),
  theme: getThemePreference(),
  bilingual: getBilingualPreference(),
  deferredInstallPrompt: null,
  activeDetailId: null
};

const els = {
  headerAppVersion: document.getElementById('header-app-version'),
  headerDataUpdated: document.getElementById('header-data-updated'),
  heroAppVersion: document.getElementById('hero-app-version'),
  heroDatasetVersion: document.getElementById('hero-dataset-version'),
  heroDataUpdated: document.getElementById('hero-data-updated'),
  heroDatasetReview: document.getElementById('hero-dataset-review'),
  bundledNoticeBn: document.getElementById('bundled-notice-bn'),
  bundledNoticeEn: document.getElementById('bundled-notice-en'),

  networkStatus: document.getElementById('network-status'),
  networkStatusText: document.getElementById('network-status-text'),
  btnInstallPwa: document.getElementById('btn-install-pwa'),
  btnOpenInstallGuide: document.getElementById('btn-open-install-guide'),
  btnFooterInstall: document.getElementById('btn-footer-install'),
  btnToggleLang: document.getElementById('btn-toggle-lang'),
  btnToggleTheme: document.getElementById('btn-toggle-theme'),
  iosBanner: document.getElementById('ios-safari-banner'),
  btnIosBannerGuide: document.getElementById('btn-ios-banner-guide'),
  btnIosBannerDismiss: document.getElementById('btn-ios-banner-dismiss'),
  loadErrorBanner: document.getElementById('load-error-banner'),
  policySummaryBn: document.getElementById('policy-summary-bn'),
  policySummaryEn: document.getElementById('policy-summary-en'),
  metricsGrid: document.getElementById('metrics-grid'),

  tabButtons: Array.from(document.querySelectorAll('[role="tab"]')),
  tabPanels: Array.from(document.querySelectorAll('[role="tabpanel"]')),

  searchInput: document.getElementById('search-input'),
  divisionSelect: document.getElementById('division-select'),
  districtSelect: document.getElementById('district-select'),
  modeChips: document.getElementById('mode-chips'),
  statusChips: document.getElementById('status-chips'),
  toggleIncludeNational: document.getElementById('toggle-include-national'),
  toggleOnlySaved: document.getElementById('toggle-only-saved'),
  savedCount: document.getElementById('saved-count'),
  btnResetFilters: document.getElementById('btn-reset-filters'),
  resultsCount: document.getElementById('results-count'),
  activeLocationNote: document.getElementById('active-location-note'),
  recordsGrid: document.getElementById('records-grid'),

  divisionsGrid: document.getElementById('divisions-grid'),
  sourcesTableBody: document.getElementById('sources-table-body'),
  footerAppVersion: document.getElementById('footer-app-version'),
  footerDatasetVersion: document.getElementById('footer-dataset-version'),
  footerDataUpdated: document.getElementById('footer-data-updated'),

  detailDialog: document.getElementById('detail-dialog'),
  detailBadges: document.getElementById('detail-dialog-badges'),
  detailTitle: document.getElementById('detail-dialog-title'),
  detailBody: document.getElementById('detail-dialog-body'),
  btnCloseDetail: document.getElementById('btn-close-detail'),
  btnDetailDone: document.getElementById('btn-detail-done'),
  btnDetailSave: document.getElementById('btn-detail-save'),
  btnDetailSourceLink: document.getElementById('btn-detail-source-link'),

  installDialog: document.getElementById('install-dialog'),
  btnCloseInstall: document.getElementById('btn-close-install'),
  btnInstallDone: document.getElementById('btn-install-done'),
  dialogInstallCtaWrap: document.getElementById('dialog-install-cta-wrap'),
  btnDialogInstallNow: document.getElementById('btn-dialog-install-now'),
  installPromptStatus: document.getElementById('install-prompt-status')
};

function applyTheme() {
  const root = document.documentElement;
  if (state.theme === 'light' || state.theme === 'dark') {
    root.setAttribute('data-theme', state.theme);
  } else {
    root.removeAttribute('data-theme');
  }
  const labels = { auto: 'থিম: স্বয়ংক্রিয়', light: 'থিম: লাইট', dark: 'থিম: ডার্ক' };
  els.btnToggleTheme.textContent = labels[state.theme] || labels.auto;
}

function applyBilingualMode() {
  document.body.classList.toggle('show-en', state.bilingual);
  els.btnToggleLang.setAttribute('aria-pressed', String(state.bilingual));
  els.btnToggleLang.textContent = state.bilingual ? 'বাংলা + EN ✓' : 'বাংলা / EN';
}

function updateNetworkStatus() {
  const online = navigator.onLine !== false;
  els.networkStatus.classList.toggle('is-offline', !online);
  els.networkStatusText.textContent = online
    ? 'অনলাইন (বান্ডেল্ড ডেটা)'
    : 'অফলাইন মোড — সংরক্ষিত বান্ডেল্ড ডেটা';
}

function setupIosGuidance() {
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;

  const isIosSafari = detectIosSafari({
    userAgent: navigator.userAgent,
    platform: navigator.platform,
    maxTouchPoints: navigator.maxTouchPoints,
    standalone: isStandalone
  });

  if (isIosSafari && !isIosBannerDismissed()) {
    els.iosBanner.hidden = false;
  }
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch((err) => {
      console.warn('Service worker registration failed:', err);
    });
  });
}

function setupInstallPrompt() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    state.deferredInstallPrompt = event;
    els.btnInstallPwa.hidden = false;
    els.dialogInstallCtaWrap.hidden = false;
  });

  window.addEventListener('appinstalled', () => {
    state.deferredInstallPrompt = null;
    els.btnInstallPwa.hidden = true;
    els.dialogInstallCtaWrap.hidden = true;
    els.installPromptStatus.textContent = 'জনযাত্রা আপনার ডিভাইসে সফলভাবে ইনস্টল হয়েছে।';
  });
}

async function triggerPwaInstall() {
  if (!state.deferredInstallPrompt) {
    openDialog(els.installDialog);
    return;
  }
  state.deferredInstallPrompt.prompt();
  try {
    await state.deferredInstallPrompt.userChoice;
  } catch {
    // Ignore dismissed prompt errors
  }
  state.deferredInstallPrompt = null;
  els.btnInstallPwa.hidden = true;
  els.dialogInstallCtaWrap.hidden = true;
}

function openDialog(dialog) {
  if (!dialog) return;
  if (typeof dialog.showModal === 'function') {
    dialog.showModal();
  } else {
    dialog.setAttribute('open', '');
  }
}

function closeDialog(dialog) {
  if (!dialog) return;
  if (typeof dialog.close === 'function') {
    dialog.close();
  } else {
    dialog.removeAttribute('open');
  }
}

function getModeById(modeId) {
  return (state.modes?.modes || []).find((m) => m.id === modeId) || null;
}

function renderStatusBadge(statusId, compact = false) {
  const meta = STATUS_META[statusId] || STATUS_META.unverified;
  const label = compact ? meta.shortBn : meta.labelBn;
  return `<span class="status-badge status-${escapeHtml(meta.tone)}"><span aria-hidden="true">${escapeHtml(meta.symbol)}</span> ${escapeHtml(label)}</span>`;
}

function renderCoverageBadge(coverage) {
  const level = coverage?.level || 'none';
  const meta = COVERAGE_META[level] || COVERAGE_META.none;
  return `<span class="coverage-pill">${escapeHtml(coverage?.labelBn || meta.labelBn)}</span>`;
}

function renderOriginalLinkHtml(url) {
  if (!url) {
    return '<span>মূল অফিসিয়াল লিংক যুক্ত হয়নি (ডেটা গ্যাপ)</span>';
  }
  return `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(url)} ↗</a>`;
}

function renderItemProvenanceGrid(item) {
  return `
    <div class="item-meta-grid">
      <div>
        <strong>উৎস সংস্থা (Source Organization)</strong>
        ${escapeHtml(item.sourceOrganizationBn)}
        <span class="en-sub-block">${escapeHtml(item.sourceOrganizationEn)}</span>
      </div>
      <div>
        <strong>উৎস শিরোনাম (Source Title)</strong>
        ${escapeHtml(item.sourceTitleBn)}
        <span class="en-sub-block">${escapeHtml(item.sourceTitleEn)}</span>
      </div>
      <div>
        <strong>মূল লিংক (Original Link)</strong>
        ${renderOriginalLinkHtml(item.originalUrl)}
      </div>
      <div>
        <strong>প্রকাশ / কার্যকর তারিখ (Publication / Effective)</strong>
        ${escapeHtml(formatDateBn(item.publicationOrEffectiveDate, 'অজানা'))}
      </div>
      <div>
        <strong>সর্বশেষ যাচাই তারিখ (Last Verified)</strong>
        ${escapeHtml(formatDateBn(item.lastVerifiedDate, 'অযাচাইকৃত'))}
      </div>
      <div>
        <strong>ডেটা হালনাগাদ তারিখ (Last Data Update)</strong>
        ${escapeHtml(formatDateBn(item.lastDataUpdatedDate, 'অজানা'))}
      </div>
    </div>
    ${
      item.sourceNoteBn
        ? `<p style="margin:0.5rem 0 0;font-size:0.79rem;color:var(--text-muted);"><strong>নোট:</strong> ${escapeHtml(item.sourceNoteBn)}</p>`
        : ''
    }`;
}

function renderMetrics() {
  const summary = computeCoverageSummary(state.dataset.records, state.locations);
  const items = [
    {
      label: 'মোট তথ্য রেকর্ড',
      value: toBengaliDigits(summary.totalRecords),
      sub: `${toBengaliDigits(summary.guidanceItemsCount)}টি উৎস-ট্যাগকৃত নির্দেশিকা`
    },
    {
      label: 'যাচাইকৃত ভাড়া / রুট',
      value: `${toBengaliDigits(summary.verifiedFareEntriesCount)} / ${toBengaliDigits(summary.verifiedRouteEntriesCount)}`,
      sub: 'পুনর্ব্যবহার শর্ত যাচাইয়ের আগে ০'
    },
    {
      label: 'সরাসরি পোর্টাল যাচাইকৃত',
      value: toBengaliDigits(summary.recordsWithVerifiedDateCount),
      sub: 'HTTPS সক্রিয়তা ও শিরোনাম যাচাইকৃত'
    },
    {
      label: 'পুরনো / অযাচাইকৃত',
      value: toBengaliDigits(summary.countsByStatus.stale + summary.countsByStatus.unverified),
      sub: '২০২২ মেট্রো নোটিশসহ'
    },
    {
      label: 'স্পষ্ট ডেটা গ্যাপ',
      value: toBengaliDigits(summary.countsByStatus.gap),
      sub: 'কোনো কাল্পনিক তথ্য নেই'
    },
    {
      label: 'সরাসরি জেলা রেকর্ড',
      value: `${toBengaliDigits(summary.districtsWithDirectRecord)} / ${toBengaliDigits(summary.totalDistricts)}`,
      sub: `${toBengaliDigits(summary.totalDivisions)}টি বিভাগে প্রসারণযোগ্য`
    }
  ];

  els.metricsGrid.innerHTML = items
    .map(
      (item) => `
      <div class="metric-card">
        <p class="metric-label">${escapeHtml(item.label)}</p>
        <p class="metric-value">${escapeHtml(item.value)}</p>
        <p class="metric-sub">${escapeHtml(item.sub)}</p>
      </div>`
    )
    .join('');
}

function populateDivisionOptions() {
  const options = ['<option value="all">সকল বিভাগ (৮টি)</option>'];
  for (const div of state.locations.divisions) {
    options.push(
      `<option value="${escapeHtml(div.id)}">${escapeHtml(div.nameBn)} (${escapeHtml(div.nameEn)})</option>`
    );
  }
  els.divisionSelect.innerHTML = options.join('');
}

function populateDistrictOptions() {
  const districts = getDistrictsByDivision(state.locations, state.filters.divisionId);
  const allLabel =
    state.filters.divisionId === 'all'
      ? `সকল জেলা (${toBengaliDigits(districts.length)}টি)`
      : `এই বিভাগের সকল জেলা (${toBengaliDigits(districts.length)}টি)`;

  const options = [`<option value="all">${escapeHtml(allLabel)}</option>`];
  for (const dist of districts) {
    options.push(
      `<option value="${escapeHtml(dist.id)}">${escapeHtml(dist.nameBn)} (${escapeHtml(dist.nameEn)})</option>`
    );
  }
  els.districtSelect.innerHTML = options.join('');
  if (!districts.some((d) => d.id === state.filters.districtId)) {
    state.filters.districtId = 'all';
  }
  els.districtSelect.value = state.filters.districtId;
}

function renderFilterChips() {
  const modeItems = [
    { id: 'all', label: 'সব মাধ্যম' },
    ...state.modes.modes.map((m) => ({ id: m.id, label: m.shortBn }))
  ];
  els.modeChips.innerHTML = modeItems
    .map(
      (item) => `
      <button
        type="button"
        class="chip"
        data-mode-id="${escapeHtml(item.id)}"
        aria-pressed="${String(state.filters.modeId === item.id)}"
      >${escapeHtml(item.label)}</button>`
    )
    .join('');

  const statusItems = [
    { id: 'all', label: 'সব অবস্থা' },
    { id: 'verified', label: '✓ যাচাইকৃত' },
    { id: 'source-linked', label: '↗ উৎস সংযুক্ত' },
    { id: 'stale', label: '⏱ পুরনো/অযাচাইকৃত' },
    { id: 'unverified', label: '? অযাচাইকৃত' },
    { id: 'gap', label: '! ডেটা গ্যাপ' }
  ];
  els.statusChips.innerHTML = statusItems
    .map(
      (item) => `
      <button
        type="button"
        class="chip"
        data-status-id="${escapeHtml(item.id)}"
        aria-pressed="${String(state.filters.status === item.id)}"
      >${escapeHtml(item.label)}</button>`
    )
    .join('');
}

function formatLocationLabel(record) {
  if (record.scope === 'national' || record.scope === 'interdistrict') {
    return `${record.cityOrAreaBn || 'সারাদেশ'} (জাতীয় পর্যায়)`;
  }
  const div = findDivisionById(state.locations, record.divisionId);
  const area = record.cityOrAreaBn || '';
  if (div && area) return `${area} • ${div.nameBn}`;
  return area || div?.nameBn || 'বাংলাদেশ';
}

function renderRecords() {
  els.savedCount.textContent = toBengaliDigits(state.savedIds.length);
  const savedSet = new Set(state.savedIds);

  const matched = filterRecords(state.dataset.records, state.locations, {
    ...state.filters,
    savedIds: state.savedIds
  });

  els.resultsCount.textContent = `মোট ${toBengaliDigits(matched.length)}টি রেকর্ড পাওয়া গেছে (সর্বমোট ${toBengaliDigits(state.dataset.records.length)}টির মধ্যে)`;

  const selectedDistrict = findDistrictById(state.locations, state.filters.districtId);
  const selectedDivision = findDivisionById(state.locations, state.filters.divisionId);
  if (selectedDistrict) {
    const hasDirect = matched.some((r) => (r.districtIds || []).includes(selectedDistrict.id));
    els.activeLocationNote.textContent = hasDirect
      ? `নির্বাচিত জেলা: ${selectedDistrict.nameBn}`
      : `নির্বাচিত জেলা: ${selectedDistrict.nameBn} — সরাসরি জেলা-পর্যায়ের ডেটা এখনো নেই (গ্যাপ); নিচে প্রযোজ্য বিভাগীয়/জাতীয় উৎস দেখানো হচ্ছে।`;
  } else if (selectedDivision) {
    els.activeLocationNote.textContent = `নির্বাচিত বিভাগ: ${selectedDivision.nameBn}`;
  } else {
    els.activeLocationNote.textContent = 'সারাদেশের সকল রেকর্ড প্রদর্শিত হচ্ছে';
  }

  if (matched.length === 0) {
    els.recordsGrid.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        <h3>নির্বাচিত ফিল্টারে কোনো রেকর্ড পাওয়া যায়নি</h3>
        <p>অন্য জেলা বা মাধ্যম চেষ্টা করুন, অথবা "জাতীয় উৎস অন্তর্ভুক্ত রাখুন" চালু করে আবার দেখুন।</p>
        <button id="btn-empty-reset" class="btn btn-primary btn-sm" type="button">সব রেকর্ড দেখুন</button>
      </div>`;
    document.getElementById('btn-empty-reset')?.addEventListener('click', resetFilters);
    return;
  }

  els.recordsGrid.innerHTML = matched
    .map((record) => {
      const mode = getModeById(record.modeId);
      const isSaved = savedSet.has(record.id);
      const hasUrl = Boolean(record.source?.originalUrl);

      return `
        <article class="record-card" data-record-id="${escapeHtml(record.id)}">
          <div class="card-top">
            <span class="mode-tag">${escapeHtml(mode?.shortBn || record.modeId)}</span>
            ${renderStatusBadge(record.verificationStatus, true)}
          </div>

          <div class="coverage-row">
            ${renderCoverageBadge(record.coverage)}
          </div>

          <h3 class="card-title">
            ${escapeHtml(record.titleBn)}
            <span class="en-sub-block">${escapeHtml(record.titleEn)}</span>
          </h3>

          <p class="card-location">অবস্থান: ${escapeHtml(formatLocationLabel(record))}</p>

          <p class="card-summary">
            ${escapeHtml(record.fareInfo.summaryBn)}
            <span class="en-sub-block">${escapeHtml(record.fareInfo.summaryEn)}</span>
          </p>

          <div class="card-meta">
            <div><strong>উৎস সংস্থা:</strong> ${escapeHtml(record.source.organizationBn)}</div>
            <div><strong>উৎস শিরোনাম:</strong> ${escapeHtml(record.source.titleBn)}</div>
            <div><strong>প্রকাশ/কার্যকর তারিখ:</strong> ${escapeHtml(formatDateBn(record.source.publicationOrEffectiveDate, 'অজানা'))}</div>
            <div><strong>সর্বশেষ যাচাই:</strong> ${escapeHtml(formatDateBn(record.lastVerifiedDate, 'অযাচাইকৃত'))}</div>
            <div><strong>ডেটা হালনাগাদ:</strong> ${escapeHtml(formatDateBn(record.lastDataUpdatedDate, 'অজানা'))}</div>
          </div>

          <div class="card-actions">
            <button class="btn btn-primary btn-sm" type="button" data-action="detail" data-id="${escapeHtml(record.id)}">
              বিস্তারিত ও উৎস তথ্য
            </button>
            <div style="display:flex;gap:0.4rem;align-items:center;">
              ${
                hasUrl
                  ? `<a class="btn btn-sm" href="${escapeHtml(record.source.originalUrl)}" target="_blank" rel="noopener noreferrer">মূল লিংক ↗</a>`
                  : ''
              }
              <button
                class="btn btn-sm"
                type="button"
                data-action="save"
                data-id="${escapeHtml(record.id)}"
                aria-pressed="${String(isSaved)}"
                title="${isSaved ? 'সংরক্ষিত তালিকা থেকে সরান' : 'অফলাইনে দ্রুত দেখার জন্য সংরক্ষণ করুন'}"
              >${isSaved ? '★ সংরক্ষিত' : '☆ সংরক্ষণ'}</button>
            </div>
          </div>
        </article>`;
    })
    .join('');
}

function renderDistrictDirectory() {
  const summary = computeCoverageSummary(state.dataset.records, state.locations);
  els.divisionsGrid.innerHTML = summary.divisionBreakdown
    .map((div) => {
      const chips = div.districts
        .map((dist) => {
          const statusMeta = STATUS_META[dist.status] || STATUS_META.gap;
          return `
            <button
              type="button"
              class="district-btn"
              data-jump-division="${escapeHtml(div.id)}"
              data-jump-district="${escapeHtml(dist.id)}"
              title="${escapeHtml(dist.nameBn)} (${escapeHtml(dist.nameEn)}) — ${escapeHtml(statusMeta.shortBn)}"
            >
              <span class="dot-indicator dot-${escapeHtml(dist.status)}" aria-hidden="true"></span>
              <span>${escapeHtml(dist.nameBn)}</span>
              ${dist.hasCityCorporation ? '<span class="sr-only">(সিটি কর্পোরেশন)</span>' : ''}
            </button>`;
        })
        .join('');

      return `
        <section class="division-card" aria-label="${escapeHtml(div.nameBn)}">
          <div class="division-header">
            <h3>${escapeHtml(div.nameBn)} <span class="en-sub">(${escapeHtml(div.nameEn)})</span></h3>
            <span style="font-size:0.8rem;color:var(--text-muted);">${toBengaliDigits(div.districtCount)}টি জেলা</span>
          </div>
          <div class="district-chips">${chips}</div>
        </section>`;
    })
    .join('');
}

function renderSourcesTable() {
  els.sourcesTableBody.innerHTML = state.dataset.records
    .map((record) => {
      const reuseMeta = REUSE_META[record.source.reuseTermsStatus] || REUSE_META.unverified;

      return `
        <tr>
          <td data-label="রেকর্ড, এলাকা ও কভারেজ">
            <strong>${escapeHtml(record.titleBn)}</strong><br>
            <span style="color:var(--text-muted);font-size:0.82rem;">${escapeHtml(formatLocationLabel(record))}</span><br>
            <div style="margin-top:0.35rem;">${renderCoverageBadge(record.coverage)}</div>
          </td>
          <td data-label="উৎস সংস্থা, শিরোনাম ও মূল লিংক">
            <strong>${escapeHtml(record.source.organizationBn)}</strong><br>
            <span>${escapeHtml(record.source.titleBn)}</span><br>
            ${renderOriginalLinkHtml(record.source.originalUrl)}
          </td>
          <td data-label="তারিখসমূহ (প্রকাশ • যাচাই • ডেটা হালনাগাদ)">
            প্রকাশ/কার্যকর: <strong>${escapeHtml(formatDateBn(record.source.publicationOrEffectiveDate, 'অজানা'))}</strong><br>
            সর্বশেষ যাচাই: <strong>${escapeHtml(formatDateBn(record.lastVerifiedDate, 'অযাচাইকৃত'))}</strong><br>
            ডেটা হালনাগাদ: <strong>${escapeHtml(formatDateBn(record.lastDataUpdatedDate, 'অজানা'))}</strong>
          </td>
          <td data-label="পুনর্ব্যবহার শর্ত ও অবস্থা">
            ${renderStatusBadge(record.verificationStatus, true)}<br>
            <span style="display:inline-block;margin-top:0.35rem;font-size:0.8rem;color:var(--text-muted);">
              ${escapeHtml(reuseMeta.labelBn)}
            </span>
          </td>
        </tr>`;
    })
    .join('');
}

function openRecordDetail(recordId) {
  const record = state.dataset.records.find((r) => r.id === recordId);
  if (!record) return;
  state.activeDetailId = record.id;

  const mode = getModeById(record.modeId);
  const statusMeta = STATUS_META[record.verificationStatus] || STATUS_META.unverified;
  const reuseMeta = REUSE_META[record.source.reuseTermsStatus] || REUSE_META.unverified;
  const isSaved = state.savedIds.includes(record.id);

  els.detailBadges.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:0.4rem;margin-bottom:0.45rem;">
      <span class="mode-tag">${escapeHtml(mode?.nameBn || record.modeId)}</span>
      ${renderStatusBadge(record.verificationStatus, false)}
      ${renderCoverageBadge(record.coverage)}
    </div>`;
  els.detailTitle.textContent = record.titleBn;

  const additionalSourcesHtml =
    (record.source.additionalSources || []).length > 0
      ? `<div style="margin-top:0.75rem;">
           <strong>অতিরিক্ত অফিসিয়াল উৎস:</strong>
           <ul class="guidance-list" style="margin-top:0.35rem;">
             ${record.source.additionalSources
               .map(
                 (src) =>
                   `<li>${escapeHtml(src.organizationBn)} — ${escapeHtml(src.titleBn)}: <a href="${escapeHtml(src.originalUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(src.originalUrl)} ↗</a></li>`
               )
               .join('')}
           </ul>
         </div>`
      : '';

  const fareBlockHtml =
    (record.fareInfo.entries || []).length > 0
      ? `<div class="item-cards">
          ${record.fareInfo.entries
            .map(
              (entry) => `
              <article class="item-provenance-card">
                <div class="item-provenance-head">
                  <strong>${escapeHtml(entry.labelBn)} — ৳ ${escapeHtml(toBengaliDigits(entry.amountBdt))}</strong>
                  ${renderStatusBadge(entry.verificationStatus, true)}
                </div>
                ${renderItemProvenanceGrid(entry)}
              </article>`
            )
            .join('')}
         </div>`
      : `<p style="margin:0;"><strong>কোনো স্থানীয় ভাড়ার সংখ্যা বান্ডেল করা হয়নি।</strong> ${escapeHtml(record.fareInfo.summaryBn)}</p>`;

  const routesBlockHtml =
    (record.routes?.entries || []).length > 0
      ? `<div class="item-cards">
          ${record.routes.entries
            .map(
              (route) => `
              <article class="item-provenance-card">
                <div class="item-provenance-head">
                  <strong>${escapeHtml(route.nameBn)}</strong>
                  ${renderStatusBadge(route.verificationStatus, true)}
                </div>
                <p class="item-main-text">${escapeHtml(route.summaryBn)}</p>
                ${renderItemProvenanceGrid(route)}
              </article>`
            )
            .join('')}
         </div>`
      : `<p style="margin:0;">${escapeHtml(record.routes?.summaryBn || 'যাচাইকৃত রুট বা দিকনির্দেশনা এখনো যোগ করা হয়নি (ডেটা গ্যাপ)।')}</p>`;

  const guidanceCardsHtml = (record.guidanceItems || [])
    .map(
      (item) => `
      <article class="item-provenance-card">
        <div class="item-provenance-head">
          <span class="coverage-pill">নির্দেশিকা আইটেম</span>
          ${renderStatusBadge(item.verificationStatus, true)}
        </div>
        <p class="item-main-text">
          ${escapeHtml(item.textBn)}
          <span class="en-sub-block">${escapeHtml(item.textEn)}</span>
        </p>
        ${renderItemProvenanceGrid(item)}
      </article>`
    )
    .join('');

  const gapsListHtml = (record.coverage?.gapsBn || [])
    .map((gap) => `<li>${escapeHtml(gap)}</li>`)
    .join('');

  els.detailBody.innerHTML = `
    <section class="detail-section">
      <h3>রেকর্ডের প্রাথমিক উৎস, তারিখ ও পুনর্ব্যবহার তথ্য (Record Provenance)</h3>
      <dl class="meta-dl">
        <div>
          <dt>উৎস সংস্থা (Source Organization)</dt>
          <dd>${escapeHtml(record.source.organizationBn)}<span class="en-sub-block">${escapeHtml(record.source.organizationEn)}</span></dd>
        </div>
        <div>
          <dt>উৎস শিরোনাম (Source Title)</dt>
          <dd>${escapeHtml(record.source.titleBn)}<span class="en-sub-block">${escapeHtml(record.source.titleEn)}</span></dd>
        </div>
        <div>
          <dt>মূল লিংক (Original Link)</dt>
          <dd>${renderOriginalLinkHtml(record.source.originalUrl)}</dd>
        </div>
        <div>
          <dt>প্রকাশ / কার্যকর তারিখ (Publication / Effective)</dt>
          <dd>
            <strong>${escapeHtml(formatDateBn(record.source.publicationOrEffectiveDate, 'অজানা'))}</strong><br>
            <small>${escapeHtml(record.source.publicationDateNoteBn)}</small>
          </dd>
        </div>
        <div>
          <dt>সর্বশেষ যাচাই তারিখ (Last Verification Date)</dt>
          <dd>
            <strong>${escapeHtml(formatDateBn(record.lastVerifiedDate, 'অযাচাইকৃত'))}</strong><br>
            <small>${escapeHtml(record.lastVerificationNoteBn)}</small>
          </dd>
        </div>
        <div>
          <dt>ডেটা হালনাগাদ তারিখ (অ্যাপ সংস্করণ থেকে আলাদা)</dt>
          <dd>
            <strong>${escapeHtml(formatDateBn(record.lastDataUpdatedDate, 'অজানা'))}</strong><br>
            <small>অ্যাপ সংস্করণ: ${escapeHtml(APP_VERSION)} • ডেটাসেট: ${escapeHtml(state.dataset.datasetVersion)} (বান্ডেল্ড, লাইভ নয়)</small>
          </dd>
        </div>
        <div>
          <dt>যাচাইকরণ অবস্থা</dt>
          <dd>${escapeHtml(statusMeta.descriptionBn)}</dd>
        </div>
        <div>
          <dt>পুনর্ব্যবহারের শর্ত (Reuse Terms)</dt>
          <dd>
            <strong>${escapeHtml(reuseMeta.labelBn)}</strong>
            ${record.source.reuseTermsCheckedDate ? `<br><small>শর্ত পর্যালোচনা: ${escapeHtml(formatDateBn(record.source.reuseTermsCheckedDate))}</small>` : ''}
            <br><small>${escapeHtml(record.source.reuseTermsNoteBn)}</small>
          </dd>
        </div>
      </dl>
      ${additionalSourcesHtml}
    </section>

    <section class="detail-section">
      <h3>কভারেজ সীমাবদ্ধতা ও স্পষ্ট ডেটা গ্যাপ (Coverage &amp; Gaps)</h3>
      <p style="margin:0 0 0.5rem;"><strong>${escapeHtml(record.coverage?.labelBn || '')}</strong></p>
      <ul class="guidance-list">${gapsListHtml}</ul>
    </section>

    <section class="detail-section">
      <h3>ভাড়ার তথ্য ও উৎস (Fares)</h3>
      ${fareBlockHtml}
    </section>

    <section class="detail-section">
      <h3>রুট ও দিকনির্দেশনা (Routes &amp; Directions)</h3>
      ${routesBlockHtml}
    </section>

    <section class="detail-section">
      <h3>যাত্রী নির্দেশিকা ও প্রতিটির উৎস তথ্য (Guidance Items &amp; Provenance)</h3>
      <div class="item-cards">${guidanceCardsHtml}</div>
    </section>
  `;

  els.btnDetailSave.textContent = isSaved ? '★ সংরক্ষিত থেকে সরান' : '☆ অফলাইনে সংরক্ষণ করুন';
  if (record.source.originalUrl) {
    els.btnDetailSourceLink.href = record.source.originalUrl;
    els.btnDetailSourceLink.hidden = false;
  } else {
    els.btnDetailSourceLink.hidden = true;
  }

  openDialog(els.detailDialog);
}

function switchTab(tabId) {
  state.activeTab = tabId;
  for (const btn of els.tabButtons) {
    const isTarget = btn.id === `tab-${tabId}`;
    btn.setAttribute('aria-selected', String(isTarget));
  }
  for (const panel of els.tabPanels) {
    panel.hidden = panel.id !== `panel-${tabId}`;
  }
}

function resetFilters() {
  state.filters = {
    query: '',
    divisionId: 'all',
    districtId: 'all',
    modeId: 'all',
    status: 'all',
    onlySaved: false,
    includeNational: true
  };
  els.searchInput.value = '';
  els.divisionSelect.value = 'all';
  populateDistrictOptions();
  els.toggleIncludeNational.checked = true;
  els.toggleOnlySaved.checked = false;
  renderFilterChips();
  renderRecords();
}

function bindEvents() {
  window.addEventListener('online', updateNetworkStatus);
  window.addEventListener('offline', updateNetworkStatus);

  els.btnToggleTheme.addEventListener('click', () => {
    const nextMap = { auto: 'dark', dark: 'light', light: 'auto' };
    state.theme = nextMap[state.theme] || 'auto';
    setThemePreference(state.theme);
    applyTheme();
  });

  els.btnToggleLang.addEventListener('click', () => {
    state.bilingual = !state.bilingual;
    setBilingualPreference(state.bilingual);
    applyBilingualMode();
  });

  els.btnInstallPwa.addEventListener('click', triggerPwaInstall);
  els.btnDialogInstallNow.addEventListener('click', triggerPwaInstall);
  els.btnOpenInstallGuide.addEventListener('click', () => openDialog(els.installDialog));
  els.btnFooterInstall.addEventListener('click', () => openDialog(els.installDialog));
  els.btnIosBannerGuide.addEventListener('click', () => openDialog(els.installDialog));
  els.btnIosBannerDismiss.addEventListener('click', () => {
    dismissIosBanner();
    els.iosBanner.hidden = true;
  });

  els.btnCloseInstall.addEventListener('click', () => closeDialog(els.installDialog));
  els.btnInstallDone.addEventListener('click', () => closeDialog(els.installDialog));
  els.btnCloseDetail.addEventListener('click', () => closeDialog(els.detailDialog));
  els.btnDetailDone.addEventListener('click', () => closeDialog(els.detailDialog));

  for (const dialog of [els.detailDialog, els.installDialog]) {
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) closeDialog(dialog);
    });
  }

  els.btnDetailSave.addEventListener('click', () => {
    if (!state.activeDetailId) return;
    state.savedIds = toggleSavedId(state.activeDetailId);
    const isSaved = state.savedIds.includes(state.activeDetailId);
    els.btnDetailSave.textContent = isSaved ? '★ সংরক্ষিত থেকে সরান' : '☆ অফলাইনে সংরক্ষণ করুন';
    renderRecords();
  });

  for (const btn of els.tabButtons) {
    btn.addEventListener('click', () => {
      const target = btn.id.replace('tab-', '');
      switchTab(target);
    });
  }

  els.searchInput.addEventListener('input', (event) => {
    state.filters.query = event.target.value;
    renderRecords();
  });

  els.divisionSelect.addEventListener('change', (event) => {
    state.filters.divisionId = event.target.value;
    state.filters.districtId = 'all';
    populateDistrictOptions();
    renderRecords();
  });

  els.districtSelect.addEventListener('change', (event) => {
    state.filters.districtId = event.target.value;
    renderRecords();
  });

  els.modeChips.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-mode-id]');
    if (!btn) return;
    state.filters.modeId = btn.dataset.modeId;
    renderFilterChips();
    renderRecords();
  });

  els.statusChips.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-status-id]');
    if (!btn) return;
    state.filters.status = btn.dataset.statusId;
    renderFilterChips();
    renderRecords();
  });

  els.toggleIncludeNational.addEventListener('change', (event) => {
    state.filters.includeNational = event.target.checked;
    renderRecords();
  });

  els.toggleOnlySaved.addEventListener('change', (event) => {
    state.filters.onlySaved = event.target.checked;
    renderRecords();
  });

  els.btnResetFilters.addEventListener('click', resetFilters);

  els.recordsGrid.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-action]');
    if (!btn) return;
    const { action, id } = btn.dataset;
    if (action === 'detail') {
      openRecordDetail(id);
    } else if (action === 'save') {
      state.savedIds = toggleSavedId(id);
      renderRecords();
    }
  });

  els.divisionsGrid.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-jump-district]');
    if (!btn) return;
    state.filters.divisionId = btn.dataset.jumpDivision;
    els.divisionSelect.value = state.filters.divisionId;
    populateDistrictOptions();
    state.filters.districtId = btn.dataset.jumpDistrict;
    els.districtSelect.value = state.filters.districtId;
    state.filters.onlySaved = false;
    els.toggleOnlySaved.checked = false;
    switchTab('records');
    renderRecords();
    els.resultsCount.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
}

async function loadJson(path) {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} while loading ${path}`);
  }
  return response.json();
}

async function init() {
  applyTheme();
  applyBilingualMode();
  updateNetworkStatus();
  setupIosGuidance();
  setupInstallPrompt();
  registerServiceWorker();
  bindEvents();

  els.headerAppVersion.textContent = APP_VERSION;
  els.heroAppVersion.textContent = APP_VERSION;
  els.footerAppVersion.textContent = APP_VERSION;

  try {
    const [locations, modes, dataset] = await Promise.all([
      loadJson('./data/locations.json'),
      loadJson('./data/modes.json'),
      loadJson('./data/transport-records.json')
    ]);

    state.locations = locations;
    state.modes = modes;
    state.dataset = dataset;

    if (dataset.policy?.summaryBn) {
      els.policySummaryBn.textContent = dataset.policy.summaryBn;
    }
    if (dataset.policy?.summaryEn) {
      els.policySummaryEn.textContent = dataset.policy.summaryEn;
    }
    if (dataset.dataDelivery?.noticeBn) {
      els.bundledNoticeBn.textContent = dataset.dataDelivery.noticeBn;
    }
    if (dataset.dataDelivery?.noticeEn) {
      els.bundledNoticeEn.textContent = dataset.dataDelivery.noticeEn;
    }

    const formattedDataUpdated = formatDateBn(dataset.lastDataUpdatedDate, 'অজানা');
    const formattedReview = formatDateBn(dataset.lastDatasetReviewDate, 'অজানা');

    els.headerDataUpdated.textContent = formattedDataUpdated;
    els.heroDatasetVersion.textContent = dataset.datasetVersion || '—';
    els.heroDataUpdated.textContent = formattedDataUpdated;
    els.heroDatasetReview.textContent = formattedReview;
    els.footerDatasetVersion.textContent = dataset.datasetVersion || '—';
    els.footerDataUpdated.textContent = formattedDataUpdated;

    renderMetrics();
    populateDivisionOptions();
    populateDistrictOptions();
    renderFilterChips();
    renderRecords();
    renderDistrictDirectory();
    renderSourcesTable();
  } catch (error) {
    const isFileProtocol = window.location.protocol === 'file:';
    els.loadErrorBanner.hidden = false;
    els.loadErrorBanner.innerHTML = isFileProtocol
      ? '<strong>লোকাল ফাইল (file://) থেকে খোলা হয়েছে:</strong> ব্রাউজারের নিরাপত্তা নীতির কারণে স্থানীয় JSON ডেটা লোড করা যায়নি। অনুগ্রহ করে XAMPP চালু করে <code>http://localhost/JonoJatra/</code> ঠিকানায় খুলুন।'
      : `<strong>ডেটা লোড করতে সমস্যা হয়েছে:</strong> ${escapeHtml(error.message)}। আপনি অফলাইনে থাকলে আগে একবার অনলাইনে পাতাটি লোড করে নিন।`;
    els.resultsCount.textContent = 'ডেটা লোড হয়নি।';
  }
}

init();
