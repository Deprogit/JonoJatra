import {services,sources} from '../../data/intercity/timetable.js';
import {toBengaliDigits as bn} from './data-engine.js';

const weekdays=['রবি','সোম','মঙ্গল','বুধ','বৃহস্পতি','শুক্র','শনি'];
const clockMinutes=time=>Number(time.slice(0,2))*60+Number(time.slice(3));
const pad=n=>String(n).padStart(2,'0');
const DAY=1440;
const dateInDhaka=()=>new Date(Date.now()+6*3600000).toISOString();
const dayOf=date=>new Date(date+'T00:00:00Z').getUTCDay();
const dayName=(date,offset)=>weekdays[(dayOf(date)+offset+7)%7]+'বার';
function node(tag,text,cls){
  const e=document.createElement(tag);
  if(text)e.textContent=text;
  if(cls)e.className=cls;
  return e;
}
function link(title,href){
  const a=node('a',title);
  a.href=href;
  if(href.startsWith('https:')){a.target='_blank';a.rel='noopener';}
  return a;
}
export function displayClock(minutes){
  const day=Math.floor(minutes/DAY);
  const local=minutes-day*DAY;
  return bn(pad(Math.floor(local/60))+':'+pad(local%60))+
    (day===0?'':day===1?' (পরদিন)':day===-1?' (আগের দিন)':' ('+bn(Math.abs(day))+(day>0?' দিন পর)':' দিন আগে)'));
}
export function startTime(arrival,trip,prep,extra){
  return arrival-trip.minutes-prep-extra*trip.changes;
}
export function groupCost(trip,count,round){
  const factor=count*(round?2:1);
  return [trip.fare*factor,(trip.high??trip.fare)*factor];
}

// A calculator is kept per view, so changing the selected offer keeps its inputs.
export function setTripClock(box,trip,group=false){
  box.hidden=!trip;
  if(!trip)return;
  if(!box.updateTrip){
    box.innerHTML=`<summary>সময় ও খরচের হিসাব</summary>
      <div class="plan-fields">
        <label>হিসাবের ধরন<select name="direction"><option value="start">রওনা দেব</option><option value="finish">পৌঁছাতে চাই</option></select></label>
        <label>সময় (বাংলাদেশ)<input name="clock" type="time"></label>
      </div>
      <div class="plan-fields" data-buffer hidden>
        <label>প্রস্তুতি (মিনিট)<input name="prep" type="number" min="0" max="180" value="0" required></label>
        <label>প্রতি বদলে অতিরিক্ত মিনিট<input name="extra" type="number" min="0" max="180" value="0" required></label>
      </div>
      <div class="plan-fields" data-group>
        <label>যাত্রী<select name="people"></select></label>
        <label>ভাড়ার হিসাব<select name="return"><option value="one">একমুখী</option><option value="both">যাওয়া–আসা</option></select></label>
      </div>
      <output aria-live="polite"></output><small></small>`;
    const field=k=>box.querySelector('[name="'+k+'"]');
    box.querySelector('[data-group]').hidden=!group;
    const time=field('clock'),people=field('people');
    for(let i=1;i<=12;i++)people.add(new Option(bn(i)+' জন',i));
    time.value=dateInDhaka().slice(11,16);
    let current;
    function calculate(){
      const finish=field('direction').value==='finish';
      const round=field('return').value==='both';
      const [lo,hi]=groupCost(current,Number(people.value),round);
      const amount='৳'+bn(lo)+(lo!==hi?'–'+bn(hi):'');
      box.querySelector('[data-buffer]').hidden=!finish;
      const prep=field('prep'),extra=field('extra');
      const valid=!finish||[prep,extra].every(f=>f.validity.valid);
      const depart=startTime(clockMinutes(time.value),current,0,+extra.value);
      const when=time.value&&valid?displayClock(finish?depart:clockMinutes(time.value)+current.minutes):'সঠিক সময় দিন';
      const result=!time.value||!valid?when:(finish&&+prep.value?'প্রস্তুতি শুরু '+displayClock(depart-prep.value)+' · ':'')+
        (finish?'রওনা দিন প্রায় ':'পৌঁছাবেন প্রায় ')+when;
      box.querySelector('summary').textContent=group?'দলের ভাড়া ও সময় · '+amount:'যাত্রার সময় · '+when;
      box.querySelector('output').textContent=result+(group?' · মোট '+amount:'');
      box.querySelector('small').textContent='নির্বাচিত পথের আনুমানিক একমুখী সময়। নির্ধারিত ছাড়ার সময় আলাদা হতে পারে।'+
        (group?' সবার পূর্ণ ভাড়া ও বদলের খরচ জনপ্রতি ধরা হয়েছে।':'')+(round?' ফেরার ভাড়া একই ধরা হয়েছে।':'');
    }
    box.updateTrip=t=>{current=t;calculate();};
    box.addEventListener('input',calculate);
  }
  box.updateTrip(trip);
}

const between=(a,b)=>services.filter(t=>t.from===a&&t.to===b);
function run(t,day){
  const start=clockMinutes(t.start),end=clockMinutes(t.end);
  return {...t,depart:day*DAY+start,arrive:day*DAY+end+(end<start?DAY:0)};
}

// Return the first usable onward train for each starting service.
export function departures(a,b,date,after='00:00',change=90){
  const direct=between(a,b);
  const onward=direct.length?[]:between('dhaka',b);
  const first=direct.length?direct:between(a,'dhaka');
  const day=dayOf(date),cutoff=clockMinutes(after);
  const routes=[],closed=[];
  if(a===b||!Number.isFinite(day+cutoff)||(!direct.length&&!onward.length))return {routes,closed};
  for(const t of first){
    if(t.off===day){closed.push(t);continue;}
    const leg=run(t,0);
    if(leg.depart<cutoff)continue;
    if(direct.length){routes.push([leg]);continue;}
    const next=[];
    for(const train of onward){
      for(const shift of [0,1,2]){
        if(train.off===(day+shift)%7)continue;
        const connection=run(train,shift);
        const wait=connection.depart-leg.arrive;
        if(wait>=change&&wait<=720)next.push(connection);
      }
    }
    if(next.length)routes.push([leg,next.sort((x,y)=>x.depart-y.depart)[0]]);
  }
  return {routes:routes.sort((x,y)=>x[0].depart-y[0].depart),closed};
}

export function fillTrainBoard(box,a,b,names,viaAllowed){
  const direct=between(a,b).length>0;
  const via=!direct&&viaAllowed&&between(a,'dhaka').length&&between('dhaka',b).length;
  box.hidden=!a||!b||a===b||(!direct&&!via);
  if(box.hidden)return;
  if(!box.querySelector('summary')){
    box.innerHTML=`<summary></summary>
      <small>রেলওয়ের ৫৪ নং সময়সূচি · ১০ মার্চ ২০২৫ থেকে কার্যকর। এটি সংরক্ষিত তথ্য। চলাচল ও আসন যাচাই করুন।</small>
      <div class="plan-fields">
        <label>যাত্রার তারিখ<input type="date" name="date"></label>
        <label>এই সময় থেকে<input type="time" name="after" value="00:00"></label>
      </div>
      <label data-change>ঢাকায় বদলের জন্য রাখব<select name="buffer">
        <option value="90">১ ঘণ্টা ৩০ মিনিট</option><option value="120">২ ঘণ্টা</option><option value="180">৩ ঘণ্টা</option>
      </select></label>
      <div class="train-results" aria-live="polite"></div>
      <small>ট্রেনের অবস্থান জানতে ১৬৩১৮ নম্বরে এসএমএস পাঠাতে পারেন। মেসেজ অ্যাপ খুলবে। চার্জ প্রযোজ্য হতে পারে।</small>
      <div class="book-links"></div>`;
    box.querySelector('[name=date]').value=dateInDhaka().slice(0,10);
    box.querySelector('.book-links').append(link('রেলসেবা ১৩১','tel:131'),link('ই-টিকিট ↗','https://eticket.railway.gov.bd/'),
      link('পূর্বাঞ্চল ↗',sources.east),link('পশ্চিমাঞ্চল ↗',sources.west),link('এসএমএস নির্দেশনা ↗',sources.tracking));
  }
  const results=box.querySelector('.train-results');
  box.querySelector('[data-change]').hidden=!via;
  function draw(){
    const date=box.querySelector('[name=date]').value,after=box.querySelector('[name=after]').value;
    const buffer=Number(box.querySelector('[name=buffer]').value);
    const summary=box.querySelector('summary');
    summary.textContent='ট্রেনের সময়সূচি'+(via?' · ঢাকায় বদল':'');
    results.replaceChildren();
    if(!date||!after){results.textContent='তারিখ ও সময় দিন।';return;}
    const {routes,closed}=departures(a,b,date,after,buffer);
    summary.textContent+=' · '+dayName(date,0)+' · '+bn(routes.length)+'টি';
    if(via)results.append(node('small','দুটি আলাদা টিকিট লাগবে। সর্বোচ্চ ১২ ঘণ্টা অপেক্ষার মধ্যে প্রথম সম্ভাব্য সংযোগ দেখানো হচ্ছে।'));
    if(!routes.length)results.append(node('p','এই সময়ে তালিকায় যাত্রা মেলেনি। অন্য তারিখ বা সময় বেছে নিন।'));
    for(const route of routes){
      const row=node('article',null,'train-row');
      for(const [i,t] of route.entries()){
        if(i){
          const wait=t.depart-route[0].arrive;
          row.append(node('small','ঢাকায় বিরতি · '+bn(Math.floor(wait/60))+' ঘণ্টা '+bn(wait%60)+' মিনিট','change-note'));
        }
        const top=node('div',null,'train-heading');
        const sms=link('এসএমএস','sms:16318?body=TR%20'+t.no);
        sms.setAttribute('aria-label',bn(t.no)+' নম্বর ট্রেনের অবস্থান জানতে এসএমএস');
        top.append(node('strong',t.name+' · '+bn(t.no)),sms);
        row.append(top,node('div',names.get(t.from)+' '+displayClock(t.depart)+' → '+names.get(t.to)+' '+displayClock(t.arrive)),
          node('small',(t.off<0?'সাপ্তাহিক বন্ধ নেই':weekdays[t.off]+'বার বন্ধ')+' · TR '+t.no+' → ১৬৩১৮'));
        if(t.calls){
          const details=node('details');
          details.append(node('summary','মাঝের স্টেশন · '+bn(t.calls.length)+'টি'),
            node('small','পৌঁছানো → ছাড়া · পূর্বাঞ্চল, পৃষ্ঠা ৫'));
          for(const [station,arrival,departure] of t.calls)
            details.append(node('div',station+' · '+bn(arrival)+' → '+bn(departure)));
          row.append(details);
        }
      }
      results.append(row);
    }
    if(closed.length)results.append(node('small',dayName(date,0)+' বন্ধ · '+closed.map(t=>t.name+' '+bn(t.no)).join(', ')));
  }
  box.oninput=draw;
  draw();
}
