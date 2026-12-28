import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cities} from '../data/cities/local.js';
import {roads,trains} from '../data/intercity/routes.js';
import {FUTURE_RAIL_LINES,FUTURE_STATUS_META,FUTURE_INTERCHANGES,getFutureInterchangeLines} from '../data/future-rail.js';
import {localOptions,intercityOptions} from '../assets/js/options.js';
import {EMERGENCY_CONTACTS,CORE_SAFETY_ALERTS,CITY_SAFETY,METRO_SAFETY,getIntercitySafety} from '../data/safety.js';
import {lonToTileX,latToTileY,tileBounds,expandRoadPoints} from '../assets/js/map-tiles.js';
const names=new Map(JSON.parse(readFileSync(new URL('../data/locations.json',import.meta.url))).districts.map(d=>[d.id,d.nameBn]));

test('all district pairs have reversible estimates, exact sums and named hubs',()=>{
  let count=0;
  for(const a of names.keys())for(const b of names.keys()){
    const options=intercityOptions(a,b,names);
    if(a===b){assert.equal(options.length,0);continue;}
    count++;
    assert.ok(options.length>=1,a+' '+b);
    const surface=options.find(t=>t.legs.every(l=>l.geometry||l.mode==='transfer'));
    assert.ok(surface,a+' → '+b);
    const sections=surface.legs.filter(l=>l.geometry);
    for(const [i,l] of sections.entries()){
      assert.ok(l.geometry.length>=2&&l.km>0);
      if(i)assert.deepEqual(l.geometry[0],sections[i-1].geometry.at(-1));
      for(const [x,y] of l.geometry)assert.ok(Number.isFinite(x+y));
    }
    for(const t of options){
      const pts=t.legs.flatMap(l=>l.stops);
      assert.equal(pts[0].key,a);
      assert.equal(pts.at(-1).key,b);
      assert.ok(pts.every(p=>p.bn&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)));
      for(const k of ['minutes','fare','high','km']){
        assert.equal(t[k],t.legs.reduce((s,l)=>s+l[k],0));
        assert.ok(t[k]>0);
      }
      assert.ok(t.high>=t.fare);
    }
  }
  assert.equal(count,4032);
});

test('road distances follow highways through the Jamuna bridge and southeast corridor',()=>{
  for(const [a,b,min,max] of [['rajshahi','dhaka',225,300],['dhaka','coxs-bazar',350,460],['rajshahi','chattogram',440,565]]){
    const road=intercityOptions(a,b,names)[0].legs[0];
    assert.ok(road.geometry.length>150);
    assert.ok(road.km>min&&road.km<max,a+' / '+b+' '+road.km);
    if(a==='rajshahi')assert.ok(road.stops.some(s=>s.key==='jamuna'));
    if(b!=='dhaka')assert.ok(road.stops.some(s=>s.key==='feni'));
  }
});

test('Rajshahi–Chattogram includes through and connecting journeys with check-in and transfers',()=>{
  const options=intercityOptions('rajshahi','chattogram',names);
  assert.ok(options.some(t=>!t.changes&&t.legs[0].mode==='bus'));
  for(const mode of ['train','air']){
    const t=options.find(t=>t.legs[0].mode===mode);
    assert.equal(t.legs[1].mode,'transfer');
    assert.equal(t.legs[1].stops[0].key,'dhaka');
    assert.equal(t.legs[2].mode,mode);
  }
  assert.ok(options.some(t=>t.legs.map(l=>l.mode).join('/')==='train/transfer/bus'));
  for(const pair of [['dhaka','coxs-bazar'],['rajshahi','dhaka']]){
    const result=intercityOptions(...pair,names);
    assert.equal(result.filter(t=>t.legs[0].mode==='train').length,3);
    assert.ok(result.some(t=>t.legs[0].mode==='air'));
  }
});

test('every sample city pair stays inside its own network and supports all priorities',()=>{
  const divisional=['dhaka','chattogram','rajshahi','khulna','sylhet','barishal','rangpur','mymensingh'];
  for(const id of divisional){
    const c=cities[id];
    assert.ok(c,'Missing divisional city: '+id);
    assert.ok(c.info?.summary && c.info.modes?.length>=4 && c.info.hubs?.length>=2 && c.info.hours && c.info.tips?.length>=2,
      'Incomplete local transport info for '+id);
  }
  for(const [id,c] of Object.entries(cities)){
    if(id==='dhaka')continue;
    assert.ok(c.stops.length>=14,'Expected comprehensive stoppages for '+id);
    for(const a of c.stops)for(const b of c.stops){
      if(a===b)continue;
      const options=localOptions(id,a,b);
      assert.equal(new Set(options.map(t=>t.group)).size,3);
      for(const t of options){
        assert.ok(t.legs.every(l=>l.stops.every(s=>c.stops.includes(s))));
        assert.equal(t.legs[0].stops[0],a);
        assert.equal(t.legs.at(-1).stops.at(-1),b);
        assert.equal(t.minutes,t.legs.reduce((s,l)=>s+l.minutes,4*t.changes));
      }
    }
  }
});

test('bundled OSM road geometries cover all 8 divisional cities and expand stops accurately',()=>{
  const cityRoads=JSON.parse(readFileSync(new URL('../data/cities/roads.json',import.meta.url)));
  const dhakaRoads=JSON.parse(readFileSync(new URL('../data/dhaka-routes.json',import.meta.url)));
  for(const [id,c] of Object.entries(cities)){
    if(id==='dhaka')continue;
    assert.ok(cityRoads[id],'Missing road geometry for '+id);
    for(const line of c.lines){
      for(let i=0;i<line.length-1;i++){
        const lo=Math.min(line[i],line[i+1]),hi=Math.max(line[i],line[i+1]);
        const pts=cityRoads[id][lo+'-'+hi];
        assert.ok(Array.isArray(pts)&&pts.length>=2,id+' missing edge '+lo+'-'+hi);
        for(const [lat,lon] of pts)assert.ok(Number.isFinite(lat)&&Number.isFinite(lon));
      }
    }
  }
  assert.ok(Object.keys(dhakaRoads).length>=150,'Expected Dhaka road edges');
  const b=tileBounds(14,lonToTileX(90.39,14),latToTileY(23.75,14));
  assert.ok(b.north>23.75&&b.south<23.75&&b.west<90.39&&b.east>90.39);
  const expanded=expandRoadPoints([{key:'s0',lat:24.379,lon:88.545},{key:'s1',lat:24.374,lon:88.564}],
    (a,b)=>cityRoads.rajshahi['0-1']);
  assert.ok(expanded.length>2);
});

test('Rajshahi covers major city stoppages, all 9 upazilas, and strict city vs upazila transport rules',()=>{
  const raj=cities.rajshahi;
  assert.ok(raj.stops.length>=60,'Expected expanded Rajshahi city + upazila stoppages');
  for(const name of ['বরেন্দ্র বিশ্ববিদ্যালয়','খড়খড়ি বাইপাস','বেলপুকুর','রেলগেট','বর্ণালী','উপশহর','নওহাটা','গোদাগাড়ী','তানোর','মোহনপুর','বাগমারা','তাহেরপুর','দুর্গাপুর','পুঠিয়া','চারঘাট','বাঘা']){
    assert.ok(raj.stops.some(s=>s.bn.includes(name)),'Missing Rajshahi stoppage: '+name);
  }
  const byName=q=>raj.stops.find(s=>s.bn.includes(q));
  // Intra-city trips: ONLY Shared Easy Bike, Battery Rickshaw, Reserve Easy Bike (+ walk <= 1.5 km); NO ride-sharing/CNG/leguna/city bus
  const isUpz=p=>/উপজেলা|Upazila|নওহাটা|বানেশ্বর|কেশরহাট|সারদা|আড়ানী|গোদাগাড়ী|তানোর|মোহনপুর|বাগমারা|পুঠিয়া|দুর্গাপুর|চারঘাট|বাঘা|বেলপুকুর/i.test(p.bn+' '+p.en);
  const cityStops=raj.stops.filter(s=>!isUpz(s));
  for(const a of cityStops)for(const b of cityStops){
    if(a===b)continue;
    const opts=localOptions('rajshahi',a,b);
    const modes=opts.map(o=>o.legs[0].mode);
    assert.ok(modes.includes('auto')&&modes.includes('rickshaw')&&modes.includes('rauto'),
      'Expected easybike + battery rickshaw + reserve easybike inside Rajshahi city: '+a.bn+' -> '+b.bn);
    for(const banned of ['bike','car','cng','scng','leguna','bus']){
      assert.ok(!modes.includes(banned),'Mode '+banned+' must not appear inside Rajshahi city: '+a.bn+' -> '+b.bn);
    }
  }
  // Short intra-city easybike hop: Shaheb Bazar -> Laxmipur (~৳8-10)
  const shortAuto=localOptions('rajshahi',byName('সাহেব বাজার'),byName('লক্ষ্মীপুর')).find(o=>o.legs[0].mode==='auto');
  assert.ok(shortAuto&&shortAuto.fare>=5&&shortAuto.fare<=10&&shortAuto.high<=15,'Expected ৳5-15 easybike fare for Shaheb Bazar -> Laxmipur');
  // Direct Railgate -> Laxmipur easybike
  const railLax=localOptions('rajshahi',byName('রেলগেট'),byName('লক্ষ্মীপুর')).find(o=>o.legs[0].mode==='auto');
  assert.equal(railLax.changes,0);
  assert.ok(railLax.fare>=8&&railLax.fare<=15);
  // Upazila trip: Shaheb Bazar -> Godagari uses upazila bus, shared CNG, leguna & reserve CNG (no city easybike / no rideshare)
  const godagari=localOptions('rajshahi',byName('সাহেব বাজার'),byName('গোদাগাড়ী'));
  assert.ok(!godagari.some(o=>o.legs[0].mode==='auto'),'City easybike should not be listed for 30+ km upazila highway trip');
  assert.ok(!godagari.some(o=>['bike','car','rickshaw','rauto'].includes(o.legs[0].mode)),'No rideshare/city rickshaw for Godagari highway trip');
  const godaBus=godagari.find(o=>o.legs[0].mode==='bus');
  assert.ok(godaBus&&godaBus.name.includes('উপজেলা')&&godaBus.fare>=65&&godaBus.fare<=110,'Expected realistic Godagari upazila bus fare');
  assert.ok(godagari.some(o=>o.legs[0].mode==='scng'),'Expected shared CNG option for upazila trip');
  assert.ok(godagari.some(o=>o.legs[0].mode==='leguna'),'Expected upazila leguna/Mahindra option for upazila trip');
  assert.ok(godagari.some(o=>o.legs[0].mode==='cng'),'Expected reserve CNG option for upazila trip');
  // Within-upazila pair (Rajabari Hat -> Premtoli Bazar in Godagari) also treated as upazila route
  const withinGoda=localOptions('rajshahi',byName('রাজাবাড়ী'),byName('প্রেমতলী'));
  assert.ok(withinGoda.some(o=>o.legs[0].mode==='scng')&&withinGoda.some(o=>o.legs[0].mode==='leguna'));
});

test('Chattogram covers full city stoppages, universities, Karnaphuli Tunnel, airport and nearby upazilas',()=>{
  const ctg=cities.chattogram;
  assert.ok(ctg.stops.length>=60,'Expected expanded Chattogram city + upazila stoppages');
  for(const name of ['চট্টগ্রাম মেডিকেল','চট্টগ্রাম রেলস্টেশন','নতুন ব্রিজ','অলংকার','হালিশহর','বড়পোল','কর্ণফুলী টানেল','বিমানবন্দর','চট্টগ্রাম বিশ্ববিদ্যালয়','হাটহাজারী','চুয়েট','রাউজান','ভাটিয়ারী','আইআইইউসি','সীতাকুণ্ড','বোয়ালখালী','পটিয়া','আনোয়ারা']){
    assert.ok(ctg.stops.some(s=>s.bn.includes(name)),'Missing Chattogram stoppage: '+name);
  }
  const byName=q=>ctg.stops.find(s=>s.bn.includes(q));
  const gecToCu=localOptions('chattogram',byName('জিইসি মোড়'),byName('চট্টগ্রাম বিশ্ববিদ্যালয়'));
  assert.ok(gecToCu.some(o=>o.legs[0].mode==='bus'),'Expected bus option for GEC -> CU');
  const patengaToAnwara=localOptions('chattogram',byName('পতেঙ্গা'),byName('আনোয়ারা'));
  assert.ok(patengaToAnwara.length>=3,'Expected options for Patenga -> Anwara via Karnaphuli Tunnel');
});

test('safety and robbery awareness covers all 8 cities, metro, intercity modes, and emergency contacts',()=>{
  assert.ok(EMERGENCY_CONTACTS.some(c=>c.number==='999'));
  assert.ok(EMERGENCY_CONTACTS.some(c=>c.number==='109'));
  assert.ok(CORE_SAFETY_ALERTS.length>=5);
  for(const id of ['dhaka','chattogram','rajshahi','khulna','sylhet','barishal','rangpur','mymensingh']){
    assert.ok(CITY_SAFETY[id]?.headline&&CITY_SAFETY[id].points.length>=3,'Missing city safety for '+id);
  }
  assert.ok(METRO_SAFETY.points.length>=3);
  const riverTrip=getIntercitySafety('dhaka','barishal',{legs:[{mode:'bus'}]});
  assert.ok(riverTrip.points.some(p=>/ডাকাতি/.test(p)));
  assert.ok(riverTrip.points.some(p=>/লঞ্চ|নৌপথ/.test(p)));
  const trainTrip=getIntercitySafety('dhaka','rajshahi',{legs:[{mode:'train'}]});
  assert.ok(trainTrip.points.some(p=>/ট্রেনে/.test(p)));
});

test('Dhaka-to-district bus routes cover all 61 highway-connected districts with non-AC & AC fares',()=>{
  const dhakaBusRoutes=roads.filter(([a,b])=>a==='dhaka'||b==='dhaka');
  assert.equal(dhakaBusRoutes.length,61,'Expected all 61 direct highway districts from Dhaka');
  for(const dest of ['bogura','dinajpur','panchagarh','pabna','kushtia','satkhira','patuakhali','bandarban','rangamati','khagrachhari','cumilla','noakhali','sunamganj','jamalpur','faridpur','gopalganj']){
    const opts=intercityOptions('dhaka',dest,names).filter(o=>!o.changes&&o.legs[0].mode==='bus'&&!o.generic);
    assert.equal(opts.length,2,'Expected non-AC and AC direct bus options for Dhaka ↔ '+dest);
    assert.ok(opts[0].fare>0&&opts[1].fare>opts[0].fare,'AC fare should exceed non-AC fare for '+dest);
  }
});

test('Bangladesh Railway covers nationwide intercity routes with latest post-May 2024 fares',()=>{
  assert.ok(trains.length>=50,'Expected nationwide Bangladesh Railway intercity coverage');
  for(const [a,b] of [['dhaka','coxs-bazar'],['dhaka','khulna'],['dhaka','panchagarh'],['dhaka','sylhet'],['dhaka','dinajpur'],['chattogram','sylhet'],['chattogram','mymensingh'],['rajshahi','panchagarh'],['khulna','nilphamari'],['rajshahi','gopalganj']]){
    const opts=intercityOptions(a,b,names).filter(o=>!o.changes&&o.legs[0].mode==='train');
    assert.ok(opts.length>=2,'Expected direct Bangladesh Railway options for '+a+' ↔ '+b);
    assert.ok(opts[0].fare>0&&opts[0].high>=opts[0].fare);
  }
});

test('Dhaka future rail dataset covers under-construction MRT lines, monorail priority routes, interchanges, and offline tiles',()=>{
  const ids=new Set(FUTURE_RAIL_LINES.map(l=>l.id));
  const {tiles}=JSON.parse(readFileSync(new URL('../data/dhaka.json',import.meta.url)));
  for(const id of ['mrt6-ext','mrt1-airport','mrt1-purbachal','mrt5-north','mrt5-south','mrt2','mrt4','mono-mr9','mono-mr18','mono-mr6']){
    assert.ok(ids.has(id),'Missing future Dhaka transit line: '+id);
  }
  for(const line of FUTURE_RAIL_LINES){
    assert.ok(FUTURE_STATUS_META[line.status],'Unknown status: '+line.status);
    assert.ok(line.structureBn,line.id+' missing structureBn');
    assert.ok(line.stops.length>=2,line.id+' must list stations');
    for(const s of line.stops){
      assert.ok(s.bn&&s.en&&Number.isFinite(s.lat)&&Number.isFinite(s.lon));
      const u=(4096*(s.lon+180)/360-3074)*1024;
      const v=(2048*(1-Math.asinh(Math.tan(s.lat*Math.PI/180))/Math.PI)-1767)*1024;
      assert.ok(tiles.some(({a,b,coarse})=>{
        const size=coarse?2048:1024;
        return a<=u&&u<a+size&&b<=v&&v<b+size;
      }),line.id+' '+s.en+' missing offline tile');
    }
  }
  assert.ok(FUTURE_INTERCHANGES.length>=6,'Expected major Dhaka MRT/Monorail interchange hubs');
  for(const hubId of ['kamalapur','notun-bazar','gabtoli']){
    const hub=FUTURE_INTERCHANGES.find(h=>h.id===hubId);
    assert.ok(hub,'Missing interchange hub: '+hubId);
    assert.ok(getFutureInterchangeLines(hub).length>=3,'Expected >=3 connecting future lines at '+hubId);
  }
});
