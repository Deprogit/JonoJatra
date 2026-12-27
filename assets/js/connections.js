import {cities} from '../../data/cities/local.js';
import {hubs} from '../../data/intercity/hubs.js';
import {services,sources} from '../../data/intercity/timetable.js';
import {findTrips,directions} from './router.js';
import {localOptions} from './options.js';
import {toBengaliDigits as bn} from './data-engine.js';

let dhaka;
let pendingConnection;
const stops=id=>id==='dhaka'?[...(dhaka?.stops.values()||[])]:cities[id]?.stops||[];
const el=(tag,text)=>{
  const node=document.createElement(tag);
  node.textContent=text;
  return node;
};
const cost=t=>'৳'+bn(t.fare)+(t.high>t.fare?'–'+bn(t.high):'')+' · '+bn(t.minutes)+' মিনিট';
export function terminalStops(list,label){
  const names=label.normalize().split('/').map(n=>n.split('(')[0].trim());
  return list.filter(p=>names.some(n=>n.length>=3 && (p.bn.normalize()===n||
    p.bn.normalize()===n+' বাস টার্মিনাল')));
}
export function localLink(id,a,b,net=dhaka){
  if(!a||!b||a.key===b.key)return null;
  const trips=id==='dhaka'?findTrips(net,a,b):localOptions(id,a,b);
  const best=trips.sort((x,y)=>x.minutes-y.minutes)[0];
  if(!best)return null;
  if(id==='dhaka')best.high=best.legs.reduce((v,l)=>v+(l.mode==='bus'?Math.ceil(l.fare*1.15):l.fare),0);
  return best;
}
export function connectTrip(box,a,b,trip){
  pendingConnection=!dhaka&&[a,b].includes('dhaka')?()=>connectTrip(box,a,b,trip):null;
  const summary=el('summary','টার্মিনাল পর্যন্ত ও পরের পথ');
  const output=el('div','');
  output.setAttribute('aria-live','polite');
  const previous=[...box.querySelectorAll('select')].map(s=>[s.dataset.city,s.value]);
  box.replaceChildren(summary,el('small','টার্মিনালের সঙ্গে মেলে এমন স্টপ বাছুন। স্থানীয় পথ নমুনা, কাউন্টার ও বদলের সময় আলাদা করে যাচাই করুন।'));
  const ends=[trip.legs[0].board,trip.legs.at(-1).drop];
  const parts=[a,b].map((id,i)=>{
    const list=stops(id);
    const terminals=trip.generic?[]:terminalStops(list,ends[i]);
    if(!terminals.length){
      box.append(el('p',ends[i]+' · স্থানীয় সংযোগ জানা নেই।'));
      return null;
    }
    const fields=el('div','');fields.className='plan-fields';
    function select(title,items,optional){
      const label=el('label',title),s=el('select','');
      s.dataset.city=id;
      if(optional)s.add(new Option('যোগ করুন',''));
      for(const p of items)s.add(new Option(p.bn,p.key));
      label.append(s);fields.append(label);
      return s;
    }
    const terminal=select(i?'নামার স্টপ':'ওঠার স্টপ',terminals,false);
    const local=select(i?'শেষ গন্তব্য':'স্থানীয় শুরু',list,true);
    box.append(fields);
    return {id,list,local,terminal};
  });
  box.querySelectorAll('select').forEach((s,i)=>{
    const [city,value]=previous[i]||[];
    if(city===s.dataset.city&&[...s.options].some(o=>o.value===value))s.value=value;
  });
  box.append(output);
  box.hidden=false;
  function draw(){
    output.replaceChildren();
    const total={fare:0,high:0,minutes:0};
    const add=t=>{
      total.fare+=t.fare;total.high+=t.high??t.fare;total.minutes+=t.minutes;
      output.append(el('p',t.legs.map(l=>l.name+' · '+(l.board||l.stops[0].bn)+' → '+(l.drop||l.stops.at(-1).bn)).join(' → ')+' · '+cost(t)));
    };
    let missing=false;
    parts.forEach((p,i)=>{
      if(i)add(trip);
      if(!p?.local.value||p.local.value===p.terminal.value)return;
      const get=s=>p.list.find(x=>x.key===s.value);
      const pair=[get(p.local),get(p.terminal)];
      const link=localLink(p.id,...(i?pair.reverse():pair));
      if(link)add(link);
      else{missing=true;output.append(el('p','নির্বাচিত স্থানীয় পথ মেলেনি।'));}
    });
    output.append(el('strong',(missing?'অসম্পূর্ণ · ':'')+'নির্বাচিত অংশের হিসাব · '+cost(total)));
    summary.textContent=parts.some(p=>p?.local.value)?'নির্বাচিত অংশ · '+cost(total):'টার্মিনাল পর্যন্ত ও পরের পথ';
  }
  box.onchange=draw;
  draw();
}

export function setupCoverage(net,data){
  dhaka=net;
  pendingConnection?.();
  const box=document.getElementById('coverage-body');
  const rows=data.lines.flatMap(directions);
  const reviewed=rows.filter(r=>r.review);
  const verifiedStops=new Set(reviewed.flatMap(r=>r.keys));
  box.append(el('p','ঢাকা · '+bn(data.lines.length)+' বাস সার্ভিস · '+bn(net.stops.size)+' স্টপ ও স্টেশন। যাচাই করা দিক '+bn(reviewed.length)+' / '+bn(rows.length)+' · এসব পথে '+bn(verifiedStops.size)+' স্টপ।'),
    el('p','বাসের তালিকা ২০২৫ সালের। সাম্প্রতিক পরিবর্তন নাও থাকতে পারে। অন্য শহরের পথ নমুনা। রেলের সময়সূচি ১০ মার্চ ২০২৫ থেকে কার্যকর। যাত্রার আগে নতুন সময়সূচি মিলিয়ে নিন।'));
  for(const row of reviewed)box.append(el('p',row.name+' · '+row.review.source+' · '+bn(row.review.date)));
  const filter=el('input','');
  filter.type='search';filter.placeholder='জেলা, স্টেশন, ঘাট বা বাস টার্মিনাল';
  filter.setAttribute('aria-label',filter.placeholder);
  const list=el('div','');list.className='terminal-list';
  box.append(filter,list,el('h3','শহরভিত্তিক তথ্য ডাউনলোড'),el('small','JSON · আনুমানিক স্থানাঙ্ক ও স্থানীয় রুট। অ্যাপের অফলাইন কপি আলাদাভাবে হালনাগাদ হয়।'));
  document.getElementById('coverage').addEventListener('toggle',async function init(){
    if(!this.open||this.dataset.loaded)return;
    this.dataset.loaded='true';
    try{
      const [{districts},license,notices]=await Promise.all([
        fetch('./data/locations.json').then(r=>r.json()),
        fetch('./docs/BUS-LICENSE.txt').then(r=>r.text()),
        fetch('./THIRD_PARTY_NOTICES.md').then(r=>r.text())
      ]);
      this.packNotices={license,notices};
      const count=districts.filter(d=>hubs[d.id]?.slice(0,3).some(Boolean)).length;
      filter.before(el('p',bn(districts.length)+' জেলার মধ্যে '+bn(count)+'টির টার্মিনালের নাম আছে। নাম দেখে সেবা বা ওঠার স্থান নিশ্চিত করা যায় না।'));
      filter.oninput=()=>{
        const query=filter.value.trim().toLowerCase().normalize();
        list.replaceChildren();
        for(const d of districts){
          const names=hubs[d.id]||[];
          const points=stops(d.id).filter(s=>/স্টেশন|ঘাট|টার্মিনাল|বিমানবন্দর/.test(s.bn));
          const desc=[...new Set([...names.slice(0,3).filter(Boolean),...points.map(s=>s.bn)])];
          if(![d.nameBn,d.nameEn,...names,...points.map(s=>s.en)].join(' ').toLowerCase().normalize().includes(query)&&!desc.join(' ').normalize().includes(query))continue;
          const row=el('details','');
          row.append(el('summary',d.nameBn+' · '+(desc.join(' · ')||'টার্মিনালের তথ্য নেই')));
          const matches=new Set([...points,...names.slice(0,3).filter(Boolean).flatMap(n=>terminalStops(stops(d.id),n))]);
          if(!matches.size)row.append(el('small','স্টপের স্থানাঙ্ক পাওয়া যায়নি।'));
          for(const p of matches)row.append(el('p',p.bn+' · আনুমানিক '+p.lat.toFixed(4)+', '+p.lon.toFixed(4)));
          list.append(row);
        }
        if(!list.childElementCount)list.append(el('p','তথ্য মেলেনি।'));
      };
      filter.oninput();
    }catch{list.textContent='জেলার তথ্য লোড হয়নি। বন্ধ করে আবার খুলুন।';delete this.dataset.loaded;return;}
    for(const [id,c] of Object.entries(cities)){
      const pack={...this.packNotices,id,name:c.name,exported:new Date().toISOString(),status:id==='dhaka'?'community estimates':'sample',
        attribution:'© OpenStreetMap contributors, ODbL. Dhaka bus sequences © Muhtashim Shahrier, MIT. See THIRD_PARTY_NOTICES.md and docs/BUS-LICENSE.txt.',
        stops:stops(id),lines:id==='dhaka'?data.lines:c.lines,hubs:hubs[id],railEffective:'2025-03-10',sources,
        trains:services.filter(t=>t.from===id||t.to===id)};
      const blob=new Blob([JSON.stringify(pack)],{type:'application/json'});
      const link=el('a',c.name+' · '+bn(pack.stops.length)+' স্টপ · '+bn(Math.ceil(blob.size/1024))+' KB');
      link.download='jonojatra-'+id+'.json';link.href=URL.createObjectURL(blob);
      box.append(link);
    }
  });
}
