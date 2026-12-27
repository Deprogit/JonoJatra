import {toBengaliDigits as bn} from './data-engine.js';
import {normalizeQuery,matchStopQuery,supportsSpeechOutput,speakBengali,stopSpeaking,renderRouteCardBlob} from './ux-helpers.js';
import {project,highwayLayer} from './road-map.js';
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
import {syncSvgRoadTiles,expandRoadPoints,fetchLiveRoadRoute} from './map-tiles.js';
import {renderCitySafety,renderIntercitySafety} from './safety.js';

let cityRoadCache={};
let onCityRoadsReady=null;
fetch('./data/cities/roads.json').then(r=>r.ok?r.json():null).then(d=>{
  if(d){cityRoadCache=d;onCityRoadsReady?.();}
}).catch(()=>{});

function getCityEdge(cityId,a,b){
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

export function compare(box,trips,show,sort='fare'){
  box.replaceChildren();
  box.classList.add('travel-cards');
  const cheap=trips.toSorted((a,b)=>a.fare-b.fare||a.minutes-b.minutes)[0];
  const fast=trips.toSorted((a,b)=>a.minutes-b.minutes||a.fare-b.fare)[0];
  const direct=trips.toSorted((a,b)=>a.changes-b.changes||a.minutes-b.minutes)[0];
  const comfort=trips.filter(t=>t.group===2).sort((a,b)=>a.changes-b.changes||a.fare-b.fare)[0]||direct;
  const winners=[cheap,fast,comfort];
  const buttons=[];
  function activate(btn){
    for(const item of buttons)item.setAttribute('aria-pressed',String(item===btn));
    show(btn.trip);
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
    if(main&&group===1)b.append(node('small',saving>0?duration(saving)+' সাশ্রয় · কম ভাড়ার পথের তুলনায়':
      t.generic?'দ্রুততর পথের তথ্য নেই':'কম ভাড়ার পথটিই দ্রুততম'));
    b.onclick=()=>activate(b);
    buttons.push(b);
    return b;
  }
  winners.forEach((t,i)=>box.append(offer(t,i,true)));
  const extra=node('details',null,'more-trips');
  const remaining=trips.filter(t=>!winners.includes(t));
  if(remaining.length){
    extra.append(node('summary','আরও '+bn(remaining.length)+'টি বিকল্প দেখুন'));
    for(const i of [0,1,2]){
      const rows=remaining.filter(t=>(t.group??(t.legs.some(l=>l.mode==='metro')?1:0))===i);
      if(!rows.length)continue;
      extra.append(node('h4',['সাশ্রয়ী পথ','দ্রুত যাত্রা','আরামদায়ক যাত্রা'][i]));
      for(const t of rows)extra.append(offer(t,i,false));
    }
    box.append(extra);
  }
  const surface=t=>t.legs.every(l=>l.geometry||l.mode==='transfer');
  const road=winners.find(surface)||trips.find(surface);
  const target=sort==='road'&&road?road:sort==='changes'?direct:sort==='minutes'?fast:cheap;
  const btn=sort==='minutes'?buttons[1]:buttons.find(b=>b.trip===target);
  if(extra.contains(btn))extra.open=true;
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
    'কাউন্টারে ভাড়া, আসন ও ছাড়ার সময় মিলিয়ে নিন।':'শিক্ষার্থী হলে পরিচয়পত্র দেখিয়ে হাফ ভাড়া প্রযোজ্য কি না জেনে নিন।'));
  if(trip.legs.some(l=>l.mode==='air'))panel.append(node('small','ফ্লাইটের আগে চেক-ইন ও সংযোগের সময় মিলিয়ে নিন।'));
}

function svgNode(parent,type,attrs){
  const item=document.createElementNS('http://www.w3.org/2000/svg',type);
  for(const [k,v] of Object.entries(attrs))item.setAttribute(k,v);
  parent.append(item);
  return item;
}
function plot(container,trip,city,cityId){
  const svg=container.querySelector('svg');
  svg.querySelector('.route-drawing')?.remove();
  const group=svgNode(svg,'g',{class:'route-drawing'});
  const ordered=trip.legs.flatMap(l=>l.stops);
  const pins=new Map(ordered.map(p=>[p.key,p]));
  const roads=trip.legs.filter(l=>l.geometry);
  for(const l of roads)for(const p of l.stops)pins.set(p.key,p);
  const points=[...pins.values()];
  const all=city?city.stops:points;
  const xy=all.map(project).concat(roads.flatMap(l=>l.geometry));
  if(!city){
    svgNode(group,'path',{class:'highway-layer',d:highwayLayer()});
    const link=$('district-directions');
    const coord=p=>p.lat.toFixed(5)+','+p.lon.toFixed(5);
    link.href='https://www.google.com/maps/dir/?api=1&travelmode=driving&origin='+coord(points[0])+'&destination='+coord(points.at(-1));
    const schematic=trip.legs.some(l=>['train','air'].includes(l.mode));
    const refs=roads.flatMap(l=>l.highways||[]);
    $('road-caption').textContent=schematic?'ট্রেন ও বিমানের পথ প্রতীকী':
      (roads.some(l=>l.mode==='water')?'সড়ক ও ফেরি':'সড়কপথ')+(refs.length?'  ·  '+bn(refs.join(' → ')):'');
  }
  const xs=xy.map(p=>p[0]),ys=xy.map(p=>p[1]);
  const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
  const cx=x+w/2,cy=y+h/2;
  const size=Math.max(w,h,city?20:12);
  const annotations=[];
  let zoom=1;
  let dx=0,dy=0;
  function fit(){
    const ratio=(svg.clientWidth||550)/(svg.clientHeight||450);
    const height=svg.clientHeight||450;
    const vertical=city?1.5:Math.max(1.45,height/Math.max(120,height-212));
    const width=Math.max(w*(city||ratio<1.4?1.55:1.38),h*vertical*ratio,size*.6)/zoom;
    const vb=[cx+dx-width/2,cy+dy-width/ratio/2,width,width/ratio];
    svg.setAttribute('viewBox',vb.join(' '));
    const tiles=syncSvgRoadTiles(svg,{viewBox:vb,project,minZoom:city?11:9,maxZoom:17,active:city?true:zoom>1.35});
    container.classList.toggle('has-road-tiles',tiles.visible);
    const unit=width/(svg.clientWidth||550);
    group.style.setProperty('--unit',unit+'px');
    const boxes=[];
    for(const {text,px,py,isHub} of annotations){
      const tw=text.textContent.length*7.5+9;
      const sx=(px-cx-dx)/unit,sy=(py-cy-dy)/unit;
      const top=py<cy?1:-1;
      const offsets=isHub?[-20,26,0]:[0,-20,26,-40,44];
      let placed=false;
      for(const off of offsets){
        const left=sx+(px>cx?-tw-10:10),ty=sy+off*top;
        if(boxes.some(([a,b,c])=>left<c&&left+tw>a&&Math.abs(b-ty)<22))continue;
        if(!isHub&&svg.clientWidth<500&&
          Math.abs(ty)>svg.clientHeight/2-12)continue;
        text.setAttribute('y',off*top*unit);
        boxes.push([left,ty,left+tw]);
        placed=true;break;
      }
      text.style.display=placed||isHub?'':'none';
    }
  }
  container.querySelector('[data-fit]').onclick=()=>{zoom=1;dx=dy=0;fit();};
  let drag;
  svg.onpointerdown=e=>{
    if(!e.isPrimary)return;
    drag=[e.clientX,e.clientY,dx,dy,svg.viewBox.baseVal.width/svg.clientWidth];
  };
  svg.onpointermove=e=>{
    if(!drag||!e.isPrimary)return;
    const [ox,oy,left,top,u]=drag;
    if(Math.hypot(ox-e.clientX,oy-e.clientY)<5)return;
    svg.setPointerCapture(e.pointerId);
    dx=Math.max(-size*1.5,Math.min(size*1.5,left+(ox-e.clientX)*u));
    dy=Math.max(-size*1.5,Math.min(size*1.5,top+(oy-e.clientY)*u));
    fit();
  };
  svg.onpointercancel=svg.onpointerup=()=>drag=null;
  svg.onwheel=e=>{
    if(e.ctrlKey||e.metaKey||matchMedia('(max-width:850px)').matches)return;
    e.preventDefault();
    zoom=Math.max(.45,Math.min(city?18:48,zoom*(e.deltaY<0?1.22:1/1.22)));
    fit();
  };
  for(const b of container.querySelectorAll('[data-zoom]'))b.onclick=()=>{zoom=Math.max(.45,Math.min(city?18:48,zoom*Number(b.dataset.zoom)));fit();};
  container.fitRoute=fit;
  fit();
  const line=(pts,cls)=>svgNode(group,'polyline',{points:pts.join(' '),class:cls,fill:'none','vector-effect':'non-scaling-stroke'});
  if(city)for(const seq of city.lines){
    const stops=seq.map(i=>city.stops[i]);
    const roadPts=expandRoadPoints(stops,(a,b)=>getCityEdge(cityId,a,b)).map(project);
    line(roadPts,'sample-street');
  }
  for(const l of trip.legs)if(l.mode!=='transfer'){
    let shape;
    if(l.geometry){
      shape=l.geometry;
    }else if(city){
      const legStops=l.stops.map(p=>pins.get(p.key)||p);
      const expanded=l.roadPoints||expandRoadPoints(legStops,(a,b)=>getCityEdge(cityId,a,b));
      shape=expanded.map(project);
      if(!l.roadPoints&&legStops.length===2&&expanded.length===2&&!getCityEdge(cityId,legStops[0],legStops[1])&&!l._fetchingRoad){
        l._fetchingRoad=true;
        fetchLiveRoadRoute(legStops[0],legStops[1],l.mode==='walk'?'foot':'driving').then(pts=>{
          if(pts&&svg.contains(group)){
            l.roadPoints=pts;
            const liveXy=pts.map(project).join(' ');
            outlineEl?.setAttribute('points',liveXy);
            strokeEl.setAttribute('points',liveXy);
          }
        });
      }
    }else{
      shape=l.stops.map(p=>project(pins.get(p.key)));
    }
    const outlineEl=(l.geometry||city)?line(shape,'road-outline'):null;
    const strokeEl=line(shape,'route-stroke '+l.mode);
  }
  const hubs=new Set(trip.legs.flatMap(l=>[l.stops[0].key,l.stops.at(-1).key]));
  const label=container.querySelector('output');
  label.textContent=city?points[0].bn+' → '+points.at(-1).bn+' · '+km(trip.km):
    'আনুমানিক '+km(trip.km)+'  ·  '+duration(trip.minutes);
  const order=[...all].sort((a,b)=>Number(hubs.has(b.key))-Number(hubs.has(a.key)));
  for(const p of order){
    const [px,py]=project(p);
    const isHub=hubs.has(p.key);
    const role=p===points[0]?'start':p===points.at(-1)?'finish':isHub?'via':'minor';
    const g=svgNode(group,'g',{transform:'translate('+px+' '+py+')',class:'hub '+role,tabindex:0,role:'button','aria-label':p.bn});
    svgNode(g,'circle',{r:1});
    svgNode(g,'title',{}).textContent=p.bn;
    if(isHub||points.some(s=>s.key===p.key)){
      const text=svgNode(g,'text',{'text-anchor':px>cx?'end':'start',dx:px>cx?'-.8em':'.8em',dy:'.35em'});
      text.textContent=p.bn;
      annotations.push({text,px,py,isHub});
    }
    g.onclick=()=>{
      const usage=trip.legs.filter(l=>l.stops.some(s=>s.key===p.key)).map(l=>
        l.mode==='transfer'?l.board+(l.drop===l.board?'':' → '+l.drop):l.name);
      label.textContent=p.bn+' · '+(usage.join(' / ')||'এই পথে নেই');
    };
    g.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();g.onclick();}};
  }
  fit();
}
function plotCityOverview(container,city,cityId,onPick){
  const svg=container.querySelector('svg');
  svg.replaceChildren();
  const group=svgNode(svg,'g',{class:'route-drawing'});
  const all=city.stops;
  const xy=all.map(project);
  const xs=xy.map(p=>p[0]),ys=xy.map(p=>p[1]);
  const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
  const cx=x+w/2,cy=y+h/2;
  const size=Math.max(w,h,20);
  const annotations=[];
  let zoom=1,dx=0,dy=0;
  function fit(){
    const ratio=(svg.clientWidth||550)/(svg.clientHeight||450);
    const width=Math.max(w*(ratio<1.4?1.55:1.38),h*1.5*ratio,size*.6)/zoom;
    const vb=[cx+dx-width/2,cy+dy-width/ratio/2,width,width/ratio];
    svg.setAttribute('viewBox',vb.join(' '));
    const tiles=syncSvgRoadTiles(svg,{viewBox:vb,project,minZoom:11,maxZoom:17,active:true});
    container.classList.toggle('has-road-tiles',tiles.visible);
    const unit=width/(svg.clientWidth||550);
    group.style.setProperty('--unit',unit+'px');
    const boxes=[];
    for(const {text,px,py} of annotations){
      const tw=text.textContent.length*7.5+9;
      const sx=(px-cx-dx)/unit,sy=(py-cy-dy)/unit;
      const top=py<cy?1:-1;
      let placed=false;
      for(const off of [0,-20,26,-40,44]){
        const left=sx+(px>cx?-tw-10:10),ty=sy+off*top;
        if(boxes.some(([a,b,c])=>left<c&&left+tw>a&&Math.abs(b-ty)<22))continue;
        if(svg.clientWidth<500&&Math.abs(ty)>svg.clientHeight/2-12)continue;
        text.setAttribute('y',off*top*unit);
        boxes.push([left,ty,left+tw]);
        placed=true;break;
      }
      text.style.display=placed?'':'none';
    }
  }
  container.querySelector('[data-fit]').onclick=()=>{zoom=1;dx=dy=0;fit();};
  let drag;
  svg.onpointerdown=e=>{
    if(!e.isPrimary)return;
    drag=[e.clientX,e.clientY,dx,dy,svg.viewBox.baseVal.width/svg.clientWidth];
  };
  svg.onpointermove=e=>{
    if(!drag||!e.isPrimary)return;
    const [ox,oy,left,top,u]=drag;
    if(Math.hypot(ox-e.clientX,oy-e.clientY)<5)return;
    svg.setPointerCapture(e.pointerId);
    dx=Math.max(-size*1.5,Math.min(size*1.5,left+(ox-e.clientX)*u));
    dy=Math.max(-size*1.5,Math.min(size*1.5,top+(oy-e.clientY)*u));
    fit();
  };
  svg.onpointercancel=svg.onpointerup=()=>drag=null;
  svg.onwheel=e=>{
    if(e.ctrlKey||e.metaKey||matchMedia('(max-width:850px)').matches)return;
    e.preventDefault();
    zoom=Math.max(.45,Math.min(18,zoom*(e.deltaY<0?1.22:1/1.22)));
    fit();
  };
  for(const b of container.querySelectorAll('[data-zoom]'))b.onclick=()=>{zoom=Math.max(.45,Math.min(18,zoom*Number(b.dataset.zoom)));fit();};
  container.fitRoute=fit;
  for(const seq of city.lines){
    const roadPts=expandRoadPoints(seq.map(i=>city.stops[i]),(a,b)=>getCityEdge(cityId,a,b)).map(project);
    svgNode(group,'polyline',{points:roadPts.join(' '),class:'sample-street',fill:'none','vector-effect':'non-scaling-stroke'});
  }
  const label=container.querySelector('output');
  label.textContent=city.name+' · '+bn(all.length)+'টি স্টপেজ (স্টপ বাছতে ট্যাপ করুন)';
  all.forEach((p,idx)=>{
    const [px,py]=project(p);
    const g=svgNode(group,'g',{transform:'translate('+px+' '+py+')',class:'hub minor',tabindex:0,role:'button','aria-label':p.bn});
    svgNode(g,'circle',{r:1});
    svgNode(g,'title',{}).textContent=p.bn+' · '+p.en;
    const text=svgNode(g,'text',{'text-anchor':px>cx?'end':'start',dx:px>cx?'-.8em':'.8em',dy:'.35em'});
    text.textContent=p.bn;
    annotations.push({text,px,py});
    g.onclick=()=>onPick(idx);
    g.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();onPick(idx);}};
  });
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

const RESERVED_MODES=new Set(['cng','car','rickshaw','bike']);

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
  const city=$('city-select'),from=$('sample-from'),to=$('sample-to');
  const names=new Map(locations.districts.map(d=>[d.id,d.nameBn]));
  for(const [id,c] of Object.entries(cities))city.add(new Option(c.name,id));
  const start=$('start-district'),end=$('end-district');

  let activeCityTrip=null,paxCount=1,studentHalf=false,navSteps=[],navIdx=-1,navSpeak=false,navFix=null;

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
      const maxSeat=mode==='bike'?1:mode==='rickshaw'?2:mode==='cng'?3:4;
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
      const hasBus=activeCityTrip.legs.some(l=>l.mode==='bus');
      const discount=studentHalf&&hasBus;
      const perLow=discount?Math.max(5,Math.round(activeCityTrip.fare*0.5)):activeCityTrip.fare;
      const perHigh=discount?Math.max(5,Math.round(activeCityTrip.high*0.5)):activeCityTrip.high;
      const totalLow=perLow*paxCount,totalHigh=perHigh*paxCount;
      lines.push(
        '<strong>'+bn(paxCount)+' জন যাত্রীর মোট ভাড়া:</strong> ৳'+bn(totalLow)+(totalHigh>totalLow?'–'+bn(totalHigh):'')+
        (paxCount>1?' (জনপ্রতি ৳'+bn(perLow)+(perHigh>perLow?'–'+bn(perHigh):'')+')':'')
      );
      if(discount){
        lines.push('ছাত্র/শিক্ষার্থী হাফ ভাড়া প্রয়োগ (বৈধ আইডি কার্ড দেখিয়ে বাসে যাচাই করুন)।');
      } else if(studentHalf&&!hasBus){
        lines.push('ইজিবাইক/সিএনজিতে সাধারণত হাফ ভাড়া প্রযোজ্য নয়—শুধু বাসে প্রযোজ্য হতে পারে।');
      }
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
  const studentCb=$('sample-student');
  if(studentCb)studentCb.onchange=()=>{studentHalf=studentCb.checked;renderFareCalc();};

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
  function renderCity(persist=true){
    const id=city.value,c=cities[id];
    if(id==='dhaka')return;
    stopCityNav();
    if(persist)setLastCityTrip(id,from.value,to.value);
    const a=from.value!==''?c.stops[from.value]:null;
    const b=to.value!==''?c.stops[to.value]:null;
    activeCityTrip=null;
    $('sample-options').replaceChildren();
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
      plotCityOverview($('sample-map'),c,id,pickSampleStop);
      return;
    }
    if(a===b){
      $('sample-panel').textContent='আলাদা দুটি স্টপ বাছুন।';
      plotCityOverview($('sample-map'),c,id,pickSampleStop);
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
      describe($('sample-panel'),trip);
      renderFareCalc();
      plot($('sample-map'),trip,c,id);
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
    $('sample-title').textContent=c.name+' · '+bn(c.stops.length)+'টি স্টপেজ';
    renderCityGuide($('city-guide'),c);
    renderCitySafety($('city-safety'),lastCity,true);
    renderSampleRecents();
    renderCity(false);
  }
  updateSavedCityUI();
  for(const [field,search] of [[start,$('find-from')],[end,$('find-to')]]){
    const menu=search.nextElementSibling;
    function choose(d){
      field.value=d.id;
      search.value='';
      menu.replaceChildren();
      field.dispatchEvent(new Event('change'));
    }
    search.oninput=()=>{
      const q=normalizeQuery(search.value.replaceAll("'",''));
      menu.replaceChildren();
      if(!q)return;
      for(const d of locations.districts){
        const words=[d.nameBn,d.nameEn,d.id,...(hubs[d.id]||[])];
        if(!words.some(w=>w&&normalizeQuery(w.replaceAll("'",'')).includes(q)))continue;
        const b=node('button',d.nameBn+' · '+d.nameEn);
        b.type='button';b.onclick=()=>choose(d);menu.append(b);
      }
      if(!menu.children.length)menu.textContent='কোনো জেলা পাওয়া যায়নি';
    };
    search.onkeydown=e=>{
      if(e.key==='Enter'){e.preventDefault();menu.firstElementChild?.click();}
      if(e.key==='Escape'){menu.replaceChildren();search.value='';}
      if(e.key==='ArrowDown'){e.preventDefault();menu.firstElementChild?.focus();}
    };
    search.parentElement.addEventListener('focusout',e=>{
      if(!search.parentElement.contains(e.relatedTarget)){menu.replaceChildren();search.value='';}
    });
  }
  function renderPair(){
    const a=start.value,b=end.value;
    const box=$('inter-options'),panel=$('inter-panel');
    box.replaceChildren();panel.replaceChildren();
    const planSvg=$('area-plan').querySelector('svg');
    planSvg.querySelector('.route-drawing')?.remove();
    planSvg.querySelector('.osm-tile-layer')?.replaceChildren();
    $('area-plan').classList.remove('has-road-tiles');
    $('road-caption').textContent='';
    if(!a||!b){
      planSvg.setAttribute('viewBox','-170 120 5520 6320');
      $('area-plan').querySelector('output').textContent='শুরু ও গন্তব্য জেলা বেছে নিন';
      renderIntercitySafety($('intercity-safety'),a,b,null);
      return;
    }
    if(a===b){
      planSvg.setAttribute('viewBox','-170 120 5520 6320');
      $('area-plan').querySelector('output').textContent='আলাদা দুটি জেলা বাছুন';
      renderIntercitySafety($('intercity-safety'),a,b,null);
      return;
    }
    const options=intercityOptions(a,b,names);
    $('pair-note').textContent=options.some(t=>t.generic)?'দূরত্বভিত্তিক আনুমানিক বাজেট · সরাসরি সেবা যাচাই করা হয়নি।':'নমুনা পরিকল্পনা · ভাড়া ও সময় আনুমানিক। টিকিটের আগে যাচাই করুন।';
    compare(box,options,trip=>{
      describe(panel,trip);
      plot($('area-plan'),trip);
      renderIntercitySafety($('intercity-safety'),a,b,trip);
    },'road');
  }
  for(const id of ['sample-map','area-plan']){
    const el=$(id);
    new ResizeObserver(()=>el.fitRoute?.()).observe(el);
  }
  return {syncCity,renderPair};
}
