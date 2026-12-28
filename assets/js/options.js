import {cities,vehicles,cityFareProfiles} from '../../data/cities/local.js';
import {centres,hubs,junctions} from '../../data/intercity/hubs.js';
import {roads,trains,classes,flights} from '../../data/intercity/routes.js';
import {roadRoute} from './road-map.js';
import {distance} from './router.js';

export function total(legs,group,note=''){
  const sum=fn=>legs.reduce((a,l)=>a+fn(l),0);
  const rides=legs.filter(l=>!['walk','transfer'].includes(l.mode));
  return {legs,group,note,name:[...new Set((rides.length?rides:legs).map(l=>l.name))].join(' + '),
    fare:sum(l=>l.fare),high:sum(l=>l.high??l.fare),minutes:sum(l=>l.minutes),km:sum(l=>l.km),
    changes:Math.max(0,rides.length-1)};
}

function cityPath(city,a,b){
  const part=(seq,start,end)=>start<end?seq.slice(start,end+1):seq.slice(end,start+1).reverse();
  const candidates=[];
  const linesWith=idx=>city.lines.map((seq,li)=>({seq,li,pos:seq.indexOf(idx)})).filter(x=>x.pos>=0);
  const startLines=linesWith(a), endLines=linesWith(b);
  // 0 transfers (direct)
  for(const sl of startLines){
    const j=sl.seq.indexOf(b);
    if(j>=0)candidates.push([part(sl.seq,sl.pos,j)]);
  }
  // 1 transfer
  if(!candidates.length){
    for(const sl of startLines)for(const el of endLines){
      if(sl.li===el.li)continue;
      for(const hub of sl.seq){
        const hi=el.seq.indexOf(hub);
        if(hi<0)continue;
        candidates.push([part(sl.seq,sl.pos,sl.seq.indexOf(hub)),part(el.seq,hi,el.pos)]);
      }
    }
  }
  // 2 transfers fallback for peripheral cross-city branches
  if(!candidates.length){
    for(const sl of startLines)for(let mi=0;mi<city.lines.length;mi++){
      if(mi===sl.li)continue;
      const mid=city.lines[mi];
      const h1=sl.seq.find(s=>mid.includes(s));
      if(h1===undefined)continue;
      for(const el of endLines){
        if(el.li===sl.li||el.li===mi)continue;
        const h2=mid.find(s=>el.seq.includes(s));
        if(h2===undefined||h1===h2)continue;
        candidates.push([
          part(sl.seq,sl.pos,sl.seq.indexOf(h1)),
          part(mid,mid.indexOf(h1),mid.indexOf(h2)),
          part(el.seq,el.seq.indexOf(h2),el.pos)
        ]);
      }
    }
  }
  const scored=candidates.map(segs=>{
    const stops=segs.map(ids=>ids.map(idx=>city.stops[idx]));
    const km=stops.reduce((sum,s)=>sum+length(s),0);
    return {stops,changes:segs.length-1,km};
  });
  scored.sort((x,y)=>x.changes-y.changes||x.km-y.km);
  return scored[0]?.stops||[[city.stops[a],city.stops[b]]];
}

function estimateModeFare(cityId,city,mode,km,fixed){
  if(mode==='walk')return [0,0];
  const [,vMin,vRate]=vehicles[mode];
  const profile=cityFareProfiles[cityId]?.[mode];
  if(profile?.stages){
    for(const [maxKm,lo,hi] of profile.stages){
      if(km<=maxKm)return [lo,hi];
    }
    const lo=Math.max(profile.min??vMin,Math.round((km*(profile.rate??vRate))/5)*5);
    const hi=Math.max(lo+5,Math.ceil((lo*(profile.spread??1.2))/5)*5);
    return [lo,hi];
  }
  const min=profile?.min??vMin;
  const rate=profile?.rate??(vRate*city.factor);
  const base=profile?.base??0;
  const spread=profile?.spread??(fixed?1.2:1.3);
  const raw=base+rate*km;
  const fare=Math.max(min,Math.round(raw/5)*5);
  const high=Math.max(fare+(fixed?0:5),Math.ceil((fare*spread)/5)*5);
  return [fare,high];
}

const length=path=>path.slice(1).reduce((s,p,i)=>s+distance(path[i],p),0);
export function localOptions(id,a,b,traffic='normal'){
  const city=cities[id];
  if(!city||!a||!b||distance(a,b)<.015)return [];
  const segments=id==='dhaka'?[[a,b]]:cityPath(city,city.stops.indexOf(a),city.stops.indexOf(b));
  const factor=id==='dhaka'?1.32:1.14;
  const directKm=distance(a,b)*1.25;
  const isRajshahiUpazila=p=>/উপজেলা|Upazila|নওহাটা|বানেশ্বর|কেশরহাট|সারদা|আড়ানী|গোদাগাড়ী|তানোর|মোহনপুর|বাগমারা|পুঠিয়া|দুর্গাপুর|চারঘাট|বাঘা|বেলপুকুর/i.test((p?.bn||'')+' '+(p?.en||''));
  const isUpazila=id==='rajshahi'?isRajshahiUpazila:p=>/উপজেলা|Upazila|বানেশ্বর|কেশরহাট|সারদা|আড়ানী/i.test((p?.bn||'')+' '+(p?.en||''));
  const regionalTrip=id==='rajshahi'?(isUpazila(a)||isUpazila(b)):(isUpazila(a)||isUpazila(b)||directKm>14);
  const modes=city.modes.filter(m=>{
    if(id==='rajshahi'){
      if(!regionalTrip)return ['auto','rickshaw','rauto'].includes(m);
      if(m==='auto')return directKm<=12;
      return ['bus','scng','leguna','cng'].includes(m);
    }
    if(m==='rickshaw'&&directKm>5)return false;
    return true;
  });
  if(directKm<=1.5)modes.unshift('walk');
  return modes.map(mode=>{
    const [baseName,,,baseSpeed,baseWait,baseGroup]=vehicles[mode];
    const name=id==='rajshahi'
      ?(mode==='auto'?'শেয়ার ইজিবাইক (অটো)'
        :mode==='rickshaw'?'ব্যাটারিচালিত রিকশা'
        :mode==='rauto'?'রিজার্ভ ইজিবাইক (অটো)'
        :mode==='scng'?'শেয়ার সিএনজি (উপজেলা)'
        :mode==='leguna'?'উপজেলা লেগুনা / মাহিন্দ্রা'
        :mode==='cng'?'রিজার্ভ সিএনজি (উপজেলা)'
        :mode==='bus'?'উপজেলা / জেলা বাস':baseName)
      :(mode==='bus'&&regionalTrip?'উপজেলা / জেলা বাস':mode==='scng'&&regionalTrip?'শেয়ার সিএনজি / মাহিন্দ্রা':baseName);
    const group=(id==='rajshahi'&&mode==='scng')?1:baseGroup;
    const wait=(id==='rajshahi'&&mode==='rickshaw')?1:baseWait;
    const speed=(id==='rajshahi'&&mode==='rickshaw')?16
      :(id==='rajshahi'&&mode==='rauto')?16
      :(regionalTrip&&['bus','scng','leguna','cng','car','bike'].includes(mode)?Math.round(baseSpeed*1.45):baseSpeed);
    const fixed=['auto','scng','bus','leguna','express','ac'].includes(mode);
    const parts=fixed?segments:[[a,b]];
    const legs=parts.map(stops=>{
      const km=length(stops)*(fixed?factor:1.25);
      const [fare,high]=estimateModeFare(id,city,mode,km,fixed);
      const ride=Math.ceil(km*60/speed*(mode==='walk'?1:({light:.82,heavy:1.5}[traffic]||1)*(id==='dhaka'?1.35:1)));
      return {mode,name,stops,km,fare,high,ride,wait,minutes:ride+wait};
    });
    const note=mode==='walk'?'নিরাপদ ফুটপাত ও পারাপার দেখে নিন।'
      :id==='rajshahi'
        ?(!regionalTrip
          ?(mode==='auto'?'রাজশাহী শহরের প্রধান গণপরিবহন (রাসিক নিবন্ধিত মেরুন/সবুজ শিফট) · ওঠার আগে “শেয়ারে” এবং গন্তব্য স্পষ্ট বলুন।'
            :mode==='rickshaw'?'ব্যাটারিচালিত / চার্জার রিকশা · শহরের ভেতর সরাসরি যাতায়াতে ওঠার আগেই ভাড়া ঠিক করে নিন।'
            :'শহরের ভেতর সিএনজি, লেগুনা বা রাইডশেয়ার নেই · পরিবার বা লাগেজসহ সরাসরি যেতে পুরো ইজিবাইক রিজার্ভ করুন (সর্বোচ্চ ৪–৫ জন)।')
          :(fixed?'উপজেলা ও মহাসড়ক রুট · শহরের প্রান্তের স্ট্যান্ড (আমচত্বর/নওদাপাড়া, কাশিয়াডাঙ্গা, শিরোইল বা তালাইমারী–কাটাখালী) থেকে সিএনজি, লেগুনা ও উপজেলা বাস চলে।'
            :'শুধু উপজেলা রুটে রিজার্ভ সিএনজি · শহরের প্রান্তের স্ট্যান্ডে ওঠার আগে মোট ভাড়া ঠিক করে নিন।'))
        :(fixed?(regionalTrip?'উপজেলা ও মহাসড়ক রুট · ওঠার আগে বাস কাউন্টার বা সিএনজি স্ট্যান্ডে ভাড়া নিশ্চিত করুন।':'নমুনা পথ ও প্রচলিত ভাড়া। ওঠার আগে স্টপ ও ভাড়া নিশ্চিত করুন।')
          :'বুকিংয়ের আগে অ্যাপ বা চালকের সঙ্গে ভাড়া মিলিয়ে নিন।');
    const option=total(legs,group,note);
    option.minutes+=option.changes*4;
    return option;
  });
}

export function districtPoint(id,names){
  const [lat,lon,bn]=centres[id]||junctions[id];
  return {key:id,lat,lon,bn:bn||names.get(id)};
}

export function intercityOptions(a,b,names){
  if(a===b||!centres[a]||!centres[b])return [];
  const point=id=>districtPoint(id,names);
  const border=(id,mode,other)=>{
    if(id==='dhaka'&&mode===0){
      if(['chattogram','coxs-bazar','sylhet','cumilla','brahmanbaria','chandpur','feni','lakshmipur','noakhali','rangamati','khagrachhari','bandarban','moulvibazar','habiganj','sunamganj','narsingdi','narayanganj'].includes(other))return 'সায়েদাবাদ / আরামবাগ';
      if(['khulna','barishal','jashore','faridpur','gopalganj','madaripur','shariatpur','munshiganj','satkhira','bagerhat','narail','patuakhali','bhola','pirojpur','barguna','jhalokati'].includes(other))return 'যাত্রাবাড়ী / সায়েদাবাদ (পদ্মা সেতু)';
      if(['mymensingh','jamalpur','netrokona','sherpur','tangail','kishoreganj','gazipur'].includes(other))return 'মহাখালী';
      return 'গাবতলী / কল্যাণপুর';
    }
    return hubs[id]?.[mode]||names.get(id)+' বাসস্ট্যান্ড';
  };
  const leg=(mode,name,x,y,km,minutes,range,via,note,kind)=>{
    const [fare,high]=range;
    return {mode,name,km,minutes,fare,high,note,board:border(x,kind,y),drop:border(y,kind,x),
      stops:[x,...via,y].map(point)};
  };
  const options=[];
  function corridor(rows,x,y){
    const row=rows.find(([u,v])=>(x===u&&y===v)||(y===u&&x===v));
    if(!row)return;
    const copy=[...row];if(row[0]!==x)copy[row.length-2]=[...row.at(-2)].reverse();
    return copy;
  }
  function bus(x,y,ac){
    const row=corridor(roads,x,y);
    if(!row)return;
    const [,,,min,low,high,via,operators]=row;
    const {km,parts,highways}=roadRoute(x,y,point,via);
    if(parts.length!==1||parts[0].water)return;
    return {...leg('bus',ac?'এসি বাস':'নন-এসি বাস',x,y,km,min,ac?high:low,via,
      'খোঁজ নিন: '+operators+(ac?'। বিজনেস বা স্লিপার আছে কি না জেনে নিন।':'।'),0),
      stops:parts[0].stops,geometry:parts[0].geometry,sectionIds:parts[0].sectionIds,highways};
  }
  function train(x,y,index){
    const row=corridor(trains,x,y);
    if(!row||!row[4][index])return;
    const [,,km,min,fares,via,note]=row;
    const result=leg('train','ট্রেন · '+classes[index],x,y,km,min,fares[index],via,note+'। শ্রেণি ও আসন মিলিয়ে নিন।',1);
    result.classes=fares.flatMap((pair,i)=>pair?[{name:classes[i],fare:pair[0],high:pair[1]}]:[]);
    return result;
  }
  function air(x,y,first){
    const info=flights[x==='dhaka'?y:x];
    if(!info)return;
    const [km,min,low,high]=info;
    return leg('air','বিমান',x,y,km,min+(first?90:0),[low,high],[],
      (first?'চেক-ইনের জন্য ৯০ মিনিটসহ। ':'')+'বিমান বাংলাদেশ / ইউএস-বাংলায় খোঁজ নিন। বিমানবন্দরে যাতায়াত আলাদা।',2);
  }
  function add(group,...legs){
    if(legs.some(l=>!l))return;
    if(legs.length===2){
      const [u,v]=legs;
      const move=u.drop!==v.board;
      const minutes=move?150:u.mode==='air'?120:90;
      legs.splice(1,0,{mode:'transfer',name:move?'ঢাকায় টার্মিনাল বদল':'ঢাকায় সংযোগ',
        stops:[point('dhaka')],board:u.drop,drop:v.board,km:move?8:0,fare:move?150:0,high:move?450:0,
        minutes,note:'আলাদা টিকিট লাগতে পারে। সংযোগের সময় ও আসন আগে মিলিয়ে নিন।'});
    }
    options.push(total(legs,group));
  }
  add(0,bus(a,b,false));add(2,bus(a,b,true));
  for(let i=0;i<3;i++)add(i?2:0,train(a,b,i));
  if([a,b].includes('dhaka'))add(1,air(a,b,true));
  else if(distance(point(a),point('dhaka'))+distance(point('dhaka'),point(b))<distance(point(a),point(b))*2.2){
    add(1,air(a,'dhaka',true),air('dhaka',b,false));
    for(let i=0;i<3;i++)add(i?2:0,train(a,'dhaka',i),train('dhaka',b,i));
    add(2,train(a,'dhaka',0),bus('dhaka',b,true));
    add(2,bus(a,'dhaka',true),train('dhaka',b,0));
    if(!bus(a,b,false))add(0,bus(a,'dhaka',false),bus('dhaka',b,false));
  }
  if(!options.some(o=>o.legs[0].mode==='bus'&&o.changes===0)){
    const {parts,highways}=roadRoute(a,b,point);
    for(const ac of [false,true]){
      const legs=[];
      for(const {water,km,geometry,sectionIds,stops} of parts){
        const fare=Math.max(60,Math.round(km*(water?3:ac?4:2.5)));
        const name=water?'নৌপথ / ফেরি':ac?'এসি বাসের বাজেট':'বাসের বাজেট';
        const start=stops[0],end=stops.at(-1);
        if(legs.length)legs.push({mode:'transfer',name:start.bn+' · যানবাহন বদল',
          board:start.bn,drop:start.bn,stops:[start],km:0,minutes:45,
          fare:0,high:150,note:'স্থানীয় যানবাহন ও অপেক্ষার জন্য সময় রাখুন।'});
        legs.push({mode:water?'water':'bus',name,km,geometry,sectionIds,stops,fare,high:Math.ceil(fare*1.45),
          minutes:Math.ceil(km/(water?14:32)*60)+30,board:start.bn,drop:end.bn,
          highways:legs.length?[]:highways,
          note:water?'ঘাট, আবহাওয়া ও চলাচল নিশ্চিত করুন।':'পথ ও ভাড়া নমুনা। বাস বদলাতে হতে পারে। কাউন্টারে জেনে নিন।'});
      }
      options.push({...total(legs,ac?2:0),generic:true});
      if(parts.every(p=>p.water))break;
    }
  }
  return options;
}
