import {stations} from './journey.js';
import {metroEstimate} from './router.js';
import {toBengaliDigits as bn} from './data-engine.js';
import {readRaw, writeRaw} from './storage.js';
import {matchStopQuery} from './ux-helpers.js';

const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone:'Asia/Dhaka', hourCycle:'h23', year:'numeric', month:'2-digit',
  day:'2-digit', hour:'2-digit', minute:'2-digit'
});
const minute = s => typeof s==='string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s)
  ? Number(s.slice(0,2))*60 + Number(s.slice(3)) : NaN;
const time = n => bn(String(Math.floor(n/60)%24).padStart(2,'0')+':'+String(n%60).padStart(2,'0'));

function validDay(day) {
  return Array.isArray(day) && day.length===2 && day.every(row=>{
    if(!Array.isArray(row)||row.length<3)return false;
    const [first,last,...bands]=row;
    let prev=minute(first)-1;
    return bands.every(b=>{
      if(!Array.isArray(b)||b.length!==2||!Number.isInteger(b[1])||b[1]<1||b[1]>60)return false;
      const end=minute(b[0]);
      if(!(end>prev))return false;
      prev=end;
      return true;
    }) && prev===minute(last) && prev+35<1440;
  });
}

export function validSchedule(data) {
  return !!data && typeof data.revision==='string' && Number.isFinite(Date.parse(data.revision)) &&
    ['weekday','friday','saturday'].every(k=>validDay(data.days?.[k])) &&
    !!data.exceptions && typeof data.exceptions==='object' && !Array.isArray(data.exceptions) && Object.entries(data.exceptions).every(([date,day])=>
      /^\d{4}-\d{2}-\d{2}$/.test(date) && (day===null || validDay(day))) &&
    Array.isArray(data.reports);
}

export function departureBoard(data, from, to, now=Date.now()) {
  const trip=metroEstimate(from,to);
  if(!trip)return null;
  const fields=Object.fromEntries(clock.formatToParts(now).map(x=>[x.type,x.value]));
  const date=fields.year+'-'+fields.month+'-'+fields.day;
  const today=Date.parse(date+'T00:00:00Z');
  const current=Number(fields.hour)*60+Number(fields.minute);
  const direction=from<to?0:1;
  const terminal=direction?15:0;
  const offset=metroEstimate(terminal,from)?.ride||0;
  const result={current,ride:trip.ride,destination:direction?0:15,date};
  // A station report must be direction-specific, recent and still valid.
  const report=data.reports.filter(r=>r && r.station===from && r.towards===result.destination &&
    Date.parse(r.observedAt)<=now && now-Date.parse(r.observedAt)<120000 &&
    Date.parse(r.expiresAt)>now && (r.suspended===true ||
      (Date.parse(r.departure)>=now && Date.parse(r.departure)-now<=3600000)))
    .sort((a,b)=>Date.parse(b.observedAt)-Date.parse(a.observedAt))[0];
  if(report){
    result.report=report;
    if(!report.suspended)result.wait=Math.ceil((Date.parse(report.departure)-now)/60000);
  }
  for(let ahead=0;ahead<=7;ahead++){
    const d=new Date(today+ahead*86400000);
    const key=d.toISOString().slice(0,10);
    const type=['weekday','weekday','weekday','weekday','weekday','friday','saturday'][d.getUTCDay()];
    const day=Object.hasOwn(data.exceptions,key)?data.exceptions[key]:data.days[type];
    if(!day)continue;
    const [start,end,...bands]=day[direction];
    const first=minute(start)+offset, last=minute(end)+offset;
    if(!ahead&&current>last)continue;
    const before=ahead>0||current<first;
    const interval=bands.find(([until])=>before||minute(until)+offset>=current)[1];
    // Intervals are not exact dispatches. Anchor estimates at the terminal's
    // first departure and cap the sequence at its published last departure.
    let next=first;
    while(!before && next<current){
      const gap=bands.find(([until])=>minute(until)+offset>next)?.[1]??interval;
      next=Math.min(last,next+gap);
    }
    return {...result,first,last,ahead,before,interval,next};
  }
  return result;
}

export function stationMatches(query) {
  return stations.map(stop=>({stop,score:matchStopQuery(stop,query)}))
    .filter(x=>x.score).sort((a,b)=>b.score-a.score).map(x=>x.stop);
}

export function setupMetroBoard(pair,select) {
  const $=id=>document.getElementById(id);
  const input=$('station-query'), list=$('station-matches');
  let target=0;
  function choose(id,side){
    const next=pair();
    if(next[1-side]===id)next.reverse();
    else next[side]=id;
    select(...next);
    input.value='';
    list.replaceChildren();
    target=1-side;
    input.placeholder=target?'গন্তব্য খুঁজুন · To':'শুরু খুঁজুন · From';
    input.focus();
  }
  input.oninput=()=>{
    list.replaceChildren();
    if(!input.value.trim())return;
    for(const s of stationMatches(input.value)){
      const row=document.createElement('div');
      const name=document.createElement('span');
      name.textContent=s.bn+' · '+s.en;
      row.append(name);
      for(const [side,text] of ['শুরু','গন্তব্য'].entries()){
        const b=document.createElement('button');
        b.type='button';
        b.textContent=text;
        b.setAttribute('aria-label',text+' · '+s.bn);
        b.onclick=()=>choose(s.id,side);
        row.append(b);
      }
      list.append(row);
    }
    if(!list.children.length)list.textContent='স্টেশন মেলেনি। তালিকা থেকে বেছে নিন।';
  };
  input.onkeydown=e=>{
    if(e.key==='Escape'){input.value='';list.replaceChildren();}
    if(e.key==='Enter'&&!e.isComposing){
      e.preventDefault();
      list.firstElementChild?.querySelectorAll('button')[target].click();
    }
  };

  const key='jonojatra.metro.schedule.1';
  const url='./data/metro-service.json';
  let data, online=false, busy=false, timer, lastCheck=0;
  function accept(value){
    if(!validSchedule(value))throw Error('Invalid metro timetable');
    if(data&&Date.parse(value.revision)<Date.parse(data.revision))throw Error('Stale schedule');
    data=value;
  }
  try{accept(JSON.parse(readRaw(key,'null')));}catch{}
  function render(){
    const [from,to]=pair();
    const board=$('metro-board');
    board.hidden=!Number.isInteger(from)||!Number.isInteger(to)||from===to;
    if(board.hidden)return;
    const headline=$('metro-next'), detail=$('metro-window'), source=$('metro-source');
    if(!data){
      headline.textContent=busy?'সময়সূচি খোঁজা হচ্ছে…':'সময়সূচি পাওয়া যায়নি।';
      detail.textContent=source.textContent='';
      return;
    }
    const b=departureBoard(data,from,to);
    $('metro-clock').textContent='ঢাকা '+time(b.current);
    const day=b.ahead===0?'আজ':b.ahead===1?'আগামীকাল':bn(b.ahead)+' দিন পর';
    const live=online&&navigator.onLine&&b.report;
    let title;
    if(live)title=live.suspended?'এই দিকে চলাচল স্থগিত':
      'স্টেশন আপডেট · '+(b.wait?bn(b.wait)+' মিনিটে ট্রেন':'এখনই ট্রেন');
    else if(b.first==null)title='পরবর্তী সাত দিনে চলাচলের সূচি নেই';
    else if(b.before)title=day+' প্রথম ট্রেন ≈ '+time(b.first);
    else title=(b.next===b.last?'শেষ':'পরবর্তী')+' ট্রেন ≈ '+time(b.next)+
      (b.next>b.current?' · '+bn(b.next-b.current)+' মিনিট বাকি':' · এখন');
    if(headline.textContent!==title)headline.textContent=title;
    detail.textContent=b.first==null?'':stations[from].bn+' → '+stations[b.destination].bn+
      ' · '+day+' '+time(b.first)+'–'+time(b.last)+' · প্রায় '+bn(b.interval)+' মিনিট পরপর';
    if(!live?.suspended && (live||b.first!=null)){
      const arrival=(live?b.current+b.wait:b.next)+b.ride;
      detail.textContent+=' · '+stations[to].bn+' পৌঁছাতে পারেন '+(live?'':day+' ')+time(arrival)+' নাগাদ';
    }
    source.textContent=(live?'সাম্প্রতিক স্টেশন রিপোর্ট':(online?'':'সংরক্ষিত · ')+'সূচিভিত্তিক অনুমান, লাইভ ট্রেনের অবস্থান নয়')+
      ' · সূচি '+bn(data.revision.slice(0,10))+
      (online&&lastCheck?' · শেষ পরীক্ষা '+bn(clock.format(lastCheck).split(' ').at(-1)):'');
  }
  async function refresh(){
    if(busy||$('metro').hidden||document.hidden)return;
    busy=true;
    $('metro-refresh').disabled=true;
    const load=async path=>{
      const response=await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(8000)});
      if(!response.ok)throw Error('Schedule unavailable');
      accept(await response.json());
    };
    try{
      if(!data)await load(url).catch(()=>{});
      render();
      if(navigator.onLine){
        await load(url+'?refresh=1');
        online=true;
        writeRaw(key,JSON.stringify({...data,reports:[]}));
      }else online=false;
    }catch{online=false;}
    finally{
      busy=false;
      lastCheck=Date.now();
      $('metro-refresh').disabled=false;
      render();
    }
  }
  function visible(){
    clearInterval(timer);
    timer=null;
    if(document.hidden||$('metro').hidden)return;
    online=false;
    render();
    refresh();
    timer=setInterval(()=>{
      render();
      if(navigator.onLine&&Date.now()-lastCheck>=30000)refresh();
    },5000);
  }
  $('metro-refresh').onclick=refresh;
  document.addEventListener('visibilitychange',visible);
  window.addEventListener('online',visible);
  window.addEventListener('offline',()=>{online=false;render();});
  return {render,visible};
}
