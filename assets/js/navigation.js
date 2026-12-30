import {track,tracking,stopGPS,nearby,precision,canConfirm,formatDistance} from './gps.js';
import {stations,route} from './journey.js';
import {toBengaliDigits as bn} from './data-engine.js';
import {metroEstimate} from './router.js';
import {supportsSpeechOutput,speakBengali,stopSpeaking,normalizeQuery} from './ux-helpers.js';
import {drawCanvasRoadTiles,streetEdge,expandRoadPoints,fetchLiveRoadRoute} from './map-tiles.js';
import {roads,trains,classes as railClasses} from '../../data/intercity/routes.js';
import {hubs as districtHubs} from '../../data/intercity/hubs.js';
import {FUTURE_RAIL_LINES,FUTURE_STATUS_META,MONORAIL_MASTERPLAN_SUMMARY,FUTURE_INTERCHANGES,getFutureInterchangeLines} from '../../data/future-rail.js';

const $=id=>document.getElementById(id);
const icons={
  route:'M5 18h10a4 4 0 0 0 0-8H9a3 3 0 0 1 0-6h7M16 1l3 3-3 3M7 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
  pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  train:'M5 6q0-3 3-3h8q3 0 3 3v9q0 3-3 3H8q-3 0-3-3ZM5 11h14M8 14h.4m7.2 0h.4M8 18l-3 4m11-4 3 4M12 4v7',
  bus:'M3 18V6q0-3 3-3h12q3 0 3 3v12ZM3 12h18M6 15h1m10 0h1M6 18v3m12-3v3M3 6h18',
  map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16',
  ticket:'M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4zM15 6v2m0 3v2m0 3v2',
  bookmark:'M5 3h14v18l-7-5-7 5z',
  swap:'M7 20V4L3 8m4-4 4 4m6-4v16l4-4m-4 4-4-4',
  locate:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v5m0 12v5M1 12h5m12 0h5M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  share:'M8 10l8-5M8 14l8 5M8 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  nav:'M3 10l18-7-7 18-3-8z',
  layers:'M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
  fit:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  mic:'M12 2a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3ZM19 11a7 7 0 0 1-14 0M12 18v4M8 22h8',
  home:'M3 11l9-8 9 8M5 10v10h14V10M9 20v-6h6v6',
  work:'M3 8h18v12H3ZM8 8V5q0-1 1-1h6q1 0 1 1v3M3 13h18',
  card:'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM4 15l4-4 3 3 4-4 5 5',
  volume:'M11 5L6 9H2v6h4l5 4ZM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13',
  phone:'M22 16.9v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 3.1 5.2 2 2 0 0 1 5.1 3h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.8a2 2 0 0 1-.5 2.1L9 10.9a16 16 0 0 0 4.1 4.1l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z',
  expand:'M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7'
};
const svg=id=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[id]+'"/></svg>';
const SVG_NS='http://www.w3.org/2000/svg';
function svgEl(id){
  const el=document.createElementNS(SVG_NS,'svg');
  el.setAttribute('viewBox','0 0 24 24');
  el.setAttribute('aria-hidden','true');
  const path=document.createElementNS(SVG_NS,'path');
  path.setAttribute('d',Object.hasOwn(icons,id)?icons[id]:'');
  el.append(path);
  return el;
}
let timer;
function notify(text) {
  clearTimeout(timer);
  $('toast').hidden=false;
  $('toast').textContent=text;
  timer=setTimeout(()=>$('toast').hidden=true,3800);
}

const project=({lat,lon})=>[(4096*(lon+180)/360-3074)*1024,
  (2048*(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)-1767)*1024];
const coords=stations.map((s,i)=>{
  const adjacent=stations[i+1]||stations[i-1];
  const edge=streetEdge('dhaka',s,adjacent,'metro');
  if(!edge)return project(s);
  const [lat,lon]=edge[0];
  return project({lat,lon});
});
function walking(s) {
  return 'https://www.google.com/maps/dir/?api=1&travelmode=walking&destination='+s.lat+','+s.lon;
}
function cityMap(select) {
  const canvas=$('streets'),ctx=canvas.getContext('2d'),pins=$('pins');
  let w,h,cx,cy,scale,base,geometry,roadEdges=null,drag,path=stations,active,extras=false,user;
  let multi=null, pick=null, nearbyPoints=null, rafDraw=0;
  const scheduleDraw=()=>{
    if(rafDraw)return;
    rafDraw=requestAnimationFrame(()=>{rafDraw=0;draw();});
  };
  function stopKey(s){
    return s?.key ?? (s?.id!==undefined?'m'+s.id:null);
  }
  function getRoadEdge(a,b,mode){
    const path=streetEdge('dhaka',a,b,mode);
    if(path||mode==='walk'||mode==='metro')return path;
    if(!roadEdges)return null;
    const ka=stopKey(a),kb=stopKey(b);
    if(!ka||!kb)return null;
    const direct=roadEdges[ka+'|'+kb];
    if(direct)return direct;
    const rev=roadEdges[kb+'|'+ka];
    return rev?[...rev].reverse():null;
  }
  function roadPointsFor(stops,leg){
    if(leg?.roadPoints?.length>=2)return leg.roadPoints;
    const mode=leg?.mode;
    const edge=(a,b)=>getRoadEdge(a,b,mode);
    const expanded=expandRoadPoints(stops,edge);
    if(leg&&mode!=='metro'&&mode!=='walk'&&stops.length===2&&!edge(...stops)&&!leg._fetchingRoad){
      leg._fetchingRoad=true;
      const profile='driving';
      fetchLiveRoadRoute(stops[0],stops[1],profile).then(pts=>{
        if(pts){leg.roadPoints=pts;scheduleDraw();}
      });
    }
    return expanded;
  }
  const marker=$('gps-marker');
  const layer=$('network-layer');
  let services=[], overview=null, servedBy;
  const futureServices=FUTURE_RAIL_LINES.map(line=>({
    key:line.id,
    name:line.nameBn,
    color:line.color,
    isFuture:true,
    kind:line.kind,
    status:line.status,
    stops:line.stops.map(s=>({...s,_futureLine:line,_kind:line.kind,_status:line.status}))
  }));
  const futureBtn=$('btn-future-map');
  const futureBar=$('future-map-bar');
  function syncFutureUi(value,isFuture) {
    if(futureBtn)futureBtn.setAttribute('aria-pressed',String(isFuture));
    if(futureBar){
      futureBar.hidden=!isFuture;
      for(const b of futureBar.querySelectorAll('[data-future-layer]')){
        b.setAttribute('aria-pressed',String(b.dataset.futureLayer===value));
      }
    }
    const legend=$('map-legend');
    if(legend){
      legend.classList.toggle('future',isFuture);
      legend.classList.toggle('overview',!!overview&&!isFuture);
    }
  }
  function showNetwork(value) {
    layer.value=value;
    let lines=[];
    let isFuture=false;
    if(value==='future-all'){lines=futureServices;isFuture=true;}
    else if(value==='future-construction'){lines=futureServices.filter(l=>l.status==='under-construction');isFuture=true;}
    else if(value==='future-planned'){lines=futureServices.filter(l=>l.status==='planned');isFuture=true;}
    else if(value==='future-mrt'){lines=futureServices.filter(l=>l.kind==='mrt');isFuture=true;}
    else if(value==='future-monorail'){lines=futureServices.filter(l=>l.kind==='monorail');isFuture=true;}
    else if(futureServices.some(l=>l.key===value)){lines=futureServices.filter(l=>l.key===value);isFuture=true;}
    else if(value==='all'){lines=services;}
    else if(value){lines=services.filter(l=>l.key===value);}
    const seen=new Set();
    const pts=[];
    for(const l of lines)for(const s of l.stops){
      if(isFuture){
        const existing=pts.find(p=>Math.hypot(p.lat-s.lat,p.lon-s.lon)<0.0022);
        if(existing){
          if(!existing._lines.includes(s._futureLine))existing._lines.push(s._futureLine);
          if(s._kind==='monorail')existing._hasMonorail=true;
          if(s._status==='under-construction')existing._hasConstruction=true;
          continue;
        }
        const hub=FUTURE_INTERCHANGES.find(h=>Math.hypot(h.lat-s.lat,h.lon-s.lon)<0.0028)||null;
        const allConn=getFutureInterchangeLines(s);
        const operationalMrt=stations.some(ms=>Math.hypot(ms.lat-s.lat,ms.lon-s.lon)<0.003);
        pts.push({
          ...s,
          _lines:[s._futureLine],
          _allLines:allConn,
          _hub:hub,
          _hasOperationalMrt:operationalMrt,
          _hasMonorail:s._kind==='monorail',
          _hasConstruction:s._status==='under-construction',
          _isInterchange:Boolean(hub)||allConn.length>1||(operationalMrt&&allConn.length>=1)
        });
        continue;
      }
      const id=s.key ?? s.bn;
      if(!seen.has(id)){seen.add(id);pts.push(s);}
    }
    overview=lines.length?{lines,points:pts,isFuture,key:value}:null;
    $('point-info').hidden=true;
    $('fit').textContent=overview?'পুরো মানচিত্র':'পুরো রুট';
    syncFutureUi(value,isFuture);
    fit();
  }
  layer.onchange=()=>{stopGPS();showNetwork(layer.value);};
  if(futureBtn){
    futureBtn.onclick=()=>{
      stopGPS();
      const next=overview?.isFuture?'':'future-all';
      showNetwork(next);
      if(next)notify('নির্মাণাধীন মেট্রো ও প্রস্তাবিত মনোরেল মানচিত্র (এখনো চালু নয়)');
    };
  }
  if(futureBar){
    for(const b of futureBar.querySelectorAll('[data-future-layer]')){
      b.onclick=()=>{
        stopGPS();
        showNetwork(b.dataset.futureLayer);
      };
    }
  }
  let loadPlaces;
  const places=new Promise(resolve=>loadPlaces=resolve);
  const screen=([x,y])=>[w/2+(x-cx)*scale,h/2+(y-cy)*scale];
  function fit() {
    if(!w||!h)return;
    const pts=nearbyPoints?.length?[user,...nearbyPoints].map(project):
      overview?overview.points.map(project):multi?.points.length?multi.points.map(project):path.map(s=>coords[s.id]);
    if(!nearbyPoints?.length&&!overview&&multi){
      for(const l of multi.legs)pts.push(...roadPointsFor(l.stops,l).map(project));
    }
    const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
    const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
    cx=(left+right)/2; cy=(top+bottom)/2;
    base=scale=Math.max(.01,Math.min(1.4,(w-110)/(right-left||1),(h-(h<420?125:162))/(bottom-top||1)));
    if(h<420)cy+=10/scale;
    draw();
  }
  function info(s) {
    const box=$('point-info');
    box.hidden=false;
    box.replaceChildren();
    const close=document.createElement('button');
    close.type='button';
    close.setAttribute('aria-label','বন্ধ করুন');
    close.textContent='×';
    close.onclick=()=>box.hidden=true;
    box.append(close);

    if(s._futureLine){
      const fl=s._futureLine;
      const meta=FUTURE_STATUS_META[fl.status]||{labelBn:'পরিকল্পনাধীন',tone:'planned'};
      const allLines=s._allLines?.length?s._allLines:getFutureInterchangeLines(s);
      const badgeRow=document.createElement('div');
      badgeRow.className='place-badge-row';
      if(s._isInterchange){
        const intBadge=document.createElement('span');
        intBadge.className='place-badge badge-interchange';
        intBadge.textContent='ইন্টারচেঞ্জ হাব';
        badgeRow.append(intBadge);
      }
      const stBadge=document.createElement('span');
      stBadge.className='place-badge '+(fl.kind==='monorail'?'badge-monorail':fl.status==='under-construction'?'badge-construction':'badge-planned');
      stBadge.textContent=meta.labelBn;
      const authBadge=document.createElement('span');
      authBadge.className='place-badge badge-hub';
      authBadge.textContent=fl.structureBn||fl.authority;
      badgeRow.append(stBadge,authBadge);
      box.append(badgeRow);

      const titleEl=document.createElement('strong');
      titleEl.className='place-title';
      titleEl.textContent=s._hub?.bn||s.bn;
      box.append(titleEl);

      const subEl=document.createElement('small');
      subEl.textContent=[s._hub?.en||s.en,fl.nameBn].filter(Boolean).join(' · ');
      box.append(subEl);

      if(allLines.length>1||s._hasOperationalMrt){
        const chips=document.createElement('div');
        chips.className='place-chips';
        if(s._hasOperationalMrt){
          const op=document.createElement('span');
          op.className='place-chip is-metro';
          op.textContent='চালু: এমআরটি লাইন ৬';
          chips.append(op);
        }
        for(const conn of allLines){
          const btn=document.createElement('button');
          btn.type='button';
          btn.className='place-chip future-line-chip';
          btn.style.borderColor=conn.color;
          btn.textContent=conn.nameBn.split('·')[0].trim();
          btn.onclick=()=>{showNetwork(conn.id);};
          chips.append(btn);
        }
        box.append(chips);
      }

      const noteEl=document.createElement('p');
      noteEl.className='place-fare-note';
      noteEl.textContent=(s._hub?.noteBn?s._hub.noteBn+' ':'')+fl.lengthBn+' · '+fl.targetBn+'। এই ভবিষ্যৎ স্টেশনটি এখনো চালু হয়নি — কেবল নির্মাণাধীন/পরিকল্পিত নেটওয়ার্ক মানচিত্র।';
      box.append(noteEl);

      const row=document.createElement('div');
      row.className='place-actions';
      if(fl.sourceUrl){
        const src=document.createElement('a');
        src.textContent='অফিসিয়াল পোর্টাল ↗';src.href=fl.sourceUrl;src.target='_blank';src.rel='noopener';
        row.append(src);
      }
      if(Number.isFinite(s.lat)&&Number.isFinite(s.lon)){
        const a=document.createElement('a');
        a.textContent='এলাকা দেখুন ↗';a.href=walking(s);a.target='_blank';a.rel='noopener';
        row.append(a);
      }
      box.append(row);
      return;
    }

    const key=s.key ?? (s.id!==undefined?'m'+s.id:null);
    const lines=key&&servedBy?.get(key)?[...servedBy.get(key)]:[];
    const hasMetro=s.id!==undefined || key?.startsWith('m') || lines.includes('এমআরটি লাইন ৬');
    const busLines=lines.filter(l=>l!=='এমআরটি লাইন ৬');

    const badgeRow=document.createElement('div');
    badgeRow.className='place-badge-row';
    const kind=document.createElement('span');
    kind.className='place-badge '+(hasMetro?'badge-metro':busLines.length?'badge-bus':'badge-hub');
    kind.textContent=hasMetro?'মেট্রো স্টেশন':busLines.length?'বাস স্টপেজ ('+bn(busLines.length)+'টি সার্ভিস)':s.en==='Map point'?'মানচিত্রের অবস্থান':'রেল / নদীবন্দর';
    badgeRow.append(kind);
    if(multi&&multi.points.length>1){
      if(s===multi.points[0]){
        const r=document.createElement('span');r.className='place-badge badge-metro';r.textContent='শুরুর স্টপ';badgeRow.append(r);
      }else if(s===multi.points.at(-1)){
        const r=document.createElement('span');r.className='place-badge badge-hub';r.textContent='গন্তব্য';badgeRow.append(r);
      }
    }
    box.append(badgeRow);

    const titleEl=document.createElement('strong');
    titleEl.className='place-title';
    titleEl.textContent=s.bn;
    box.append(titleEl);

    const subEl=document.createElement('small');
    subEl.textContent=[s.en,...lines].filter(Boolean).join(' · ');
    box.append(subEl);

    if(hasMetro||busLines.length){
      const chips=document.createElement('div');
      chips.className='place-chips';
      if(hasMetro){
        const mc=document.createElement('span');
        mc.className='place-chip is-metro';
        mc.textContent='এমআরটি লাইন ৬ · ৳২০–৳১০০';
        chips.append(mc);
      }
      for(const bName of busLines.slice(0,7)){
        const bc=document.createElement('span');
        bc.className='place-chip is-bus';
        bc.textContent=bName;
        chips.append(bc);
      }
      if(busLines.length>7){
        const more=document.createElement('span');
        more.className='place-chip';
        more.textContent='+'+bn(busLines.length-7)+'টি বাস';
        chips.append(more);
      }
      box.append(chips);
      const fareHint=document.createElement('p');
      fareHint.className='place-fare-note';
      fareHint.textContent=hasMetro&&busLines.length
        ?'বাস ভাড়া: সর্বনিম্ন ৳১০ (৳২.৭০/কিমি) · মেট্রো পাস কার্ডে ১০% ছাড়'
        :hasMetro?'একক টিকিট ৳২০–৳১০০ · MRT/Rapid Pass-এ ১০% ছাড়'
        :'সিটি বাস ভাড়া: সর্বনিম্ন ৳১০ · প্রতি কিমি ৳২.৭০ (ছাত্র আইডিতে হাফ ভাড়া যাচাই করুন)';
      box.append(fareHint);
    }

    const row=document.createElement('div');
    row.className='place-actions';
    if(multi || s.id!==undefined) for(const [label,start,cls] of [['এখান থেকে',true,'is-primary'],['এখানে যাব',false,'is-dest']]) {
      const b=document.createElement('button');
      b.type='button';
      b.className=cls;
      b.textContent=label;
      b.onclick=()=>{
        if(multi)multi.choose(s,start);
        else {
          const curFrom=$('origin').value===''?null:+$('origin').value;
          const curTo=$('destination').value===''?null:+$('destination').value;
          select(start?s.id:curFrom,start?curTo:s.id);
        }
        box.hidden=true;
      };
      row.append(b);
    }
    if(Number.isFinite(s.lat)&&Number.isFinite(s.lon)){
      const a=document.createElement('a');
      a.textContent='হাঁটার পথ ↗';a.href=walking(s);a.target='_blank';a.rel='noopener';row.append(a);
    }
    box.append(row);
  }
  function pin(pt,s,cls,label) {
    const [x,y]=screen(pt);
    if(x<0||x>w||y<0||y>h)return;
    const el=document.createElement('button');
    el.className='map-pin '+cls;
    el.style.left=x+'px';el.style.top=y+'px';
    el.title=s.bn+' · '+s.en;
    el.setAttribute('aria-label',el.title);
    if(label) {
      const caption=document.createElement('span');
      caption.textContent=s.bn;
      el.append(caption);
      if(x>w/2)el.classList.add('left');
      if(!overview && multi && multi.points.length>1){
        const other=multi.legs.flatMap(l=>[l.stops[0],l.stops.at(-1)]).filter(p=>p!==s).map(p=>screen(project(p)))
          .filter(([a,b])=>Math.abs(b-y)<30 && Math.abs(a-x)<120)
          .sort(([a],[b])=>Math.abs(a-x)-Math.abs(b-x))[0];
        if(other && x>110 && x<w-110)el.classList.toggle('left',other[0]>x);
      }
    }
    el.onclick=()=>pick?pick(s):info(s);
    if(h<420 && !cls.includes('terminal') && !cls.includes('active'))el.classList.add('compact');
    pins.append(el);
  }
  function draw() {
    if(!w||!scale||!h)return;
    const ratio=canvas.width/w;
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.fillStyle='#edf0ed';ctx.fillRect(0,0,w,h);
    ctx.lineJoin=ctx.lineCap='round';
    const styles=[
      ['built','#e5e7e6'],['park','#c9e7cd'],['landcover','#d2e9ce'],['water','#a8d8ed'],
      ['waterway','#a8d8ed',2],['runway','#d2d9df',7],['minor','#fff',1.25],
      ['road','#d6dcd9',3],['main','#d7dbd7',5],['road','#fff',2],['main','#fffdf5',3.8],['rail','#b6c1c7',1]
    ];
    for(const tile of geometry?.tiles||[]) {
      const tileScale=tile.coarse?scale*2:scale;
      const [x,y]=screen([tile.a,tile.b]),size=1024*tileScale;
      if(x>w||y>h||x+size<0||y+size<0)continue;
      ctx.save();ctx.translate(x,y);ctx.scale(tileScale,tileScale);
      ctx.fillStyle="#edf0ed";ctx.fillRect(0,0,1024,1024);
      ctx.beginPath();ctx.rect(0,0,1024,1024);ctx.clip();
      for(const [k,color,width] of styles) {
        if(!tile.paths[k])continue;
        if(width) {
          ctx.strokeStyle=color;ctx.lineWidth=width*Math.max(1,Math.sqrt(tileScale))/tileScale;
          ctx.stroke(tile.paths[k]);
        } else {ctx.fillStyle=color;ctx.fill(tile.paths[k]);}
      }
      ctx.restore();
    }
    drawCanvasRoadTiles(ctx,{w,h,cx,cy,scale,onLoad:scheduleDraw});
    const occupied=overview?overview.points.map(s=>screen(project(s))):multi?multi.points.map(s=>screen(project(s))):path.map(s=>screen(coords[s.id]));
    if(navigator.onLine===false){
      ctx.textAlign='center';ctx.font='500 12px Transit, sans-serif';
      for(const [x,y,name] of geometry?.places||[]) {
        const [a,b]=screen([x,y]);
        if(a<22||b<26||a>w-22||b>h-14||occupied.some(([i,j])=>Math.abs(i-a)<102&&Math.abs(j-b)<50))continue;
        ctx.lineWidth=3;ctx.strokeStyle='#f4f6f3';ctx.strokeText(name,a,b);
        ctx.fillStyle='#697a81';ctx.fillText(name,a,b);occupied.push([a,b]);
      }
    }
    function line(points,color,width,leg=null) {
      const metro=!multi&&!overview||overview?.lines.some(l=>l.key==='metro'&&l.stops===points);
      const pts=(overview?.isFuture&&leg?.mode!=='metro')?points:roadPointsFor(points,leg||(metro?{mode:'metro'}:null));
      ctx.beginPath();
      pts.forEach(s=>ctx.lineTo(...screen(project(s))));
      ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
    }
    if(overview){
      if(overview.isFuture){
        // Always draw operational MRT Line 6 as solid teal context beneath future lines.
        line(stations,'#fff',8.5,{mode:'metro'});
        line(stations,'#007e74',4.5,{mode:'metro'});
        for(const ms of stations){
          const [mx,my]=screen(project(ms));
          if(mx<-10||mx>w+10||my<-10||my>h+10)continue;
          ctx.beginPath();ctx.arc(mx,my,3.5,0,Math.PI*2);
          ctx.fillStyle='#007e74';ctx.fill();
          ctx.lineWidth=1.5;ctx.strokeStyle='#fff';ctx.stroke();
        }
      }
      for(const l of overview.lines){
        if(overview.isFuture){
          const isMono=l.kind==='monorail';
          const isConstr=l.status==='under-construction';
          line(l.stops,'#fff',isConstr||isMono?7.5:6.5);
          ctx.setLineDash(isMono?[4,5]:isConstr?[12,6]:[7,7]);
          line(l.stops,l.color||'#e65100',isConstr||isMono?4.5:3.8);
          ctx.setLineDash([]);
        } else {
          line(l.stops,'#fff',6);
        }
      }
      if(!overview.isFuture){
        for(const l of overview.lines)line(l.stops,l.key==='metro'?'#007e74':'#345ed5',l.key==='metro'?4:3);
      }
    }else{
      line(stations,'#fff',9);line(stations,'#90a4b7',4);
    }
    if(!overview && multi){
      for(const leg of multi.legs){
        if(leg.mode==='walk')ctx.setLineDash([5,6]);
        line(leg.stops,'#fff',10,leg);
        line(leg.stops,({bus:'#345ed5',metro:'#007e74',walk:'#505965'})[leg.mode]||'#9350cb',6,leg);
        ctx.setLineDash([]);
      }
    }else if(!overview){
      line(path,'#fff',10);line(path,'#007e74',6);
      if(active)line(path.slice(0,path.indexOf(active)+1),'#34495f',5);
    }
    pins.replaceChildren();
    if(extras)for(const [x,y,bn,en,type] of geometry?.hubs||[]) {
      if(!['station','ferry_terminal'].includes(type)||/metro|hotel/i.test(en))continue;
      pin([x,y],{bn,en,lon:(x/1024+3074)*360/4096-180,lat:Math.atan(Math.sinh((1-(1767+y/1024)/2048)*Math.PI))*180/Math.PI},type,false);
    }
    if(nearbyPoints){
      for(const s of nearbyPoints)pin(project(s),s,s.id===undefined?'network-bus':'network-rail',true);
    }else if(overview){
      const labels=[];
      const pts=overview.points;
      for(const s of pts) {
        const [x,y]=screen(project(s));
        const label=(overview.lines.length===1||s._isInterchange||scale>.35) && x>0 && y>45 && x<w && y<h-45 &&
          !labels.some(([a,b])=>Math.abs(a-x)<145&&Math.abs(b-y)<33);
        if(label)labels.push([x,y]);
        const pinCls=overview.isFuture
          ? 'network-future '+(s._kind==='monorail'||s._hasMonorail?'is-monorail ':s._status==='under-construction'||s._hasConstruction?'is-construction ':'is-planned ')+(s._isInterchange?'is-interchange':'')
          : (s.id===undefined?'network-bus':'network-rail');
        pin(project(s),s,pinCls.trim(),label);
      }
    }else if(multi){
      if(multi.active) {
        const [x,y]=screen(project(multi.active));
        ctx.beginPath();ctx.arc(x,y,18,0,Math.PI*2);ctx.fillStyle='#237bf944';ctx.fill();
      }
      const pts=multi.points;
      const labels=[];
      const keyPoints=new Set(multi.legs.flatMap(l=>[l.stops[0],l.stops.at(-1)]));
      if(!pts.length)for(const s of stations)pin(project(s),{...s,key:'m'+s.id},'',false);
      for(const s of pts) {
        const end=s===pts[0]||s===pts.at(-1);
        if(!end&&!keyPoints.has(s)&&s!==multi.active)pin(project(s),s,'along',false);
        else {
          const [px,py]=screen(project(s));
          const label=end||s===multi.active||h<420&&multi.legs.length===2||!labels.some(([x,y])=>Math.abs(x-px)<120&&Math.abs(y-py)<32);
          if(label)labels.push([px,py]);
          const finish=pts.length>1&&s===pts.at(-1);
          pin(project(s),s,'terminal '+(finish?'finish ':end?'':'change ')+(s===multi.active?'active':''),label);
        }
      }
    }else{
    const ends=[path[0],path.at(-1)];
    const taken=ends.map(s=>screen(coords[s.id]));
    for(const s of stations) {
      const pt=coords[s.id],[x,y]=screen(pt);
      const endpoint=ends.includes(s);
      const label=endpoint||active===s||(path.includes(s)&&!taken.some(([a,b])=>Math.abs(a-x)<130&&Math.abs(b-y)<44));
      if(label)taken.push([x,y]);
      pin(pt,s,[path.includes(s)?'along':'',endpoint?'terminal':'',s===ends[1]?'finish':'',active===s?'active':''].join(' '),label);
    }
    }
    drawMarker();
  }
  function drawMarker(){
    marker.hidden=!user;
    if(user) {
      const [x,y]=screen(project(user));
      const metresPerUnit=40075016.69*Math.cos(user.lat*Math.PI/180)/(4096*1024);
      const radius=user.accuracy*scale/metresPerUnit;
      marker.style.left=x+'px';
      marker.style.top=y+'px';
      marker.style.width=marker.style.height=2*radius+'px';
    }
  }
  function zoom(by,focalX=w/2,focalY=h/2) {
    if(!scale)return;
    const next=Math.max(Math.min(base,.15),Math.min(28,scale*by));
    if(next===scale)return;
    const wx=cx+(focalX-w/2)/scale;
    const wy=cy+(focalY-h/2)/scale;
    scale=next;
    cx=Math.min(10240,Math.max(-4096,wx-(focalX-w/2)/scale));
    cy=Math.min(5120,Math.max(-1024,wy-(focalY-h/2)/scale));
    draw();
  }
  $('in').onclick=()=>zoom(1.35);
  $('out').onclick=()=>zoom(1/1.35);
  $('fit').onclick=fit;
  $('layer').onclick=()=>{extras=!extras;$('layer').setAttribute('aria-pressed',String(extras));draw();};
  const mapGpsBtn=$('city-map-gps');
  if(mapGpsBtn){
    mapGpsBtn.onclick=()=>{
      if(!$('local').hidden&&$('nearby-stops-btn')){$('nearby-stops-btn').click();return;}
      if(!$('metro').hidden&&$('nearby')){$('nearby').click();return;}
    };
  }
  canvas.addEventListener('wheel',e=>{
    if(e.ctrlKey || e.metaKey || matchMedia('(max-width:850px)').matches)return;
    e.preventDefault();
    zoom(e.deltaY<0?1.18:1/1.18,e.offsetX,e.offsetY);
  },{passive:false});
  const pointers=new Map();
  let pinch=null, lastTap=0;
  canvas.onpointerdown=e=>{
    $('point-info').hidden=true;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    try{canvas.setPointerCapture(e.pointerId);}catch{}
    if(pointers.size===2){
      drag=null;
      const [a,b]=[...pointers.values()];
      const rect=canvas.getBoundingClientRect();
      const midX=(a.x+b.x)/2-rect.left, midY=(a.y+b.y)/2-rect.top;
      pinch={
        dist:Math.max(10,Math.hypot(a.x-b.x,a.y-b.y)),
        scale,
        wx:cx+(midX-w/2)/scale,
        wy:cy+(midY-h/2)/scale
      };
    } else if(pointers.size===1){
      drag=[e.clientX,e.clientY,cx,cy];
    }
  };
  canvas.onpointermove=e=>{
    if(!pointers.has(e.pointerId))return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===2&&pinch){
      const [a,b]=[...pointers.values()];
      const dist=Math.max(10,Math.hypot(a.x-b.x,a.y-b.y));
      const rect=canvas.getBoundingClientRect();
      const midX=(a.x+b.x)/2-rect.left, midY=(a.y+b.y)/2-rect.top;
      scale=Math.max(Math.min(base,.15),Math.min(28,pinch.scale*(dist/pinch.dist)));
      cx=Math.min(10240,Math.max(-4096,pinch.wx-(midX-w/2)/scale));
      cy=Math.min(5120,Math.max(-1024,pinch.wy-(midY-h/2)/scale));
      draw();
      return;
    }
    if(!drag)return;
    cx=Math.min(10240,Math.max(-4096,drag[2]-(e.clientX-drag[0])/scale));
    cy=Math.min(5120,Math.max(-1024,drag[3]-(e.clientY-drag[1])/scale));
    draw();
  };
  const endPointer=e=>{
    const wasSingle=pointers.size===1&&drag;
    pointers.delete(e.pointerId);
    if(pointers.size<2)pinch=null;
    if(pointers.size===1){
      const [rem]=[...pointers.values()];
      drag=[rem.x,rem.y,cx,cy];
      return;
    }
    if(wasSingle&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<6){
      const now=Date.now();
      if(now-lastTap<300){
        lastTap=0;
        zoom(1.6,e.offsetX,e.offsetY);
      } else {
        lastTap=now;
        if(multi){
          const x=cx+(e.offsetX-w/2)/scale,y=cy+(e.offsetY-h/2)/scale;
          const point={lat:Math.atan(Math.sinh((1-(1767+y/1024)/2048)*Math.PI))*180/Math.PI,lon:(x/1024+3074)*360/4096-180,bn:'ম্যাপে নির্বাচিত স্থান',en:'Map point'};
          if(pick)pick(point);else info(point);
        }
      }
    }
    drag=null;
  };
  canvas.onpointercancel=e=>{pointers.delete(e.pointerId);pinch=null;drag=null;};
  canvas.onpointerup=endPointer;
  new ResizeObserver(()=>{
    w=canvas.clientWidth;h=canvas.clientHeight;
    if(!w||!h)return;
    const ratio=Math.min(2,devicePixelRatio);
    canvas.width=w*ratio;canvas.height=h*ratio;
    fit();
    if(active&&!multi){[cx,cy]=coords[active.id];scale=Math.max(base,.65);draw();}
  }).observe(canvas);
  let loading=false;
  function loadStreets(){
    if(!roadEdges){
      fetch('./data/dhaka-routes.json').then(r=>r.ok?r.json():null).then(d=>{if(d){roadEdges=d;scheduleDraw();}}).catch(()=>{});
    }
    if(geometry||loading)return;
    loading=true;
    fetch('./data/dhaka.json').then(r=>r.json()).then(data=>{
      for(const t of data.tiles)for(const k in t.paths)t.paths[k]=new Path2D(t.paths[k]);
      loadPlaces([...data.places,...data.hubs].map(([x,y,bn,en])=>({
        bn,en,lat:Math.atan(Math.sinh((1-(1767+y/1024)/2048)*Math.PI))*180/Math.PI,
        lon:(x/1024+3074)*360/4096-180
      })));
      geometry=data;
      draw();
    }).catch(()=>notify('রাস্তার মানচিত্র লোড হয়নি। স্টেশনগুলো দেখা যাবে।'))
      .finally(()=>loading=false);
  }
  window.addEventListener('maps-ready',loadStreets);
  window.addEventListener('online',scheduleDraw);
  window.addEventListener('offline',scheduleDraw);
  loadStreets();
  const routePill=$('city-route-pill');
  function setRouteSummary(summary) {
    if(!routePill)return;
    if(!summary){routePill.hidden=true;routePill.replaceChildren();return;}
    routePill.hidden=false;
    routePill.innerHTML='<span class="pill-fare"></span><span class="pill-sep">·</span><span class="pill-meta"></span>';
    routePill.querySelector('.pill-fare').textContent=summary.fare;
    routePill.querySelector('.pill-meta').textContent=summary.meta;
  }
  if(routePill){
    routePill.onclick=()=>{
      setMapExpanded(false);
      const target=!$('local').hidden?$('instructions'):$('itinerary');
      target?.scrollIntoView({behavior:'smooth',block:'start'});
    };
  }
  return {
    places,
    setRouteSummary,
    setNetwork(net,lines,stopLines){
      servedBy=stopLines;
      services=lines.map(([name,keys],i)=>({key:'bus-'+i,name,stops:keys.map(k=>net.stops.get(k))}));
      for(const l of services)layer.add(new Option(l.name,l.key));
      services.push({key:'metro',stops:stations.map(s=>net.stops.get('m'+s.id))});
      if(!layer.querySelector('optgroup[data-future]')){
        const grp=document.createElement('optgroup');
        grp.label='নির্মাণাধীন মেট্রো ও মনোরেল';
        grp.dataset.future='1';
        grp.append(
          new Option('সব নির্মাণাধীন মেট্রো ও মনোরেল','future-all'),
          new Option('নির্মাণাধীন MRT (লাইন ১, ৫ উত্তর, ৬ সম্প্রসারণ)','future-construction'),
          new Option('পরিকল্পিত ও অনুমোদিত MRT (লাইন ২, ৪, ৫ দক্ষিণ)','future-planned'),
          new Option('সব ভবিষ্যৎ MRT (লাইন ১–৬)','future-mrt'),
          new Option('প্রস্তাবিত ঢাকা মনোরেল (৩ অগ্রাধিকার রুট)','future-monorail')
        );
        for(const fl of FUTURE_RAIL_LINES)grp.append(new Option(fl.nameBn,fl.id));
        layer.append(grp);
      }
      layer.hidden=false;
      $('show-network').disabled=false;
    },
    showNetwork,
    journey(value){
      multi=value;
      $('city').safetyTrip=value;
      layer.hidden=!services.length;
      user=null;nearbyPoints=null;pick=null;
      showNetwork('');
    },
    picking(fn){pick=fn;},
    focus(s){
      if(!multi)return;
      if(overview)showNetwork('');
      multi.active=s;
      if(s){[cx,cy]=project(s);scale=Math.max(base,.5);draw();}
      else fit();
    },
    route(list){path=list.length?list:stations;active=null;$('point-info').hidden=true;fit();},
    step(s){active=s;if(s){[cx,cy]=coords[s.id];scale=Math.max(base,.65);}else fit();draw();},
    locate(position,points=null){
      if(mapGpsBtn)mapGpsBtn.setAttribute('aria-pressed',String(Boolean(position)));
      const unchanged=points===nearbyPoints || (points && nearbyPoints &&
        points.length===nearbyPoints.length && points.every((s,i)=>s===nearbyPoints[i]));
      const reset=nearbyPoints!==null && !points;
      const first=!nearbyPoints?.length;
      user=position;
      nearbyPoints=points;
      if(reset)return fit();
      if(position&&w&&h&&scale){
        const [x,y]=screen(project(position));
        if(points?.length && (first||x<32||x>w-32||y<50||y>h-60||
          (!unchanged&&points.some(p=>{
            const [a,b]=screen(project(p));
            return a<15||a>w-15||b<35||b>h-40;
          }))))return fit();
        if(!points&&(x<25||x>w-25||y<40||y>h-50)){
          [cx,cy]=project(position);
          return draw();
        }
        if(unchanged)return drawMarker();
      }
      draw();
    }
  };
}

export function setMapExpanded(expanded) {
  const ws=$('workspace');
  if(!ws)return;
  ws.dataset.mapExpanded=expanded?'true':'false';
  const restore=$('map-restore-panel');
  if(restore)restore.hidden=!expanded;
  for(const btn of document.querySelectorAll('[data-expand-map]')){
    btn.setAttribute('aria-pressed',String(expanded));
    btn.setAttribute('aria-label',expanded?'তালিকা দেখুন':'মানচিত্র বড় করুন');
    const lbl=btn.querySelector('span');
    if(lbl)lbl.textContent=expanded?'তালিকা':'বড় ম্যাপ';
  }
  const handle=$('sheet-handle');
  if(handle){
    handle.setAttribute('aria-pressed',String(expanded));
    const lbl=$('sheet-handle-label');
    if(lbl)lbl.textContent=expanded?'তালিকা দেখুন':'বড় ম্যাপ দেখুন';
  }
}

function setupSheetAndExpand() {
  for(const btn of document.querySelectorAll('[data-expand-map]')){
    btn.onclick=()=>{
      const cur=$('workspace')?.dataset.mapExpanded==='true';
      setMapExpanded(!cur);
    };
  }
  const restore=$('map-restore-panel');
  if(restore){
    restore.onclick=()=>{
      setMapExpanded(false);
      if(matchMedia('(max-width:850px)').matches){
        $('sidebar')?.scrollIntoView({behavior:'smooth',block:'start'});
      }
    };
  }
  const handle=$('sheet-handle');
  if(handle){
    let startY=null;
    handle.onclick=()=>{
      const cur=$('workspace')?.dataset.mapExpanded==='true';
      setMapExpanded(!cur);
    };
    handle.addEventListener('pointerdown',e=>{startY=e.clientY;},{passive:true});
    handle.addEventListener('pointerup',e=>{
      if(startY===null)return;
      const dy=e.clientY-startY;
      startY=null;
      if(dy>28)setMapExpanded(true);
    },{passive:true});
  }
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&$('workspace')?.dataset.mapExpanded==='true'&&!document.querySelector('dialog[open]')){
      setMapExpanded(false);
    }
  });
}

export function navigation(select) {
  document.querySelectorAll('[data-icon]').forEach(el=>el.replaceChildren(svgEl(el.dataset.icon)));
  setupSheetAndExpand();
  const map=cityMap(select);
  let path=[],step=-1,autoSpeak=false;
  const speakBtn=$('speak-metro');
  if(speakBtn && supportsSpeechOutput()){
    speakBtn.hidden=false;
    speakBtn.onclick=()=>{
      autoSpeak=!autoSpeak;
      speakBtn.setAttribute('aria-pressed',String(autoSpeak));
      if(autoSpeak && step>=0 && path[step]){
        speakBengali($('current').textContent+'। '+$('next-stop').textContent);
      } else {
        stopSpeaking();
      }
    };
  }
  function guide(i) {
    step=i;
    document.body.classList.toggle('navigating',i>=0);
    $('gps-check').replaceChildren();
    if(i<0){stopGPS();map.locate(null);stopSpeaking();}
    $('start').hidden=i>=0;
    $('guidance').hidden=i<0;
    map.step(path[i]);
    if(i<0)return;
    navigator.vibrate?.(30);
    const last=i===path.length-1;
    $('progress').max=path.length-1;$('progress').value=i;
    $('current').textContent='বর্তমান স্টেশন · '+path[i].bn;
    $('next-stop').textContent=last?'গন্তব্যে পৌঁছেছেন!':'পরের স্টেশন '+path[i+1].bn+' · বাকি '+bn(path.length-i-1)+' স্টপ';
    $('prev').disabled=i===0;
    $('next').disabled=last;
    if(autoSpeak) speakBengali($('current').textContent+'। '+$('next-stop').textContent);
    if(matchMedia('(max-width:850px)').matches) window.scrollTo(0,0);
    else $('guidance').scrollIntoView({block:'nearest'});
  }
  const locateTrip=$('locate-trip'), output=$('gps-check');
  function showPosition(point){
    map.locate(point);
    const matches=nearby(point,path,path.length);
    const match=matches[0];
    output.textContent=precision(point)+' · '+(match?
      'রুটের নিকটতম স্টেশন '+match.stop.bn+' · সরল দূরত্ব '+formatDistance(match.km):
      '২ কিমির মধ্যে রুটের কোনো স্টেশন নেই।');
    if(canConfirm(point,matches)&&match.stop!==path[step]){
      const confirm=document.createElement('button');
      confirm.className='btn';
      confirm.textContent='আমি '+match.stop.bn+' স্টেশনে আছি';
      confirm.onclick=()=>guide(path.indexOf(match.stop));
      output.append(confirm);
    }
  }
  locateTrip.onclick=()=>{
    if(tracking(locateTrip))return stopGPS();
    locateTrip.textContent='GPS বন্ধ করুন';
    track(locateTrip,showPosition,text=>{
      output.textContent=text;
      map.locate(null);
    },()=>{
      locateTrip.textContent='GPS দিয়ে স্টেশন মিলিয়ে নিন';
      output.replaceChildren();
      map.locate(null);
    });
  };
  $('start').onclick=()=>{stopGPS();$('near-result').replaceChildren();guide(0);};
  $('next').onclick=()=>guide(step+1);
  $('prev').onclick=()=>guide(step-1);
  $('end').onclick=()=>guide(-1);
  $('share-trip').onclick=async()=>{
    const url=new URL(location.href);
    url.hash='view=metro&from='+path[0].id+'&to='+path.at(-1).id;
    const text=path[0].bn+' → '+path.at(-1).bn+' · MRT Line 6\n'+path.map(s=>s.bn).join(' → ');
    const local=['localhost','127.0.0.1'].includes(url.hostname);
    try {
      if(navigator.share)await navigator.share({text,...(local?{}:{url:url.href})});
      else {
        await navigator.clipboard.writeText(local?text:text+'\n'+url.href);
        notify('যাত্রার তথ্য কপি হয়েছে');
      }
    } catch(err) {if(err.name!=='AbortError')notify('শেয়ার করা যায়নি');}
  };
  renderFutureTransit(map);
  return {
    city:map,
    locate:map.locate,
    update(list) {
      if(path.length && path.length===list.length && list.every((v,i)=>v===path[i]))return;
      if(tracking($('nearby')))stopGPS();
      path=list;
      const valid=!!path.length;
      $('share-trip').disabled=$('start').disabled=!valid;
      const box=$('trip-steps');
      box.replaceChildren();
      const fareBox=$('metro-fare-helper');
      if(valid) {
        const {fare:singleFare,ride}=metroEstimate(path[0].id,path.at(-1).id);
        const passFare=Math.round(singleFare*0.9);
        if(fareBox){
          fareBox.hidden=false;
          fareBox.innerHTML='<strong>আনুমানিক ভাড়া:</strong> ৳'+bn(singleFare)+' (একক টিকিট) · <strong>MRT/Rapid Pass:</strong> প্রায় ৳'+bn(passFare)+' (১০% ছাড়) · ট্রেনে '+bn(ride)+' মিনিট, অপেক্ষা বাদে।';
        }
        map.setRouteSummary({fare:'৳'+bn(singleFare)+' (পাস ৳'+bn(passFare)+')',meta:bn(ride)+' মি · এমআরটি লাইন ৬ ('+bn(path.length-1)+' স্টপ)'});
        const first=path[0],last=path.at(-1);
        box.innerHTML='<div class="leg"><strong>'+first.bn+'</strong><a target="_blank" rel="noopener" href="'+walking(first)+'">হাঁটার পথ ↗</a></div>'+
          (path.length>2?'<details><summary>মাঝের '+bn(path.length-2)+'টি স্টেশন</summary><ol id="line"></ol></details>':'')+
          '<div class="leg"><strong>'+last.bn+'</strong><a target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query='+last.lat+','+last.lon+'">ম্যাপে দেখুন ↗</a></div>';
        for(const s of path.slice(1,-1)) {
          const item=document.createElement('li');
          item.textContent=s.bn+' · '+s.en;
          $('line').append(item);
        }
      } else if(fareBox) {
        fareBox.hidden=true;
        map.setRouteSummary(null);
      }
      if(step>=0)guide(-1);
      map.route(path);
    }
  };
}

function renderFutureTransit(map) {
  const box=$('future-transit');
  if(!box)return;
  let activeFilter='all';
  const filters=[
    ['all','সব ('+bn(FUTURE_RAIL_LINES.length)+')'],
    ['under-construction','নির্মাণাধীন MRT ('+bn(FUTURE_RAIL_LINES.filter(l=>l.status==='under-construction').length)+')'],
    ['planned','পরিকল্পিত MRT ('+bn(FUTURE_RAIL_LINES.filter(l=>l.status==='planned').length)+')'],
    ['proposed-monorail','মনোরেল ('+bn(FUTURE_RAIL_LINES.filter(l=>l.status==='proposed-monorail').length)+')']
  ];
  function drawList(){
    box.replaceChildren();
    const head=document.createElement('div');
    head.className='future-transit-head';
    const h2=document.createElement('h2');
    h2.id='future-transit-title';
    h2.textContent='নির্মাণাধীন মেট্রো ও প্রস্তাবিত মনোরেল';
    const sub=document.createElement('p');
    sub.className='future-transit-sub';
    sub.textContent='চালু এমআরটি লাইন ৬-এর বাইরে ঢাকার নির্মাণাধীন পাতাল/উড়াল মেট্রো (DMTCL) ও DTCA–BUET প্রস্তাবিত মনোরেল রুট। এগুলো এখনো চালু হয়নি।';
    head.append(h2,sub);

    const topRow=document.createElement('div');
    topRow.className='future-filter-row';
    for(const [id,label] of filters){
      const b=document.createElement('button');
      b.type='button';
      b.className='future-filter-pill';
      b.textContent=label;
      b.setAttribute('aria-pressed',String(activeFilter===id));
      b.onclick=()=>{activeFilter=id;drawList();};
      topRow.append(b);
    }
    const showAll=document.createElement('button');
    showAll.type='button';
    showAll.className='btn btn-sm future-map-all-btn';
    showAll.textContent=activeFilter==='under-construction'?'ম্যাপে নির্মাণাধীন MRT দেখুন':
      activeFilter==='planned'?'ম্যাপে পরিকল্পিত MRT দেখুন':
      activeFilter==='proposed-monorail'?'ম্যাপে মনোরেল রুট দেখুন':
      'ম্যাপে সব ভবিষ্যৎ লাইন দেখুন';
    showAll.onclick=()=>{
      const layerKey=activeFilter==='proposed-monorail'?'future-monorail':
        activeFilter==='under-construction'?'future-construction':
        activeFilter==='planned'?'future-planned':'future-all';
      map.showNetwork(layerKey);
      if(matchMedia('(max-width:850px)').matches)$('city')?.scrollIntoView({behavior:'smooth',block:'start'});
      notify('মানচিত্রে নির্মাণাধীন মেট্রো ও মনোরেল দেখানো হচ্ছে (এখনো চালু নয়)');
    };

    const list=document.createElement('div');
    list.className='future-cards';
    const visible=activeFilter==='all'?FUTURE_RAIL_LINES:FUTURE_RAIL_LINES.filter(l=>l.status===activeFilter);
    for(const line of visible){
      const meta=FUTURE_STATUS_META[line.status]||{labelBn:'পরিকল্পনাধীন',tone:'planned'};
      const card=document.createElement('article');
      card.className='future-card tone-'+meta.tone;
      card.style.setProperty('--line-color',line.color);

      const top=document.createElement('div');
      top.className='future-card-top';
      const badge=document.createElement('span');
      badge.className='future-badge tone-'+meta.tone;
      badge.textContent=meta.labelBn;
      const target=document.createElement('small');
      target.textContent=line.targetBn;
      top.append(badge,target);

      const title=document.createElement('h3');
      title.textContent=line.nameBn;
      const info=document.createElement('p');
      info.className='future-card-meta';
      info.textContent=line.authority+' · '+line.lengthBn;
      const desc=document.createElement('p');
      desc.className='future-card-desc';
      desc.textContent=line.summaryBn;

      const det=document.createElement('details');
      det.className='future-stops-details';
      const sum=document.createElement('summary');
      sum.textContent='প্রস্তাবিত স্টেশন তালিকা ('+bn(line.stops.length)+'টি)';
      const ol=document.createElement('ol');
      for(const s of line.stops){
        const li=document.createElement('li');
        li.textContent=s.bn+' · '+s.en;
        ol.append(li);
      }
      det.append(sum,ol);

      const actions=document.createElement('div');
      actions.className='future-card-actions';
      const mapBtn=document.createElement('button');
      mapBtn.type='button';
      mapBtn.className='btn btn-sm';
      mapBtn.textContent='মানচিত্রে দেখুন';
      mapBtn.onclick=()=>{
        map.showNetwork(line.id);
        if(matchMedia('(max-width:850px)').matches)$('city')?.scrollIntoView({behavior:'smooth',block:'start'});
        notify(line.nameBn+' মানচিত্রে দেখানো হচ্ছে');
      };
      const ext=document.createElement('a');
      ext.href=line.sourceUrl;ext.target='_blank';ext.rel='noopener';
      ext.className='future-ext-link';
      ext.textContent='অফিসিয়াল উৎস ↗';
      actions.append(mapBtn,ext);

      card.append(top,title,info,desc,det,actions);
      list.append(card);
    }

    const master=document.createElement('aside');
    master.className='future-masterplan';
    const mh=document.createElement('strong');
    mh.textContent=MONORAIL_MASTERPLAN_SUMMARY.titleBn;
    const mp=document.createElement('p');
    mp.textContent=MONORAIL_MASTERPLAN_SUMMARY.summaryBn;
    master.append(mh,mp);

    box.append(head,topRow,showAll,list,master);
  }
  drawList();
}

function dhakaBusTerminalFor(other) {
  if(['chattogram','coxs-bazar','sylhet','cumilla','brahmanbaria','chandpur','feni','lakshmipur','noakhali','rangamati','khagrachhari','bandarban','moulvibazar','habiganj','sunamganj','narsingdi','narayanganj'].includes(other))return 'সায়েদাবাদ / আরামবাগ';
  if(['khulna','barishal','jashore','faridpur','gopalganj','madaripur','shariatpur','munshiganj','satkhira','bagerhat','narail','patuakhali','bhola','pirojpur','barguna','jhalokati'].includes(other))return 'যাত্রাবাড়ী / সায়েদাবাদ';
  if(['mymensingh','jamalpur','netrokona','sherpur','tangail','kishoreganj','gazipur'].includes(other))return 'মহাখালী';
  return 'গাবতলী / কল্যাণপুর';
}

function renderBusDirectory(locations,onOpenPair) {
  const box=$('bus-directory');
  if(!box)return;
  const distMap=new Map((locations?.districts||[]).map(d=>[d.id,d]));
  const divMap=new Map((locations?.divisions||[]).map(v=>[v.id,v]));
  const distBn=id=>distMap.get(id)?.nameBn||id;
  const distEn=id=>distMap.get(id)?.nameEn||id;
  const fmtDur=m=>m>=60?bn(Math.floor(m/60))+' ঘণ্টা'+(m%60?' '+bn(m%60)+' মি':''):bn(m)+' মি';
  const fmtPair=p=>p?'৳'+bn(p[0])+(p[1]>p[0]?'–'+bn(p[1]):''):'—';

  const dhakaRoads=roads
    .filter(([a,b])=>a==='dhaka'||b==='dhaka')
    .map(([a,b,km,minutes,nonAc,ac,via,operators])=>{
      const dest=a==='dhaka'?b:a;
      return {dest,divId:distMap.get(dest)?.divisionId||'dhaka',km,minutes,nonAc,ac,via,operators,terminal:dhakaBusTerminalFor(dest)};
    })
    .sort((x,y)=>distBn(x.dest).localeCompare(distBn(y.dest),'bn'));

  const divFilters=[
    ['all','সব জেলা ('+bn(dhakaRoads.length)+')'],
    ...(locations?.divisions||[]).map(v=>[v.id,v.nameBn])
  ];
  let activeDiv='all';
  let query='';

  box.replaceChildren();
  const head=document.createElement('div');
  head.className='rail-dir-head';
  const h2=document.createElement('h2');
  h2.id='bus-dir-title';
  h2.innerHTML='ঢাকা থেকে সব জেলার বাস রুট ও সর্বশেষ ভাড়া <span class="offline-chip">অফলাইনেও কাজ করে</span>';
  const note=document.createElement('p');
  note.className='rail-dir-note';
  note.textContent='বিআরটিএ নির্ধারিত হার ও ২০২৫–২৬ সালের প্রচলিত নন-এসি ও এসি বাসের আনুমানিক ভাড়া (ভোলা ও বরগুনা ফেরি/লঞ্চ সংযুক্ত)। ঈদ বা পিক সিজনে কাউন্টারে ভাড়া যাচাই করুন।';
  head.append(h2,note);

  const controls=document.createElement('div');
  controls.className='rail-dir-controls';
  const search=document.createElement('input');
  search.id='bus-search';
  search.type='search';
  search.autocomplete='off';
  search.placeholder='জেলা, টার্মিনাল বা বাসের নাম খুঁজুন (যেমন: কক্সবাজার, বগুড়া, কুয়াকাটা, হানিফ, Sylhet)…';
  search.setAttribute('aria-label','ঢাকা থেকে বিভিন্ন জেলার বাস রুট ও ভাড়া খুঁজুন');

  const chipRow=document.createElement('div');
  chipRow.className='rail-filter-row';
  const chipBtns=[];
  for(const [id,label] of divFilters){
    const b=document.createElement('button');
    b.type='button';
    b.className='rail-filter-pill';
    b.textContent=label;
    b.setAttribute('aria-pressed',String(id==='all'));
    b.onclick=()=>{
      activeDiv=id;
      for(const btn of chipBtns)btn.setAttribute('aria-pressed',String(btn===b));
      renderCards();
    };
    chipBtns.push(b);
    chipRow.append(b);
  }
  controls.append(search,chipRow);

  const countLine=document.createElement('p');
  countLine.className='rail-dir-count';
  countLine.setAttribute('role','status');
  const grid=document.createElement('div');
  grid.className='rail-dir-grid';

  box.append(head,controls,countLine,grid);

  function renderCards(){
    const q=normalizeQuery(query);
    const filtered=dhakaRoads.filter(r=>{
      if(activeDiv!=='all'&&r.divId!==activeDiv)return false;
      if(!q)return true;
      const hay=[
        distBn(r.dest),distEn(r.dest),divMap.get(r.divId)?.nameBn||'',
        r.terminal,r.operators,districtHubs[r.dest]?.[0]||'',districtHubs[r.dest]?.[3]||''
      ].join(' ');
      return normalizeQuery(hay).includes(q);
    });
    countLine.textContent='দেখানো হচ্ছে '+bn(filtered.length)+'টি জেলা (ঢাকা থেকে সরাসরি সড়কপথ: '+bn(dhakaRoads.length)+' জেলা)';
    grid.replaceChildren();
    if(!filtered.length){
      const empty=document.createElement('p');
      empty.className='rail-dir-empty';
      empty.textContent='কোনো বাস রুট মেলেনি — অন্য জেলা বা পরিবহনের নাম দিয়ে খুঁজুন।';
      grid.append(empty);
      return;
    }
    for(const r of filtered){
      const card=document.createElement('article');
      card.className='rail-route-card';

      const top=document.createElement('div');
      top.className='rail-route-top';
      const routeTitle=document.createElement('strong');
      routeTitle.textContent='ঢাকা ↔ '+distBn(r.dest);
      const meta=document.createElement('span');
      meta.className='rail-route-meta';
      meta.textContent=bn(r.km)+' কিমি · প্রায় '+fmtDur(r.minutes);
      top.append(routeTitle,meta);

      const termEl=document.createElement('p');
      termEl.className='rail-route-trains';
      termEl.textContent='টার্মিনাল: '+r.terminal+' · পরিবহন: '+r.operators;

      const fareGrid=document.createElement('div');
      fareGrid.className='rail-fare-pills';
      for(const [lblText,pair] of [['নন-এসি বাস',r.nonAc],['এসি বাস',r.ac]]){
        const cell=document.createElement('div');
        cell.className='rail-fare-pill';
        const lbl=document.createElement('span');
        lbl.textContent=lblText;
        const amt=document.createElement('strong');
        amt.textContent=fmtPair(pair);
        cell.append(lbl,amt);
        fareGrid.append(cell);
      }

      const acts=document.createElement('div');
      acts.className='rail-route-actions';
      if(onOpenPair){
        const mapBtn=document.createElement('button');
        mapBtn.type='button';
        mapBtn.className='btn btn-sm';
        mapBtn.textContent='মানচিত্রে দেখুন';
        mapBtn.onclick=()=>onOpenPair('dhaka',r.dest);
        acts.append(mapBtn);
      }
      const brta=document.createElement('a');
      brta.href='https://brta.gov.bd/pages/static-pages/6922de1b933eb65569e184a9';
      brta.target='_blank';
      brta.rel='noopener';
      brta.className='rail-book-link';
      brta.textContent='বিআরটিএ চার্ট ↗';
      acts.append(brta);

      card.append(top,termEl,fareGrid,acts);
      grid.append(card);
    }
  }

  search.oninput=()=>{query=search.value.trim();renderCards();};
  renderCards();
}

function renderRailwayDirectory(locations,onOpenPair) {
  const box=$('railway-directory');
  if(!box)return;
  const distMap=new Map((locations?.districts||[]).map(d=>[d.id,d]));
  const distBn=id=>distMap.get(id)?.nameBn||id;
  const distEn=id=>distMap.get(id)?.nameEn||id;
  const fmtDur=m=>m>=60?bn(Math.floor(m/60))+' ঘণ্টা'+(m%60?' '+bn(m%60)+' মি':''):bn(m)+' মি';
  const fmtPair=p=>p?'৳'+bn(p[0])+(p[1]>p[0]?'–'+bn(p[1]):''):'—';

  const northIds=new Set(['rangpur','dinajpur','panchagarh','thakurgaon','nilphamari','kurigram','lalmonirhat','gaibandha','bogura','joypurhat','naogaon']);
  const padmaIds=new Set(['faridpur','rajbari','gopalganj','narail','jashore','khulna','kushtia','chuadanga']);
  const catFilters=[
    ['all','সব রুট ('+bn(trains.length)+')'],
    ['dhaka','ঢাকা থেকে'],
    ['padma','পদ্মা সেতু রুট'],
    ['chattogram','চট্টগ্রাম ও পূর্ব'],
    ['rajshahi','রাজশাহী'],
    ['khulna','খুলনা ও দক্ষিণ-পশ্চিম'],
    ['north','উত্তরবঙ্গ']
  ];
  let activeCat='all';
  let query='';

  box.replaceChildren();
  const head=document.createElement('div');
  head.className='rail-dir-head';
  const h2=document.createElement('h2');
  h2.id='rail-dir-title';
  h2.innerHTML='বাংলাদেশ রেলওয়ে · সব আন্তঃজেলা রুট ও সর্বশেষ ভাড়া <span class="offline-chip">অফলাইনেও কাজ করে</span>';
  const note=document.createElement('p');
  note.className='rail-dir-note';
  note.textContent='মে ২০২৪-এর দূরত্বভিত্তিক রেয়াত প্রত্যাহার ও ১৫% এসি ভ্যাটসহ হালনাগাদ আনুমানিক ভাড়া (অনলাইন চার্জ ৳২০ আলাদা)। সরাসরি আসন ও সময়সূচি জানতে eticket.railway.gov.bd বা ১৩১ নম্বরে যাচাই করুন।';
  head.append(h2,note);

  const controls=document.createElement('div');
  controls.className='rail-dir-controls';
  const search=document.createElement('input');
  search.id='rail-search';
  search.type='search';
  search.autocomplete='off';
  search.placeholder='জেলা, স্টেশন বা ট্রেনের নাম খুঁজুন (যেমন: কক্সবাজার, পঞ্চগড়, জাহানাবাদ, Sylhet)…';
  search.setAttribute('aria-label','বাংলাদেশ রেলওয়ে রুট ও ভাড়া খুঁজুন');

  const chipRow=document.createElement('div');
  chipRow.className='rail-filter-row';
  const chipBtns=[];
  for(const [id,label] of catFilters){
    const b=document.createElement('button');
    b.type='button';
    b.className='rail-filter-pill';
    b.textContent=label;
    b.setAttribute('aria-pressed',String(id==='all'));
    b.onclick=()=>{
      activeCat=id;
      for(const btn of chipBtns)btn.setAttribute('aria-pressed',String(btn===b));
      renderCards();
    };
    chipBtns.push(b);
    chipRow.append(b);
  }
  controls.append(search,chipRow);

  const countLine=document.createElement('p');
  countLine.className='rail-dir-count';
  countLine.setAttribute('role','status');
  const grid=document.createElement('div');
  grid.className='rail-dir-grid';

  box.append(head,controls,countLine,grid);

  function matchesCat(row){
    const [a,b,, , ,via]=row;
    if(activeCat==='all')return true;
    if(activeCat==='dhaka')return a==='dhaka'||b==='dhaka';
    if(activeCat==='padma')return via.includes('padma')||padmaIds.has(a)||padmaIds.has(b);
    if(activeCat==='chattogram')return a==='chattogram'||b==='chattogram'||b==='coxs-bazar'||b==='sylhet'||b==='cumilla'||b==='feni'||b==='noakhali'||b==='chandpur';
    if(activeCat==='rajshahi')return a==='rajshahi'||b==='rajshahi';
    if(activeCat==='khulna')return a==='khulna'||b==='khulna'||padmaIds.has(b);
    if(activeCat==='north')return northIds.has(a)||northIds.has(b);
    return true;
  }

  function renderCards(){
    const q=normalizeQuery(query);
    const filtered=trains.filter(row=>{
      if(!matchesCat(row))return false;
      if(!q)return true;
      const [a,b,,,,,trainNote]=row;
      const hay=[
        distBn(a),distEn(a),distBn(b),distEn(b),
        districtHubs[a]?.[1]||'',districtHubs[a]?.[3]||'',
        districtHubs[b]?.[1]||'',districtHubs[b]?.[3]||'',
        trainNote
      ].join(' ');
      return normalizeQuery(hay).includes(q);
    });
    countLine.textContent='দেখানো হচ্ছে '+bn(filtered.length)+'টি রেলওয়ে করিডোর (মোট '+bn(trains.length)+'টি)';
    grid.replaceChildren();
    if(!filtered.length){
      const empty=document.createElement('p');
      empty.className='rail-dir-empty';
      empty.textContent='কোনো রেলওয়ে রুট মেলেনি — অন্য জেলা বা ট্রেনের নাম দিয়ে খুঁজুন।';
      grid.append(empty);
      return;
    }
    for(const [a,b,km,minutes,fares,,trainNote] of filtered){
      const card=document.createElement('article');
      card.className='rail-route-card';

      const top=document.createElement('div');
      top.className='rail-route-top';
      const routeTitle=document.createElement('strong');
      routeTitle.textContent=distBn(a)+' ↔ '+distBn(b);
      const meta=document.createElement('span');
      meta.className='rail-route-meta';
      meta.textContent=bn(km)+' কিমি · প্রায় '+fmtDur(minutes);
      top.append(routeTitle,meta);

      const trainsEl=document.createElement('p');
      trainsEl.className='rail-route-trains';
      trainsEl.textContent=trainNote;

      const fareGrid=document.createElement('div');
      fareGrid.className='rail-fare-pills';
      fares.forEach((pair,i)=>{
        if(!pair)return;
        const cell=document.createElement('div');
        cell.className='rail-fare-pill';
        const lbl=document.createElement('span');
        lbl.textContent=railClasses[i];
        const amt=document.createElement('strong');
        amt.textContent=fmtPair(pair);
        cell.append(lbl,amt);
        fareGrid.append(cell);
      });

      const acts=document.createElement('div');
      acts.className='rail-route-actions';
      if(onOpenPair){
        const mapBtn=document.createElement('button');
        mapBtn.type='button';
        mapBtn.className='btn btn-sm';
        mapBtn.textContent='মানচিত্রে দেখুন';
        mapBtn.onclick=()=>onOpenPair(a,b);
        acts.append(mapBtn);
      }
      const book=document.createElement('a');
      book.href='https://eticket.railway.gov.bd/';
      book.target='_blank';
      book.rel='noopener';
      book.className='rail-book-link';
      book.textContent='ই-টিকিট যাচাই ↗';
      acts.append(book);

      card.append(top,trainsEl,fareGrid,acts);
      grid.append(card);
    }
  }

  search.oninput=()=>{query=search.value.trim();renderCards();};
  renderCards();
}

export function services(records,locations=null,onOpenPair=null) {
  const national=records.filter(r=>r.scope==='national');
  const byId=id=>records.find(r=>r.id===id)?.source.originalUrl;
  const items=[
    ['train','বাংলাদেশ রেলওয়ে','অনলাইন ট্রেনের টিকিট, আসন ও সময়সূচি',national.find(r=>r.modeId==='train')?.source.originalUrl],
    ['ticket','র‍্যাপিড পাস ও হাতিরঝিল বাস (ডিটিসিএ)','মেট্রো ও বাসের সরকারি ভাড়া তালিকা ও কার্ড তথ্য',byId('dhaka-rapid-pass-dtca')],
    ['bus','বিআরটিসি সরকারি বাস ও শাটল','ঢাকা এলিভেটেড এক্সপ্রেসওয়ে শাটল ও সাভার রুট',byId('dhaka-brtc-city-expressway-bus')],
    ['bus','আন্তঃজেলা বাস (বিআরটিএ)','দূরপাল্লার সরকারি ভাড়ার তালিকা',national.find(r=>r.modeId==='bus-interdistrict')?.source.originalUrl],
    ['route','নৌপথ ও সদরঘাট লঞ্চ (বিআইডব্লিউটিএ)','সদরঘাট নদীবন্দর ও নদীপথের সরকারি তথ্য',byId('dhaka-sadarghat-river-port-biwta')||national.find(r=>r.modeId==='waterway')?.source.originalUrl],
    ['bus','ঢাকা সিটি বাস (বিআরটিএ)','ঢাকার বাস ও মিনিবাসের সরকারি ভাড়া',byId('dhaka-metro-bus-brta')],
    ['map','ঢাকা জেলা ও ৫ উপজেলা পোর্টাল','সাভার, ধামরাই, কেরানীগঞ্জ, দোহার ও নবাবগঞ্জ সরকারি তথ্য',byId('dhaka-district-upazilas-portal')],
    ...[...document.querySelectorAll('.operator a')].map(a=>['train','ঢাকা মেট্রোরেল (ডিএমটিসিএল)',a.textContent.replace(' ↗',''),a.href])
  ];
  for(const [icon,title,detail,url] of items) {
    if(!url?.startsWith('https://'))continue;
    const a=document.createElement('a');
    a.href=url;a.target='_blank';a.rel='noopener';
    const wrap=document.createElement('span');
    const strong=document.createElement('strong');
    strong.textContent=title;
    const small=document.createElement('small');
    small.textContent=detail;
    wrap.append(strong,small);
    a.append(svgEl(icon),wrap,'↗');
    $('operators').append(a);
  }
  renderBusDirectory(locations,onOpenPair);
  renderRailwayDirectory(locations,onOpenPair);
  const emergency=$('emergency-help');
  if(emergency){
    emergency.innerHTML=`
      <h2>জরুরি হেল্পলাইন ও নিরাপত্তা সচেতনতা <span class="offline-chip">অফলাইনেও কাজ করে</span></h2>
      <div class="emergency-grid">
        <a class="emergency-card" href="tel:999">${svg('phone')}<span><strong>জাতীয় জরুরি সেবা · ৯৯৯</strong><small>পুলিশ, হাইওয়ে পুলিশ, ফায়ার সার্ভিস ও অ্যাম্বুলেন্স (টোল-ফ্রি)</small></span></a>
        <a class="emergency-card" href="tel:109">${svg('phone')}<span><strong>নারী ও শিশু সহায়তা · ১০৯</strong><small>হয়রানি বা নিরাপত্তাহীনতায় ২৪/৭ টোল-ফ্রি হেল্পলাইন</small></span></a>
        <a class="emergency-card" href="tel:333">${svg('phone')}<span><strong>সরকারি তথ্য ও সেবা · ৩৩৩</strong><small>যেকোনো সরকারি সেবা ও পরিবহন অভিযোগ</small></span></a>
        <a class="emergency-card" href="tel:131">${svg('train')}<span><strong>বাংলাদেশ রেলওয়ে · ১৩১</strong><small>ট্রেনের সময়সূচি ও টিকিট সহায়তা</small></span></a>
        <a class="emergency-card" href="tel:16113">${svg('route')}<span><strong>বিআইডব্লিউটিএ নৌপথ · ১৬১১৩</strong><small>সদরঘাট নদীবন্দর, লঞ্চ ও নদীপথ তথ্য/অভিযোগ</small></span></a>
        <a class="emergency-card" href="tel:09644000111">${svg('ticket')}<span><strong>ডিটিসিএ র‍্যাপিড পাস · ০৯৬৪৪-০০০১১১</strong><small>র‍্যাপিড পাস কার্ড, রিচার্জ ও মেট্রো-বাস সহায়তা</small></span></a>
        <a class="emergency-card" href="tel:01320222222">${svg('phone')}<span><strong>ট্যুরিস্ট পুলিশ · ০১৩২০-২২২২২২</strong><small>পর্যটন এলাকা ও দূরপাল্লার যাত্রায় নিরাপত্তা সহায়তা</small></span></a>
      </div>
      <div class="tips-grid">
        <article class="tip-card"><h3>ছিনতাই ও ডাকাতি প্রতিরোধ</h3><p>জানালার পাশে ফোন হাতে রাখবেন না। রাতে ফাঁকা বা অচিহ্নিত বাহন এড়িয়ে চলুন, সরাসরি কাউন্টার থেকে উঠুন এবং গাড়ির নম্বর পরিবারকে পাঠিয়ে রাখুন।</p></article>
        <article class="tip-card"><h3>অজ্ঞান পার্টি ও মলম পার্টি সতর্কতা</h3><p>বাস, ট্রেন বা লঞ্চে অপরিচিত কারও দেওয়া পানি, চা, পান বা কোনো খাবার কখনোই গ্রহণ করবেন না। ভিড়ে মানিব্যাগ ও ফোন সামনের পকেটে রাখুন।</p></article>
        <article class="tip-card"><h3>মেট্রোরেল ও বাসে সাশ্রয়</h3><p>নিয়মিত যাতায়াতে <strong>MRT/Rapid Pass</strong> ব্যবহার করলে মেট্রোতে ১০% ছাড় পাবেন। বাসে ওঠার আগে বোর্ড ও বিআরটিএ চার্ট মিলিয়ে নিন।</p></article>
      </div>`;
  }
}
