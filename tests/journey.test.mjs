import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {coverage, stations, nearest, route} from '../assets/js/journey.js';
import {filterRecords} from '../assets/js/data-engine.js';
import {network} from '../assets/js/router.js';

const load = file => JSON.parse(readFileSync(new URL('../data/'+file+'.json',import.meta.url)));
const locations=load('locations');
const {records}=load('transport-records');

test('district paths match all 64 locations and fit the compressed map budget',()=>{
  const map=load('district-map');
  assert.equal(Object.keys(map).length,64);
  for(const {id} of locations.districts) assert.match(map[id],/^M[0-9M ,Z]+Z$/);
  assert.ok(gzipSync(JSON.stringify(map)).length<250000);
});

test('all planning stops are served, inside Greater Dhaka (Dhaka/Gazipur/Narayanganj) and covered by offline tiles',()=>{
  const {stops,edges}=network(load('bus-network'));
  const {tiles}=load('dhaka');
  const dmap=load('district-map');
  const rings=['dhaka','gazipur','narayanganj'].flatMap(id=>
    dmap[id].split('Z').filter(Boolean).map(ring=>
      [...ring.matchAll(/(\d+),(\d+)/g)].map(([,x,y])=>[Number(x),Number(y)])));
  for(const s of stops.values()){
    assert.ok(edges.get(s.key).length,s.en);
    // Same district projection and even-odd polygon fill as the SVG atlas.
    const x=(s.lon-88)*910, y=(27-s.lat)*1000;
    let inside=false;
    for(const ring of rings){
      for(let i=0;i<ring.length;i++){
        const [a,b]=ring[i], [c,d]=ring[(i+1)%ring.length];
        if((b>y)!==(d>y) && x<a+(c-a)*(y-b)/(d-b))inside=!inside;
      }
    }
    assert.ok(inside,s.en+' outside Greater Dhaka');
    const u=(4096*(s.lon+180)/360-3074)*1024;
    const v=(2048*(1-Math.asinh(Math.tan(s.lat*Math.PI/180))/Math.PI)-1767)*1024;
    assert.ok(tiles.some(({a,b,coarse})=>{
      const size=coarse?2048:1024;
      return a<=u && u<a+size && b<=v && v<b+size;
    }),s.en+' missing offline tile');
  }
});

test('national sources can be excluded at any zoom and cannot create local coverage',()=>{
  for(const filters of [{},{divisionId:'dhaka'},{districtId:'dhaka'}]) {
    const result=filterRecords(records,locations,{...filters,includeNational:false});
    assert.ok(result.length && result.every(r=>r.scope!=='national'));
  }
  assert.equal(coverage(records,'rajshahi'),'missing');
  assert.equal(coverage(records,'dhaka'),'pending');
  assert.equal(coverage(records,'sylhet'),'missing');
});

test('metro paths work in both directions without altering station order',()=>{
  assert.equal(stations.length,16);
  assert.deepEqual(route(4,6).map(s=>s.id),[4,5,6]);
  assert.deepEqual(route(6,4).map(s=>s.id),[6,5,4]);
  assert.equal(route(0,15).length,16);
  for(const pair of [[3,3],[-1,3],[5,16],[null,2]]) assert.deepEqual(route(...pair),[]);
});

test('each station is the closest match at its own coordinates',()=>{
  for(const s of stations) {
    const [closest]=nearest(s.lat,s.lon);
    assert.equal(closest.id,s.id);
    assert.equal(closest.km,0);
  }
});

test('blocked storage preserves multiple saves in memory',async()=>{
  globalThis.window=new EventTarget();
  try {
    const {
      toggleSavedId,
      getSavedIds,
      getLastLocalTrip,
      setLastLocalTrip,
      getLastCityTrip,
      setLastCityTrip,
      getLastMetroTrip,
      setLastMetroTrip,
      getLastIntercityTrip,
      setLastIntercityTrip,
      getSavedCityTrips,
      toggleSavedCityTrip,
      getRecentCityTrips,
      pushRecentCityTrip,
      clearRecentCityTrips
    }=await import('../assets/js/storage.js');
    assert.deepEqual(getLastLocalTrip(),[null,null]);
    assert.deepEqual(getLastCityTrip('rajshahi'),['','']);
    assert.deepEqual(getLastMetroTrip(),[null,null]);
    assert.deepEqual(getLastIntercityTrip(),['','']);
    assert.deepEqual(getSavedCityTrips(),[]);
    assert.deepEqual(getRecentCityTrips('sylhet'),[]);
    toggleSavedId('a');
    toggleSavedId('b');
    assert.deepEqual(getSavedIds(),['a','b']);
    toggleSavedId('a');
    assert.deepEqual(getSavedIds(),['b']);
    setLastLocalTrip({key:'b3'},{key:'m15'});
    assert.deepEqual(getLastLocalTrip(),[{key:'b3'},{key:'m15'}]);
    setLastCityTrip('rajshahi','6','5');
    assert.deepEqual(getLastCityTrip('rajshahi'),['6','5']);
    assert.deepEqual(getLastCityTrip('sylhet'),['','']);
    setLastMetroTrip(5,12);
    assert.deepEqual(getLastMetroTrip(),[5,12]);
    setLastIntercityTrip('rajshahi','chattogram');
    assert.deepEqual(getLastIntercityTrip(),['rajshahi','chattogram']);
    toggleSavedCityTrip('sylhet','4','1');
    assert.deepEqual(getSavedCityTrips(),[['sylhet','4','1']]);
    toggleSavedCityTrip('sylhet','4','1');
    assert.deepEqual(getSavedCityTrips(),[]);
    pushRecentCityTrip('barishal','2','13');
    assert.deepEqual(getRecentCityTrips('barishal'),[['2','13']]);
    clearRecentCityTrips('barishal');
    assert.deepEqual(getRecentCityTrips('barishal'),[]);
  } finally {delete globalThis.window;}
});

test('activation removes only stale caches from this installation',async()=>{
  const {runInNewContext}=await import('node:vm');
  const scope='https://example.org/JonoJatra/';
  const prefix='jonojatra-'+scope+':';
  const stale=prefix+'old';
  const removed=[];
  const handlers={};
  runInNewContext(readFileSync(new URL('../sw.js',import.meta.url),'utf8'),{
    self:{registration:{scope},clients:{claim(){}},addEventListener(name,fn){ handlers[name]=fn; }},
    caches:{keys:async()=>[stale,prefix+'jonojatra-v0.6.6-local-5','other-site','jonojatra-https://example.org/other/:old'],
      delete:key=>removed.push(key)}
  });
  let work;
  handlers.activate({waitUntil(promise){work=promise;}});
  await work;
  assert.deepEqual(removed,[stale]);
});

test('service worker waits on update and activates immediately on skip-waiting message',async()=>{
  const {runInNewContext}=await import('node:vm');
  const scope='https://example.org/JonoJatra/';
  const swCode=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
  let skipped=0;
  const handlers={};
  const posted=[];
  runInNewContext(swCode,{
    self:{
      registration:{scope,active:{state:'activated'}},
      skipWaiting(){skipped++;return Promise.resolve();},
      clients:{claim(){}},
      addEventListener(name,fn){handlers[name]=fn;}
    },
    caches:{open:async()=>({addAll:async()=>{},match:async()=>true}),keys:async()=>[]}
  });
  let p;
  handlers.install({waitUntil(promise){p=promise;}});
  await p;
  assert.equal(skipped,0,'Should wait for user confirmation when an active worker already exists');
  handlers.message({data:{type:'get-version'},ports:[{postMessage(msg){posted.push(msg);}}]});
  assert.equal(posted.length,1);
  assert.match(posted[0].version,/^jonojatra-v/);
  handlers.message({data:{type:'skip-waiting'},waitUntil(promise){p=promise;}});
  await p;
  assert.equal(skipped,1,'Should call skipWaiting when user clicks update');
});


test('Dhaka geometry provides local streets, labels and interchange layers',()=>{
  const {tiles,places,hubs}=load('dhaka');
  assert.equal(tiles.filter(t=>!t.coarse).length,20);
  assert.ok(tiles.some(t=>t.coarse));
  assert.ok(places.length && tiles.some(t=>t.paths.main && t.paths.water));
  for(const tile of tiles) for(const path of Object.values(tile.paths)) {
    assert.match(path,/^M[-0-9M ,Z]+$/);
  }
  for(const mode of ['station','ferry_terminal']) assert.ok(hubs.some(h=>h[4]===mode));
});

test('every metro endpoint pair gives a reversible sequence and a correct stop count',()=>{
  for(const a of stations) for(const b of stations) {
    if(a.id===b.id)continue;
    const stops=route(a.id,b.id);
    assert.equal(stops.length-1,Math.abs(a.id-b.id));
    assert.deepEqual(stops,route(b.id,a.id).reverse());
  }
});
