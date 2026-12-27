import test from 'node:test';
import assert from 'node:assert/strict';
import {readFix, nearby, canConfirm, track, stopGPS, tracking} from '../assets/js/gps.js';
import {stations} from '../assets/js/journey.js';

const fix = (timestamp, accuracy=15) => ({
  timestamp, coords:{latitude:23.8084,longitude:90.3682,accuracy}
});

test('GPS accepts fresh coordinates and rejects stale or malformed fixes',()=>{
  const now=Date.now();
  assert.equal(readFix(fix(now),now).accuracy,15);
  assert.equal(readFix(fix(now-15000),now),null);
  assert.equal(readFix(fix(now+5000),now),null);
  assert.equal(readFix(fix(now,-1),now),null);
  const bad=fix(now);
  bad.coords.longitude=NaN;
  assert.equal(readFix(bad,now),null);
});

test('nearby stations are ranked by distance within 2 km and confirmations need an unambiguous fix',()=>{
  const point=readFix(fix(Date.now()));
  const matches=nearby(point,stations);
  assert.equal(matches[0].stop.id,5);
  assert.equal(matches[0].km,0);
  assert.ok(matches.every((m,i)=>m.km<=2&&(!i||m.km>=matches[i-1].km)));
  assert.equal(canConfirm(point,matches),true);
  assert.equal(canConfirm(point,[{km:.1},{km:.12}]),false);
  assert.equal(canConfirm(point,[{km:.24}]),false);
  assert.equal(canConfirm({...point,accuracy:130},matches),false);
  assert.deepEqual(nearby({lat:22,lon:91},stations),[]);
});

test('GPS cancels previous watches, ignores late updates and handles loss of precision and permission',t=>{
  const callbacks=[], cleared=[], updates=[], messages=[];
  const geo={
    watchPosition(ok,error,opts){
      assert.ok(opts.enableHighAccuracy);
      assert.equal(opts.maximumAge,0);
      callbacks.push({ok,error});
      return callbacks.length-1;
    },
    clearWatch(id){cleared.push(id);}
  };
  const old=Object.getOwnPropertyDescriptor(globalThis,'navigator');
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{geolocation:geo}});
  t.after(()=>{
    stopGPS();
    if(old)Object.defineProperty(globalThis,'navigator',old);
    else delete globalThis.navigator;
  });
  const button={setAttribute(){}};
  const start=once=>track(button,p=>updates.push(p),m=>messages.push(m),()=>{},once);
  const now=Date.now();
  start(false);
  callbacks[0].ok(fix(now-500));
  callbacks[0].ok(fix(now-900));
  callbacks[0].ok(fix(now-400,350));
  assert.match(messages.at(-1),/দুর্বল/);
  assert.equal(updates.length,1);
  start(false);
  callbacks[0].ok(fix(now-100));
  callbacks[1].error({code:2});
  assert.ok(tracking(button));
  callbacks[1].ok(fix(now-50));
  callbacks[1].error({code:1});
  assert.match(messages.at(-1),/অনুমতি/);
  assert.equal(tracking(button),false);
  start(true);
  callbacks[2].ok(fix(now));
  assert.equal(tracking(button),false);
  assert.deepEqual(cleared,[0,1,2]);
  assert.equal(updates.length,3);
});
