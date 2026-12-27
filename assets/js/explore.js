import { setupTrips } from './trips.js';
import {setupMetroBoard} from './metro.js';
import {setupTravel} from './compare.js';
import {renderMetroSafety} from './safety.js';
import {cities} from '../../data/cities/local.js';
import {distance} from './router.js';
import {navigation,services,setMapExpanded} from './navigation.js';
import {toBengaliDigits as bn} from './data-engine.js';
import {
  readRaw,
  writeRaw,
  getLastMetroTrip,
  setLastMetroTrip,
  getLastIntercityTrip,
  setLastIntercityTrip
} from './storage.js';
import {track,tracking,stopGPS,nearby,nearbyText,formatDistance} from './gps.js';
import {stations,route,coverage} from './journey.js';

const $ = id => document.getElementById(id);

function monitorMaps() {
  const status=$('map-status'), retry=$('map-retry');
  let pending, port;
  function unavailable(){
    status.textContent='অফলাইন মানচিত্র নিশ্চিত করা যায়নি।';
    retry.hidden=false;
    retry.disabled=false;
  }
  function check(repair=false){
    clearTimeout(pending);
    port?.close();
    const worker=navigator.serviceWorker?.controller;
    if(!worker){
      if(repair)navigator.serviceWorker.register('./sw.js',{scope:'./'}).then(r=>r.update()).catch(unavailable);
      pending=setTimeout(unavailable,12000);
      return;
    }
    retry.disabled=true;
    if(repair)status.textContent='মানচিত্র সংরক্ষণ হচ্ছে…';
    const channel=new MessageChannel();
    port=channel.port1;
    pending=setTimeout(()=>{channel.port1.close();unavailable();},15000);
    channel.port1.onmessage=({data:[districts,streets]})=>{
      clearTimeout(pending);
      channel.port1.close();
      retry.hidden=districts&&streets;
      retry.disabled=false;
      status.textContent=retry.hidden?'✓ অফলাইনে প্রস্তুত · ঢাকা ও ৬৪ জেলার মানচিত্র':
        'অফলাইনে নেই · '+[!districts&&'জেলা',!streets&&'ঢাকার রাস্তা'].filter(Boolean).join(', ');
      if(districts||streets)window.dispatchEvent(new Event('maps-ready'));
    };
    worker.postMessage({type:'map-status',retry:repair},[channel.port2]);
  }
  if(!navigator.serviceWorker){
    status.textContent='এই ব্রাউজারে অফলাইন মানচিত্র সংরক্ষণ সম্ভব নয়।';
    return;
  }
  retry.onclick=()=>check(true);
  navigator.serviceWorker.addEventListener('controllerchange',()=>check());
  window.addEventListener('online',()=>check(true));
  window.addEventListener('offline',()=>check());
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check();});
  check();
}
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
  const parseId=v=>v===''?null:Number(v);
  const pair=()=>[parseId(from.value),parseId(to.value)];
  const board=setupMetroBoard(pair,select);
  let previousPair=[null,null];
  const index=()=>saved.findIndex(item=>item.join()===pair().join());
  for(const field of [from,to]) field.add(new Option('— স্টেশন বাছুন —',''));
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
    for(const field of [from,to])for(const s of stations) field.options[s.id+1].textContent=s.bn+(document.body.classList.contains('show-en')?' · '+s.en:'');
  }
  stationNames();
  $('btn-toggle-lang').addEventListener('click',stationNames);
  $('references').prepend('স্থানাঙ্ক আনুমানিক · Wikipedia / © OpenStreetMap contributors (ODbL) ');
  function select(a,b,persist=true) {
    const norm=v=>Number.isInteger(v)&&stations[v]?v:null;
    a=norm(a);
    b=norm(b);
    if(a!==null&&b!==null&&a===b) {
      if(previousPair[0]!==previousPair[1]) [a,b]=[previousPair[1],previousPair[0]];
      else b=null;
    }
    from.value=a===null?'':String(a);
    to.value=b===null?'':String(b);
    if(persist)setLastMetroTrip(a,b);
    draw();
  }
  function draw() {
    const [a,b]=pair();
    previousPair=[a,b];
    const path=route(a,b);
    nav.update(path);
    board.render();
    if(!$('metro').hidden && location.hash.startsWith('#view=metro')){
      const hp=new URLSearchParams({view:'metro'});
      if(a!==null)hp.set('from',a);
      if(b!==null)hp.set('to',b);
      history.replaceState(null,'','#'+hp.toString());
    }
    $('save-trip').disabled=!path.length;
    $('save-trip').setAttribute('aria-pressed',String(index()>=0));
    $('save-trip').querySelector('span').textContent=index()<0?'সংরক্ষণ':'সংরক্ষিত';
    $('trip-summary').textContent=path.length ?
      bn(path.length-1)+' স্টপ · '+(path[0].id<path.at(-1).id?'মতিঝিল':'উত্তরা উত্তর')+' অভিমুখে' :
      (a===null||b===null?'শুরু ও গন্তব্য স্টেশন বেছে নিন।':'আলাদা দুটি স্টেশন বেছে নিন।');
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
  from.onchange=to.onchange=()=>select(...pair());
  $('swap').onclick=()=>select(...pair().reverse());
  $('save-trip').onclick=()=>{
    if(index()>=0) saved.splice(index(),1);
    else saved.push(pair());
    writeRaw(key,JSON.stringify(saved));
    draw(true);
    window.dispatchEvent(new Event('jonojatra-saved-changed'));
  };
  const nearbyButton=$('nearby'),result=$('near-result');
  nearbyButton.onclick=()=>{
    if(tracking(nearbyButton))return stopGPS();
    const note=document.createElement('span');
    const buttons=new Map();
    nearbyButton.textContent='GPS বন্ধ করুন';
    track(nearbyButton,point=>{
      const matches=nearby(point,stations,3);
      nav.locate(point,matches.map(m=>m.stop));
      note.textContent=nearbyText(point,matches);
      const rows=matches.map(({stop,km})=>{
        if(!buttons.has(stop.id))buttons.set(stop.id,button('',()=>{
          stopGPS();
          select(stop.id,pair()[1]);
        }));
        const b=buttons.get(stop.id);
        b.textContent=stop.bn+' · '+formatDistance(km);
        return b;
      });
      if(result.children.length!==rows.length+1||rows.some((b,i)=>result.children[i+1]!==b)){
        result.replaceChildren(note,...rows);
      }
    },text=>{
      nav.locate(null);
      note.textContent=text;
      result.replaceChildren(note);
    },()=>{
      nav.locate(null);
      nearbyButton.textContent='কাছের স্টেশন · GPS';
      result.replaceChildren();
    });
  };
  const [savedFrom,savedTo]=getLastMetroTrip();
  select(savedFrom,savedTo,false);
  renderMetroSafety($('metro-safety'));
  return {select,city:nav.city,board};
}

function intercity(locations,records,open,choose,travel) {
  const start=$('start-district'), end=$('end-district');
  const key='jonojatra.district-trips.1';
  const districts=new Map(locations.districts.map(d=>[d.id,d]));
  const name=id=>districts.get(id).nameBn;
  for(const field of [start,end]) field.add(new Option('— জেলা বাছুন —',''));
  for(const d of locations.districts) {
    for(const field of [start,end]) field.add(new Option(d.nameBn,d.id));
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
  function select(a,b,persist=true) {
    start.value=districts.has(a)?a:'';
    end.value=districts.has(b)?b:'';
    if(persist)setLastIntercityTrip(start.value,end.value);
    draw();
  }
  function shortcuts(a,b){
    const box=$('district-quick');
    box.replaceChildren();
    if(a||b){
      const reset=button('নতুন যাত্রা',()=>{
        select('','');
        $('find-from').focus();
      });
      reset.type='button';
      box.append(reset);
      if(a&&b&&a!==b)return;
    }
    const title=document.createElement('span');
    title.textContent=a?'গন্তব্য বাছুন':b?'শুরুর জেলা বাছুন':'দ্রুত বাছুন';
    box.prepend(title);
    const pairs=a||b?['dhaka','chattogram','rajshahi','sylhet','coxs-bazar'].filter(id=>id!==(a||b))
      .map(id=>[a||id,b||id]):[...saved.slice(-2).reverse(),['rajshahi','chattogram'],['dhaka','coxs-bazar'],['rajshahi','dhaka']];
    const seen=new Set();
    for(const [x,y] of pairs){
      if(seen.has(x+'/'+y))continue;
      seen.add(x+'/'+y);
      const choice=button(a?name(y):b?name(x):name(x)+' → '+name(y),()=>select(x,y));
      choice.type='button';
      choice.classList.add('pair-shortcut');
      box.append(choice);
    }
  }
  function draw(keepRoute=false) {
    const a=start.value,b=end.value;
    shortcuts(a,b);
    const valid=Boolean(a&&b&&a!==b);
    $('district-directions').hidden=!valid;
    $('pair-info').hidden=$('save-pair').disabled=$('share-pair').disabled=!valid;
    highlightDistricts();
    if(!keepRoute)travel.renderPair();
    $('pair-title').hidden=!a||!b;
    $('pair-title').textContent=a===b?'আলাদা দুটি জেলা বাছুন':valid?name(a)+' → '+name(b):'';
    $('save-pair').textContent=index()<0?'☆ যাত্রা সংরক্ষণ':'★ সংরক্ষিত (সরান)';
    $('pair-areas').replaceChildren(...[a,b].filter(Boolean).map(id=>button(name(id)+' →',()=>{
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
    const a=start.value,b=end.value;
    plan.querySelector('h2').textContent=local||!a||!b?'বাংলাদেশ':name(a)+' → '+name(b);
    plan.querySelectorAll('path[data-id]').forEach(p=>{
      p.classList.toggle('depart',!local && Boolean(a) && p.dataset.id===a);
      p.classList.toggle('arrive',!local && Boolean(b) && p.dataset.id===b);
    });
  }
  const copyMap=()=>{
    const svg=$('area-plan').querySelector('svg');
    const route=svg.querySelector('.route-drawing');
    svg.replaceChildren();
    for(const path of $('map').querySelectorAll('path')) {
      const item=path.cloneNode(true);
      item.removeAttribute('class');
      item.removeAttribute('tabindex');
      item.removeAttribute('role');
      item.onclick=()=>{
        if($('local').hidden) {
          if(!start.value) select(item.dataset.id,end.value);
          else select(start.value,item.dataset.id);
        } else {
          open('explore');
          choose(item.dataset.id);
        }
      };
      svg.append(item);
    }
    if(route)svg.append(route);
    highlightDistricts();
  };
  $('area-plan').addEventListener('map-ready',copyMap);
  $('area-plan').addEventListener('refresh-map',highlightDistricts);
  start.onchange=end.onchange=()=>{setLastIntercityTrip(start.value,end.value);draw();};
  $('swap-district').onclick=()=>select(end.value,start.value);
  $('save-pair').onclick=()=>{
    if(index()>=0) saved.splice(index(),1);
    else saved.push([start.value,end.value]);
    writeRaw(key,JSON.stringify(saved));
    draw(true);
    window.dispatchEvent(new Event('jonojatra-saved-changed'));
  };
  window.addEventListener('jonojatra-plan-district',e=>{
    const targetId=e.detail;
    if(!targetId||!districts.has(targetId))return;
    const fromId=start.value&&start.value!==targetId?start.value:'';
    select(fromId,targetId);
    open('intercity');
  });
  $('share-pair').onclick=async()=>{
    const a=start.value,b=end.value;
    if(!a||!b||a===b)return;
    const mapsLink=$('district-directions').href;
    const trip=$('area-plan').safetyTrip;
    const text=[name(a)+' → '+name(b),trip?.name,$('inter-panel').querySelector('strong')?.textContent,
      ...((trip?.legs||[]).map(l=>l.name+' · '+l.board+' → '+l.drop)),
      trip?.legs.some(l=>l.mode==='bus')?'সড়কপথ · '+mapsLink:null].filter(Boolean).join('\n');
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
  const [savedFrom,savedTo]=getLastIntercityTrip();
  select(savedFrom,savedTo,false);
}

async function makeMap(locations,records,choose) {
  const svg=$('map');
  const paths=await (await fetch('./data/district-map.json')).json();
  if(!locations.districts.every(d=>typeof paths[d.id]==='string'&&paths[d.id].startsWith('M')))throw Error('Missing district');
  svg.replaceChildren();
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
    const path=node('path',{d:paths[d.id],class:status,'data-id':d.id,'fill-rule':'evenodd',
      role:'button',tabindex:0,'aria-label':d.nameBn+' · '+d.nameEn},shapes);
    path.onkeydown=e=>{
      if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(d.id);}
    };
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
  const pointers=new Map();
  let pinch=null;
  svg.onpointerdown=e=>{
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    try{svg.setPointerCapture(e.pointerId);}catch{}
    if(pointers.size===2){
      drag=null;
      const [a,b]=[...pointers.values()];
      pinch={dist:Math.max(10,Math.hypot(a.x-b.x,a.y-b.y)),box:[...box]};
    } else if(pointers.size===1){
      drag={x:e.clientX,y:e.clientY,box,id:e.target.dataset.id,scale:svg.getScreenCTM().a};
    }
  };
  svg.onpointermove=e=>{
    if(!pointers.has(e.pointerId))return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===2&&pinch){
      const [a,b]=[...pointers.values()];
      const dist=Math.max(10,Math.hypot(a.x-b.x,a.y-b.y));
      const [x,y,w,h]=pinch.box;
      const scale=Math.max(450,Math.min(full[2],w*(pinch.dist/dist)))/w;
      show(scale*w>=full[2]-1?full:[x+w*(1-scale)/2,y+h*(1-scale)/2,w*scale,h*scale]);
      return;
    }
    if(!drag) return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.hypot(dx,dy)<6) return;
    drag.moved=true;
    const [x,y,w,h]=drag.box;
    if(w<full[2]) show([Math.min(5200-w/2,Math.max(-w/2,x-dx/drag.scale)),
      Math.min(6300-h/2,Math.max(-h/2,y-dy/drag.scale)),w,h]);
  };
  svg.onpointercancel=e=>{pointers.delete(e.pointerId);pinch=null;drag=null;};
  svg.onpointerup=e=>{
    pointers.delete(e.pointerId);
    if(pointers.size<2)pinch=null;
    if(!drag) return;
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
    for(const [id,path] of borders) {
      path.classList.toggle('selected',selected.some(d=>d.id===id));
      path.setAttribute('aria-pressed',String(id===district));
    }
    const dhaka=selected.some(d=>d.id==='dhaka');
    $('show-network').hidden=selected.length>0&&!dhaka;
    if($('show-future-network'))$('show-future-network').hidden=selected.length>0&&!dhaka;
    $('map-coverage').textContent=district==='dhaka'
      ?'ঢাকা ও আশপাশ (গাজীপুর, সাভার, নারায়ণগঞ্জ) · ৪৭টি বাস সার্ভিস ও এমআরটি লাইন ৬ · ১৯৯টি পয়েন্ট'
      :selected.length&&!dhaka?'এই এলাকায় স্থানীয় রুটের মানচিত্র এখনও নেই।'
      :'৬৪ জেলার সীমানা · বাস ও মেট্রোর বিস্তারিত রুট ঢাকা, গাজীপুর ও নারায়ণগঞ্জ জুড়ে।';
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
    if(view!==next&&$('toast'))$('toast').hidden=true;
    setMapExpanded(false);
    $('sidebar').scrollTop=0;
    view=next;
    state.filters=next==='explore'?{...defaults,...filters}:{...defaults,onlySaved:next==='saved'};
    refresh();
    window.scrollTo(0,0);
  }
  services(dataset.records, locations, (fromId, toId) => {
    const startSel = $('start-district'), endSel = $('end-district');
    if (startSel && endSel) {
      startSel.value = fromId;
      endSel.value = toId;
      open('intercity');
      startSel.dispatchEvent(new Event('change'));
    }
  });
  const citySelect=$('city-select');
  const setCity=(id,persist=true)=>{
    citySelect.value=id;
    if(!citySelect.value)citySelect.value='dhaka';
    if(persist)writeRaw('jonojatra.city',citySelect.value);
  };
  const travel=setupTravel(locations,(cityId)=>{
    setCity(cityId,true);
    open('local');
    travel.syncCity(true);
  });
  setCity(readRaw('jonojatra.city','dhaka'),false);
  citySelect.onchange=()=>{setCity(citySelect.value,true);open('local');};
  const detectCityBtn=$('detect-city');
  if(detectCityBtn){
    detectCityBtn.onclick=()=>{
      if(tracking(detectCityBtn))return stopGPS();
      const flash=msg=>{const t=$('toast');if(!t)return;t.hidden=false;t.textContent=msg;setTimeout(()=>t.hidden=true,4000);};
      track(detectCityBtn,point=>{
        let best=null;
        for(const [id,c] of Object.entries(cities)){
          if(!c.center)continue;
          const km=distance(point,c.center);
          if(!best||km<best.km)best={id,name:c.name,km};
        }
        if(!best)return;
        if(best.km<=45){
          setCity(best.id,true);
          open('local');
          flash('নিকটতম বিভাগীয় শহর: '+best.name+' (প্রায় '+formatDistance(best.km)+')');
        } else {
          flash('সবচেয়ে কাছের বিভাগীয় শহর '+best.name+' ('+formatDistance(best.km)+' দূরে) — তালিকা থেকে বাছুন।');
        }
      },text=>flash(text),()=>{},true);
    };
  }
  function openDhaka(next){
    setCity('dhaka');
    open(next);
  }
  const {select:trip,city,board}=planner(open);
  const trips=setupTrips(city,openDhaka);
  $('show-network').disabled=true;
  $('show-network').onclick=()=>{openDhaka('local');city.showNetwork('all');};
  if($('show-future-network'))$('show-future-network').onclick=()=>{openDhaka('metro');city.showNetwork('future-all');};
  $('local-type').onclick=()=>open('local');
  intercity(locations,dataset.records,open,choose,travel);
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
        const curTo=$('destination').value===''?null:+$('destination').value;
        trip(s.id,curTo!==s.id?curTo:null);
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
    if(view==='metro'&&citySelect.value!=='dhaka')setCity('dhaka');
    const dhaka=citySelect.value==='dhaka',sample=view==='local'&&!dhaka;
    $('sample-local').hidden=$('sample-map').hidden=!sample;
    if(sample)travel.syncCity();
    $('city-label').hidden=view==='intercity';
    if($('detect-city'))$('detect-city').hidden=view==='intercity';
    $('rail-type').hidden=!dhaka||view==='intercity';
    $('sidebar').querySelector('h1').textContent=view==='intercity'?'আন্তঃজেলা যাত্রা':view==='metro'?'ঢাকা মেট্রো':'শহরের ভেতর';
    $('map-state').hidden=sample||view==='intercity';
    if(explore)$('area-map-state').append($('map-state'));
    else $('sample-local').before($('map-state'));
    $('explore').hidden=!explore;
    if(!$('metro').hidden&&view!=='metro'){
      stopGPS();
      if(!$('guidance').hidden)$('end').click();
      $('near-result').replaceChildren();
    }
    const metroChanged=$('metro').hidden===(view==='metro');
    $('metro').hidden=view!=='metro';
    if(metroChanged)board.visible();
    $('city').hidden=sample||!['local','metro'].includes(view);
    $('area-plan').hidden=view!=='intercity';
    $('bookmarks').hidden=view!=='saved';
    const planning=['metro','intercity','local'].includes(view);
    $('travel-head').hidden=!planning;
    document.body.dataset.page=view;
    const titles={
      local:'যাত্রা পরিকল্পনা (বাস + মেট্রো) — জনযাত্রা',
      metro:'ঢাকা মেট্রোরেল যাত্রা — জনযাত্রা',
      intercity:'আন্তঃজেলা যাত্রা — জনযাত্রা',
      explore:'এলাকা ও ৬৪ জেলার তথ্য — জনযাত্রা',
      services:'টিকিট ও যাত্রীসেবা — জনযাত্রা',
      saved:'সংরক্ষিত যাত্রা ও তথ্য — জনযাত্রা'
    };
    document.title=titles[view]||'JonoJatra - জনযাত্রা — বাংলাদেশ গণপরিবহন তথ্য';
    $('services').hidden=view!=='services';
    $('workspace').hidden=!planning;
    $('local').hidden=view!=='local'||!dhaka;
    trips.visible(view==='local'&&dhaka);
    if(!$('area-plan').hidden) $('area-plan').dispatchEvent(new Event('refresh-map'));
    $('local-type').setAttribute('aria-pressed',String(view==='local'||view==='metro'));
    $('intercity').hidden=view!=='intercity';
    $('rail-type').setAttribute('aria-pressed',String(view==='metro'));
    $('district-type').setAttribute('aria-pressed',String(view==='intercity'));
    $('layout').hidden=planning||view==='services';
    document.querySelector('.tabs-bar').hidden=!explore;
    nav.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===(planning?'local':view))));
    $('atlas').hidden=$('sheet').hidden=!showMap;
    $('layout').classList.toggle('split',showMap);
    $('map-toggle').textContent=!map?'মানচিত্র অনুপলব্ধ':showMap?'তালিকা দেখুন':'মানচিত্র দেখুন';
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
    if(view==='metro'){
      if($('origin').value!=='') params.set('from',$('origin').value);
      if($('destination').value!=='') params.set('to',$('destination').value);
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
    if(view==='metro' && p.get('from') && p.get('to') && route(+p.get('from'),+p.get('to')).length)trip(+p.get('from'),+p.get('to'));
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
  let loading=false;
  async function loadDistricts(){
    if(map||loading)return;
    loading=true;
    try {
      map=await makeMap(locations,dataset.records,choose);
      $('area-plan').dispatchEvent(new Event('map-ready'));
      $('map-toggle').disabled=false;
      sync();
    }catch{
      $('map-toggle').textContent='মানচিত্র পাওয়া যায়নি';
      $('atlas').hidden=true;
    }finally{loading=false;}
  }
  window.addEventListener('maps-ready',loadDistricts);
  loadDistricts();
  monitorMaps();
  return {sync,restore,clearFilters};
}
