import {stations} from './journey.js';

// Walking connectors are proximity estimates, never pedestrian street directions.
export function distance(a,b) {
  const rad=Math.PI/180;
  const d=Math.sin((a.lat-b.lat)*rad/2)**2+
    Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((a.lon-b.lon)*rad/2)**2;
  return 12742*Math.asin(Math.sqrt(d));
}

export function network(data) {
  const stops=new Map(stations.map(s=>['m'+s.id,{...s,key:'m'+s.id}]));
  for(const [key,[bn,en,lat,lon]] of Object.entries(data.stops)) {
    stops.set(key,{key,bn,en,lat,lon});
  }
  const edges=new Map([...stops.keys()].map(key=>[key,[]]));
  const metro=stations.map(s=>'m'+s.id);
  for(const [name,keys] of [['MRT Line 6',metro],...data.lines]) {
    const rail=keys===metro;
    for(const sequence of [keys,[...keys].reverse()]) {
      const line=sequence.map(key=>stops.get(key));
      for(let i=0;i<line.length-1;i++) {
        let km=0;
        for(let j=i+1;j<line.length;j++) {
          km+=distance(line[j-1],line[j])*(rail?1.10:1.18);
          const fare=rail?Math.min(100,Math.max(20,Math.round(km/2)*10)):Math.max(10,Math.round(2.7*km));
          const ride=rail?Math.round(2.5*(j-i)):Math.ceil(km*6);
          const wait=rail?6:10;
          edges.get(line[i].key).push({name,mode:rail?'metro':'bus',stops:line.slice(i,j+1),
            direction:line.at(-1),fare,minutes:ride+wait,wait,km});
        }
      }
    }
  }
  return {stops,edges};
}

function walk(a,b) {
  const km=distance(a,b)*1.25;
  return {mode:'walk',name:'হাঁটা',stops:[a,b],km,minutes:Math.ceil(km*15),fare:0,wait:0};
}
function access(net,place) {
  if(net.stops.has(place.key))return [net.stops.get(place.key)];
  return [...net.stops.values()].filter(s=>distance(s,place)<=1)
    .sort((a,b)=>distance(a,place)-distance(b,place)).slice(0,6);
}
function extend(prev,leg,change=0) {
  return {legs:[...prev.legs,leg],fare:prev.fare+leg.fare,
    minutes:prev.minutes+leg.minutes+change,changes:prev.changes+(change?1:0)};
}

// One round per vehicle. A ride edge can span any number of listed stops.
export function findTrips(net,from,to,mode='all') {
  if(!from||!to||distance(from,to)<0.015)return [];
  const starts=access(net,from),ends=access(net,to);
  const blank={legs:[],minutes:0,fare:0,changes:0};
  const results=[];
  for(const cost of [p=>p.minutes,p=>p.fare*1000+p.minutes]) {
    let frontier=new Map(starts.map(s=>[s.key,s.key===from.key?blank:extend(blank,walk(from,s))]));
    for(let round=0;round<3;round++) {
      const next=new Map();
      for(const [id,prev] of frontier) {
        for(const leg of net.edges.get(id)) {
          if(mode!=='all'&&leg.mode!==mode)continue;
          if(prev.legs.some(l=>l.name===leg.name))continue;
          const target=leg.stops.at(-1).key;
          const option=extend(prev,leg,round?4:0);
          const best=next.get(target);
          if(!best||cost(option)<cost(best))next.set(target,option);
        }
      }
      for(const end of ends) {
        const p=next.get(end.key);
        if(p)results.push(end.key===to.key?p:extend(p,walk(end,to)));
      }
      frontier=next;
    }
  }
  const ordered=results.sort((a,b)=>a.minutes-b.minutes||a.fare-b.fare);
  const distinct=new Map();
  for(const p of ordered) {
    const key=p.legs.map(l=>l.name+'-'+l.stops.at(-1).key).join('/');
    if(!distinct.has(key))distinct.set(key,p);
  }
  return [...distinct.values()].filter(p=>!ordered.some(q=>
    q.minutes<=p.minutes && q.fare<=p.fare && q.changes<=p.changes &&
    (q.minutes<p.minutes||q.fare<p.fare||q.changes<p.changes)));
}
