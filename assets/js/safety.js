import { EMERGENCY_CONTACTS, CORE_SAFETY_ALERTS, CITY_SAFETY, METRO_SAFETY, getIntercitySafety } from '../../data/safety.js';

function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
}

export function setupMapSafety(){
  const byId=id=>document.getElementById(id);
  const dialog=byId('map-safety-dialog');
  for(const item of CORE_SAFETY_ALERTS){
    byId('safety-more').append(el('strong',item.title),el('p',item.detail));
  }
  for(const button of document.querySelectorAll('.map-safety')){
    const map=button.closest('section');
    button.onclick=()=>{
      const trip=map.safetyTrip;
      const modes=new Set(trip?.legs.map(l=>l.mode));
      const metro=map.id==='city'&&(!byId('metro').hidden||modes.has('metro'));
      const inter=map.id==='area-plan';
      const region=map.id==='sample-map'?byId('city-select').value:'dhaka';
      const stops=trip?.legs.flatMap(l=>l.stops)||[];
      const route=stops.length?[stops[0].bn,stops.at(-1).bn].join(' → '):'';
      const refs=trip?.legs.flatMap(l=>l.highways||[]).join(' → ').replace(/\d/g,d=>'০১২৩৪৫৬৭৮৯'[d]);
      const heading=inter?'আন্তঃজেলা যাত্রা':metro?'মেট্রোরেল':byId('city-select').selectedOptions[0]?.textContent;
      byId('safety-context').textContent=[route||heading,refs].filter(Boolean).join(' · ');
      const tips=[
        'ছিনতাই বা ডাকাতির সময় নিজের নিরাপত্তাকে অগ্রাধিকার দিন। জিনিসপত্র বাঁচাতে ঝুঁকি নেবেন না।',
        'ভিড়ে ব্যাগ সামনে রাখুন। অপরিচিত কারও দেওয়া খাবার বা পানীয় নেবেন না।'
      ];
      if(modes.has('walk'))tips.push('হাঁটার সময় আলোকিত রাস্তা ও নির্ধারিত পারাপার ব্যবহার করুন।');
      if(metro)tips.push(METRO_SAFETY.points[0],METRO_SAFETY.points.at(-1));
      if(inter)tips.push(...getIntercitySafety(null,null,trip).points);
      else if(!metro||modes.has('bus'))tips.push(...(CITY_SAFETY[region]?.points||[]));
      byId('safety-advice').replaceChildren(...tips.map(t=>el('li',t)));
      dialog.querySelector('details').open=false;
      dialog.showModal();
      dialog.scrollTop=0;
    };
  }
}

export function renderSafetyPanel(container, { title, points = [], includeCore = true, compact = false } = {}) {
  if (!container) return;
  container.replaceChildren();
  container.classList.add('safety-panel');

  const head = el('div', null, 'safety-head');
  head.append(
    el('span', '⚠ নিরাপত্তা ও ছিনতাই/ডাকাতি সতর্কতা', 'safety-badge'),
    el('h3', title || 'যাত্রী নিরাপত্তা ও সচেতনতা নির্দেশিকা', 'safety-title')
  );
  container.append(head,el('small','সাধারণ সতর্কতা · এখানে অপরাধের সরাসরি খবর নেই।'));

  if (points.length) {
    const ul = el('ul', null, 'safety-points');
    for (const p of points) ul.append(el('li', p));
    container.append(ul);
  }

  if (includeCore) {
    const details = document.createElement('details');
    details.className = 'safety-core';
    details.open = !compact;
    details.append(el('summary', 'ছিনতাই, ডাকাতি, অজ্ঞান পার্টি ও প্রতারণা প্রতিরোধ (৬টি জরুরি সতর্কতা)'));
    const grid = el('div', null, 'safety-cards');
    for (const item of CORE_SAFETY_ALERTS) {
      const card = el('article', null, 'safety-card sev-' + item.severity);
      card.append(el('strong', item.title), el('p', item.detail));
      grid.append(card);
    }
    details.append(grid);
    container.append(details);
  }

  const emer = el('div', null, 'safety-emergency');
  emer.append(el('span', 'জরুরি প্রয়োজনে সরাসরি কল করুন:', 'safety-emer-label'));
  const row = el('div', null, 'safety-emer-links');
  for (const c of EMERGENCY_CONTACTS.slice(0, 4)) {
    const a = document.createElement('a');
    a.href = 'tel:' + c.number;
    a.className = 'safety-call-pill';
    a.title = c.role;
    a.textContent = c.labelBn.split(' · ')[0] + ' · ' + c.labelBn.split(' · ')[1];
    row.append(a);
  }
  emer.append(row);
  container.append(emer);
}

export function renderCitySafety(container, cityId, compact = true) {
  const info = CITY_SAFETY[cityId] || CITY_SAFETY.dhaka;
  renderSafetyPanel(container, {
    title: info.headline,
    points: info.points,
    includeCore: true,
    compact
  });
}

export function renderMetroSafety(container) {
  renderSafetyPanel(container, {
    title: METRO_SAFETY.headline,
    points: METRO_SAFETY.points,
    includeCore: true,
    compact: true
  });
}

export function renderIntercitySafety(container, fromId, toId, trip) {
  const info = getIntercitySafety(fromId, toId, trip);
  renderSafetyPanel(container, {
    title: info.headline,
    points: info.points,
    includeCore: true,
    compact: false
  });
}
