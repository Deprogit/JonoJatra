import { setupTrips } from './trips.js';
import {navigation,services} from './navigation.js';
import {toBengaliDigits as bn} from './data-engine.js';
import {readRaw,writeRaw} from './storage.js';
import {stations,route,nearest,coverage} from './journey.js';

const $ = id => document.getElementById(id);
function button(text,action) {
  const el=document.createElement('button');
  el.className='btn';
  el.textContent=text;
  el.onclick=action;
  return el;
}

function planner(open) {
  const from=$('origin'), to=$('destination'), key='jonojatra.trips.1';
  let saved=[];
  try {
    saved=JSON.parse(readRaw(key,'[]')).filter(pair=>Array.isArray(pair) &&
      pair.length===2 && route(...pair).length);
  } catch { saved=[]; }
  const nav=navigation(select);
  const pair=()=>[Number(from.value),Number(to.value)];
  const index=()=>saved.findIndex(item=>item.join()===pair().join());
  for(const s of stations) {
    for(const field of [from,to]) field.add(new Option(s.bn,s.id));
    const link=document.createElement('a');
    link.href=s.id===9 ? 'https://www.openstreetmap.org/node/10294553601' :
      'https://en.wikipedia.org/wiki/'+s.en.replaceAll(' ','_')+'_metro_station';
    link.textContent=s.en;
    link.target='_blank';
    link.rel='noopener';
    $('references').append(link);
  }
  function stationNames() {
    for(const field of [from,to])for(const s of stations) field.options[s.id].textContent=s.bn+(document.body.classList.contains('show-en')?' · '+s.en:'');
  }
  stationNames();
  $('btn-toggle-lang').addEventListener('click',stationNames);
  $('references').prepend('স্থানাঙ্ক আনুমানিক · Wikipedia / © OpenStreetMap contributors (ODbL) ');
  function select(a,b) {
    from.value=a;
    to.value=b;
    draw();
  }
  function draw() {
    const path=route(...pair());
    nav.update(path);
    $('save-trip').disabled=!path.length;
    $('save-trip').setAttribute('aria-pressed',String(index()>=0));
    $('save-trip').querySelector('span').textContent=index()<0?'সংরক্ষণ':'সংরক্ষিত';
    $('trip-summary').textContent=path.length ?
      bn(path.length-1)+' স্টপ · '+(path[0].id<path.at(-1).id?'মতিঝিল':'উত্তরা উত্তর')+' অভিমুখে' :
      'আলাদা দুটি স্টেশন বেছে নিন।';
    const box=$('journeys');
    if(!saved.length){
      const empty=document.createElement('div');
      empty.className='saved-empty';
      const msg=document.createElement('span');
      msg.textContent='এখনো কোনো মেট্রো যাত্রা সংরক্ষণ করা হয়নি।';
      const cta=button('মেট্রো যাত্রা বাছুন',()=>open('metro'));
      cta.className='btn btn-sm';
      cta.type='button';
      empty.append(msg,cta);
      box.replaceChildren(empty);
    } else {
      box.replaceChildren(...saved.map(([a,b],idx)=>{
        const row=document.createElement('div');
        row.className='saved-chip-item';
        const openBtn=button(stations[a].bn+' → '+stations[b].bn,()=>{
          select(a,b);
          open('metro');
        });
        openBtn.type='button';
        openBtn.className='saved-chip-open';
        const delBtn=button('×',()=>{
          saved.splice(idx,1);
          writeRaw(key,JSON.stringify(saved));
          draw();
          window.dispatchEvent(new Event('jonojatra-saved-changed'));
        });
        delBtn.type='button';
        delBtn.className='saved-chip-del';
        delBtn.setAttribute('aria-label',stations[a].bn+' থেকে '+stations[b].bn+' সরান');
        delBtn.title='সরান';
        row.append(openBtn,delBtn);
        return row;
      }));
    }
  }
  from.onchange=to.onchange=draw;
  $('swap').onclick=()=>select(+to.value,+from.value);
  $('save-trip').onclick=()=>{
    if(index()>=0) saved.splice(index(),1);
    else saved.push(pair());
    writeRaw(key,JSON.stringify(saved));
    draw();
    window.dispatchEvent(new Event('jonojatra-saved-changed'));
  };
  $('nearby').onclick=()=>{
    const result=$('near-result');
    const fail=()=>{
      result.textContent='অবস্থান পাওয়া যায়নি। তালিকা থেকে স্টেশন বেছে নিন।';
      $('nearby').disabled=false;
    };
    if(!navigator.geolocation) return fail();
    $('nearby').disabled=true;
    result.textContent='অবস্থান খোঁজা হচ্ছে…';
    navigator.geolocation.getCurrentPosition(({coords})=>{
      $('nearby').disabled=false;
      nav.locate({lat:coords.latitude,lon:coords.longitude});
      const options=nearest(coords.latitude,coords.longitude).slice(0,3);
      result.textContent='সরাসরি আনুমানিক দূরত্ব · অবস্থানের নির্ভুলতা ±'+bn(Math.round(coords.accuracy))+' মিটার';
      for(const s of options) result.append(button(s.bn+' · '+bn(s.km.toFixed(2))+' কিমি',()=>{
        select(s.id,+to.value);
        result.replaceChildren();
      }));
    },fail,{timeout:10000});
  };
  select(0,15);
  return {select,city:nav.city};
}

function intercity(locations,records,open,choose) {
  const start=$('start-district'), end=$('end-district');
  const key='jonojatra.district-trips.1';
  const districts=new Map(locations.districts.map(d=>[d.id,d]));
  const name=id=>districts.get(id).nameBn;
  for(const d of locations.districts) {
    for(const field of [start,end]) field.add(new Option(d.nameBn+' · '+d.nameEn,d.id));
  }
  let saved=[];
  try {
    saved=JSON.parse(readRaw(key,'[]')).filter(pair=>Array.isArray(pair) &&
      pair.length===2 && pair[0]!==pair[1] && pair.every(id=>districts.has(id)));
  } catch { saved=[]; }
  const modes={'bus-interdistrict':'দূরপাল্লার বাস · বিআরটিএ','train':'ট্রেন · বাংলাদেশ রেলওয়ে','waterway':'নৌপথ · বিআইডব্লিউটিএ'};
  for(const r of records.filter(r=>r.scope==='national' && modes[r.modeId] && r.source.originalUrl)) {
    const a=document.createElement('a');
    a.className='btn';
    a.href=r.source.originalUrl;
    a.textContent=modes[r.modeId]+' ↗';
    a.target='_blank';
    a.rel='noopener';
    $('pair-links').append(a);
  }
  const index=()=>saved.findIndex(([a,b])=>a===start.value && b===end.value);
  function select(a,b) {
    start.value=a;
    end.value=b;
    draw();
  }
  function draw() {
    const a=start.value,b=end.value;
    $('district-directions').hidden=a===b;
    $('district-directions').href='https://www.google.com/maps/dir/?api=1&travelmode=transit&origin='+encodeURIComponent(districts.get(a).nameEn+', Bangladesh')+'&destination='+encodeURIComponent(districts.get(b).nameEn+', Bangladesh');
    $('pair-info').hidden=$('save-pair').disabled=$('share-pair').disabled=a===b;
    highlightDistricts();
    $('pair-title').textContent=a===b?'আলাদা দুটি জেলা বেছে নিন':name(a)+' → '+name(b);
    $('save-pair').textContent=index()<0?'☆ যাত্রা সংরক্ষণ':'★ সংরক্ষিত (সরান)';
    $('pair-areas').replaceChildren(...[a,b].map(id=>button(name(id)+' →',()=>{
      open('explore');
      choose(id);
    })));
    const dbox=$('district-journeys');
    if(!saved.length){
      const empty=document.createElement('div');
      empty.className='saved-empty';
      const msg=document.createElement('span');
      msg.textContent='এখনো কোনো আন্তঃজেলা যাত্রা সংরক্ষণ করা হয়নি।';
      const cta=button('আন্তঃজেলা যাত্রা বাছুন',()=>open('intercity'));
      cta.className='btn btn-sm';
      cta.type='button';
      empty.append(msg,cta);
      dbox.replaceChildren(empty);
    } else {
      dbox.replaceChildren(...saved.map(([x,y],idx)=>{
        const row=document.createElement('div');
        row.className='saved-chip-item';
        const openBtn=button(name(x)+' → '+name(y),()=>{
          select(x,y);
          open('intercity');
        });
        openBtn.type='button';
        openBtn.className='saved-chip-open';
        const delBtn=button('×',()=>{
          saved.splice(idx,1);
          writeRaw(key,JSON.stringify(saved));
          draw();
          window.dispatchEvent(new Event('jonojatra-saved-changed'));
        });
        delBtn.type='button';
        delBtn.className='saved-chip-del';
        delBtn.setAttribute('aria-label',name(x)+' থেকে '+name(y)+' সরান');
        delBtn.title='সরান';
        row.append(openBtn,delBtn);
        return row;
      }));
    }
  }
  function highlightDistricts() {
    const plan=$('area-plan');
    const local=!$('local').hidden;
    plan.querySelector('h2').textContent=local?'বাংলাদেশ':name(start.value)+' → '+name(end.value);
    plan.querySelectorAll('path').forEach(p=>{
      p.classList.toggle('depart',!local && p.dataset.id===start.value);
      p.classList.toggle('arrive',!local && p.dataset.id===end.value);
    });
  }
  const copyMap=()=>{
    const svg=$('area-plan').querySelector('svg');
    for(const path of $('map').querySelectorAll('path')) {
      const item=path.cloneNode(true);
      item.removeAttribute('class');
      item.onclick=()=>{if($('local').hidden) select(start.value,item.dataset.id);else {open('explore');choose(item.dataset.id);}};
      svg.append(item);
    }
    highlightDistricts();
  };
  $('area-plan').addEventListener('map-ready',copyMap);
  $('area-plan').addEventListener('refresh-map',highlightDistricts);
  start.onchange=end.onchange=draw;
  $('swap-district').onclick=()=>select(end.value,start.value);
  $('save-pair').onclick=()=>{
    if(index()>=0) saved.splice(index(),1);
    else saved.push([start.value,end.value]);
    writeRaw(key,JSON.stringify(saved));
    draw();
    window.dispatchEvent(new Event('jonojatra-saved-changed'));
  };
  window.addEventListener('jonojatra-plan-district',e=>{
    const targetId=e.detail;
    if(!targetId||!districts.has(targetId))return;
    const fromId=targetId==='dhaka'?'chattogram':'dhaka';
    select(fromId,targetId);
    open('intercity');
  });
  $('share-pair').onclick=async()=>{
    const a=start.value,b=end.value;
    if(a===b)return;
    const mapsLink=$('district-directions').href;
    const text='আন্তঃজেলা যাত্রা: '+name(a)+' → '+name(b)+'\nGoogle Maps: '+mapsLink;
    const toast=$('toast');
    const flash=msg=>{if(!toast)return;toast.hidden=false;toast.textContent=msg;setTimeout(()=>toast.hidden=true,3600);};
    try{
      if(navigator.share) await navigator.share({title:'জনযাত্রা আন্তঃজেলা যাত্রা',text});
      else {
        await navigator.clipboard.writeText(text);
        flash('আন্তঃজেলা যাত্রার তথ্য কপি হয়েছে');
      }
    }catch(err){if(err.name!=='AbortError')flash('শেয়ার করা যায়নি');}
  };
  select('dhaka','chattogram');
}

async function makeMap(locations,records,choose) {
  const svg=$('map');
  const paths=await (await fetch('./data/district-map.json')).json();
  const ns=svg.namespaceURI;
  const borders=new Map();
  function node(type,attrs,parent=svg) {
    const item=document.createElementNS(ns,type);
    for(const [k,v] of Object.entries(attrs)) item.setAttribute(k,v);
    parent.append(item);
    return item;
  }
  const shapes=node('g',{});
  const bounds=new Map();
  for(const d of locations.districts) {
    if(!paths[d.id]) throw Error('Missing district');
    const status=coverage(records,d.id);
    const path=node('path',{d:paths[d.id],class:status,'data-id':d.id,'fill-rule':'evenodd'},shapes);
    node('title',{},path).textContent=d.nameBn+' · '+d.nameEn;
    borders.set(d.id,path);
    const points=[...paths[d.id].matchAll(/(-?\d+),(-?\d+)/g)];
    const xs=points.map(p=>+p[1]),ys=points.map(p=>+p[2]);
    const x=Math.min(...xs),y=Math.min(...ys);
    bounds.set(d.id,{x,y,width:Math.max(...xs)-x,height:Math.max(...ys)-y});
  }
  const labels=node('g',{'pointer-events':'none'});
  const captions=[];
  for(const d of locations.districts) {
    const {x,y,width,height}=bounds.get(d.id);
    // Anchor labels inside irregular districts instead of their bounding boxes.
    let cx=x+width/2,cy=y+height/2,best=-1;
    const path=borders.get(d.id);
    for(let row=2;row<=8;row++) {
      let span=0;
      const py=y+row*height/10;
      for(let col=0;col<=16;col++) {
        const px=x+col*width/16;
        if(!path.isPointInFill(new DOMPoint(px,py))) {span=0;continue;}
        span++;
        const score=span-Math.abs(row-5)*.7;
        if(score>best) {
          best=score;
          cx=px-(span-1)*width/32;
          cy=py;
        }
      }
    }
    const group=node('g',{transform:'translate('+cx+' '+cy+')'},labels);
    node('circle',{r:36},group);
    node('text',{y:-72,'text-anchor':'middle'},group).textContent=d.nameBn;
    captions.push({group,d,cx,cy});
  }
  const full=[-170,120,5520,6320];
  let box=full, focus=full, drag=null, last;
  function show(next) {
    box=next;
    svg.setAttribute('viewBox',box.join(' '));
    svg.style.touchAction=box[2]===full[2]?'pan-y':'none';
    const scale=box[2]/full[2];
    for(const {group,d,cx,cy} of captions) {
      group.style.display=d.id===d.divisionId || scale<.39 || borders.get(d.id).classList.contains('selected')?'':'none';
      group.setAttribute('transform','translate('+cx+' '+cy+') scale('+scale+')');
    }
  }
  function zoom(factor) {
    const [x,y,w,h]=box;
    const scale=Math.max(450,Math.min(full[2],w*factor))/w;
    show(scale*w>=full[2]-1?full:[x+w*(1-scale)/2,y+h*(1-scale)/2,w*scale,h*scale]);
  }
  $('plus').onclick=()=>zoom(.72);
  $('minus').onclick=()=>zoom(1/.72);
  $('country').onclick=()=>{show(full);choose('all','all');};
  svg.onpointerdown=e=>{
    if(!e.isPrimary) return;
    drag={x:e.clientX,y:e.clientY,box,id:e.target.dataset.id,scale:svg.getScreenCTM().a};
    svg.setPointerCapture(e.pointerId);
  };
  svg.onpointermove=e=>{
    if(!drag || !e.isPrimary) return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.hypot(dx,dy)<6) return;
    drag.moved=true;
    const [x,y,w,h]=drag.box;
    if(w<full[2]) show([Math.min(5200-w/2,Math.max(-w/2,x-dx/drag.scale)),
      Math.min(6300-h/2,Math.max(-h/2,y-dy/drag.scale)),w,h]);
  };
  svg.onpointercancel=()=>drag=null;
  svg.onpointerup=e=>{
    if(!drag || !e.isPrimary) return;
    const {id,moved}=drag;
    drag=null;
    if(id && !moved) {
      choose(id);
      if(matchMedia('(max-width:850px)').matches) $('atlas').scrollIntoView({block:'start'});
    }
  };
  return (district,division)=>{
    const current=district+'/'+division;
    if(last===current) return;
    last=current;
    const selected=locations.districts.filter(d=>district==='all'?d.divisionId===division:d.id===district);
    for(const [id,path] of borders) path.classList.toggle('selected',selected.some(d=>d.id===id));
    focus=full;
    if(selected.length) {
      const boxes=selected.map(d=>bounds.get(d.id));
      const x=Math.min(...boxes.map(b=>b.x)),y=Math.min(...boxes.map(b=>b.y));
      const w=Math.max(...boxes.map(b=>b.x+b.width))-x,h=Math.max(...boxes.map(b=>b.y+b.height))-y;
      const size=Math.max(w,h,650)*1.45;
      focus=[x+(w-size)/2,y+(h-size*1.145)/2,size,size*1.145];
    }
    show(focus);
  };
}

export function setupExplorer({state,els,populateDistrictOptions,renderFilterChips,switchTab,render}) {
  const {locations,dataset}=state;
  let view='explore', map, restoring=false, previous='', filters;
  let visible=readRaw('jonojatra.map','yes')!=='no';
  const defaults={...state.filters};
  const nav=[...$('views').children];
  window.addEventListener('temporary-storage',()=>$('temporary').hidden=false);
  function refresh() {
    els.divisionSelect.value=state.filters.divisionId;
    populateDistrictOptions();
    els.searchInput.value=state.filters.query;
    els.toggleIncludeNational.checked=state.filters.includeNational;
    els.toggleOnlySaved.checked=state.filters.onlySaved;
    renderFilterChips();
    switchTab('records');
    render();
  }
  function choose(id,division) {
    const d=locations.districts.find(d=>d.id===id);
    Object.assign(state.filters,{districtId:id,divisionId:d?.divisionId||division||'all',query:''});
    $('matches').hidden=true;
    refresh();
  }
  function clearFilters() {
    if(view!=='explore') return open('explore');
    const {districtId,divisionId}=state.filters;
    state.filters={...defaults,districtId,divisionId};
    refresh();
  }
  function open(next) {
    if(view==='explore') filters={...state.filters};
    view=next;
    state.filters=next==='explore'?{...defaults,...filters}:{...defaults,onlySaved:next==='saved'};
    refresh();
    window.scrollTo(0,0);
  }
  services(dataset.records);
  const {select:trip,city}=planner(open);
  const trips=setupTrips(city,open);
  $('local-type').onclick=()=>open('local');
  intercity(locations,dataset.records,open,choose);
  $('rail-type').onclick=()=>open('metro');
  $('district-type').onclick=()=>open('intercity');
  for(const b of nav) b.onclick=()=>open(b.dataset.view);
  $('map-toggle').onclick=()=>{
    visible=!visible;
    writeRaw('jonojatra.map',visible?'yes':'no');
    sync();
  };
  $('sheet').onclick=()=>{
    const expanded=$('layout').classList.toggle('expanded');
    $('sheet').textContent=expanded?'মানচিত্র দেখুন':'ফলাফল বড় করুন';
    (expanded?$('results'):$('atlas')).scrollIntoView({block:'start'});
  };
  const suggestions=$('matches');
  function suggest() {
    const q=els.searchInput.value.trim().toLowerCase().normalize();
    suggestions.replaceChildren();
    if(q) {
      const matches=(...names)=>names.some(n=>n.toLowerCase().normalize().includes(q));
      for(const d of [...locations.districts,...locations.divisions]) {
        if(matches(d.nameBn,d.nameEn)) suggestions.append(button(d.nameBn+(d.divisionId?' জেলা':'')+' · '+d.nameEn,
          ()=>d.divisionId?choose(d.id):choose('all',d.id)));
      }
      for(const s of stations) if(matches(s.bn,s.en)) suggestions.append(button('মেট্রো · '+s.bn+' · '+s.en,()=>{
        trip(s.id,s.id===15?0:15);
        suggestions.hidden=true;
        open('metro');
      }));
    }
    suggestions.hidden=!suggestions.childElementCount;
  }
  els.searchInput.addEventListener('input',suggest);
  els.searchInput.onfocus=suggest;
  els.searchInput.onkeydown=e=>{
    if(e.key==='Escape') suggestions.hidden=true;
    if(suggestions.hidden) return;
    if(e.key==='Enter') {
      if(e.isComposing || e.keyCode===229) return;
      e.preventDefault();
      suggestions.firstChild?.click();
    }
    if(e.key==='ArrowDown') { e.preventDefault(); suggestions.firstChild?.focus(); }
  };
  document.addEventListener('click',e=>{
    if(e.target!==els.searchInput) suggestions.hidden=true;
    if(e.target.closest('[data-metro]')) open('metro');
  });
  function sync() {
    const f=state.filters, explore=view==='explore', showMap=explore && visible && !!map;
    $('explore').hidden=!explore;
    $('metro').hidden=view!=='metro';
    $('city').hidden=!['local','metro'].includes(view);
    $('area-plan').hidden=view!=='intercity';
    $('bookmarks').hidden=view!=='saved';
    const planning=['metro','intercity','local'].includes(view);
    document.body.dataset.page=view;
    const titles={
      local:'যাত্রা পরিকল্পনা (বাস + মেট্রো) — জনযাত্রা',
      metro:'ঢাকা মেট্রোরেল যাত্রা — জনযাত্রা',
      intercity:'আন্তঃজেলা যাত্রা — জনযাত্রা',
      explore:'এলাকা ও ৬৪ জেলার তথ্য — জনযাত্রা',
      services:'টিকিট ও যাত্রীসেবা — জনযাত্রা',
      saved:'সংরক্ষিত যাত্রা ও তথ্য — জনযাত্রা'
    };
    document.title=titles[view]||'জনযাত্রা (JonoJatra) — বাংলাদেশ গণপরিবহন তথ্য';
    $('services').hidden=view!=='services';
    $('workspace').hidden=!planning;
    $('local').hidden=view!=='local';
    trips.visible(view==='local');
    if(!$('area-plan').hidden) $('area-plan').dispatchEvent(new Event('refresh-map'));
    $('local-type').setAttribute('aria-pressed',String(view==='local'));
    $('intercity').hidden=view!=='intercity';
    $('trip-types').hidden=!planning;
    $('rail-type').setAttribute('aria-pressed',String(view==='metro'));
    $('district-type').setAttribute('aria-pressed',String(view==='intercity'));
    $('layout').hidden=planning||view==='services';
    document.querySelector('.tabs-bar').hidden=!explore;
    nav.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===(planning?'local':view))));
    $('atlas').hidden=$('sheet').hidden=!showMap;
    $('layout').classList.toggle('split',showMap);
    $('map-toggle').textContent=showMap?'তালিকা দেখুন':'মানচিত্র দেখুন';
    $('map-toggle').setAttribute('aria-pressed',String(showMap));
    const district=locations.districts.find(d=>d.id===f.districtId);
    const division=locations.divisions.find(d=>d.id===f.divisionId);
    const extra=f.status!=='all'||f.onlySaved||!f.includeNational;
    $('active-filters').hidden=!extra||!explore;
    if(extra) $('active-filters').replaceChildren(button('অতিরিক্ত ফিল্টার মুছুন ×',()=>{
      Object.assign(f,{status:'all',onlySaved:false,includeNational:true});
      refresh();
    }));
    $('area').textContent=district?district.nameBn+' জেলা':division?.nameBn||'বাংলাদেশ';
    map?.(f.districtId,f.divisionId);
    if(!showMap) {
      $('layout').classList.remove('expanded');
      $('sheet').textContent='ফলাফল বড় করুন';
    }
    if(!f.query) suggestions.hidden=true;
    const params=new URLSearchParams();
    if(!explore || !Object.keys(f).some(k=>f[k]!==defaults[k])) params.set('view',view);
    else for(const k of Object.keys(defaults)) {
      if(f[k]!==defaults[k]) params.set(k.replace('Id',''),f[k]);
    }
    if(view==='metro' && location.hash.includes('from=')){
      params.set('from',$('origin').value);
      params.set('to',$('destination').value);
    }
    const hash=params.toString();
    const locationKey=[view,f.districtId,f.divisionId].join('/');
    if(!restoring && hash!==location.hash.slice(1)) {
      history[previous===locationKey?'replaceState':'pushState'](null,'',hash?'#'+hash:location.pathname+location.search);
    }
    previous=locationKey;
  }
  function restore() {
    restoring=true;
    const p=new URLSearchParams(location.hash.slice(1));
    view=['metro','saved','intercity','local','services'].includes(p.get('view'))?p.get('view'):p.size?'explore':'local';
    if(view==='metro' && p.has('from') && p.has('to') && route(+p.get('from'),+p.get('to')).length)trip(+p.get('from'),+p.get('to'));
    const f=state.filters={...defaults};
    if(view==='explore') {
      const d=locations.districts.find(d=>d.id===p.get('district'));
      f.districtId=d?.id||'all';
      f.divisionId=p.has('division') ? d?.divisionId||locations.divisions.find(v=>v.id===p.get('division'))?.id||'all' : 'all';
      f.modeId=state.modes.modes.find(m=>m.id===p.get('mode'))?.id||'all';
      f.status=dataset.records.find(r=>r.verificationStatus===p.get('status'))?.verificationStatus||'all';
      f.query=p.get('query')||'';
      f.onlySaved=p.get('onlySaved')==='true';
      f.includeNational=p.get('includeNational')!=='false';
    } else f.onlySaved=view==='saved';
    refresh();
    restoring=false;
  }
  window.addEventListener('popstate',restore);
  $('map-toggle').disabled=true;
  makeMap(locations,dataset.records,choose).then(fn=>{
    map=fn;
    $('area-plan').dispatchEvent(new Event('map-ready'));
    $('map-toggle').disabled=false;
    sync();
  }).catch(()=>{
    $('map-toggle').textContent='মানচিত্র পাওয়া যায়নি';
    $('atlas').hidden=true;
  });
  return {sync,restore,clearFilters};
}
