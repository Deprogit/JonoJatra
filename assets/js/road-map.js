import rail from '../../data/intercity/rail.js';
import detail from '../../data/intercity/road-detail.js';
import {sections,journeys,crossings,lengths} from '../../data/intercity/roads.js';
import {centres,junctions} from '../../data/intercity/hubs.js';

const ferries=new Set(crossings);
export const project=p=>[(p.lon-88)*910,(27-p.lat)*1000];
const places=Object.entries({...centres,...junctions}).map(([key,[lat,lon]])=>[key,...project({lat,lon})]);
const coordinates=flat=>{
  const points=[];
  for(let i=0;i<flat.length;i+=2)points.push([flat[i]/10,flat[i+1]/10]);
  return points;
};
// Decode just the selected corridor. Keep the overview small for fare comparisons.
function decode(flat,points=[]){
  let x=0,y=0;
  for(let i=0;i<flat.length;i+=2){
    x+=flat[i];y+=flat[i+1];
    if(i||!points.length)points.push([x/100,y/100]);
  }
  return points;
}
export function detailedRoad(ids){
  const points=[];
  for(const id of ids)decode(detail[id],points);
  return points;
}

export function railPath(stops){
  const a=stops[0],b=stops.at(-1);
  const direct=rail[a.key+'/'+b.key];
  const entry=direct||rail[b.key+'/'+a.key];
  if(!entry)return null;
  const [flat,labels,index]=entry;
  const geometry=decode(flat);
  const mapped=stops.slice(1,-1).filter(p=>p.key in labels).map(p=>marker(p,geometry[labels[p.key]]));
  if(!direct)geometry.reverse();
  const gap=index==null?null:direct?index:geometry.length-2-index;
  return {geometry,gap,stops:[marker(a,geometry[0]),...mapped,marker(b,geometry.at(-1))]};
}
let background;
export function highwayLayer(){
  return background??=sections.map((s,i)=>ferries.has(i)?'':'M'+coordinates(s).join(' ')).join('');
}

function marker(point,[x,y]){
  return {...point,lon:88+x/910,lat:27-y/1000};
}

// Match nearby towns to the route in travel order. These are landmarks, not scheduled stops.
function landmarks(points,from,to,point,preferred){
  const near=[];
  for(const [key,x,y] of places){
    if(key===from.key||key===to.key)continue;
    let best=preferred.includes(key)?110:45,index=-1;
    for(let i=0;i<points.length;i++){
      const [u,v]=points[i];
      const delta=Math.abs(x-u);
      if(delta>best)continue;
      const d=Math.hypot(delta,y-v);
      if(d<best){best=d;index=i;}
    }
    if(index>0&&index<points.length-1)near.push([index,marker(point(key),points[index])]);
  }
  return [from,...near.sort((a,b)=>a[0]-b[0]).map(n=>n[1]),to];
}

export function roadRoute(a,b,point,preferred=[]){
  const [km,refs,ids]=journeys[a+'/'+b];
  const parts=[];
  for(const id of ids){
    const water=ferries.has(id);
    if(parts.at(-1)?.water!==water)parts.push({water,geometry:[],sectionIds:[],metres:0});
    const part=parts.at(-1);
    const points=coordinates(sections[id]);
    part.geometry.push(...points.slice(part.geometry.length?1:0));
    part.sectionIds.push(id);
    part.metres+=lengths[id];
  }
  let from=marker(point(a),parts[0].geometry[0]);
  parts.forEach((part,i)=>{
    const to=marker(i===parts.length-1?point(b):{key:'pier-'+i,bn:part.water?'নামার ঘাট':'ফেরিঘাট'},part.geometry.at(-1));
    part.stops=landmarks(part.geometry,from,to,point,preferred)
      .filter(p=>p===from||p===to||![a,b].includes(p.key));
    part.km=Math.max(.1,Math.round(part.metres/100)/10);
    from=to;
  });
  return {km,parts,highways:refs.filter(r=>r!=='ferry').map(r=>r.replace('N','এন').replace('R','আর'))};
}
