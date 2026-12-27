import test from 'node:test';
import assert from 'node:assert/strict';
import {focalZoom,streetEdge} from '../assets/js/map-tiles.js';
import {trains} from '../data/intercity/routes.js';
import {detailedRoad,railPath} from '../assets/js/road-map.js';
import {journeys,sections} from '../data/intercity/roads.js';
import {cities} from '../data/cities/local.js';
import {stations} from '../assets/js/journey.js';
import {distance} from '../assets/js/router.js';

test('zoom and pinch preserve the point under the hand',()=>{
  const r={left:100,top:20,width:500,height:400};
  const st={zoom:1,u:2,midX:400,midY:100,dx:10,dy:40};
  assert.deepEqual(focalZoom(r,st,2,400,100),[2,60,-80]);
  assert.deepEqual(focalZoom(r,st,2,405,120),[2,55,-100]);
});

test('street detail agrees with every overview section and preserves extra bends',()=>{
  for(const [id,flat] of sections.entries()){
    const pts=detailedRoad([id]);
    assert.ok(pts.length>=2);
    for(const i of [0,-1]){
      const [x,y]=pts.at(i);
      assert.ok(Math.abs(x-flat.at(i*2)/10)<.06&&Math.abs(y-flat.at(i*2+1)/10)<.06);
    }
  }
  const ids=journeys['rajshahi/chattogram'][2];
  assert.ok(detailedRoad(ids).length>ids.reduce((sum,id)=>sum+sections[id].length/2,0));
});

test('each listed rail corridor follows mapped track in both directions',()=>{
  for(const [a,b] of trains){
    const stops=[{key:a},{key:b}];
    const forward=railPath(stops);
    const back=railPath(stops.reverse());
    assert.ok(forward?.geometry.length>10,a+' / '+b);
    assert.deepEqual(forward.geometry,back.geometry.reverse());
    if([a,b].includes('sylhet'))assert.equal(forward.gap+back.gap,forward.geometry.length-2);
  }
});

test('all sample city stop pairs have directed paths',()=>{
  for(const [key,c] of Object.entries(cities)){
    if(!c.stops)continue;
    for(const a of c.stops)for(const b of c.stops){
      if(a===b)continue;
      const pts=streetEdge(key,a,b);
      assert.ok(pts?.length>=2,key+' '+a.key+' '+b.key);
    }
  }
});

test('Line 6 stays on a continuous alignment between passenger stations',()=>{
  let km=0;
  for(let i=1;i<stations.length;i++){
    const route=streetEdge('dhaka',stations[i-1],stations[i],'metro');
    const p=route.map(([lat,lon])=>({lat,lon}));
    const sum=p.slice(1).reduce((s,q,j)=>s+distance(q,p[j]),0);
    assert.ok(sum>0&&sum<3,'station '+i+' '+sum);
    km+=sum;
  }
  assert.ok(km>18&&km<21,km);
});
