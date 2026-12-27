import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {network,findTrips,directions} from '../assets/js/router.js';
import {confidence,budget,alertDue} from '../assets/js/commute.js';
import {localLink,terminalStops} from '../assets/js/connections.js';
import {cities} from '../data/cities/local.js';
import {startTime,displayClock} from '../assets/js/planning.js';

const data=JSON.parse(readFileSync(new URL('../data/bus-network.json',import.meta.url)));
const stops={a:['A','A',24,90],b:['B','B',24.01,90],c:['C','C',24.02,90],d:['D','D',24.01,90.025]};
const forward={stops:['a','b','c'],source:'test',reviewed:'2026-01-01'};
const route=(net,a,b,opts)=>findTrips(net,net.stops.get(a),net.stops.get(b),'bus','normal',opts);

test('explicit directions do not infer missing stops or a return service',()=>{
  const net=network({stops,lines:[['Bus',forward.stops,[forward]]]});
  assert.deepEqual(route(net,'c','a'),[]);
  assert.match(confidence(route(net,'a','c')[0].legs[0]),/test/);
  const both=network({stops,lines:[['Bus',forward.stops,[forward,{stops:['c','d','a']}]]]});
  assert.deepEqual(route(both,'c','b'),[]);
  const back=route(both,'c','a')[0].legs[0];
  assert.equal(back.stops[1].key,'d');
  assert.match(confidence(back),/অনিশ্চিত/);
});
test('all bundled bus directions use known stops and complete review metadata',()=>{
  for(const row of data.lines.flatMap(directions)){
    assert.ok(row.keys.length>=2);
    assert.ok(row.keys.every(k=>data.stops[k]||/^m([0-9]|1[0-5])$/.test(k)));
    if(row.review)assert.ok(Number.isFinite(Date.parse(row.review.date)));
  }
});
test('direct filtering still permits access walks but excludes transfers',()=>{
  const net=network({stops,lines:[['A',['a','b']],['B',['b','c']]]});
  assert.equal(route(net,'a','c')[0].changes,1);
  assert.deepEqual(route(net,'a','c',{directOnly:true}),[]);
  const [t]=findTrips(net,{lat:24.001,lon:90},net.stops.get('b'),'bus','normal',{directOnly:true});
  assert.ok(t.walkKm>0);
});
test('walking priority retains a slower, less walking option',()=>{
  const net=network({stops,lines:[['A',['a','d','b','c']],['B',['b','c']]]});
  const start={lat:24.002,lon:90},end=net.stops.get('c');
  const fastest=findTrips(net,start,end,'bus','light')[0];
  const shortest=findTrips(net,start,end,'bus','light',{lessWalking:true})[0];
  assert.ok(shortest.walkKm<fastest.walkKm && shortest.minutes>fastest.minutes);
});
test('commute estimates support return costs and previous day preparation',()=>{
  const t={fare:39,high:45,minutes:50,changes:2};
  assert.deepEqual(budget(t,22),[1716,1980]);
  assert.equal(startTime(60,t,15,10),-25);
  assert.match(displayClock(-25),/আগের দিন/);
});
test('alerts require recent, accurate fixes within the warning radius',()=>{
  const p={time:1000,accuracy:25};
  assert.equal(alertDue(p,.32,1100),true);
  assert.equal(alertDue(p,.34,1100),false);
  assert.equal(alertDue(p,.1,16000),false);
  assert.equal(alertDue({...p,accuracy:110},.1,1100),false);
});
test('terminal matching avoids district centre substitutions',()=>{
  const {stops}=cities.rajshahi;
  const [terminal]=terminalStops(stops,'রাজশাহী রেলস্টেশন');
  assert.ok(localLink('rajshahi',stops[0],terminal).minutes>0);
  assert.deepEqual(terminalStops(stops,'রাজশাহী'),[]);
  assert.equal(localLink('rajshahi',terminal,terminal),null);
});
