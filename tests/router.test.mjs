import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {network,findTrips,distance} from '../assets/js/router.js';

const data=JSON.parse(readFileSync(new URL('../data/bus-network.json',import.meta.url)));
const net=network(data);
const stop=id=>net.stops.get(id);
const trips=(a,b,mode)=>findTrips(net,stop(a),stop(b),mode);

test('Dhaka service segments have connected, distinct and local stop references',()=>{
  assert.equal(data.lines.length,26);
  assert.equal(net.stops.size,107);
  for(const [name,ids] of data.lines){
    assert.equal(ids.length,new Set(ids).size,name);
    for(let j=1;j<ids.length;j++) {
      const km=distance(stop(ids[j-1]),stop(ids[j]));
      assert.ok(km>0 && km<3.2,name+' '+km);
    }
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
  assert.equal(fast.minutes,59);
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
