import {connectTrip} from './connections.js';
import {toBengaliDigits as bn} from './data-engine.js';
import {matchStopQuery,supportsSpeechOutput,speakBengali,stopSpeaking,renderRouteCardBlob} from './ux-helpers.js';
import {setupDistrictFields,setupTripJumps} from './planner-ux.js';
import {setTripClock,fillTrainBoard} from './planning.js';
import {project,highwayLayer,detailedRoad,railPath} from './road-map.js';
import {cities} from '../../data/cities/local.js';
import {hubs} from '../../data/intercity/hubs.js';
import {localOptions,intercityOptions} from './options.js';
import {distance} from './router.js';
import {track,tracking,stopGPS,nearby,nearbyText,precision,formatDistance} from './gps.js';
import {
  getLastCityTrip,
  setLastCityTrip,
  getSavedCityTrips,
  toggleSavedCityTrip,
  getRecentCityTrips,
  pushRecentCityTrip,
  clearRecentCityTrips
} from './storage.js';
import {syncSvgRoadTiles,streetEdge,focalZoom,expandRoadPoints,fetchLiveRoadRoute} from './map-tiles.js';
import {setupMapSafety,renderCitySafety,renderIntercitySafety} from './safety.js';

let cityRoadCache={};
let onCityRoadsReady=null;
fetch('./data/cities/roads.json').then(r=>r.ok?r.json():null).then(d=>{
  if(d){cityRoadCache=d;onCityRoadsReady?.();}
}).catch(()=>{});

function getCityEdge(cityId,a,b,mode){
  const path=streetEdge(cityId,a,b,mode);
  if(path||mode==='walk')return path;
  const map=cityRoadCache[cityId];
  if(!map||!a?.key||!b?.key)return null;
  const i=Number(a.key.slice(1)),j=Number(b.key.slice(1));
  if(!Number.isInteger(i)||!Number.isInteger(j))return null;
  const lo=Math.min(i,j),hi=Math.max(i,j);
  const pts=map[lo+'-'+hi];
  if(!pts)return null;
  return i===lo?pts:[...pts].reverse();
}

const $=id=>document.getElementById(id);
function node(tag,text,cls){
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(text)el.textContent=text;
  return el;
}

export function renderCityGuide(box,city){
  if(!box||!city?.info)return;
  const {summary,modes=[],hubs:cityHubs=[],hours,tips=[]}=city.info;
  box.replaceChildren();
  const titleText=city.stops
    ? city.name+' · স্থানীয় পরিবহন ও ভাড়া ('+bn(city.stops.length)+'টি স্টপেজ)'
    : city.name+' · স্থানীয় পরিবহন ও ভাড়া';
  box.append(node('h3',titleText,'cg-heading'));
  if(summary)box.append(node('p',summary,'cg-summary'));
  if(modes.length){
    const list=node('div',null,'cg-modes');
    for(const m of modes){
      const card=node('article',null,'cg-mode-card');
      card.append(node('strong',m.name,'cg-mode-name'));
      card.append(node('span',m.fare,'cg-mode-fare'));
      if(m.note)card.append(node('small',m.note,'cg-mode-note'));
      list.append(card);
    }
    box.append(list);
  }
  if(cityHubs.length){
    const hubWrap=node('div',null,'cg-block');
    hubWrap.append(node('h4','প্রধান টার্মিনাল ও কেন্দ্র'));
    const ul=document.createElement('ul');
    for(const h of cityHubs)ul.append(node('li',h));
    hubWrap.append(ul);
    box.append(hubWrap);
  }
  if(hours){
    const hrs=node('div',null,'cg-block');
    hrs.append(node('h4','চলাচলের সময় ও পিক আওয়ার'),node('p',hours));
    box.append(hrs);
  }
  if(tips.length){
    const tipWrap=node('div',null,'cg-block');
    tipWrap.append(node('h4','যাত্রী টিপস'));
    const ul=document.createElement('ul');
    for(const t of tips)ul.append(node('li',t));
    tipWrap.append(ul);
    box.append(tipWrap);
  }
}
export const range=t=>'৳'+bn(t.fare)+(t.high>t.fare?'–'+bn(t.high):'');
const duration=n=>n>=120?bn(Math.floor(n/60))+' ঘণ্টা'+(n%60?' '+bn(n%60)+' মি':''):bn(n)+' মিনিট';
const km=n=>bn(n<20?n.toFixed(1):Math.round(n))+' কিমি';
const tierNames=['সবচেয়ে কম ভাড়া','সবচেয়ে কম সময়','আরামদায়ক / সরাসরি'];
const title=t=>t.name||t.legs.map(l=>l.mode==='metro'?'মেট্রো':l.mode==='walk'?'হাঁটা':l.name).join(' + ');
const changes=t=>t.changes?bn(t.changes)+' বদল':t.generic?'সম্ভাব্য পথ':'সরাসরি';

export function compare(box,trips,show,sort='fare',extra=null){
  box.replaceChildren();
  box.classList.add('travel-cards');
  const cheap=trips.toSorted((a,b)=>a.fare-b.fare||a.minutes-b.minutes)[0];
  const fast=trips.toSorted((a,b)=>a.minutes-b.minutes||a.fare-b.fare)[0];
  const direct=trips.toSorted((a,b)=>a.changes-b.changes||a.minutes-b.minutes)[0];
  const comfort=trips.filter(t=>t.group===2).sort((a,b)=>a.changes-b.changes||a.fare-b.fare)[0]||direct;
  const winners=[cheap,fast,comfort];
  const buttons=[];
  let metroBtn=null;
  function activate(btn){
    for(const item of buttons)item.setAttribute('aria-pressed',String(item===btn));
    show(btn.trip);
  }
  if(extra?.metro){
    const m=extra.metro;
    const isFastest=m===fast;
    const b=node('button',null,'offer tier-metro featured-metro'+(isFastest?' primary-offer':''));
    b.type='button';
    b.trip=m;
    const busOnly=trips.filter(t=>t.legs.some(l=>l.mode==='bus')&&!t.legs.some(l=>l.mode==='metro')).sort((a,b)=>a.minutes-b.minutes)[0];
    const savedMin=busOnly?busOnly.minutes-m.minutes:0;
    const noteParts=[isFastest?'সবচেয়ে কম সময় · যানজটমুক্ত ও আরামদায়ক':'যানজটমুক্ত ও আরামদায়ক'];
    if(savedMin>0)noteParts.push('বাসের চেয়ে '+duration(savedMin)+' সাশ্রয়');
    noteParts.push('MRT/Rapid Pass-এ ১০% ছাড়');
    b.append(
      node('span','সহজ মেট্রো পথ · চালু MRT-6','tier-title'),
      node('strong',range(m),'tier-cost'),
      node('span',title(m)+' · '+changes(m),'tier-line'),
      node('span',duration(m.minutes),'tier-time'),
      node('small',noteParts.join(' · '))
    );
    b.onclick=()=>activate(b);
    buttons.push(b);
    metroBtn=b;
    box.append(b);
  } else if(extra?.altMetro&&extra.onSwitchMetro){
    const m=extra.altMetro;
    const b=node('button',null,'offer tier-metro featured-metro is-switch');
    b.type='button';
    b.append(
      node('span','সহজ মেট্রো পথ উপলব্ধ · চালু MRT-6','tier-title'),
      node('strong',range(m),'tier-cost'),
      node('span',title(m)+' · '+changes(m),'tier-line'),
      node('span',duration(m.minutes),'tier-time'),
      node('small','যানজটমুক্ত ও আরামদায়ক মেট্রো রুট দেখতে ট্যাপ করুন')
    );
    b.onclick=()=>extra.onSwitchMetro();
    box.append(b);
  } else if(extra?.futureRail&&extra.onPreviewFuture){
    const {line,fromStop,toStop,meta}=extra.futureRail;
    const b=node('button',null,'offer tier-future featured-future');
    b.type='button';
    const kindLbl=line.kind==='monorail'?'মনোরেল':'মেট্রোরেল';
    b.append(
      node('span','ভবিষ্যৎ '+kindLbl+' করিডোর · '+(meta?.labelBn||'পরিকল্পিত'),'tier-title'),
      node('strong','এখনো চালু নয়','tier-cost'),
      node('span',line.nameBn+' ('+fromStop.bn+' ↔ '+toStop.bn+')','tier-line'),
      node('span','মানচিত্রে দেখুন ↗','tier-time'),
      node('small',line.targetBn+' · এখনো চালু হয়নি — নিচে আজকের চালু পথ দেখুন।')
    );
    b.onclick=()=>extra.onPreviewFuture(line.id);
    box.append(b);
  }
  function offer(t,group,main){
    const b=node('button',null,'offer tier-'+group+(main?' primary-offer':''));
    b.type='button';
    b.trip=t;
    const saving=cheap.minutes-t.minutes;
    const caption=main?tierNames[group]:title(t);
    b.append(node('span',caption,'tier-title'),node('strong',range(t),'tier-cost'),
      node('span',(main?title(t)+' · ':'')+changes(t),'tier-line'),
      node('span',duration(t.minutes),'tier-time'));
    if(sort==='walk')b.append(node('small','হাঁটা · '+bn(Math.round(1000*t.walkKm))+' মি'));
    if(main&&group===1)b.append(node('small',saving>0?duration(saving)+' সাশ্রয় · কম ভাড়ার পথের তুলনায়':
      t.generic?'দ্রুততর পথের তথ্য নেই':'কম ভাড়ার পথটিই দ্রুততম'));
    b.onclick=()=>activate(b);
    buttons.push(b);
    return b;
  }
  winners.forEach((t,i)=>{
    if(extra?.metro&&t===extra.metro)return;
    box.append(offer(t,i,true));
  });
  const extraList=node('details',null,'more-trips');
  const featured=extra?.metro?[...winners,extra.metro]:winners;
  const remaining=trips.filter(t=>!featured.includes(t));
  if(remaining.length){
    extraList.append(node('summary','আরও '+bn(remaining.length)+'টি বিকল্প দেখুন'));
    for(const i of [0,1,2]){
      const rows=remaining.filter(t=>(t.group??(t.legs.some(l=>l.mode==='metro')?1:0))===i);
      if(!rows.length)continue;
      extraList.append(node('h4',['সাশ্রয়ী পথ','দ্রুত যাত্রা','আরামদায়ক যাত্রা'][i]));
      for(const t of rows)extraList.append(offer(t,i,false));
    }
    box.append(extraList);
  }
  const surface=t=>t.legs.every(l=>l.geometry||l.mode==='transfer');
  const road=winners.find(surface)||trips.find(surface);
  const leastWalk=sort==='walk' && trips.toSorted((a,b)=>a.walkKm-b.walkKm||a.minutes-b.minutes||a.fare-b.fare)[0];
  const target=leastWalk?leastWalk:sort==='road'&&road?road:sort==='changes'?direct:sort==='minutes'?fast:cheap;
  const btn=sort==='metro'&&metroBtn?metroBtn:buttons.find(b=>b.trip===target)||buttons[0];
  if(extraList.contains(btn))extraList.open=true;
  activate(btn);
}

function describe(panel,trip){
  const points=trip.legs.flatMap(l=>l.stops.map(s=>s.bn)).filter((x,i,arr)=>x!==arr[i-1]);
  panel.replaceChildren(node('h3',title(trip)),node('strong','আনুমানিক '+range(trip)+' · '+duration(trip.minutes)+' · '+km(trip.km)),
    node('p',points.join(' → ')));
  let i=0;
  for(const l of trip.legs){
    const transfer=l.mode==='transfer';
    const d=node('details',null,transfer?'transfer':'');
    d.open=true;
    const caption=transfer?l.name:'ধাপ '+bn(++i)+' · '+l.name;
    const boarding=l.board||l.stops[0].bn,arrival=l.drop||l.stops.at(-1).bn;
    d.append(node('summary',caption),node('p',boarding===arrival?boarding+' · একই স্থানে বদল':boarding+' → '+arrival),
      node('strong',range(l)+' · '+duration(l.minutes)+(l.km?' · '+km(l.km):'')));
    if(l.highways?.length)d.append(node('small','মহাসড়ক · '+bn(l.highways.join(' → '))));
    if(l.wait)d.append(node('small','অপেক্ষা '+duration(l.wait)+' সহ'));
    if(l.note)d.append(node('small',l.note));
    if(l.classes){
      const fares=node('div',null,'class-ranges');
      for(const c of l.classes){
        const row=node('div');
        row.append(node('span',c.name),node('strong',range(c)));
        fares.append(row);
      }
      d.append(fares);
    }
    panel.append(d);
    if(!l.board&&i<trip.legs.length)panel.append(node('p',l.stops.at(-1).bn+' এ বদল · ৪ মিনিট','transfer'));
  }
  if(trip.note)panel.append(node('small',trip.note));
  if(trip.legs.some(l=>l.mode==='bus'))panel.append(node('small',trip.legs[0].board?
    'কাউন্টারে ভাড়া, আসন ও ছাড়ার সময় মিলিয়ে নিন।':'ওঠার আগে বাসের গন্তব্য ও ভাড়া নিশ্চিত করুন।'));
  if(trip.legs.some(l=>l.mode==='air'))panel.append(node('small','ফ্লাইটের আগে চেক-ইন ও সংযোগের সময় মিলিয়ে নিন।'));
}

function svgNode(parent,type,attrs){
  const item=document.createElementNS('http://www.w3.org/2000/svg',type);
  for(const [k,v] of Object.entries(attrs))item.setAttribute(k,v);
  parent.append(item);
  return item;
}

function stopCategory(p){
  const text=((p?.bn||'')+' '+(p?.en||'')).toLowerCase();
  if(/উপজেলা|upazila/.test(text))return ['উপজেলা কেন্দ্র','badge-hub'];
  if(/বিমানবন্দর|airport/.test(text))return ['বিমানবন্দর','badge-hub'];
  if(/রেলস্টেশন|railway|station/.test(text))return ['রেলস্টেশন','badge-metro'];
  if(/টার্মিনাল|terminal/.test(text))return ['বাস টার্মিনাল','badge-bus'];
  if(/মেডিকেল|হাসপাতাল|medical|hospital/.test(text))return ['হাসপাতাল / মেডিকেল','badge-metro'];
  if(/ঘাট|ghat|সৈকত|beach|গার্ডেন|উদ্যান|park/.test(text))return ['নদীঘাট / পর্যটন','badge-hub'];
  if(/বিশ্ববিদ্যালয়|রুয়েট|কুয়েট|কলেজ|university|ruet|kuet|college/.test(text))return ['বিশ্ববিদ্যালয় / কলেজ','badge-metro'];
  if(/মোড়|চত্বর|পয়েন্ট|গেট|more|circle|point|gate|chattar/.test(text))return ['প্রধান মোড়','badge-bus'];
  return ['গণপরিবহন স্টপেজ','badge-bus'];
}

function shortModeChip(mode){
  const name=mode.name.replace(/\s*\(.*?\)/g,'').split('/')[0].trim();
  const fareMatch=mode.fare.match(/৳[০-৯0-9]+(?:\s*[–-]\s*৳?[০-৯0-9]+)?\+?/);
  return fareMatch?name+' · '+fareMatch[0].replace(/\s+/g,''):name;
}

function showCityStopCard(city,idx,trip,onChoose){
  const box=$('sample-point-info');
  const p=city?.stops?.[idx];
  if(!box||!p)return;
  box.hidden=false;
  box.replaceChildren();

  const close=node('button','×','place-close');
  close.type='button';
  close.setAttribute('aria-label','বন্ধ করুন');
  close.onclick=()=>box.hidden=true;
  box.append(close);

  const [catLabel,catCls]=stopCategory(p);
  const badgeRow=node('div',null,'place-badge-row');
  badgeRow.append(node('span',catLabel,'place-badge '+catCls));
  if(trip){
    const pts=trip.legs.flatMap(l=>l.stops);
    if(pts[0]?.key===p.key)badgeRow.append(node('span','শুরুর স্টপ','place-badge badge-metro'));
    else if(pts.at(-1)?.key===p.key)badgeRow.append(node('span','গন্তব্য','place-badge badge-hub'));
  }
  box.append(badgeRow);

  box.append(node('strong',p.bn,'place-title'));
  box.append(node('small',p.en+' · '+city.name,'place-sub'));

  const corridors=[];
  (city.lines||[]).forEach((seq,ci)=>{
    if(seq.includes(idx)){
      const first=city.stops[seq[0]]?.bn,last=city.stops[seq.at(-1)]?.bn;
      if(first&&last)corridors.push('রুট '+bn(ci+1)+': '+first+' ↔ '+last);
    }
  });
  if(corridors.length){
    box.append(node('span','সংযুক্ত প্রধান রুট','place-section-label'));
    const cChips=node('div',null,'place-chips');
    for(const c of corridors)cChips.append(node('span',c,'place-chip is-bus'));
    box.append(cChips);
  }

  const modes=city.info?.modes||[];
  if(modes.length){
    box.append(node('span','স্থানীয় গণপরিবহন ও আনুমানিক ভাড়া','place-section-label'));
    const mChips=node('div',null,'place-chips');
    for(const m of modes.slice(0,4)){
      mChips.append(node('span',shortModeChip(m),'place-chip is-fare'));
    }
    box.append(mChips);
  }

  if(trip){
    const usage=trip.legs.filter(l=>l.stops.some(s=>s.key===p.key)).map(l=>l.name);
    if(usage.length){
      box.append(node('p','এই যাত্রায় ব্যবহার: '+usage.join(' / '),'place-fare-note'));
    }
  }

  const actions=node('div',null,'place-actions');
  const fromBtn=node('button','এখান থেকে','is-primary');
  fromBtn.type='button';
  fromBtn.onclick=()=>{onChoose(0,idx);box.hidden=true;};
  const toBtn=node('button','এখানে যাব','is-dest');
  toBtn.type='button';
  toBtn.onclick=()=>{onChoose(1,idx);box.hidden=true;};
  actions.append(fromBtn,toBtn);
  if(Number.isFinite(p.lat)&&Number.isFinite(p.lon)){
    const walk=document.createElement('a');
    walk.href='https://www.google.com/maps/dir/?api=1&travelmode=walking&destination='+p.lat+','+p.lon;
    walk.target='_blank';
    walk.rel='noopener';
    walk.textContent='হাঁটার পথ ↗';
    actions.append(walk);
  }
  box.append(actions);
}

function showIntercityHubCard(p,trip,onSelectDistrict){
  const box=$('inter-point-info');
  if(!box||!p)return;
  box.hidden=false;
  box.replaceChildren();

  const close=node('button','×','place-close');
  close.type='button';
  close.setAttribute('aria-label','বন্ধ করুন');
  close.onclick=()=>box.hidden=true;
  box.append(close);

  const badgeRow=node('div',null,'place-badge-row');
  const usage=trip?trip.legs.filter(l=>l.stops.some(s=>s.key===p.key)).map(l=>
    l.mode==='transfer'?l.board+(l.drop===l.board?'':' → '+l.drop):l.name):[];
  badgeRow.append(node('span',hubs[p.key]?'আন্তঃজেলা কেন্দ্র':'যাত্রাপথের এলাকা','place-badge badge-metro'));
  box.append(badgeRow);

  box.append(node('strong',p.bn,'place-title'));
  if(usage.length){
    box.append(node('small','এই রুটে: '+usage.join(' / '),'place-sub'));
  }

  const hubList=hubs[p.key];
  if(hubList){
    box.append(node('span','প্রধান টার্মিনাল ও স্টেশন','place-section-label'));
    const chips=node('div',null,'place-chips');
    const labels=['বাস','ট্রেন','বিমান'];
    for(let i=0;i<3;i++){
      if(hubList[i])chips.append(node('span',labels[i]+': '+hubList[i],'place-chip '+(i===1?'is-metro':'is-bus')));
    }
    box.append(chips);
  }

  const actions=node('div',null,'place-actions');
  if(onSelectDistrict&&p.key&&!p.key.startsWith('pier-')){
    const startOpt=$('start-district')?.querySelector('option[value="'+p.key+'"]');
    if(startOpt){
      const b1=node('button','এখান থেকে','is-primary');
      b1.type='button';
      b1.onclick=()=>{onSelectDistrict(0,p.key);box.hidden=true;};
      const b2=node('button','এখানে যাব','is-dest');
      b2.type='button';
      b2.onclick=()=>{onSelectDistrict(1,p.key);box.hidden=true;};
      actions.append(b1,b2);
    }
  }
  if(Number.isFinite(p.lat)&&Number.isFinite(p.lon)){
    const gmap=document.createElement('a');
    gmap.href='https://www.google.com/maps/search/?api=1&query='+p.lat.toFixed(5)+','+p.lon.toFixed(5);
    gmap.target='_blank';
    gmap.rel='noopener';
    gmap.textContent='Google Maps ↗';
    actions.append(gmap);
  }
  box.append(actions);
}

// Stop at the native scale of a z18 street tile, independent of route length.
function zoomLimit(svg,zoom){
  const unitsPerPixel=svg.viewBox.baseVal.width/Math.max(1,svg.clientWidth);
  return Math.max(1,zoom*unitsPerPixel*256*2**18/(360*910));
}

function attachSvgGestures(svg,{size,getState,setState,onFit,onTapBlank}){
  const pointers=new Map();
  let drag=null,pinch=null,lastTap=0;
  const zoomAt=(e,factor)=>{
    const st=getState();
    const next=Math.max(.45,Math.min(zoomLimit(svg,st.zoom),st.zoom*factor));
    const rect=svg.getBoundingClientRect();
    const origin={...st,midX:e.clientX,midY:e.clientY,u:svg.viewBox.baseVal.width/rect.width};
    setState(...focalZoom(rect,origin,next,e.clientX,e.clientY));
    onFit();
  };
  svg.onpointerdown=e=>{
    if(e.target.closest('.hub'))return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    try{svg.setPointerCapture(e.pointerId);}catch{}
    const st=getState();
    if(pointers.size===2){
      drag=null;
      const [a,b]=[...pointers.values()];
      pinch={
        dist:Math.max(10,Math.hypot(a.x-b.x,a.y-b.y)),
        zoom:st.zoom,
        dx:st.dx,
        dy:st.dy,
        midX:(a.x+b.x)/2,
        midY:(a.y+b.y)/2,
        u:svg.viewBox.baseVal.width/(svg.clientWidth||550)
      };
    } else if(pointers.size===1){
      drag={x:e.clientX,y:e.clientY,dx:st.dx,dy:st.dy,u:svg.viewBox.baseVal.width/(svg.clientWidth||550),moved:false};
    }
  };
  svg.onpointermove=e=>{
    if(!pointers.has(e.pointerId))return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===2&&pinch){
      const [a,b]=[...pointers.values()];
      const dist=Math.max(10,Math.hypot(a.x-b.x,a.y-b.y));
      const nextZoom=Math.max(.45,Math.min(zoomLimit(svg,getState().zoom),pinch.zoom*(dist/pinch.dist)));
      const midX=(a.x+b.x)/2,midY=(a.y+b.y)/2;
      setState(...focalZoom(svg.getBoundingClientRect(),pinch,nextZoom,midX,midY));
      onFit();
      return;
    }
    if(!drag)return;
    if(Math.hypot(drag.x-e.clientX,drag.y-e.clientY)<5)return;
    drag.moved=true;
    const st=getState();
    const nextDx=Math.max(-size*1.8,Math.min(size*1.8,drag.dx+(drag.x-e.clientX)*drag.u));
    const nextDy=Math.max(-size*1.8,Math.min(size*1.8,drag.dy+(drag.y-e.clientY)*drag.u));
    setState(st.zoom,nextDx,nextDy);
    onFit();
  };
  const end=e=>{
    const wasSingle=pointers.size===1&&drag&&!drag.moved;
    pointers.delete(e.pointerId);
    if(pointers.size<2)pinch=null;
    if(pointers.size===1){
      const [rem]=[...pointers.values()];
      const st=getState();
      drag={x:rem.x,y:rem.y,dx:st.dx,dy:st.dy,u:svg.viewBox.baseVal.width/(svg.clientWidth||550),moved:true};
      return;
    }
    if(wasSingle){
      const now=Date.now();
      if(now-lastTap<300){
        lastTap=0;
        zoomAt(e,1.65);
      } else {
        lastTap=now;
        onTapBlank?.();
      }
    }
    drag=null;
  };
  svg.onpointercancel=e=>{pointers.delete(e.pointerId);pinch=null;drag=null;};
  svg.onpointerup=end;
  svg.onwheel=e=>{
    if(e.ctrlKey||e.metaKey||matchMedia('(max-width:850px)').matches)return;
    e.preventDefault();
    zoomAt(e,e.deltaY<0?1.35:1/1.35);
  };
}

function drawSvgUserMarker(group,point){
  group.querySelector('.gps-user-group')?.remove();
  if(!point)return;
  const [px,py]=project(point);
  const g=svgNode(group,'g',{class:'gps-user-group',transform:'translate('+px+' '+py+')'});
  const metresPerUnit=111000/1000;
  const r=Math.max(12,Math.min(80,(point.accuracy||25)/metresPerUnit));
  svgNode(g,'circle',{class:'gps-user-halo',r:r.toFixed(1)});
  svgNode(g,'circle',{class:'gps-user-dot',r:1});
}

function plot(container,trip,city,cityId,onChooseStop,userPoint){
  container.safetyTrip=trip;
  const svg=container.querySelector('svg');
  svg.querySelector('.route-drawing')?.remove();
  const group=svgNode(svg,'g',{class:'route-drawing'});
  const tracks=trip.legs.map(l=>l.mode==='train'?railPath(l.stops):null);
  const ordered=trip.legs.flatMap((l,i)=>tracks[i]?.stops||l.stops);
  const pins=new Map(ordered.map(p=>[p.key,p]));
  const roads=trip.legs.filter(l=>l.geometry);
  for(const l of roads)for(const p of l.stops)pins.set(p.key,p);
  const points=[...pins.values()];
  const all=city?city.stops:points;
  const plotted=new Map();
  const paths=trip.legs.map((l,i)=>{
    if(tracks[i])return tracks[i].geometry;
    if(l.sectionIds){
      const line=detailedRoad(l.sectionIds);
      for(const stop of l.stops){
        const [x,y]=project(stop);
        let best=Infinity;
        for(const p of line){
          const d=(p[0]-x)**2+(p[1]-y)**2;
          if(d<best){best=d;plotted.set(stop.key,p);}
        }
      }
      return line;
    }
    if(l.geometry)return l.geometry;
    const stops=l.stops.map(p=>pins.get(p.key)||p);
    if(!city)return stops.map(project);
    return (l.roadPoints||expandRoadPoints(stops,(a,b)=>{
      const edge=getCityEdge(cityId,a,b,l.mode);
      if(edge){
        for(const [stop,[lat,lon]] of [[a,edge[0]],[b,edge.at(-1)]])plotted.set(stop.key,project({lat,lon}));
      }
      return edge;
    })).map(project);
  });
  const xy=points.map(project).concat(paths.flat());
  if(!city){
    svgNode(group,'path',{class:'highway-layer',d:highwayLayer()});
    const link=$('district-directions');
    const coord=p=>p.lat.toFixed(5)+','+p.lon.toFixed(5);
    link.href='https://www.google.com/maps/dir/?api=1&travelmode=driving&origin='+coord(points[0])+'&destination='+coord(points.at(-1));
    const modes=[];
    if(roads.length)modes.push(roads.some(l=>l.mode==='water')?'সড়ক ও ফেরি':'সড়কপথ');
    if(tracks.some(Boolean))modes.push(tracks.some(t=>t?.gap!=null)?'রেলপথ · বিন্দুযুক্ত অংশ আনুমানিক':'আনুমানিক রেলপথ');
    if(trip.legs.some((l,i)=>l.mode==='train'&&!tracks[i]))modes.push('রেলসংযোগ প্রতীকী');
    if(trip.legs.some(l=>l.mode==='air'))modes.push('বিমানপথ প্রতীকী');
    const refs=roads.flatMap(l=>l.highways||[]);
    $('road-caption').textContent=modes.join(' + ')+(refs.length?'  ·  '+bn(refs.join(' → ')):'');
  }
  const xs=xy.map(p=>p[0]),ys=xy.map(p=>p[1]);
  const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
  const cx=x+w/2,cy=y+h/2;
  const size=Math.max(w,h,city?20:12);
  const annotations=[];
  let zoom=1;
  let dx=0,dy=0;
  function fit(){
    const pw=svg.clientWidth||550,ph=svg.clientHeight||450;
    const ratio=pw/ph;
    const vertical=city?1.9:Math.max(1.55,ph/Math.max(120,ph-212));
    const span=Math.max(w*(city||ratio<1.4?1.72:1.45),h*vertical*ratio,size*.65);
    const width=span/zoom;
    const vh=width/ratio;
    const vb=[cx+dx-width/2,cy+dy-vh/2,width,vh];
    svg.setAttribute('viewBox',vb.join(' '));
    const tiles=syncSvgRoadTiles(svg,{viewBox:vb,project,minZoom:city?11:9,maxZoom:18,active:city?true:zoom>1.35});
    container.classList.toggle('has-road-tiles',tiles.visible);
    const unit=width/pw;
    group.style.setProperty('--unit',unit+'px');
    const boxes=[];
    const minSy=-ph/2+(city?68:56),maxSy=ph/2-(city?64:54);
    for(const {text,px,py,isHub} of annotations){
      const tw=text.textContent.length*7.5+10;
      const sx=(px-cx-dx)/unit,sy=(py-(cy+dy))/unit;
      const top=py<cy?1:-1;
      const offsets=isHub?[24,-22,0,38,-36]:[0,24,-22,40,-38];
      let placed=false;
      for(const off of offsets){
        const left=sx+(px>cx?-tw-10:10),ty=sy+off*top;
        if(ty<minSy||ty>maxSy)continue;
        if(boxes.some(([a,b,c])=>left<c&&left+tw>a&&Math.abs(b-ty)<22))continue;
        text.setAttribute('y',off*top*unit);
        boxes.push([left,ty,left+tw]);
        placed=true;break;
      }
      if(!placed&&isHub){
        const clampedOff=Math.max(minSy-sy,Math.min(maxSy-sy,sy<0?24:-24));
        text.setAttribute('y',clampedOff*unit);
      }
      text.style.display=placed||isHub?'':'none';
    }
  }
  container.querySelector('[data-fit]').onclick=()=>{zoom=1;dx=dy=0;fit();};
  attachSvgGestures(svg,{
    size,
    getState:()=>({zoom,dx,dy}),
    setState:(z,x0,y0)=>{zoom=z;dx=x0;dy=y0;},
    onFit:fit,
    onTapBlank:()=>{
      const card=container.querySelector('.map-place-card');
      if(card)card.hidden=true;
    }
  });
  for(const b of container.querySelectorAll('[data-zoom]'))b.onclick=()=>{zoom=Math.max(.45,Math.min(zoomLimit(svg,zoom),zoom*Number(b.dataset.zoom)));fit();};
  container.fitRoute=fit;
  container.updateUserMarker=pt=>drawSvgUserMarker(group,pt);
  fit();
  const line=(pts,cls)=>svgNode(group,'polyline',{points:pts.join(' '),class:cls,fill:'none','vector-effect':'non-scaling-stroke'});
  if(city)for(const seq of city.lines){
    const stops=seq.map(i=>city.stops[i]);
    const roadPts=expandRoadPoints(stops,(a,b)=>getCityEdge(cityId,a,b)).map(project);
    line(roadPts,'sample-street');
  }
  for(const [i,l] of trip.legs.entries()){
    if(l.mode==='transfer'){
      const a=paths[i-1]?.at(-1),b=paths[i+1]?.[0];
      if(a&&b&&(a[0]!==b[0]||a[1]!==b[1]))line([a,b],'route-stroke walk');
      continue;
    }
    const shape=paths[i];
    const gap=tracks[i]?.gap;
    if(gap!=null){
      for(const segment of [shape.slice(0,gap+1),shape.slice(gap+1)]){
        line(segment,'road-outline');
        line(segment,'route-stroke train');
      }
      line(shape.slice(gap,gap+2),'route-stroke walk');
      continue;
    }
    const outlineEl=(l.geometry||tracks[i]||city)?line(shape,'road-outline'):null;
    const strokeEl=line(shape,'route-stroke '+l.mode);
    if(city&&l.stops.length===2&&!getCityEdge(cityId,...l.stops,l.mode)){
      strokeEl.setAttribute('stroke-dasharray','4 6');
      if(l.mode!=='walk')fetchLiveRoadRoute(...l.stops).then(pts=>{
        if(!pts||!group.isConnected)return;
        l.roadPoints=pts;
        const xy=pts.map(project).join(' ');
        outlineEl.setAttribute('points',xy);
        strokeEl.setAttribute('points',xy);
        strokeEl.removeAttribute('stroke-dasharray');
      });
    }
  }
  const hubsSet=new Set(trip.legs.flatMap(l=>[l.stops[0].key,l.stops.at(-1).key]));
  const label=container.querySelector('output');
  label.textContent=city?points[0].bn+' → '+points.at(-1).bn+' · '+range(trip)+' · '+km(trip.km):
    'আনুমানিক '+range(trip)+' · '+km(trip.km)+' · '+duration(trip.minutes);
  const order=[...all].sort((a,b)=>{
    const rank=p=>p===points.at(-1)?3:p===points[0]?2:hubsSet.has(p.key)?1:0;
    return rank(a)-rank(b);
  });
  for(const p of order){
    const [px,py]=plotted.get(p.key)||project(p);
    const isHub=hubsSet.has(p.key);
    const isUpazilaStop=/উপজেলা|Upazila/i.test((p.bn||'')+' '+(p.en||''));
    const role=(p===points[0]?'start':p===points.at(-1)?'finish':isHub?'via':'minor')+(isUpazilaStop?' upazila':'');
    const g=svgNode(group,'g',{transform:'translate('+px+' '+py+')',class:'hub '+role,tabindex:0,role:'button','aria-label':p.bn});
    svgNode(g,'circle',{class:'hit-ring',r:1});
    svgNode(g,'circle',{r:1});
    svgNode(g,'title',{}).textContent=p.bn;
    if(isHub||points.some(s=>s.key===p.key)){
      const text=svgNode(g,'text',{'text-anchor':px>cx?'end':'start',dx:px>cx?'-.8em':'.8em',dy:'.35em'});
      text.textContent=p.bn;
      annotations.push({text,px,py,isHub});
    }
    g.onclick=ev=>{
      ev?.stopPropagation?.();
      group.querySelectorAll('.hub.is-selected').forEach(el=>el.classList.remove('is-selected'));
      g.classList.add('is-selected');
      const usage=trip.legs.filter(l=>l.stops.some(s=>s.key===p.key)).map(l=>
        l.mode==='transfer'?l.board+(l.drop===l.board?'':' → '+l.drop):l.name);
      label.textContent=p.bn+' · '+(usage.join(' / ')||'এই পথে নেই');
      if(city){
        const idx=city.stops.indexOf(p);
        if(idx>=0)showCityStopCard(city,idx,trip,onChooseStop);
      } else {
        showIntercityHubCard(p,trip,onChooseStop);
      }
    };
    g.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();g.onclick();}};
  }
  if(userPoint)drawSvgUserMarker(group,userPoint);
  fit();
}
function plotCityOverview(container,city,cityId,onChooseStop,userPoint){
  const svg=container.querySelector('svg');
  svg.replaceChildren();
  const group=svgNode(svg,'g',{class:'route-drawing'});
  container.safetyTrip=null;
  const all=city.stops;
  const xy=all.map(project);
  const xs=xy.map(p=>p[0]),ys=xy.map(p=>p[1]);
  const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
  const cx=x+w/2,cy=y+h/2;
  const size=Math.max(w,h,20);
  const annotations=[];
  let zoom=1,dx=0,dy=0;
  function fit(){
    const pw=svg.clientWidth||550,ph=svg.clientHeight||450;
    const ratio=pw/ph;
    const width=Math.max(w*(ratio<1.4?1.72:1.45),h*1.9*ratio,size*.65)/zoom;
    const vh=width/ratio;
    const vb=[cx+dx-width/2,cy+dy-vh/2,width,vh];
    svg.setAttribute('viewBox',vb.join(' '));
    const tiles=syncSvgRoadTiles(svg,{viewBox:vb,project,minZoom:11,maxZoom:18,active:true});
    container.classList.toggle('has-road-tiles',tiles.visible);
    const unit=width/pw;
    group.style.setProperty('--unit',unit+'px');
    const boxes=[];
    const minSy=-ph/2+68,maxSy=ph/2-64;
    for(const {text,px,py} of annotations){
      const tw=text.textContent.length*7.5+10;
      const sx=(px-cx-dx)/unit,sy=(py-(cy+dy))/unit;
      const top=py<cy?1:-1;
      let placed=false;
      for(const off of [0,24,-22,40,-38]){
        const left=sx+(px>cx?-tw-10:10),ty=sy+off*top;
        if(ty<minSy||ty>maxSy)continue;
        if(boxes.some(([a,b,c])=>left<c&&left+tw>a&&Math.abs(b-ty)<22))continue;
        text.setAttribute('y',off*top*unit);
        boxes.push([left,ty,left+tw]);
        placed=true;break;
      }
      text.style.display=placed?'':'none';
    }
  }
  container.querySelector('[data-fit]').onclick=()=>{zoom=1;dx=dy=0;fit();};
  attachSvgGestures(svg,{
    size,
    getState:()=>({zoom,dx,dy}),
    setState:(z,x0,y0)=>{zoom=z;dx=x0;dy=y0;},
    onFit:fit,
    onTapBlank:()=>{
      const card=$('sample-point-info');
      if(card)card.hidden=true;
    }
  });
  for(const b of container.querySelectorAll('[data-zoom]'))b.onclick=()=>{zoom=Math.max(.45,Math.min(zoomLimit(svg,zoom),zoom*Number(b.dataset.zoom)));fit();};
  container.fitRoute=fit;
  container.updateUserMarker=pt=>drawSvgUserMarker(group,pt);
  for(const seq of city.lines){
    const roadPts=expandRoadPoints(seq.map(i=>city.stops[i]),(a,b)=>getCityEdge(cityId,a,b)).map(project);
    svgNode(group,'polyline',{points:roadPts.join(' '),class:'sample-street',fill:'none','vector-effect':'non-scaling-stroke'});
  }
  const label=container.querySelector('output');
  label.textContent=city.name+' · '+bn(all.length)+'টি স্টপেজ · যেকোনো স্টপে ট্যাপ করুন';
  all.forEach((p,idx)=>{
    const [px,py]=project(p);
    const isUpazilaStop=/উপজেলা|Upazila/i.test((p.bn||'')+' '+(p.en||''));
    const g=svgNode(group,'g',{transform:'translate('+px+' '+py+')',class:'hub minor'+(isUpazilaStop?' upazila':''),tabindex:0,role:'button','aria-label':p.bn});
    svgNode(g,'circle',{class:'hit-ring',r:1});
    svgNode(g,'circle',{r:1});
    svgNode(g,'title',{}).textContent=p.bn+' · '+p.en;
    const text=svgNode(g,'text',{'text-anchor':px>cx?'end':'start',dx:px>cx?'-.8em':'.8em',dy:'.35em'});
    text.textContent=p.bn;
    annotations.push({text,px,py});
    g.onclick=ev=>{
      ev?.stopPropagation?.();
      group.querySelectorAll('.hub.is-selected').forEach(el=>el.classList.remove('is-selected'));
      g.classList.add('is-selected');
      showCityStopCard(city,idx,null,onChooseStop);
    };
    g.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();g.onclick();}};
  });
  if(userPoint)drawSvgUserMarker(group,userPoint);
  fit();
}

let toastTimer;
function flashToast(msg){
  const el=$('toast');
  if(!el)return;
  clearTimeout(toastTimer);
  el.hidden=false;
  el.textContent=msg;
  toastTimer=setTimeout(()=>el.hidden=true,3800);
}

const RESERVED_MODES=new Set(['cng','car','rickshaw','bike','rauto']);

function sampleStepsFor(trip){
  const steps=[];
  for(const leg of trip.legs){
    const a=leg.stops[0],b=leg.stops.at(-1);
    if(leg.mode==='walk'){
      steps.push({point:b,action:b.bn+' পর্যন্ত হাঁটুন',note:'প্রায় '+bn(Math.round(leg.km*1000))+' মিটার হাঁটা। নিরাপদে রাস্তা পার হোন।'});
      continue;
    }
    const change=steps.some(s=>s.ride);
    steps.push({
      point:a,
      action:a.bn+' থেকে '+leg.name+' নিন',
      note:(change?'এখানে বাহন বদল করুন। ':'')+'নামবেন '+b.bn+' · আনুমানিক '+range(leg),
      ride:true
    });
    for(const s of leg.stops.slice(1)){
      steps.push({
        point:s,
        action:s===b?s.bn+'-এ নামুন':'পরবর্তী স্টপেজ · '+s.bn,
        note:s===b?'গন্তব্য বা পরবর্তী বদলের ধাপ।':leg.name+'-এ থাকুন · নামবেন '+b.bn
      });
    }
  }
  return steps;
}

export function setupTravel(locations,openCityTrip){
  setupMapSafety();
  const city=$('city-select'),from=$('sample-from'),to=$('sample-to');
  const names=new Map(locations.districts.map(d=>[d.id,d.nameBn]));
  for(const [id,c] of Object.entries(cities))city.add(new Option(c.name,id));
  const start=$('start-district'),end=$('end-district');

  let activeCityTrip=null,paxCount=1,navSteps=[],navIdx=-1,navSpeak=false,navFix=null,sampleUserPoint=null;

  function renderFareCalc(){
    const box=$('sample-fare-calc'),summary=$('sample-fare-summary');
    if(!box||!summary)return;
    if(!activeCityTrip){box.hidden=true;return;}
    box.hidden=false;
    const mode=activeCityTrip.legs[0]?.mode;
    const isWalk=mode==='walk';
    const isReserved=RESERVED_MODES.has(mode);
    const lines=[];
    if(isWalk){
      lines.push('হাঁটার পথ — কোনো ভাড়া নেই।');
    } else if(isReserved){
      const low=activeCityTrip.fare,high=activeCityTrip.high;
      const maxSeat=mode==='bike'?1:mode==='rickshaw'?2:mode==='cng'?3:mode==='rauto'?5:4;
      const effectivePax=Math.min(paxCount,maxSeat);
      const vehiclesNeeded=Math.ceil(paxCount/maxSeat);
      const totalLow=low*vehiclesNeeded,totalHigh=high*vehiclesNeeded;
      lines.push(
        '<strong>মোট রিজার্ভ ভাড়া ('+bn(vehiclesNeeded)+'টি বাহন):</strong> ৳'+bn(totalLow)+(totalHigh>totalLow?'–'+bn(totalHigh):'')
      );
      if(paxCount>1&&maxSeat>1){
        const perLow=Math.round(totalLow/paxCount),perHigh=Math.round(totalHigh/paxCount);
        lines.push('<strong>'+bn(paxCount)+' জনে ভাগ করলে জনপ্রতি:</strong> প্রায় ৳'+bn(perLow)+(perHigh>perLow?'–'+bn(perHigh):''));
      } else if(mode==='bike'&&paxCount>1){
        lines.push('বাইক রাইডশেয়ারে প্রতি বাইকে ১ জন যাত্রী—'+bn(paxCount)+' জনের জন্য '+bn(paxCount)+'টি বাইক লাগবে।');
      }
      if(effectivePax<paxCount&&mode!=='bike'){
        lines.push('নোট: ১টি '+activeCityTrip.name+'-এ সাধারণত সর্বোচ্চ '+bn(maxSeat)+' জন বসা যায়।');
      }
    } else {
      const perLow=activeCityTrip.fare;
      const perHigh=activeCityTrip.high;
      const totalLow=perLow*paxCount,totalHigh=perHigh*paxCount;
      lines.push(
        '<strong>'+bn(paxCount)+' জন যাত্রীর মোট ভাড়া:</strong> ৳'+bn(totalLow)+(totalHigh>totalLow?'–'+bn(totalHigh):'')+
        (paxCount>1?' (জনপ্রতি ৳'+bn(perLow)+(perHigh>perLow?'–'+bn(perHigh):'')+')':'')
      );
    }
    summary.innerHTML=lines.join('<br>');
  }

  for(const btn of document.querySelectorAll('#sample-fare-calc .pax-btn')){
    btn.onclick=()=>{
      paxCount=Number(btn.dataset.pax)||1;
      for(const b of document.querySelectorAll('#sample-fare-calc .pax-btn')){
        b.setAttribute('aria-pressed',String(b===btn));
      }
      renderFareCalc();
    };
  }

  function stopCityNav(){
    if(navIdx>=0){
      navIdx=-1;
      if(tracking($('sample-follow')))stopGPS();
      stopSpeaking();
      navFix=null;
    }
    if($('sample-live-step'))$('sample-live-step').hidden=true;
    if($('sample-go'))$('sample-go').hidden=false;
    if($('sample-distance'))$('sample-distance').textContent='';
  }

  function updateNavDistance(point){
    navFix=point;
    const stepObj=navSteps[navIdx];
    if(!stepObj||!$('sample-distance'))return;
    const kmVal=distance(point,stepObj.point);
    $('sample-distance').textContent='এই স্টপেজ পর্যন্ত সরল দূরত্ব '+formatDistance(kmVal)+' · '+precision(point);
  }

  function setNavStep(i){
    navIdx=i;
    if(i<0){stopCityNav();return;}
    $('sample-live-step').hidden=false;
    $('sample-go').hidden=true;
    const s=navSteps[i];
    navigator.vibrate?.(30);
    $('sample-progress').max=navSteps.length;
    $('sample-progress').value=i+1;
    $('sample-step-pill').textContent='ধাপ '+bn(i+1)+' / '+bn(navSteps.length);
    $('sample-instruction').textContent=s.action;
    $('sample-step-detail').textContent=i===navSteps.length-1?'আপনি গন্তব্যে পৌঁছেছেন!':s.note;
    $('sample-prev').disabled=i===0;
    $('sample-next').textContent=i===navSteps.length-1?'পৌঁছেছি ✓':'পরের ধাপ →';
    if(navFix)updateNavDistance(navFix);
    else if(!tracking($('sample-follow')))$('sample-distance').textContent='';
    if(navSpeak)speakBengali(s.action+'। '+(i===navSteps.length-1?'আপনি গন্তব্যে পৌঁছেছেন।':s.note));
  }

  const speakSampleBtn=$('sample-speak');
  if(speakSampleBtn&&supportsSpeechOutput()){
    speakSampleBtn.hidden=false;
    speakSampleBtn.onclick=()=>{
      navSpeak=!navSpeak;
      speakSampleBtn.setAttribute('aria-pressed',String(navSpeak));
      if(navSpeak&&navIdx>=0&&navSteps[navIdx])speakBengali(navSteps[navIdx].action+'। '+navSteps[navIdx].note);
      else stopSpeaking();
    };
  }
  if($('sample-go'))$('sample-go').onclick=()=>{if(!activeCityTrip)return;navSteps=sampleStepsFor(activeCityTrip);setNavStep(0);};
  if($('sample-finish'))$('sample-finish').onclick=()=>stopCityNav();
  if($('sample-prev'))$('sample-prev').onclick=()=>setNavStep(navIdx-1);
  if($('sample-next'))$('sample-next').onclick=()=>setNavStep(navIdx===navSteps.length-1?-1:navIdx+1);
  if($('sample-follow'))$('sample-follow').onclick=()=>{
    const btn=$('sample-follow');
    if(tracking(btn))return stopGPS();
    btn.textContent='GPS বন্ধ করুন';
    track(btn,updateNavDistance,text=>{
      navFix=null;
      $('sample-distance').textContent=text;
    },()=>{
      btn.textContent='GPS দূরত্ব দেখুন';
      navFix=null;
      $('sample-distance').textContent='';
    });
  };

  function updateSavedCityUI(){
    const saved=getSavedCityTrips();
    const saveBtn=$('sample-save');
    const id=city.value;
    const valid=id&&id!=='dhaka'&&from.value!==''&&to.value!==''&&from.value!==to.value;
    if(saveBtn){
      saveBtn.disabled=!valid;
      const isSaved=valid&&saved.some(([c,a,b])=>c===id&&a===from.value&&b===to.value);
      saveBtn.setAttribute('aria-pressed',String(isSaved));
      const sp=saveBtn.querySelector('span');
      if(sp)sp.textContent=isSaved?'সংরক্ষিত':'সংরক্ষণ';
    }
    const box=$('saved-city-routes');
    if(!box)return;
    const validList=saved.filter(([c,a,b])=>cities[c]?.stops?.[a]&&cities[c]?.stops?.[b]);
    if(!validList.length){
      const empty=node('div',null,'saved-empty');
      empty.append(node('span','এখনো কোনো বিভাগীয় শহরের রুট সংরক্ষণ করা হয়নি।'));
      box.replaceChildren(empty);
      return;
    }
    box.replaceChildren(...validList.map(([c,a,b])=>{
      const cc=cities[c];
      const row=node('div',null,'saved-chip-item');
      const openBtn=node('button',cc.name+': '+cc.stops[a].bn+' → '+cc.stops[b].bn,'saved-chip-open');
      openBtn.type='button';
      openBtn.onclick=()=>{
        setLastCityTrip(c,a,b);
        openCityTrip?.(c,a,b);
      };
      const delBtn=node('button','×','saved-chip-del');
      delBtn.type='button';
      delBtn.title='সরান';
      delBtn.setAttribute('aria-label',cc.name+' রুট সরান');
      delBtn.onclick=()=>{
        toggleSavedCityTrip(c,a,b);
        updateSavedCityUI();
        window.dispatchEvent(new Event('jonojatra-saved-changed'));
        flashToast('সংরক্ষিত শহরের রুট সরানো হয়েছে');
      };
      row.append(openBtn,delBtn);
      return row;
    }));
  }

  if($('sample-save'))$('sample-save').onclick=()=>{
    const id=city.value;
    if(!id||id==='dhaka'||!from.value||!to.value||from.value===to.value)return;
    const before=getSavedCityTrips().some(([c,a,b])=>c===id&&a===from.value&&b===to.value);
    toggleSavedCityTrip(id,from.value,to.value);
    updateSavedCityUI();
    window.dispatchEvent(new Event('jonojatra-saved-changed'));
    flashToast(before?'সংরক্ষণ থেকে সরানো হয়েছে':'শহরের রুটটি অফলাইনে সংরক্ষণ করা হয়েছে');
  };

  if($('sample-share'))$('sample-share').onclick=async()=>{
    const id=city.value,c=cities[id];
    if(!activeCityTrip||!c||!from.value||!to.value)return;
    const a=c.stops[from.value],b=c.stops[to.value];
    const summary=activeCityTrip.legs.map((l,i)=>bn(i+1)+'. '+l.name+': '+l.stops[0].bn+' → '+l.stops.at(-1).bn).join('\n');
    const text='জনযাত্রা ('+c.name+'): '+a.bn+' → '+b.bn+'\nআনুমানিক '+range(activeCityTrip)+' · '+duration(activeCityTrip.minutes)+'\n'+summary;
    try{
      if(navigator.share)await navigator.share({title:'জনযাত্রা · '+c.name,text});
      else {
        await navigator.clipboard.writeText(text);
        flashToast('রুটের বিবরণ কপি হয়েছে — মেসেজ বা WhatsApp-এ পেস্ট করুন');
      }
    }catch(err){if(err.name!=='AbortError')flashToast('শেয়ার করা যায়নি');}
  };

  if($('sample-card'))$('sample-card').onclick=async()=>{
    const id=city.value,c=cities[id];
    if(!activeCityTrip||!c||!from.value||!to.value)return;
    const a=c.stops[from.value],b=c.stops[to.value];
    try{
      const blob=await renderRouteCardBlob(activeCityTrip,c.name+': '+a.bn,b.bn);
      if(!blob){flashToast('কার্ড তৈরি করা যায়নি');return;}
      const file=new File([blob],'jonojatra-'+id+'-route.png',{type:'image/png'});
      if(navigator.canShare&&navigator.canShare({files:[file]})){
        await navigator.share({title:'জনযাত্রা রুট কার্ড',files:[file]});
        return;
      }
      const url=URL.createObjectURL(blob);
      const link=document.createElement('a');
      link.href=url;
      link.download='jonojatra-'+id+'-route.png';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(url),4000);
      flashToast('অফলাইন রুট কার্ড (PNG) ডাউনলোড হয়েছে');
    }catch(err){if(err.name!=='AbortError')flashToast('কার্ড তৈরি করা যায়নি');}
  };

  function renderSampleRecents(){
    const wrap=$('sample-recent-wrap'),box=$('sample-recent');
    const id=city.value,c=cities[id];
    if(!wrap||!box||!c?.stops)return;
    const list=getRecentCityTrips(id).filter(([a,b])=>c.stops[a]&&c.stops[b]);
    wrap.hidden=!list.length;
    if(!list.length)return;
    box.replaceChildren(...list.map(([a,b])=>{
      const btn=node('button',c.stops[a].bn+' → '+c.stops[b].bn,'popular-chip recent-chip');
      btn.type='button';
      btn.onclick=()=>{from.value=a;to.value=b;renderCity(true);};
      return btn;
    }));
  }
  if($('sample-clear-recent'))$('sample-clear-recent').onclick=()=>{
    clearRecentCityTrips(city.value);
    renderSampleRecents();
  };

  function renderSamplePopular(){
    const box=$('sample-popular'),lbl=$('sample-popular-label');
    const id=city.value,c=cities[id];
    if(!box||!c?.stops)return;
    if(lbl)lbl.textContent=!from.value?'দ্রুত বাছুন (শুরু):':!to.value?'দ্রুত বাছুন (গন্তব্য):':'দ্রুত বাছুন (শুরু বা গন্তব্য):';
    const indices=c.popular?.length?c.popular:c.stops.slice(0,7).map((_,i)=>i);
    box.replaceChildren(...indices.filter(i=>c.stops[i]).map(idx=>{
      const btn=node('button',c.stops[idx].bn,'popular-chip');
      btn.type='button';
      btn.onclick=()=>pickSampleStop(idx);
      return btn;
    }));
  }

  // Bengali + Banglish stoppage search for divisional cities
  const searchInput=$('sample-search'),searchList=$('sample-matches');
  if(searchInput&&searchList){
    searchInput.oninput=()=>{
      searchList.replaceChildren();
      const q=searchInput.value.trim();
      const c=cities[city.value];
      if(!q||!c?.stops)return;
      const matches=c.stops
        .map((s,idx)=>({stop:s,idx,score:matchStopQuery(s,q)}))
        .filter(x=>x.score>0)
        .sort((a,b)=>b.score-a.score)
        .slice(0,8);
      if(!matches.length){
        searchList.textContent='“'+q+'” মেলেনি — তালিকা বা মানচিত্র থেকে বাছুন।';
        return;
      }
      for(const {stop,idx} of matches){
        const row=document.createElement('div');
        row.append(node('span',stop.bn+' · '+stop.en));
        for(const [side,lbl] of ['শুরু','গন্তব্য'].entries()){
          const b=node('button',lbl);
          b.type='button';
          b.onclick=()=>{
            if(side===0)from.value=String(idx);
            else to.value=String(idx);
            searchInput.value='';
            searchList.replaceChildren();
            renderCity(true);
          };
          row.append(b);
        }
        searchList.append(row);
      }
    };
    searchInput.onkeydown=e=>{
      if(e.key==='Escape'){searchInput.value='';searchList.replaceChildren();}
      if(e.key==='Enter'&&!e.isComposing){
        e.preventDefault();
        const side=!from.value?0:1;
        searchList.firstElementChild?.querySelectorAll('button')[side]?.click();
      }
    };
  }

  // Offline GPS nearest stoppages for divisional cities
  const sampleNearbyBtn=$('sample-nearby'),sampleNearbyBox=$('sample-nearby-box');
  function closeSampleNearby(){
    if(sampleNearbyBtn&&tracking(sampleNearbyBtn))stopGPS();
    if(sampleNearbyBox){sampleNearbyBox.hidden=true;sampleNearbyBox.replaceChildren();}
  }
  if(sampleNearbyBtn&&sampleNearbyBox){
    sampleNearbyBtn.onclick=()=>{
      const c=cities[city.value];
      if(!c?.stops)return;
      if(!sampleNearbyBox.hidden)return closeSampleNearby();
      const head=node('div',null,'nearby-head');
      const closeBtn=node('button','×','nearby-close');
      closeBtn.type='button';
      closeBtn.setAttribute('aria-label','GPS বন্ধ করুন');
      closeBtn.onclick=closeSampleNearby;
      head.append(node('strong',c.name+' · কাছের স্টপেজ'),closeBtn);
      const msg=node('p','','nearby-msg');
      msg.setAttribute('role','status');
      const list=node('div',null,'nearby-list');
      const reset=text=>{
        sampleNearbyBox.hidden=false;
        sampleNearbyBox.replaceChildren(head,msg,list);
        msg.textContent=text;
        list.replaceChildren();
      };
      track(sampleNearbyBtn,point=>{
        const matches=nearby(point,c.stops,5);
        sampleNearbyBox.hidden=false;
        if(!sampleNearbyBox.contains(head))sampleNearbyBox.replaceChildren(head,msg,list);
        msg.textContent=nearbyText(point,matches);
        list.replaceChildren(...matches.map(({stop,km:dist})=>{
          const idx=c.stops.indexOf(stop);
          const item=node('div',null,'nearby-item');
          const info=document.createElement('div');
          info.append(node('strong',stop.bn+' · '+formatDistance(dist)),node('small',stop.en));
          const acts=node('div',null,'nearby-item-actions');
          for(const [side,lbl] of ['শুরু','গন্তব্য'].entries()){
            const b=node('button',lbl,'btn btn-sm');
            b.type='button';
            b.onclick=()=>{
              closeSampleNearby();
              if(side===0)from.value=String(idx);
              else to.value=String(idx);
              renderCity(true);
            };
            acts.append(b);
          }
          item.append(info,acts);
          return item;
        }));
      },reset,()=>{
        sampleNearbyBox.hidden=true;
        sampleNearbyBox.replaceChildren();
      });
    };
  }

  function pickSampleStop(idx){
    const v=String(idx);
    if(!from.value)from.value=v;
    else if(!to.value&&from.value!==v)to.value=v;
    else if(from.value!==v)to.value=v;
    renderCity(true);
  }
  function setSampleEndpoint(side,idx){
    const v=String(idx);
    if(side===0)from.value=v;
    else to.value=v;
    renderCity(true);
  }
  const sampleMapGps=$('sample-map-gps');
  if(sampleMapGps){
    sampleMapGps.onclick=()=>{
      const c=cities[city.value];
      if(!c?.stops)return;
      if(tracking(sampleMapGps))return stopGPS();
      track(sampleMapGps,point=>{
        sampleUserPoint=point;
        $('sample-map').updateUserMarker?.(point);
        const matches=nearby(point,c.stops,3);
        if(matches[0]){
          const nearIdx=c.stops.indexOf(matches[0].stop);
          flashToast('সবচেয়ে কাছের স্টপেজ: '+matches[0].stop.bn+' ('+formatDistance(matches[0].km)+')');
          if(nearIdx>=0)showCityStopCard(c,nearIdx,activeCityTrip,setSampleEndpoint);
        } else {
          flashToast('২ কিমির মধ্যে '+c.name+'-র তালিকাভুক্ত স্টপেজ মেলেনি');
        }
      },text=>flashToast(text),()=>{
        sampleUserPoint=null;
        $('sample-map').updateUserMarker?.(null);
      });
    };
  }
  function renderCity(persist=true){
    const id=city.value,c=cities[id];
    if(id==='dhaka')return;
    stopCityNav();
    if($('sample-point-info'))$('sample-point-info').hidden=true;
    if(persist)setLastCityTrip(id,from.value,to.value);
    const a=from.value!==''?c.stops[from.value]:null;
    const b=to.value!==''?c.stops[to.value]:null;
    activeCityTrip=null;
    $('sample-options').replaceChildren();
    setTripClock($('sample-clock'),null);
    $('sample-panel').replaceChildren();
    if($('sample-share'))$('sample-share').disabled=true;
    if($('sample-card'))$('sample-card').disabled=true;
    if($('sample-nav-actions'))$('sample-nav-actions').hidden=true;
    renderFareCalc();
    renderSamplePopular();
    updateSavedCityUI();
    if(!a||!b){
      $('sample-panel').textContent=a?'এবার গন্তব্য স্টপ বেছে নিন (তালিকা, সার্চ বা মানচিত্র থেকে)।':
        b?'এবার শুরুর স্টপ বেছে নিন (তালিকা, সার্চ বা মানচিত্র থেকে)।':
        'শুরু ও গন্তব্য স্টপ বেছে নিন (তালিকা, সার্চ বা মানচিত্র থেকে)।';
      plotCityOverview($('sample-map'),c,id,setSampleEndpoint,sampleUserPoint);
      return;
    }
    if(a===b){
      $('sample-panel').textContent='আলাদা দুটি স্টপ বাছুন।';
      plotCityOverview($('sample-map'),c,id,setSampleEndpoint,sampleUserPoint);
      return;
    }
    if(persist){
      pushRecentCityTrip(id,from.value,to.value);
      renderSampleRecents();
    }
    const traffic=$('sample-traffic')?.value||'normal';
    const sort=$('sample-preference')?.value||'fare';
    compare($('sample-options'),localOptions(id,a,b,traffic),trip=>{
      activeCityTrip=trip;
      stopCityNav();
      if($('sample-share'))$('sample-share').disabled=false;
      if($('sample-card'))$('sample-card').disabled=false;
      if($('sample-nav-actions'))$('sample-nav-actions').hidden=false;
      setTripClock($('sample-clock'),trip);
      describe($('sample-panel'),trip);
      renderFareCalc();
      plot($('sample-map'),trip,c,id,setSampleEndpoint,sampleUserPoint);
    },sort);
  }
  onCityRoadsReady=()=>{if(city.value&&city.value!=='dhaka')renderCity(false);};
  from.onchange=to.onchange=()=>renderCity(true);
  if($('sample-preference'))$('sample-preference').onchange=()=>renderCity(false);
  if($('sample-traffic'))$('sample-traffic').onchange=()=>renderCity(false);
  $('sample-swap').onclick=()=>{const a=from.value;from.value=to.value;to.value=a;renderCity(true);};
  let lastCity;
  function syncCity(force=false){
    if(!force&&city.value===lastCity)return;
    closeSampleNearby();
    stopCityNav();
    if(searchInput)searchInput.value='';
    if(searchList)searchList.replaceChildren();
    lastCity=city.value;
    const c=cities[lastCity];
    if(lastCity==='dhaka')return;
    for(const field of [from,to]){
      field.replaceChildren(new Option('— বেছে নিন —',''));
      c.stops.forEach((s,i)=>field.add(new Option(s.bn,String(i))));
    }
    const [savedFrom,savedTo]=getLastCityTrip(lastCity);
    from.value=savedFrom!==''&&c.stops[savedFrom]?savedFrom:'';
    to.value=savedTo!==''&&c.stops[savedTo]?savedTo:'';
    renderCityGuide($('city-guide'),c);
    renderCitySafety($('city-safety'),lastCity,true);
    renderSampleRecents();
    renderCity(false);
  }
  updateSavedCityUI();
  setupTripJumps();
  const syncFields=setupDistrictFields(locations.districts);
  function renderPair(){
    syncFields();
    const a=start.value,b=end.value;
    const box=$('inter-options'),panel=$('inter-panel');
    box.replaceChildren();panel.replaceChildren();
    $('train-board').hidden=true;
    $('inter-clock').hidden=true;
    $('connections').hidden=true;
    $('area-plan').safetyTrip=null;
    const planSvg=$('area-plan').querySelector('svg');
    planSvg.querySelector('.route-drawing')?.remove();
    planSvg.querySelector('.osm-tile-layer')?.replaceChildren();
    $('area-plan').classList.remove('has-road-tiles');
    if($('inter-point-info'))$('inter-point-info').hidden=true;
    $('road-caption').textContent='';
    const ready=!!(a&&b&&a!==b);
    for(const button of $('area-plan').querySelectorAll('[data-fit],[data-zoom]'))button.hidden=!ready;
    if(!ready){
      $('area-plan').fitRoute=null;
      $('area-plan').updateUserMarker=null;
      planSvg.onwheel=planSvg.onpointerdown=planSvg.onpointermove=planSvg.onpointerup=planSvg.onpointercancel=null;
      planSvg.setAttribute('viewBox','-170 120 5520 6320');
    }
    if(!a||!b){
      $('area-plan').querySelector('output').textContent=a?'গন্তব্য জেলা বাছুন':b?'শুরুর জেলা বাছুন':'ম্যাপে বা নিচের তালিকায় জেলা বাছুন';
      renderIntercitySafety($('intercity-safety'),a,b,null);
      return;
    }
    if(a===b){
      $('area-plan').querySelector('output').textContent='আলাদা দুটি জেলা বাছুন';
      renderIntercitySafety($('intercity-safety'),a,b,null);
      return;
    }
    const options=intercityOptions(a,b,names);
    fillTrainBoard($('train-board'),a,b,names,options.some(t=>t.legs.filter(l=>l.mode==='train').length===2));
    $('pair-note').textContent=options.some(t=>t.generic)?'দূরত্বভিত্তিক আনুমানিক বাজেট · সরাসরি সেবা যাচাই করা হয়নি।':'নমুনা পরিকল্পনা · ভাড়া ও সময় আনুমানিক। টিকিটের আগে যাচাই করুন।';
    compare(box,options,trip=>{
      connectTrip($('connections'),a,b,trip);
      setTripClock($('inter-clock'),trip,true);
      describe(panel,trip);
      plot($('area-plan'),trip,null,null,(side,distId)=>{
        if(side===0)start.value=distId;
        else end.value=distId;
        start.dispatchEvent(new Event('change'));
      });
      renderIntercitySafety($('intercity-safety'),a,b,trip);
    },'road');
  }
  for(const id of ['sample-map','area-plan']){
    const el=$(id);
    new ResizeObserver(()=>el.fitRoute?.()).observe(el);
  }
  return {syncCity,renderPair};
}
