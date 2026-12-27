import {readRaw,writeRaw,getPinnedStop} from './storage.js';
import {toBengaliDigits as bn} from './data-engine.js';

const $=id=>document.getElementById(id);
const key=id=>'jonojatra.commute.'+id;
export function budget(trip,days){
  return [trip.fare,trip.high??trip.fare].map(cost=>cost*2*days);
}
export function alertDue(point,km,now=Date.now()){
  return point.accuracy<=100 && now-point.time<15000 && km*1000+point.accuracy<=350;
}
export function confidence(leg){
  if(leg.review)return 'দিক যাচাই করা · '+leg.review.source+' · '+bn(leg.review.date);
  if(leg.mode==='bus'&&leg.direction)return 'দিক অনিশ্চিত · ঢাকা বাস তালিকা (২০২৫) · মাঠে যাচাই হয়নি';
  return leg.mode==='metro'?'মেট্রো · সময় ও ভাড়া আনুমানিক':'আনুমানিক পথ';
}

export function setupCommute(getTrip,choose){
  const days=[$('week-days'),$('month-days')];
  function refresh(){
    const trip=getTrip();
    const cost=d=>{
      const [lo,hi]=budget(trip,d);
      return '৳'+bn(lo)+(hi===lo?'':'–'+bn(hi));
    };
    $('daily-cost').textContent=!trip?'খরচ দেখতে পথ বাছুন।':days.some(d=>!d.value||!d.validity.valid)?
      'সপ্তাহে ১–৭ ও মাসে ১–৩১ দিন দিন।':'সপ্তাহে '+cost(days[0].value)+' · মাসে '+cost(days[1].value);
  }
  for(const d of days){
    d.value=readRaw(key(d.id),d.value);
    d.oninput=()=>{if(d.value&&d.validity.valid)writeRaw(key(d.id),d.value);refresh();};
  }
  const easy=$('easy-mode');
  easy.checked=readRaw(key('easy'),'0')==='1';
  const apply=()=>document.documentElement.classList.toggle('easy',easy.checked);
  easy.onchange=()=>{apply();writeRaw(key('easy'),easy.checked?'1':'0');};
  apply();
  function shortcuts(net,saved){
    const box=$('daily-links');
    box.replaceChildren();
    const home=getPinnedStop('home'),work=getPinnedStop('work');
    const pairs=[[home,work],[work,home],...saved];
    const seen=new Set();
    for(const [a,b] of pairs){
      if(!net.stops.has(a)||!net.stops.has(b)||a===b||seen.has(a+':'+b))continue;
      seen.add(a+':'+b);
      const button=document.createElement('button');
      button.type='button';button.className='btn';
      button.textContent=net.stops.get(a).bn+' → '+net.stops.get(b).bn;
      button.onclick=()=>choose(net.stops.get(a),net.stops.get(b));
      box.append(button);
    }
    if(!box.childElementCount)box.textContent='বাসা ও অফিস সেট করুন অথবা রুট সংরক্ষণ করুন।';
    refresh();
  }
  const report=$('issue-text'),type=$('issue-type'),status=$('report-status');
  function draftKey(){
    const legs=getTrip().legs;
    if(legs.some(l=>!l.stops[0].key||!l.stops.at(-1).key))return null;
    return key('draft.'+legs.map(l=>[l.name,l.stops[0].key,l.stops.at(-1).key].join(':')).join('|')+'.'+type.selectedIndex);
  }
  function loadDraft(){
    status.textContent='';
    const route=getTrip().legs.map(l=>l.name+' · '+l.stops[0].bn+' → '+l.stops.at(-1).bn).join('\n');
    const template=type.value+' · '+new Date(Date.now()+21600000).toISOString().slice(0,10)+'\n'+route+'\nসংশোধন ও তথ্যসূত্র — ';
    report.value=draftKey()?readRaw(draftKey(),'')||template:template;
    if(!draftKey())status.textContent='ম্যাপ বা GPS দিয়ে বাছা পথের খসড়া সংরক্ষিত হবে না।';
  }
  report.oninput=()=>{if(draftKey())writeRaw(draftKey(),report.value);};
  type.onchange=loadDraft;
  $('clear-report').onclick=()=>{if(draftKey())writeRaw(draftKey(),'');report.value='';status.textContent='মুছে ফেলা হয়েছে।';};
  $('copy-report').onclick=async()=>{
    try{await navigator.clipboard.writeText(report.value);status.textContent='কপি হয়েছে।';}
    catch{report.select();status.textContent='নির্বাচিত লেখা কপি করুন।';}
  };
  return {refresh,shortcuts,loadDraft};
}
