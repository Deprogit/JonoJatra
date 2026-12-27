import { setupExplorer } from './explore.js';
let explorer;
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
  getTextSizePreference,
  setTextSizePreference,
  getHighContrastPreference,
  setHighContrastPreference,
  isWelcomeDismissed,
  dismissWelcome,
  isIosBannerDismissed,
  dismissIosBanner,
  readRaw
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
  textSize: getTextSizePreference(),
  highContrast: getHighContrastPreference(),
  deferredInstallPrompt: null,
  activeDetailId: null,
  swRegistration: null,
  waitingWorker: null,
  applyingUpdate: false,
  lastUpdateCheck: 0
};

const els = {
  headerAppVersion: document.getElementById('header-app-version'),
  headerDataUpdated: document.getElementById('header-data-updated'),
  honestySummaryText: document.getElementById('honesty-summary-text'),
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
  btnCheckUpdate: document.getElementById('btn-check-update'),
  checkUpdateButtons: Array.from(document.querySelectorAll('[data-check-update]')),
  updateStatusNodes: Array.from(document.querySelectorAll('[data-update-status]')),
  servicesAppVersion: document.getElementById('services-app-version'),
  servicesDatasetVersion: document.getElementById('services-dataset-version'),
  servicesDataUpdated: document.getElementById('services-data-updated'),
  btnFooterInstall: document.getElementById('btn-footer-install'),
  updateBanner: document.getElementById('app-update-banner'),
  updateBannerTitle: document.getElementById('update-banner-title'),
  updateBannerNote: document.getElementById('update-banner-note'),
  btnApplyUpdate: document.getElementById('btn-apply-update'),
  btnDismissUpdate: document.getElementById('btn-dismiss-update'),
  btnToggleLang: document.getElementById('btn-toggle-lang'),
  btnToggleTheme: document.getElementById('btn-toggle-theme'),
  btnToggleTextSize: document.getElementById('btn-toggle-text-size'),
  btnToggleContrast: document.getElementById('btn-toggle-contrast'),
  btnOpenHelp: document.getElementById('btn-open-help'),
  btnSettingsHelp: document.getElementById('btn-settings-help'),
  helpDialog: document.getElementById('help-dialog'),
  pinStopDialog: document.getElementById('pin-stop-dialog'),
  btnCloseHelp: document.getElementById('btn-close-help'),
  btnHelpDone: document.getElementById('btn-help-done'),
  btnHelpTextSize: document.getElementById('btn-help-text-size'),
  welcomeStrip: document.getElementById('welcome-strip'),
  btnWelcomeGuide: document.getElementById('btn-welcome-guide'),
  btnWelcomeDismiss: document.getElementById('btn-welcome-dismiss'),
  navSavedBadge: document.getElementById('nav-saved-badge'),
  districtTravelHelper: document.getElementById('district-travel-helper'),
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

  schedulesResultsCount: document.getElementById('schedules-results-count'),
  schedulesGrid: document.getElementById('schedules-grid'),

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
  els.btnToggleLang.textContent = state.bilingual ? 'English labels ✓' : 'English labels';
}

function applyTextSize() {
  const isLarge = state.textSize === 'large';
  document.documentElement.toggleAttribute('data-text-large', isLarge);
  if (els.btnToggleTextSize) {
    els.btnToggleTextSize.setAttribute('aria-pressed', String(isLarge));
    els.btnToggleTextSize.textContent = isLarge ? 'বড় লেখা (অ+): চালু ✓' : 'বড় লেখা (অ+): বন্ধ';
  }
  if (els.btnHelpTextSize) {
    els.btnHelpTextSize.textContent = isLarge ? 'স্বাভাবিক লেখা করুন' : 'বড় লেখা চালু করুন (অ+)';
  }
}

function applyHighContrast() {
  const active = Boolean(state.highContrast);
  document.documentElement.toggleAttribute('data-contrast-high', active);
  if (els.btnToggleContrast) {
    els.btnToggleContrast.setAttribute('aria-pressed', String(active));
    els.btnToggleContrast.textContent = active ? 'রোদে পড়ার মোড: চালু ✓' : 'রোদে পড়ার মোড: বন্ধ';
  }
}

function updateSavedNavBadge() {
  if (!els.navSavedBadge) return;
  let total = state.savedIds.length;
  for (const key of ['jonojatra.routes.1', 'jonojatra.trips.1', 'jonojatra.district-trips.1', 'jonojatra.citySaved.v1']) {
    try {
      const parsed = JSON.parse(readRaw(key, '[]'));
      if (Array.isArray(parsed)) total += parsed.length;
    } catch {
      // Ignore malformed cache
    }
  }
  els.navSavedBadge.hidden = total === 0;
  els.navSavedBadge.textContent = total > 9 ? '৯+' : toBengaliDigits(total);
}

function setupWelcomeStrip() {
  if (!els.welcomeStrip) return;
  if (!isWelcomeDismissed()) {
    els.welcomeStrip.hidden = false;
  }
}

function updateNetworkStatus() {
  const online = navigator.onLine !== false;
  document.getElementById('offline-info').hidden=online;
  els.networkStatus.classList.toggle('is-offline', !online);
  els.networkStatusText.textContent = online ? 'অনলাইন' : 'অফলাইন মোড';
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

let appToastTimer;
function showAppToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  clearTimeout(appToastTimer);
  el.hidden = false;
  el.textContent = msg;
  appToastTimer = setTimeout(() => { el.hidden = true; }, 3800);
}

function queryWorkerVersion(worker) {
  return new Promise((resolve) => {
    if (!worker) return resolve(null);
    const channel = new MessageChannel();
    const timer = setTimeout(() => {
      channel.port1.close();
      resolve(null);
    }, 1500);
    channel.port1.onmessage = ({ data }) => {
      clearTimeout(timer);
      channel.port1.close();
      const raw = String(data?.version || '');
      const clean = raw.replace(/^jonojatra-/, '');
      resolve(clean || null);
    };
    try {
      worker.postMessage({ type: 'get-version' }, [channel.port2]);
    } catch {
      clearTimeout(timer);
      channel.port1.close();
      resolve(null);
    }
  });
}

async function showUpdateBanner(worker) {
  if (!els.updateBanner || !worker) return;
  state.waitingWorker = worker;
  const nextVer = await queryWorkerVersion(worker);
  if (els.updateBannerTitle) {
    els.updateBannerTitle.textContent = nextVer
      ? `নতুন আপডেট প্রস্তুত! (${nextVer})`
      : 'নতুন আপডেট প্রস্তুত!';
  }
  if (els.updateBannerNote) {
    els.updateBannerNote.textContent = 'নতুন রুট, ভাড়া ও সুবিধা পেতে এখনই অ্যাপটি আপডেট করুন।';
  }
  if (els.btnApplyUpdate) {
    els.btnApplyUpdate.disabled = false;
    els.btnApplyUpdate.textContent = 'এখনই আপডেট করুন';
  }
  els.updateBanner.hidden = false;
}

function applyAppUpdate() {
  const worker = state.waitingWorker || state.swRegistration?.waiting;
  if (els.btnApplyUpdate) {
    els.btnApplyUpdate.disabled = true;
    els.btnApplyUpdate.textContent = 'আপডেট হচ্ছে…';
  }
  state.applyingUpdate = true;
  if (worker) {
    worker.postMessage({ type: 'skip-waiting' });
    setTimeout(() => {
      if (state.applyingUpdate) window.location.reload();
    }, 4000);
  } else {
    window.location.reload();
  }
}

function setUpdateStatusText(msg) {
  for (const node of els.updateStatusNodes) {
    node.textContent = msg;
  }
}

function setCheckUpdateBusy(busy) {
  for (const btn of els.checkUpdateButtons) {
    btn.disabled = busy;
    btn.setAttribute('aria-busy', String(busy));
  }
}

async function checkForAppUpdate(manual = false) {
  if (manual) {
    const settingsEl = document.getElementById('settings');
    settingsEl?.hidePopover?.();
    settingsEl?.classList.remove('is-open');
  }
  if (!navigator.onLine) {
    const msg = 'আপডেট যাচাই করতে ইন্টারনেট সংযোগ প্রয়োজন।';
    if (manual) {
      setUpdateStatusText(msg);
      showAppToast(msg);
    }
    return;
  }
  const reg = state.swRegistration;
  if (!reg) {
    const msg = `বর্তমান সংস্করণ: v${APP_VERSION}`;
    if (manual) {
      setUpdateStatusText(msg);
      showAppToast(msg);
    }
    return;
  }
  if (!manual && Date.now() - state.lastUpdateCheck < 5 * 60 * 1000) return;
  state.lastUpdateCheck = Date.now();
  if (manual) {
    setCheckUpdateBusy(true);
    showAppToast('নতুন আপডেট যাচাই হচ্ছে…');
  }
  try {
    await reg.update();
    if (reg.waiting) {
      await showUpdateBanner(reg.waiting);
      const foundMsg = 'নতুন আপডেট পাওয়া গেছে — নিচ থেকে “এখনই আপডেট করুন” চাপুন।';
      setUpdateStatusText(foundMsg);
      if (manual) showAppToast(foundMsg);
      return;
    }
    const installing = reg.installing;
    if (installing) {
      await new Promise((resolve) => {
        const done = () => {
          if (installing.state === 'installed' || installing.state === 'redundant') {
            installing.removeEventListener('statechange', done);
            resolve();
          }
        };
        installing.addEventListener('statechange', done);
        setTimeout(resolve, 12000);
      });
      if (reg.waiting) {
        await showUpdateBanner(reg.waiting);
        const foundMsg = 'নতুন আপডেট পাওয়া গেছে — নিচ থেকে “এখনই আপডেট করুন” চাপুন।';
        setUpdateStatusText(foundMsg);
        if (manual) showAppToast(foundMsg);
        return;
      }
    }
    if (manual) {
      const latestMsg = `আপনি সর্বশেষ সংস্করণ (v${APP_VERSION}) ব্যবহার করছেন ✓`;
      setUpdateStatusText(latestMsg);
      showAppToast(latestMsg);
    }
  } catch {
    if (manual) {
      const errMsg = 'আপডেট যাচাই করা যায়নি। পরে আবার চেষ্টা করুন।';
      setUpdateStatusText(errMsg);
      showAppToast(errMsg);
    }
  } finally {
    if (manual) setCheckUpdateBusy(false);
  }
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;

  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!state.applyingUpdate || reloaded) return;
    reloaded = true;
    window.location.reload();
  });

  navigator.serviceWorker.register('./sw.js', { scope: './' }).then((reg) => {
    state.swRegistration = reg;
    if (reg.waiting && navigator.serviceWorker.controller) {
      showUpdateBanner(reg.waiting);
    }
    reg.addEventListener('updatefound', () => {
      const installing = reg.installing;
      if (!installing) return;
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' && navigator.serviceWorker.controller) {
          showUpdateBanner(reg.waiting || installing);
        }
      });
    });
    window.addEventListener('online', () => checkForAppUpdate(false));
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) checkForAppUpdate(false);
    });
    setInterval(() => checkForAppUpdate(false), 30 * 60 * 1000);
  }).catch((err) => {
    console.warn('Service worker registration failed:', err);
    document.getElementById('offline-info').hidden=false;
    document.getElementById('offline-info').textContent='অফলাইন কপি তৈরি হয়নি। সংযোগ পরীক্ষা করে পাতা আবার খুলুন।';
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
    // Ignore dismissed prompt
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
  const friendlyCompact = {
    verified: 'যাচাইকৃত',
    'source-linked': 'সরকারি লিংক আছে',
    stale: 'পুরনো তথ্য · যাচাই করুন',
    unverified: 'যাচাই বাকি',
    gap: 'স্থানীয় তথ্য এখনো নেই'
  };
  const label = compact ? (friendlyCompact[statusId] || meta.shortBn) : meta.labelBn;
  return `<span class="status-badge status-${escapeHtml(meta.tone)}"><span aria-hidden="true">${escapeHtml(meta.symbol)}</span> ${escapeHtml(label)}</span>`;
}

function renderCoverageBadge(coverage) {
  const level = coverage?.level || 'none';
  const meta = COVERAGE_META[level] || COVERAGE_META.none;
  return `<span class="coverage-pill">${escapeHtml(coverage?.labelBn || meta.labelBn)}</span>`;
}

function renderScheduleBadge(scheduleInfo) {
  const status = scheduleInfo?.status || 'unavailable';
  if (status === 'verified') {
    return '<span class="status-badge status-verified">✓ যাচাইকৃত সময়সূচি</span>';
  }
  if (status === 'stale') {
    return '<span class="status-badge status-stale">⏱ পুরোনো সময়সূচি</span>';
  }
  return '<span class="status-badge status-gap">! সময়সূচি অনুপলব্ধ</span>';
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
        <strong>প্রকাশ / কার্যকর তারিখ</strong>
        ${escapeHtml(formatDateBn(item.publicationOrEffectiveDate, 'অজানা'))}
      </div>
      <div>
        <strong>সর্বশেষ যাচাই তারিখ</strong>
        ${escapeHtml(formatDateBn(item.lastVerifiedDate, 'অযাচাইকৃত'))}
      </div>
      <div>
        <strong>ডেটা হালনাগাদ তারিখ</strong>
        ${escapeHtml(formatDateBn(item.lastDataUpdatedDate, 'অজানা'))}
      </div>
    </div>
    ${
      item.sourceNoteBn
        ? `<p style="margin:0.45rem 0 0;font-size:0.78rem;color:var(--text-muted);"><strong>নোট:</strong> ${escapeHtml(item.sourceNoteBn)}</p>`
        : ''
    }`;
}

function renderMetrics() {
  const summary = computeCoverageSummary(state.dataset.records, state.locations);
  els.honestySummaryText.textContent =
    `বর্তমানে ${toBengaliDigits(summary.verifiedFareEntriesCount)} যাচাইকৃত ভাড়া • ${toBengaliDigits(summary.verifiedRouteEntriesCount)} যাচাইকৃত রুট • ${toBengaliDigits(summary.verifiedScheduleEntriesCount)} যাচাইকৃত সময়সূচি • ${toBengaliDigits(summary.districtsWithVerifiedRecord)}/${toBengaliDigits(summary.totalDistricts)} জেলায় যাচাইকৃত ডেটা (সর্বশেষ ডেটা হালনাগাদ: ${formatDateBn(state.dataset.lastDataUpdatedDate, 'অজানা')})।`;

  const items = [
    {
      label: 'যাচাইকৃত ভাড়া / রুট / সময়সূচি',
      value: `${toBengaliDigits(summary.verifiedFareEntriesCount)} / ${toBengaliDigits(summary.verifiedRouteEntriesCount)} / ${toBengaliDigits(summary.verifiedScheduleEntriesCount)}`,
      sub: 'পুনর্ব্যবহার শর্ত নিশ্চিত না হওয়া পর্যন্ত ০'
    },
    {
      label: 'যাচাইকৃত তথ্যসহ জেলা',
      value: `${toBengaliDigits(summary.districtsWithVerifiedRecord)} / ${toBengaliDigits(summary.totalDistricts)}`,
      sub: '৬৪ জেলা কাঠামো কেবল প্রসারণ তালিকা, কভারেজ নয়'
    },
    {
      label: 'অফিসিয়াল উৎস লিংক যুক্ত',
      value: toBengaliDigits(summary.countsByStatus['source-linked']),
      sub: `${toBengaliDigits(summary.recordsWithVerifiedDateCount)}টি পোর্টাল সরাসরি HTTPS যাচাইকৃত`
    },
    {
      label: 'পুরনো / অযাচাইকৃত / গ্যাপ',
      value: toBengaliDigits(summary.countsByStatus.stale + summary.countsByStatus.unverified + summary.countsByStatus.gap),
      sub: `মোট ${toBengaliDigits(summary.totalRecords)}টি রেকর্ড ও ${toBengaliDigits(summary.guidanceItemsCount)}টি নির্দেশিকা`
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
      : `এই বিভাগের জেলা (${toBengaliDigits(districts.length)}টি)`;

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

function getFilteredRecords() {
  return filterRecords(state.dataset.records, state.locations, {
    ...state.filters,
    savedIds: state.savedIds
  });
}

function renderRecordsAndSchedules() {
  els.savedCount.textContent = toBengaliDigits(state.savedIds.length);
  const savedSet = new Set(state.savedIds);
  if (!state.dataset) return;
  explorer?.sync();
  const group = r => r.districtIds.length ? 0 : r.scope === 'division' ? 1 : 2;
  const matched = getFilteredRecords().sort((a,b)=>group(a)-group(b));

  els.resultsCount.textContent = `মোট ${toBengaliDigits(matched.length)}টি রেকর্ড (সর্বমোট ${toBengaliDigits(state.dataset.records.length)}টির মধ্যে)`;

  const selectedDistrict = findDistrictById(state.locations, state.filters.districtId);
  const selectedDivision = findDivisionById(state.locations, state.filters.divisionId);
  if (selectedDistrict) {
    const hasDirect = state.dataset.records.some(r=>r.districtIds.includes(selectedDistrict.id) && r.verificationStatus !== 'gap');
    els.activeLocationNote.textContent = hasDirect
      ? `জেলা: ${selectedDistrict.nameBn}`
      : `জেলা: ${selectedDistrict.nameBn} — স্থানীয় তথ্য এখনো যোগ করা হয়নি।`;
    if (els.districtTravelHelper) {
      const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(selectedDistrict.nameEn + ', Bangladesh')}`;
      els.districtTravelHelper.hidden = false;
      els.districtTravelHelper.innerHTML = `
        <div class="dth-text">
          <strong>${escapeHtml(selectedDistrict.nameBn)} জেলায় যেতে চান?</strong>
          <span>${hasDirect ? 'আন্তঃজেলা রুট বা Google Maps দিয়ে দ্রুত দিকনির্দেশনা দেখুন।' : 'এই জেলার স্থানীয় ভাড়া এখনো যোগ হয়নি, তবে আন্তঃজেলা পরিকল্পনা ও জাতীয় সরকারি লিংক থেকে রুট দেখতে পারবেন।'}</span>
        </div>
        <div class="dth-actions">
          <button class="btn btn-primary btn-sm" type="button" data-plan-district="${escapeHtml(selectedDistrict.id)}">আন্তঃজেলা যাত্রা পরিকল্পনা →</button>
          <a class="btn btn-sm" href="${escapeHtml(mapsUrl)}" target="_blank" rel="noopener noreferrer">Google Maps ↗</a>
        </div>`;
    }
  } else if (selectedDivision) {
    els.activeLocationNote.textContent = `বিভাগ: ${selectedDivision.nameBn}`;
    if (els.districtTravelHelper) els.districtTravelHelper.hidden = true;
  } else {
    els.activeLocationNote.textContent = '';
    if (els.districtTravelHelper) els.districtTravelHelper.hidden = true;
  }
  updateSavedNavBadge();

  if (matched.length === 0) {
    const emptyMarkup = document.getElementById('bookmarks').hidden === false ?
      '<div class="empty-state">এখনো কোনো তথ্য সংরক্ষণ করা হয়নি।</div>' : `
      <div class="empty-state">
        <h3>নির্বাচিত ফিল্টারে কোনো রেকর্ড পাওয়া যায়নি</h3>
        <p>অন্য এলাকা বা পরিবহন মাধ্যম চেষ্টা করুন, অথবা "জাতীয় উৎসসহ দেখান" চালু করুন।</p>
        <button class="btn btn-primary btn-sm" type="button" data-action="reset-empty">ফিল্টার মুছুন</button>
      </div>`;
    els.recordsGrid.innerHTML = emptyMarkup;
    els.schedulesResultsCount.textContent = 'নির্বাচিত ফিল্টারে কোনো সময়সূচি রেকর্ড নেই।';
    els.schedulesGrid.innerHTML = emptyMarkup;
    return;
  }

  // Render Tab 1: Transport & Source Records
  els.recordsGrid.innerHTML = matched
    .map((record,index) => {
      const mode = getModeById(record.modeId);
      const isSaved = savedSet.has(record.id);
      const hasUrl = Boolean(record.source?.originalUrl);

      return `
        ${!index || group(matched[index-1])!==group(record) ? '<h2 class="group-label">'+['জেলার তথ্য','বিভাগীয় তথ্য','জাতীয় উৎস'][group(record)]+'</h2>' : ''}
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

          <p class="card-location">${escapeHtml(formatLocationLabel(record))}</p>

          <p class="card-summary">
            ${escapeHtml(record.fareInfo.summaryBn)}
            <span class="en-sub-block">${escapeHtml(record.fareInfo.summaryEn)}</span>
          </p>

          ${record.modeId==='metro' ? '<button class="btn metro-shortcut" data-metro>মেট্রো যাত্রা পরিকল্পনা →</button>' : ''}
          <details class="source-details"><summary>উৎস ও তারিখ</summary><div class="card-meta">
            <div><strong>উৎস সংস্থা:</strong> ${escapeHtml(record.source.organizationBn)}</div>
            <div><strong>উৎস শিরোনাম:</strong> ${escapeHtml(record.source.titleBn)}</div>
            <div><strong>প্রকাশ/কার্যকর:</strong> ${escapeHtml(formatDateBn(record.source.publicationOrEffectiveDate, 'অজানা'))} • <strong>যাচাই:</strong> ${escapeHtml(formatDateBn(record.lastVerifiedDate, 'অযাচাইকৃত'))}</div>
            <div><strong>ডেটা হালনাগাদ:</strong> ${escapeHtml(formatDateBn(record.lastDataUpdatedDate, 'অজানা'))} • <strong>সময়সূচি:</strong> ${record.scheduleInfo?.status === 'verified' ? 'যাচাইকৃত' : 'অনুপলব্ধ'}</div>
          </div>

          </details>
          <div class="card-actions">
            <button class="btn btn-primary btn-sm" type="button" data-action="detail" data-id="${escapeHtml(record.id)}">
              বিস্তারিত ও উৎস
            </button>
            <div class="card-action-group">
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

  // Render Tab 2: Travel Time / Schedules View
  const verifiedScheduleCount = matched.reduce(
    (sum, r) => sum + (r.scheduleInfo?.entries || []).filter((e) => e.verificationStatus === 'verified').length,
    0
  );
  els.schedulesResultsCount.textContent = `${toBengaliDigits(matched.length)}টি প্রাসঙ্গিক রেকর্ডে যাচাইকৃত ও পুনর্ব্যবহারযোগ্য সময়সূচি: ${toBengaliDigits(verifiedScheduleCount)}টি`;

  els.schedulesGrid.innerHTML = matched
    .map((record) => {
      const mode = getModeById(record.modeId);
      const sched = record.scheduleInfo || {};
      const entries = sched.entries || [];

      const entriesHtml =
        entries.length > 0
          ? `<div class="item-cards" style="margin-bottom:0.75rem;">
              ${entries
                .map(
                  (e) => `
                  <div class="item-provenance-card">
                    <div class="item-provenance-head">
                      <strong>${escapeHtml(e.labelBn)}</strong>
                      ${e.isStale ? '<span class="status-badge status-stale">⏱ পুরোনো</span>' : renderStatusBadge(e.verificationStatus, true)}
                    </div>
                    <p class="item-main-text">${escapeHtml(e.timingBn)}</p>
                    ${renderItemProvenanceGrid(e)}
                  </div>`
                )
                .join('')}
            </div>`
          : '';

      return `
        <article class="record-card" data-schedule-record-id="${escapeHtml(record.id)}">
          <div class="card-top">
            <span class="mode-tag">${escapeHtml(mode?.shortBn || record.modeId)}</span>
            ${renderScheduleBadge(sched)}
          </div>

          <h3 class="card-title">
            ${escapeHtml(record.titleBn)}
            <span class="en-sub-block">${escapeHtml(record.titleEn)}</span>
          </h3>

          <p class="card-location">${escapeHtml(formatLocationLabel(record))}</p>

          <p class="card-summary">
            ${escapeHtml(sched.summaryBn || 'যাচাইকৃত সময়সূচি বর্তমানে অনুপলব্ধ।')}
            <span class="en-sub-block">${escapeHtml(sched.summaryEn || '')}</span>
          </p>

          ${entriesHtml}

          <div class="card-meta">
            <div><strong>সরকারি উৎস:</strong> ${escapeHtml(record.source.organizationBn)}</div>
            <div><strong>কার্যকর/প্রকাশ তারিখ:</strong> ${escapeHtml(formatDateBn(sched.publicationOrEffectiveDate, 'অজানা'))}</div>
            <div><strong>সর্বশেষ যাচাই:</strong> ${escapeHtml(formatDateBn(sched.lastVerifiedDate, 'অযাচাইকৃত'))} • <strong>ডেটা হালনাগাদ:</strong> ${escapeHtml(formatDateBn(sched.lastDataUpdatedDate, 'অজানা'))}</div>
            ${sched.staleNoteBn ? `<div><strong>সতর্কতা:</strong> ${escapeHtml(sched.staleNoteBn)}</div>` : ''}
          </div>

          <div class="card-actions">
            <button class="btn btn-sm" type="button" data-action="detail" data-id="${escapeHtml(record.id)}">
              সম্পূর্ণ উৎস বিবরণ
            </button>
            <div class="card-action-group">
              ${
                sched.officialPortalUrl
                  ? `<a class="btn btn-primary btn-sm" href="${escapeHtml(sched.officialPortalUrl)}" target="_blank" rel="noopener noreferrer">সরকারি উৎসে সময় দেখুন ↗</a>`
                  : '<span class="coverage-pill">সরকারি লিংক নেই</span>'
              }
              ${
                sched.secondaryPortalUrl
                  ? `<a class="btn btn-sm" href="${escapeHtml(sched.secondaryPortalUrl)}" target="_blank" rel="noopener noreferrer">বিকল্প পোর্টাল ↗</a>`
                  : ''
              }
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
            <span style="font-size:0.78rem;color:var(--text-muted);">${toBengaliDigits(div.districtCount)}টি জেলা • ${toBengaliDigits(div.verifiedRecordCount)} যাচাইকৃত</span>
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
            <span style="color:var(--text-muted);font-size:0.8rem;">${escapeHtml(formatLocationLabel(record))}</span><br>
            <div style="margin-top:0.3rem;">${renderCoverageBadge(record.coverage)}</div>
          </td>
          <td data-label="উৎস সংস্থা, শিরোনাম ও মূল লিংক">
            <strong>${escapeHtml(record.source.organizationBn)}</strong><br>
            <span>${escapeHtml(record.source.titleBn)}</span><br>
            ${renderOriginalLinkHtml(record.source.originalUrl)}
          </td>
          <td data-label="তারিখ (প্রকাশ • যাচাই • ডেটা হালনাগাদ)">
            প্রকাশ/কার্যকর: <strong>${escapeHtml(formatDateBn(record.source.publicationOrEffectiveDate, 'অজানা'))}</strong><br>
            সর্বশেষ যাচাই: <strong>${escapeHtml(formatDateBn(record.lastVerifiedDate, 'অযাচাইকৃত'))}</strong><br>
            ডেটা হালনাগাদ: <strong>${escapeHtml(formatDateBn(record.lastDataUpdatedDate, 'অজানা'))}</strong>
          </td>
          <td data-label="পুনর্ব্যবহার শর্ত ও অবস্থা">
            ${renderStatusBadge(record.verificationStatus, true)}<br>
            <span style="display:inline-block;margin-top:0.3rem;font-size:0.78rem;color:var(--text-muted);">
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
    <div style="display:flex;flex-wrap:wrap;gap:0.35rem;margin-bottom:0.45rem;">
      <span class="mode-tag">${escapeHtml(mode?.nameBn || record.modeId)}</span>
      ${renderStatusBadge(record.verificationStatus, false)}
      ${renderCoverageBadge(record.coverage)}
    </div>`;
  els.detailTitle.textContent = record.titleBn;

  const additionalSourcesHtml =
    (record.source.additionalSources || []).length > 0
      ? `<div style="margin-top:0.7rem;">
           <strong>অতিরিক্ত অফিসিয়াল উৎস:</strong>
           <ul class="guidance-list" style="margin-top:0.3rem;">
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
      : `<p style="margin:0;font-size:0.88rem;"><strong>কোনো স্থানীয় ভাড়ার সংখ্যা বান্ডেল করা হয়নি।</strong> ${escapeHtml(record.fareInfo.summaryBn)}</p>`;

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
      : `<p style="margin:0;font-size:0.88rem;">${escapeHtml(record.routes?.summaryBn || 'যাচাইকৃত রুট বা দিকনির্দেশনা এখনো যোগ করা হয়নি (ডেটা গ্যাপ)।')}</p>`;

  const sched = record.scheduleInfo || {};
  const schedulesBlockHtml =
    (sched.entries || []).length > 0
      ? `<div class="item-cards">
          ${sched.entries
            .map(
              (entry) => `
              <article class="item-provenance-card">
                <div class="item-provenance-head">
                  <strong>${escapeHtml(entry.labelBn)}</strong>
                  ${entry.isStale ? '<span class="status-badge status-stale">⏱ পুরোনো</span>' : renderStatusBadge(entry.verificationStatus, true)}
                </div>
                <p class="item-main-text">${escapeHtml(entry.timingBn)}</p>
                ${renderItemProvenanceGrid(entry)}
              </article>`
            )
            .join('')}
         </div>`
      : `<p style="margin:0;font-size:0.88rem;">${renderScheduleBadge(sched)} ${escapeHtml(sched.summaryBn || 'যাচাইকৃত সময়সূচি অনুপলব্ধ।')}</p>
         ${
           sched.officialPortalUrl
             ? `<p style="margin:0.5rem 0 0;font-size:0.84rem;"><strong>সরকারি সময়সূচি উৎস:</strong> ${renderOriginalLinkHtml(sched.officialPortalUrl)}</p>`
             : ''
         }`;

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
      <h3>রেকর্ডের প্রাথমিক উৎস, তারিখ ও পুনর্ব্যবহার শর্ত (Provenance)</h3>
      <dl class="meta-dl">
        <div>
          <dt>উৎস সংস্থা</dt>
          <dd>${escapeHtml(record.source.organizationBn)}<span class="en-sub-block">${escapeHtml(record.source.organizationEn)}</span></dd>
        </div>
        <div>
          <dt>উৎস শিরোনাম</dt>
          <dd>${escapeHtml(record.source.titleBn)}<span class="en-sub-block">${escapeHtml(record.source.titleEn)}</span></dd>
        </div>
        <div>
          <dt>মূল লিংক</dt>
          <dd>${renderOriginalLinkHtml(record.source.originalUrl)}</dd>
        </div>
        <div>
          <dt>প্রকাশ / কার্যকর তারিখ</dt>
          <dd>
            <strong>${escapeHtml(formatDateBn(record.source.publicationOrEffectiveDate, 'অজানা'))}</strong><br>
            <small>${escapeHtml(record.source.publicationDateNoteBn)}</small>
          </dd>
        </div>
        <div>
          <dt>সর্বশেষ যাচাই তারিখ</dt>
          <dd>
            <strong>${escapeHtml(formatDateBn(record.lastVerifiedDate, 'অযাচাইকৃত'))}</strong><br>
            <small>${escapeHtml(record.lastVerificationNoteBn)}</small>
          </dd>
        </div>
        <div>
          <dt>ডেটা হালনাগাদ তারিখ (অ্যাপ সংস্করণ থেকে আলাদা)</dt>
          <dd>
            <strong>${escapeHtml(formatDateBn(record.lastDataUpdatedDate, 'অজানা'))}</strong><br>
            <small>অ্যাপ: ${escapeHtml(APP_VERSION)} • ডেটাসেট: ${escapeHtml(state.dataset.datasetVersion)} (বান্ডেল্ড, লাইভ নয়)</small>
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
      <h3>কভারেজ সীমাবদ্ধতা ও ডেটা গ্যাপ</h3>
      <p style="margin:0 0 0.45rem;font-size:0.88rem;"><strong>${escapeHtml(record.coverage?.labelBn || '')}</strong></p>
      <ul class="guidance-list">${gapsListHtml}</ul>
    </section>

    <section class="detail-section">
      <h3>ভাড়ার তথ্য (Fares)</h3>
      ${fareBlockHtml}
    </section>

    <section class="detail-section">
      <h3>যাত্রার সময়সূচি (Schedules)</h3>
      ${schedulesBlockHtml}
    </section>

    <section class="detail-section">
      <h3>রুট ও দিকনির্দেশনা (Routes)</h3>
      ${routesBlockHtml}
    </section>

    <section class="detail-section">
      <h3>যাত্রী নির্দেশিকা ও প্রতিটির উৎস তথ্য (Guidance Provenance)</h3>
      <div class="item-cards">${guidanceCardsHtml}</div>
    </section>
  `;

  els.btnDetailSave.textContent = isSaved ? '★ সংরক্ষিত থেকে সরান' : '☆ সংরক্ষণ করুন';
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
  renderRecordsAndSchedules();
}

function handleGridClick(event) {
  const btn = event.target.closest('button[data-action]');
  if (!btn) return;
  const { action, id } = btn.dataset;
  if (action === 'detail') {
    openRecordDetail(id);
  } else if (action === 'save') {
    state.savedIds = toggleSavedId(id);
    renderRecordsAndSchedules();
  } else if (action === 'reset-empty') {
    explorer.clearFilters();
  }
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

  const toggleTextSize = () => {
    state.textSize = state.textSize === 'large' ? 'normal' : 'large';
    setTextSizePreference(state.textSize);
    applyTextSize();
  };
  els.btnToggleTextSize?.addEventListener('click', toggleTextSize);
  els.btnHelpTextSize?.addEventListener('click', toggleTextSize);

  els.btnToggleContrast?.addEventListener('click', () => {
    state.highContrast = !state.highContrast;
    setHighContrastPreference(state.highContrast);
    applyHighContrast();
  });

  els.btnWelcomeGuide?.addEventListener('click', () => {
    dismissWelcome();
    if (els.welcomeStrip) els.welcomeStrip.hidden = true;
    openDialog(els.helpDialog);
  });
  els.btnWelcomeDismiss?.addEventListener('click', () => {
    dismissWelcome();
    if (els.welcomeStrip) els.welcomeStrip.hidden = true;
  });

  window.addEventListener('jonojatra-saved-changed', updateSavedNavBadge);

  els.districtTravelHelper?.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-plan-district]');
    if (!btn) return;
    window.dispatchEvent(new CustomEvent('jonojatra-plan-district', { detail: btn.dataset.planDistrict }));
  });

  const openHelp = () => {
    const settingsEl = document.getElementById('settings');
    settingsEl?.hidePopover?.();
    settingsEl?.classList.remove('is-open');
    openDialog(els.helpDialog);
  };
  if (!Object.hasOwn(HTMLElement.prototype, 'popover')) {
    const settingsTrigger = document.querySelector('[popovertarget="settings"]');
    const settingsEl = document.getElementById('settings');
    if (settingsTrigger && settingsEl) {
      settingsTrigger.addEventListener('click', (event) => {
        event.stopPropagation();
        settingsEl.classList.toggle('is-open');
      });
      document.addEventListener('click', (event) => {
        if (!settingsEl.contains(event.target) && event.target !== settingsTrigger) {
          settingsEl.classList.remove('is-open');
        }
      });
    }
  }
  els.btnOpenHelp?.addEventListener('click', openHelp);
  els.btnSettingsHelp?.addEventListener('click', openHelp);
  els.btnCloseHelp?.addEventListener('click', () => closeDialog(els.helpDialog));
  els.btnHelpDone?.addEventListener('click', () => closeDialog(els.helpDialog));

  els.btnInstallPwa.addEventListener('click', triggerPwaInstall);
  els.btnDialogInstallNow.addEventListener('click', triggerPwaInstall);
  els.btnOpenInstallGuide.addEventListener('click', () => {
    document.getElementById('settings').hidePopover?.();
    openDialog(els.installDialog);
  });
  for (const btn of els.checkUpdateButtons) {
    btn.addEventListener('click', () => checkForAppUpdate(true));
  }
  els.btnApplyUpdate?.addEventListener('click', applyAppUpdate);
  els.btnDismissUpdate?.addEventListener('click', () => {
    if (els.updateBanner) els.updateBanner.hidden = true;
  });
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

  if (!('closedBy' in HTMLDialogElement.prototype)) {
    for (const dialog of [els.detailDialog, els.installDialog, els.helpDialog, els.pinStopDialog].filter(Boolean)) {
      dialog.addEventListener('click', (event) => {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        const inside =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;
        if (!inside) closeDialog(dialog);
      });
    }
  }

  els.btnDetailSave.addEventListener('click', () => {
    if (!state.activeDetailId) return;
    state.savedIds = toggleSavedId(state.activeDetailId);
    const isSaved = state.savedIds.includes(state.activeDetailId);
    els.btnDetailSave.textContent = isSaved ? '★ সংরক্ষিত থেকে সরান' : '☆ সংরক্ষণ করুন';
    renderRecordsAndSchedules();
  });

  for (const btn of els.tabButtons) {
    btn.addEventListener('click', () => {
      const target = btn.id.replace('tab-', '');
      switchTab(target);
    });
  }

  els.searchInput.addEventListener('input', (event) => {
    state.filters.query = event.target.value;
    renderRecordsAndSchedules();
  });

  els.divisionSelect.addEventListener('change', (event) => {
    els.searchInput.value = state.filters.query = '';
    state.filters.divisionId = event.target.value;
    state.filters.districtId = 'all';
    populateDistrictOptions();
    renderRecordsAndSchedules();
  });

  els.districtSelect.addEventListener('change', (event) => {
    els.searchInput.value = state.filters.query = '';
    state.filters.districtId = event.target.value;
    switchTab('records');
    renderRecordsAndSchedules();
  });

  els.modeChips.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-mode-id]');
    if (!btn) return;
    state.filters.modeId = btn.dataset.modeId;
    renderFilterChips();
    renderRecordsAndSchedules();
  });

  els.statusChips.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-status-id]');
    if (!btn) return;
    state.filters.status = btn.dataset.statusId;
    renderFilterChips();
    renderRecordsAndSchedules();
  });

  els.toggleIncludeNational.addEventListener('change', (event) => {
    state.filters.includeNational = event.target.checked;
    renderRecordsAndSchedules();
  });

  els.toggleOnlySaved.addEventListener('change', (event) => {
    state.filters.onlySaved = event.target.checked;
    renderRecordsAndSchedules();
  });

  els.btnResetFilters.addEventListener('click', resetFilters);
  els.recordsGrid.addEventListener('click', handleGridClick);
  els.schedulesGrid.addEventListener('click', handleGridClick);

  els.divisionsGrid.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-jump-district]');
    if (!btn) return;
    els.searchInput.value = state.filters.query = '';
    state.filters.divisionId = btn.dataset.jumpDivision;
    els.divisionSelect.value = state.filters.divisionId;
    populateDistrictOptions();
    state.filters.districtId = btn.dataset.jumpDistrict;
    els.districtSelect.value = state.filters.districtId;
    state.filters.onlySaved = false;
    els.toggleOnlySaved.checked = false;
    switchTab('records');
    renderRecordsAndSchedules();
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
  applyTextSize();
  applyHighContrast();
  setupWelcomeStrip();
  updateSavedNavBadge();
  updateNetworkStatus();
  setupIosGuidance();
  setupInstallPrompt();
  registerServiceWorker();


  els.headerAppVersion.textContent = APP_VERSION;
  els.heroAppVersion.textContent = APP_VERSION;
  els.footerAppVersion.textContent = APP_VERSION;
  if (els.servicesAppVersion) els.servicesAppVersion.textContent = APP_VERSION;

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
    if (els.servicesDatasetVersion) els.servicesDatasetVersion.textContent = dataset.datasetVersion || '—';
    if (els.servicesDataUpdated) els.servicesDataUpdated.textContent = formattedDataUpdated;

    renderMetrics();
    populateDivisionOptions();
    populateDistrictOptions();
    bindEvents();
    explorer = setupExplorer({state, els, populateDistrictOptions, renderFilterChips, switchTab, render:renderRecordsAndSchedules});
    explorer.restore();
    renderDistrictDirectory();
    renderSourcesTable();
  } catch (error) {
    const isFileProtocol = window.location.protocol === 'file:';
    els.loadErrorBanner.hidden = false;
    els.loadErrorBanner.innerHTML = isFileProtocol
      ? '<strong>লোকাল ফাইল (file://) থেকে খোলা হয়েছে:</strong> ব্রাউজারের নিরাপত্তা নীতির কারণে স্থানীয় JSON ডেটা লোড করা যায়নি। অনুগ্রহ করে একটি লোকাল HTTP সার্ভার (যেমন <code>npm run dev</code>) চালু করে <code>http://127.0.0.1:8080/</code> বা <code>localhost</code> ঠিকানায় খুলুন।'
      : `<strong>ডেটা লোড করতে সমস্যা হয়েছে:</strong> ${escapeHtml(error.message)}। আপনি অফলাইনে থাকলে আগে একবার অনলাইনে পাতাটি লোড করে নিন।`;
    els.resultsCount.textContent = 'ডেটা লোড হয়নি।';
  }
}

init();
