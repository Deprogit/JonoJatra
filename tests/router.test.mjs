import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {network,findTrips,easiestMetroRoute,buildMetroAssistedTrip,matchingFutureRail,distance,metroEstimate,busEstimate} from '../assets/js/router.js';
import {FUTURE_RAIL_LINES} from '../data/future-rail.js';

const data=JSON.parse(readFileSync(new URL('../data/bus-network.json',import.meta.url)));
const net=network(data);
const stop=id=>net.stops.get(id);
const trips=(a,b,mode)=>findTrips(net,stop(a),stop(b),mode);

test('Dhaka service segments have connected, distinct and local stop references',()=>{
  assert.equal(data.lines.length,47);
  assert.equal(net.stops.size,199);
  for(const [name,ids] of data.lines){
    assert.equal(ids.length,new Set(ids).size,name);
    for(let j=1;j<ids.length;j++) {
      const km=distance(stop(ids[j-1]),stop(ids[j]));
      assert.ok(km>0 && km<7.5,name+' '+km);
    }
  }
});

test('Greater Dhaka corridors connect Dhaka city with Gazipur, Savar, Narayanganj, Purbachal and Keraniganj/Dohar',()=>{
  for(const [a,b,label] of [
    ['m15','g12','Motijheel -> Gazipur Chowrasta'],
    ['m10','g14','Farmgate -> Joydebpur / Gazipur Sadar'],
    ['b3','sv5','Mirpur 1 -> Savar Bazar'],
    ['d18','sv9','Gabtoli -> Dhamrai'],
    ['d26','sv11','Abdullahpur -> DEPZ'],
    ['b96','ng9','Gulistan -> Narayanganj Chashara'],
    ['b13','ng14','Kuril -> Purbachal Kanchan'],
    ['d1','d18','Sadarghat -> Gabtoli'],
    ['b96','kr11','Gulistan -> Dohar / Joypara']
  ]){
    const res=trips(a,b);
    assert.ok(res.length>=1,'Expected route for '+label);
    assert.ok(res[0].fare>0 && res[0].minutes>0,label);
  }
});

test('Mirpur 1 to Motijheel offers a direct bus and a faster metro transfer',()=>{
  const list=trips('b3','m15');
  const fast=list[0];
  assert.equal(fast.changes,1);
  assert.equal(fast.legs[0].stops.at(-1).key,'m5');
  assert.equal(fast.legs[1].mode,'metro');
  assert.ok(list.some(x=>x.changes===0&&x.fare<fast.fare));
  assert.equal(fast.fare,70);
  assert.equal(fast.minutes,57);
  assert.deepEqual(list.map(t=>[t.minutes,t.fare]),[[57,70],[93,50],[97,39]]);
});

test('MRT estimates are symmetric and consistent across all 240 directed trips',()=>{
  for(let i=0;i<16;i++) for(let j=0;j<16;j++) {
    const cost=metroEstimate(i,j);
    if(i===j){assert.equal(cost,null);continue;}
    assert.deepEqual(cost,metroEstimate(j,i));
    const [trip]=trips('m'+i,'m'+j,'metro');
    assert.equal(trip.fare,cost.fare);
    assert.equal(trip.minutes,cost.ride+6);
    assert.equal(trip.changes,0);
  }
  assert.equal(metroEstimate(0,15).ride,35);
  assert.equal(metroEstimate(8,15).fare,50);
  assert.equal(metroEstimate(10,14).fare,30);
  assert.equal(metroEstimate(2,5).fare,30);
  assert.equal(metroEstimate(13,14).fare,20);
  assert.equal(metroEstimate(16,1),null);
});

test('traffic alters bus ride time without altering fares, rail times or the network',()=>{
  assert.equal(busEstimate(1).fare,10);
  assert.equal(busEstimate(10).fare,27);
  const variants=['heavy','light','normal'].map(t=>findTrips(net,stop('b3'),stop('m15'),'all',t)[0]);
  assert.deepEqual(variants.map(t=>t.minutes),[65,52,57]);
  for(const trip of variants){
    assert.equal(trip.fare,70);
    assert.equal(trip.legs[1].minutes,29);
    assert.equal(trip.minutes,trip.legs.reduce((n,l)=>n+l.wait+l.ride,4));
  }
});

test('nearby bus stops connect to metro on foot in either direction',()=>{
  const [out]=trips('b111','m15','metro');
  const [back]=trips('m15','b111','metro');
  assert.deepEqual(out.legs.map(l=>l.mode),['walk','metro']);
  assert.equal(out.legs[1].stops[0].key,'m10');
  assert.equal(out.fare,30);
  assert.equal(out.minutes,back.minutes);
  assert.equal(out.changes,0);
  assert.equal(back.legs.at(-1).mode,'walk');
});

test('mode restrictions and opposite directions use the intended service',()=>{
  assert.equal(trips('b3','m15','metro').length,0);
  assert.ok(trips('m15','b3','bus').every(t=>t.legs.every(l=>l.mode==='bus')));
  const metro=trips('m15','m0','metro')[0];
  assert.equal(metro.fare,100);
  assert.equal(metro.legs[0].stops[1].key,'m14');
});

test('map and GPS access include walking and reject locations beyond coverage',()=>{
  const a={lat:stop('b3').lat+.001,lon:stop('b3').lon};
  const b={lat:stop('m15').lat,lon:stop('m15').lon-.001};
  const list=findTrips(net,a,b);
  assert.ok(list.length);
  for(const t of list) {
    assert.equal(t.legs[0].mode,'walk');
    assert.equal(t.legs.at(-1).mode,'walk');
    assert.equal(t.fare,t.legs.reduce((sum,l)=>sum+l.fare,0));
    assert.equal(t.minutes,t.legs.reduce((sum,l)=>sum+l.minutes,4*t.changes));
    assert.ok(t.changes<=2);
    for(let i=1;i<t.legs.length;i++)assert.equal(t.legs[i].stops[0],t.legs[i-1].stops.at(-1));
  }
  assert.deepEqual(findTrips(net,a,a),[]);
  assert.deepEqual(findTrips(net,{lat:22,lon:91},b),[]);
});

test('easiestMetroRoute selects the lowest-transfer operational MRT-6 option and matchingFutureRail finds upcoming MRT/Monorail corridors',()=>{
  const list=trips('b3','m15');
  const bestMetro=easiestMetroRoute(list);
  assert.ok(bestMetro && bestMetro.legs.some(l=>l.mode==='metro'));
  assert.equal(bestMetro.changes,1);
  assert.equal(bestMetro.minutes,57);
  const directMetro=easiestMetroRoute(trips('m5','m15'));
  assert.ok(directMetro && directMetro.changes===0 && directMetro.legs[0].mode==='metro');
  // Airport -> Kamalapur matches MRT Line 1 (under-construction)
  const mrt1=matchingFutureRail({lat:23.851,lon:90.408},{lat:23.732,lon:90.426},FUTURE_RAIL_LINES);
  assert.ok(mrt1 && mrt1.line.id==='mrt1-airport');
  // Distant / unrelated coordinates return null
  assert.equal(matchingFutureRail({lat:22.35,lon:91.82},{lat:24.36,lon:88.60},FUTURE_RAIL_LINES),null);
  // Feeder-assisted MRT Line 6 routes cover Greater Dhaka trips where direct 3-leg bus+metro fails (e.g. Jirabo/Ashulia -> Gulistan/Sayedabad, Gazipur -> Sayedabad, Airport -> Motijheel)
  for(const [a,b,label] of [
    ['sv12','b96','Jirabo -> Gulistan'],
    ['sv13','b131','Ashulia -> Sayedabad'],
    ['g12','b131','Gazipur -> Sayedabad'],
    ['b33','m15','Airport -> Motijheel'],
    ['d1','m0','Sadarghat -> Uttara North'],
    ['ng9','m5','Narayanganj Chashara -> Mirpur 10']
  ]){
    const assisted=buildMetroAssistedTrip(net,stop(a),stop(b),'normal');
    assert.ok(assisted && assisted.legs.some(l=>l.mode==='metro'),'Expected feeder+MRT-6 option for '+label);
    assert.ok(assisted.fare>0 && assisted.minutes>0,label);
  }
  // Short same-suburb non-metro corridor (Gazipur -> Tongi) must NOT force a backward metro detour
  assert.equal(buildMetroAssistedTrip(net,stop('g12'),stop('g2'),'normal'),null);
});
