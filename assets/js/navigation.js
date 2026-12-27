import {stations,route,nearest} from './journey.js';
import {toBengaliDigits as bn} from './data-engine.js';
import {distance} from './router.js';
import {supportsSpeechOutput,speakBengali,stopSpeaking} from './ux-helpers.js';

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
  phone:'M22 16.9v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 3.1 5.2 2 2 0 0 1 5.1 3h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.8a2 2 0 0 1-.5 2.1L9 10.9a16 16 0 0 0 4.1 4.1l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z'
};
const svg=id=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[id]+'"/></svg>';
let timer;
function notify(text) {
  clearTimeout(timer);
  $('toast').hidden=false;
  $('toast').textContent=text;
  timer=setTimeout(()=>$('toast').hidden=true,3800);
}

const project=({lat,lon})=>[(4096*(lon+180)/360-3074)*1024,
  (2048*(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)-1767)*1024];
const coords=stations.map(project);
function walking(s) {
  return 'https://www.google.com/maps/dir/?api=1&travelmode=walking&destination='+s.lat+','+s.lon;
}
function cityMap(select) {
  const canvas=$('streets'),ctx=canvas.getContext('2d'),pins=$('pins');
  let w,h,cx,cy,scale,base,geometry,drag,path=stations,active,extras=false,user;
  let multi=null, pick=null;
  let loadPlaces;
  const places=new Promise(resolve=>loadPlaces=resolve);
  const screen=([x,y])=>[w/2+(x-cx)*scale,h/2+(y-cy)*scale];
  function fit() {
    const pts=multi?.points.length?multi.points.map(project):path.map(s=>coords[s.id]);
    const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
    const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
    cx=(left+right)/2; cy=(top+bottom)/2;
    base=scale=Math.max(.065,Math.min(1.4,(w-110)/(right-left||1),(h-(h<420?107:142))/(bottom-top||1)));
    cy-=(h<420?3:12)/scale;
    draw();
  }
  function info(s) {
    const box=$('point-info');
    box.hidden=false;
    box.innerHTML='<button aria-label="বন্ধ করুন">×</button><strong></strong><small></small><div></div>';
    box.querySelector('strong').textContent=s.bn;
    box.querySelector('small').textContent=s.en;
    box.querySelector('button').onclick=()=>box.hidden=true;
    const row=box.querySelector('div');
    if(multi || s.id!==undefined) for(const [label,start] of [['এখান থেকে',true],['এখানে যাব',false]]) {
      const b=document.createElement('button');
      b.textContent=label;
      b.onclick=()=>{if(multi)multi.choose(s,start);else select(start?s.id:+$('origin').value,start?+$('destination').value:s.id);box.hidden=true;};
      row.append(b);
    }
    if(!multi){
      const a=document.createElement('a');
      a.textContent='হাঁটার পথ ↗';a.href=walking(s);a.target='_blank';a.rel='noopener';row.append(a);
    }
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
      if(multi && multi.points.length>1){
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
    const occupied=multi?multi.points.map(s=>screen(project(s))):path.map(s=>screen(coords[s.id]));
    ctx.textAlign='center';ctx.font='500 12px Transit, sans-serif';
    for(const [x,y,name] of geometry?.places||[]) {
      const [a,b]=screen([x,y]);
      if(a<22||b<26||a>w-22||b>h-14||occupied.some(([i,j])=>Math.abs(i-a)<102&&Math.abs(j-b)<50))continue;
      ctx.lineWidth=3;ctx.strokeStyle='#f4f6f3';ctx.strokeText(name,a,b);
      ctx.fillStyle='#697a81';ctx.fillText(name,a,b);occupied.push([a,b]);
    }
    function line(points,color,width) {
      ctx.beginPath();
      points.forEach(s=>ctx.lineTo(...screen(project(s))));
      ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
    }
    line(stations,'#fff',9);line(stations,'#90a4b7',4);
    if(multi){
      for(const leg of multi.legs){
        if(leg.mode==='walk')ctx.setLineDash([5,6]);
        line(leg.stops,'#fff',10);
        line(leg.stops,({bus:'#345ed5',metro:'#007e74',walk:'#505965'})[leg.mode],6);
        ctx.setLineDash([]);
      }
    }else{
      line(path,'#fff',10);line(path,'#007e74',6);
      if(active)line(path.slice(0,path.indexOf(active)+1),'#34495f',5);
    }
    pins.replaceChildren();
    if(extras)for(const [x,y,bn,en,type] of geometry?.hubs||[]) {
      if(!['station','ferry_terminal'].includes(type)||/metro|hotel/i.test(en))continue;
      pin([x,y],{bn,en,lon:(x/1024+3074)*360/4096-180,lat:Math.atan(Math.sinh((1-(1767+y/1024)/2048)*Math.PI))*180/Math.PI},type,false);
    }
    if(multi){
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
        if(!keyPoints.has(s)&&s!==multi.active)pin(project(s),s,'along',false);
        else {
          const [px,py]=screen(project(s));
          const label=end||s===multi.active||h<420&&multi.legs.length===2||!labels.some(([x,y])=>Math.abs(x-px)<120&&Math.abs(y-py)<32);
          if(label)labels.push([px,py]);
          pin(project(s),s,'terminal '+(s===pts.at(-1)?'finish ':end?'':'change ')+(s===multi.active?'active':''),label);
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
    if(user) {
      const [x,y]=screen(user);
      ctx.beginPath();ctx.arc(x,y,8,0,2*Math.PI);ctx.fillStyle='#2875ea';ctx.fill();
      ctx.strokeStyle='white';ctx.lineWidth=3;ctx.stroke();
    }
  }
  function zoom(by) {
    scale=Math.max(Math.min(base,.15),Math.min(3,scale*by));draw();
  }
  $('in').onclick=()=>zoom(1.35);
  $('out').onclick=()=>zoom(1/1.35);
  $('fit').onclick=fit;
  $('layer').onclick=()=>{extras=!extras;$('layer').setAttribute('aria-pressed',String(extras));draw();};
  canvas.addEventListener('wheel',e=>{
    if(e.ctrlKey || e.metaKey || matchMedia('(max-width:850px)').matches)return;
    e.preventDefault();
    zoom(e.deltaY<0?1.16:1/1.16);
  },{passive:false});
  canvas.onpointerdown=e=>{
    $('point-info').hidden=true;
    drag=[e.clientX,e.clientY,cx,cy];canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    if(!drag)return;
    cx=Math.min(5120,Math.max(0,drag[2]-(e.clientX-drag[0])/scale));
    cy=Math.min(4096,Math.max(0,drag[3]-(e.clientY-drag[1])/scale));
    draw();
  };
  canvas.onpointercancel=()=>drag=null;
  canvas.onpointerup=e=>{
    if(multi&&drag&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<6){
      const x=cx+(e.offsetX-w/2)/scale,y=cy+(e.offsetY-h/2)/scale;
      const point={lat:Math.atan(Math.sinh((1-(1767+y/1024)/2048)*Math.PI))*180/Math.PI,lon:(x/1024+3074)*360/4096-180,bn:'ম্যাপে নির্বাচিত স্থান',en:'Map point'};
      if(pick)pick(point);else info(point);
    }
    drag=null;
  };
  new ResizeObserver(()=>{
    w=canvas.clientWidth;h=canvas.clientHeight;
    if(!w||!h)return;
    const ratio=Math.min(2,devicePixelRatio);
    canvas.width=w*ratio;canvas.height=h*ratio;
    fit();
    if(active&&!multi){[cx,cy]=coords[active.id];scale=Math.max(base,.65);draw();}
  }).observe(canvas);
  fetch('./data/dhaka.json').then(r=>r.json()).then(data=>{
    for(const t of data.tiles)for(const k in t.paths)t.paths[k]=new Path2D(t.paths[k]);
    geometry=data;
    loadPlaces([...data.places,...data.hubs].map(([x,y,bn,en])=>({
      bn,en,lat:Math.atan(Math.sinh((1-(1767+y/1024)/2048)*Math.PI))*180/Math.PI,
      lon:(x/1024+3074)*360/4096-180
    })));
    draw();
  }).catch(()=>notify('রাস্তার মানচিত্র লোড হয়নি। স্টেশনগুলো দেখা যাবে।'));
  return {
    places,
    journey(value){
      multi=value;
      user=null;pick=null;
      $('point-info').hidden=true;
      fit();
    },
    picking(fn){pick=fn;},
    focus(s){
      if(!multi)return;
      multi.active=s;
      if(s){[cx,cy]=project(s);scale=Math.max(base,.5);draw();}
      else fit();
    },
    route(list){path=list.length?list:stations;active=null;$('point-info').hidden=true;fit();},
    step(s){active=s;if(s){[cx,cy]=coords[s.id];scale=Math.max(base,.65);}else fit();draw();},
    locate(position){user=position?project(position):null;draw();}
  };
}

export function navigation(select) {
  document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=svg(el.dataset.icon));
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
    if(i<0){map.locate(null);stopSpeaking();}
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
  $('locate-trip').onclick=()=>{
    const output=$('gps-check');
    const original=path;
    const fail=()=>{output.textContent='অবস্থান পাওয়া যায়নি। স্টেশন দেখে নিজে এগিয়ে যান।';};
    if(!navigator.geolocation)return fail();
    output.textContent='অবস্থান খোঁজা হচ্ছে…';
    navigator.geolocation.getCurrentPosition(({coords})=>{
      if(step<0 || original!==path || $('metro').hidden)return;
      const {latitude:lat,longitude:lon,accuracy}=coords;
      const match=nearest(lat,lon).find(s=>path.includes(stations[s.id]));
      map.locate({lat,lon});
      output.textContent='রুটের নিকটতম স্টেশন '+match.bn+' · প্রায় '+bn(match.km.toFixed(2))+' কিমি দূরে।';
      if(accuracy>200 || match.km>.45) {
        output.append(' অবস্থান মিলিয়ে এগিয়ে যান।');
      } else if(path[step].id!==match.id) {
        const confirm=document.createElement('button');
        confirm.className='btn';
        confirm.textContent='আমি '+match.bn+' স্টেশনে আছি';
        confirm.onclick=()=>guide(path.indexOf(stations[match.id]));
        output.append(confirm);
      }
    },fail,{timeout:10000,enableHighAccuracy:true});
  };
  $('start').onclick=()=>guide(0);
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
  return {
    city:map,
    locate:map.locate,
    update(list) {
      if(path.length && path.length===list.length && list.every((v,i)=>v===path[i]))return;
      path=list;
      const valid=!!path.length;
      $('share-trip').disabled=$('start').disabled=!valid;
      const box=$('trip-steps');
      box.replaceChildren();
      const fareBox=$('metro-fare-helper');
      if(valid) {
        let km=0;
        for(let i=1;i<path.length;i++) km+=distance(path[i-1],path[i])*1.10;
        const singleFare=Math.min(100,Math.max(20,Math.round(km/2)*10));
        const passFare=Math.round(singleFare*0.9);
        const mins=Math.round(2.5*(path.length-1));
        if(fareBox){
          fareBox.hidden=false;
          fareBox.innerHTML='<strong>আনুমানিক ভাড়া ও সময়:</strong> ৳'+bn(singleFare)+' (একক টিকিট) · <strong>MRT/Rapid Pass:</strong> প্রায় ৳'+bn(passFare)+' (১০% ছাড়) · যাত্রা প্রায় '+bn(mins)+' মিনিট।';
        }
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
      }
      if(step>=0)guide(-1);
      map.route(path);
    }
  };
}

export function services(records) {
  const national=records.filter(r=>r.scope==='national');
  const items=[
    ['train','বাংলাদেশ রেলওয়ে','অনলাইন ট্রেনের টিকিট, আসন ও সময়সূচি',national.find(r=>r.modeId==='train')?.source.originalUrl],
    ['bus','আন্তঃজেলা বাস (বিআরটিএ)','দূরপাল্লার সরকারি ভাড়ার তালিকা',national.find(r=>r.modeId==='bus-interdistrict')?.source.originalUrl],
    ['route','নৌপথ ও লঞ্চ (বিআইডব্লিউটিএ)','নদী ও উপকূলীয় যাত্রার সরকারি তথ্য',national.find(r=>r.modeId==='waterway')?.source.originalUrl],
    ['bus','ঢাকা সিটি বাস (বিআরটিএ)','ঢাকার বাস ও মিনিবাসের সরকারি ভাড়া',records.find(r=>r.id==='dhaka-metro-bus-brta')?.source.originalUrl],
    ...[...document.querySelectorAll('.operator a')].map(a=>['train','ঢাকা মেট্রোরেল (ডিএমটিসিএল)',a.textContent.replace(' ↗',''),a.href])
  ];
  for(const [icon,title,detail,url] of items) {
    if(!url?.startsWith('https://'))continue;
    const a=document.createElement('a');
    a.href=url;a.target='_blank';a.rel='noopener';
    a.innerHTML=svg(icon)+'<span><strong>'+title+'</strong><small>'+detail+'</small></span>↗';
    $('operators').append(a);
  }
  const emergency=$('emergency-help');
  if(emergency){
    emergency.innerHTML=`
      <h2>জরুরি হেল্পলাইন ও যাত্রী টিপস <span class="offline-chip">অফলাইনেও কাজ করে</span></h2>
      <div class="emergency-grid">
        <a class="emergency-card" href="tel:999">${svg('phone')}<span><strong>জাতীয় জরুরি সেবা · ৯৯৯</strong><small>পুলিশ, ফায়ার সার্ভিস ও অ্যাম্বুলেন্স (টোল-ফ্রি)</small></span></a>
        <a class="emergency-card" href="tel:333">${svg('phone')}<span><strong>সরকারি তথ্য ও সেবা · ৩৩৩</strong><small>যেকোনো সরকারি সেবা ও অভিযোগ</small></span></a>
        <a class="emergency-card" href="tel:131">${svg('train')}<span><strong>বাংলাদেশ রেলওয়ে · ১৩১</strong><small>ট্রেনের সময়সূচি ও টিকিট সহায়তা</small></span></a>
      </div>
      <div class="tips-grid">
        <article class="tip-card"><h3>মেট্রোরেলে ১০% সাশ্রয়</h3><p>নিয়মিত যাতায়াতে <strong>MRT Pass</strong> বা <strong>Rapid Pass</strong> ব্যবহার করলে একক টিকিটের চেয়ে ১০% কম ভাড়া লাগে এবং লাইনে দাঁড়াতে হয় না।</p></article>
        <article class="tip-card"><h3>বাসে ওঠার আগে যা দেখবেন</h3><p>বাসের সামনের বোর্ডে গন্তব্য ও দিক দেখে উঠুন। শিক্ষার্থী হলে সাথে বৈধ আইডি কার্ড রাখুন এবং প্রযোজ্য ক্ষেত্রে হাফ ভাড়া যাচাই করুন।</p></article>
        <article class="tip-card"><h3>অফলাইন প্রস্তুতি</h3><p>যাত্রার আগে আপনার রুটটি <strong>সংরক্ষণ</strong> বা <strong>রুট কার্ড</strong> হিসেবে সেভ করে রাখুন — ইন্টারনেট না থাকলেও ধাপগুলো দেখতে পারবেন।</p></article>
      </div>`;
  }
}
