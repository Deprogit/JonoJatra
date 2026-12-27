import {network,findTrips,distance} from './router.js';
import {toBengaliDigits as bn} from './data-engine.js';
import {
  readRaw,
  writeRaw,
  getPinnedStop,
  setPinnedStop,
  getRecentTrips,
  pushRecentTrip,
  clearRecentTrips
} from './storage.js';
import {
  normalizeQuery,
  matchStopQuery,
  parseVoiceTripQuery,
  estimateFareDetails,
  supportsSpeechOutput,
  speakBengali,
  stopSpeaking,
  renderRouteCardBlob
} from './ux-helpers.js';

const $=id=>document.getElementById(id);
const money=n=>'৳'+bn(n);
const time=n=>bn(n)+' মিনিট';
const stopKind=s=>s.key?.startsWith('m')?['মেট্রো','metro']:s.key?['বাস','bus']:['এলাকা','area'];
const walkingUrl=(from,to)=>'https://www.google.com/maps/dir/?api=1&travelmode=walking&origin='+from.lat+','+from.lon+'&destination='+to.lat+','+to.lon;

const POPULAR_NAMES=[
  'মিরপুর ১০','ফার্মগেট','শাহবাগ','মতিঝিল',
  'উত্তরা উত্তর','মিরপুর ১','গাবতলী','মহাখালী','নতুন বাজার','আগারগাঁও'
];

let toastTimer;
function showToast(text) {
  const el=$('toast');
  if(!el)return;
  clearTimeout(toastTimer);
  el.hidden=false;
  el.textContent=text;
  toastTimer=setTimeout(()=>el.hidden=true,3800);
}

function notifySavedChanged() {
  window.dispatchEvent(new Event('jonojatra-saved-changed'));
}

function element(tag,text,action){
  const node=document.createElement(tag);
  node.textContent=text;
  if(action)node.onclick=action;
  return node;
}
function label(leg){
  return leg.mode==='walk'?'হাঁটুন':(leg.mode==='bus'?'বাস · ':'মেট্রো · ')+leg.name;
}
function tripChainSummary(trip){
  const rides=trip.legs.filter(l=>l.mode!=='walk');
  if(!rides.length)return 'হাঁটা';
  return rides.map(l=>l.mode==='metro'?'মেট্রো':l.name).join(' → ');
}
function stepsFor(trip){
  const steps=[];
  for(const leg of trip.legs){
    const from=leg.stops[0],to=leg.stops.at(-1);
    if(leg.mode==='walk'){
      steps.push({point:to,action:to.bn+' পর্যন্ত হাঁটুন',note:'প্রায় '+bn(Math.round(leg.km*1000))+' মিটার। মানচিত্রের রেখা রাস্তার নির্দেশনা নয়।'});
      continue;
    }
    const change=steps.some(s=>s.ride);
    steps.push({point:from,action:from.bn+' থেকে '+leg.name+' ধরুন',
      note:(change?'এখানে যানবাহন বদল করুন। ':'')+leg.stops[1].bn+' অভিমুখে · নামবেন '+to.bn,ride:true});
    for(const stop of leg.stops.slice(1)){
      steps.push({point:stop,action:stop===to?stop.bn+' এ নামুন':'পরবর্তী স্টপ · '+stop.bn,
        note:stop===to?'নামার পর পরের ধাপ দেখুন।':leg.name+' এ থাকুন · নামবেন '+to.bn});
    }
  }
  return steps;
}

export function setupTrips(city,open) {
  let net,places=[],shown=false,steps=[],index=-1,watch=null,activeTrip=null;
  let activeField=1,isSample=true,autoSpeak=false;
  const stopLines=new Map();
  const fields=[$('from-place'),$('to-place')],clears=[$('clear-from'),$('clear-to')],selected=[null,null];
  const voiceBtns=[$('voice-from'),$('voice-to')];
  const options=$('place-options'),status=$('route-status'),choices=$('choices');
  const key='jonojatra.routes.1';
  let saved=[];
  const view={points:[],legs:[],active:null,choose:(s,start)=>{isSample=false;setPlace(start?0:1,s);}};
  const pair=()=>selected.map(s=>s?.key);
  const savedIndex=()=>saved.findIndex(ids=>ids.join()===pair().join());

  function updateClearButtons(){
    fields.forEach((f,i)=>{
      if(clears[i]) clears[i].hidden=!f.value.trim();
    });
    const targetLabel=$('popular-target-label');
    if(targetLabel){
      const nextTarget=!selected[0]?0:!selected[1]?1:activeField;
      targetLabel.textContent=nextTarget===0?'জনপ্রিয় স্থান (শুরু বাছুন):':'জনপ্রিয় স্থান (গন্তব্য বাছুন):';
    }
  }

  function findBestStop(query){
    if(!query||!places.length)return null;
    const scored=places
      .map(s=>({stop:s,score:matchStopQuery(s,query)}))
      .filter(x=>x.score>0)
      .sort((a,b)=>b.score-a.score);
    return scored[0]?.stop||null;
  }

  function renderShortcuts(){
    if(!net)return;
    const homeKey=getPinnedStop('home');
    const workKey=getPinnedStop('work');
    const homeStop=homeKey?net.stops.get(homeKey):null;
    const workStop=workKey?net.stops.get(workKey):null;
    const homeBtn=$('btn-home-shortcut');
    const workBtn=$('btn-work-shortcut');
    if(homeBtn){
      homeBtn.classList.toggle('is-pinned',Boolean(homeStop));
      homeBtn.querySelector('span').textContent=homeStop?'বাসা: '+homeStop.bn:'বাসা সেট করুন';
      homeBtn.onclick=()=>{
        if(!homeStop){openPinDialog();return;}
        isSample=false;
        if(workStop && selected[0]?.key===homeStop.key){
          setPlace(0,homeStop);setPlace(1,workStop);
        } else if(workStop && (!selected[0] || selected[0].key===workStop.key)){
          setPlace(0,workStop);setPlace(1,homeStop);
        } else {
          setPlace(1,homeStop);
        }
        showToast('বাসা ('+homeStop.bn+') বেছে নেওয়া হয়েছে');
      };
    }
    if(workBtn){
      workBtn.classList.toggle('is-pinned',Boolean(workStop));
      workBtn.querySelector('span').textContent=workStop?'অফিস: '+workStop.bn:'অফিস সেট করুন';
      workBtn.onclick=()=>{
        if(!workStop){openPinDialog();return;}
        isSample=false;
        if(homeStop){
          setPlace(0,homeStop);setPlace(1,workStop);
        } else {
          setPlace(1,workStop);
        }
        showToast('অফিস ('+workStop.bn+') রুট দেখানো হচ্ছে');
      };
    }
  }

  function openPinDialog(){
    const dialog=$('pin-stop-dialog');
    const homeSel=$('pin-home-select');
    const workSel=$('pin-work-select');
    if(!dialog||!net)return;
    const sorted=[...net.stops.values()].sort((a,b)=>a.bn.localeCompare(b.bn,'bn'));
    const build=(sel,current)=>{
      sel.replaceChildren(new Option('— বেছে নিন —',''));
      for(const s of sorted){
        const tag=s.key.startsWith('m')?' (মেট্রো)':'';
        sel.add(new Option(s.bn+tag+' · '+s.en,s.key));
      }
      sel.value=current||'';
    };
    build(homeSel,getPinnedStop('home'));
    build(workSel,getPinnedStop('work'));
    if(typeof dialog.showModal==='function')dialog.showModal();
    else dialog.setAttribute('open','');
  }

  $('btn-edit-shortcuts')?.addEventListener('click',openPinDialog);
  $('btn-close-pin')?.addEventListener('click',()=>$('pin-stop-dialog')?.close?.());
  $('btn-save-pins')?.addEventListener('click',()=>{
    setPinnedStop('home',$('pin-home-select')?.value||'');
    setPinnedStop('work',$('pin-work-select')?.value||'');
    renderShortcuts();
    $('pin-stop-dialog')?.close?.();
    showToast('বাসা ও অফিস শর্টকাট সংরক্ষিত হয়েছে');
  });
  $('btn-clear-pins')?.addEventListener('click',()=>{
    setPinnedStop('home','');
    setPinnedStop('work','');
    renderShortcuts();
    $('pin-stop-dialog')?.close?.();
    showToast('শর্টকাট মুছে ফেলা হয়েছে');
  });

  function renderRecents(){
    const wrap=$('recent-trips-wrap');
    const box=$('recent-trips');
    if(!wrap||!box||!net)return;
    const list=getRecentTrips().filter(([a,b])=>net.stops.has(a)&&net.stops.has(b));
    wrap.hidden=!list.length;
    if(!list.length)return;
    box.replaceChildren(...list.map(([a,b])=>{
      const sa=net.stops.get(a),sb=net.stops.get(b);
      const btn=document.createElement('button');
      btn.type='button';
      btn.className='popular-chip recent-chip';
      btn.textContent=sa.bn+' → '+sb.bn;
      btn.onclick=()=>{
        isSample=false;
        setPlace(0,sa);
        setPlace(1,sb);
      };
      return btn;
    }));
  }
  $('btn-clear-recent')?.addEventListener('click',()=>{
    clearRecentTrips();
    renderRecents();
  });

  function renderPopularStops(){
    const wrap=$('popular-stops');
    if(!wrap||!net)return;
    const all=[...net.stops.values()];
    const popular=[];
    for(const name of POPULAR_NAMES){
      const found=all.find(s=>normalizeQuery(s.bn)===normalizeQuery(name));
      if(found)popular.push(found);
    }
    wrap.replaceChildren(...popular.map(stop=>{
      const btn=document.createElement('button');
      btn.type='button';
      btn.className='popular-chip';
      btn.textContent=stop.bn;
      btn.onclick=()=>{
        isSample=false;
        const target=!selected[0]?0:!selected[1]?1:activeField;
        setPlace(target,stop);
        activeField=target===0?1:0;
        updateClearButtons();
      };
      return btn;
    }));
  }

  function setupVoiceSearch(){
    const SpeechRec=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!SpeechRec)return;
    voiceBtns.forEach((btn,i)=>{
      if(!btn)return;
      btn.hidden=false;
      btn.onclick=e=>{
        e.preventDefault();
        e.stopPropagation();
        const rec=new SpeechRec();
        rec.lang='bn-BD';
        rec.interimResults=false;
        rec.maxAlternatives=1;
        btn.classList.add('is-listening');
        showToast('শুনছি… জায়গার নাম বলুন (যেমন: “মিরপুর ১০ থেকে ফার্মগেট”)');
        rec.onresult=ev=>{
          const transcript=ev.results?.[0]?.[0]?.transcript||'';
          const parsed=parseVoiceTripQuery(transcript);
          if(parsed.from && parsed.to){
            const s1=findBestStop(parsed.from),s2=findBestStop(parsed.to);
            if(s1 && s2){
              isSample=false;
              setPlace(0,s1);setPlace(1,s2);
              showToast('পাওয়া গেছে: '+s1.bn+' → '+s2.bn);
              return;
            }
          }
          const targetText=parsed.single||transcript;
          const match=findBestStop(targetText);
          if(match){
            isSample=false;
            setPlace(i,match);
            showToast('নির্বাচিত: '+match.bn);
          } else {
            fields[i].value=targetText;
            selected[i]=null;
            updateClearButtons();
            suggestions(i);
            showToast('“'+targetText+'” — তালিকা থেকে কাছের স্টপ বাছুন');
          }
        };
        rec.onerror=()=>showToast('ভয়েস শোনা যায়নি। মাইক্রোফোন অনুমতি পরীক্ষা করুন বা লিখে খুঁজুন।');
        rec.onend=()=>btn.classList.remove('is-listening');
        try{rec.start();}catch{btn.classList.remove('is-listening');}
      };
    });
  }

  function renderSaved(){
    const box=$('saved-routes');
    if(!box||!net)return;
    if(!saved.length){
      const empty=document.createElement('div');
      empty.className='saved-empty';
      empty.append(
        element('span','এখনো কোনো বাস + মেট্রো রুট সংরক্ষণ করা হয়নি।'),
        element('button','রুট খুঁজুন',()=>open('local'))
      );
      empty.querySelector('button').className='btn btn-sm';
      empty.querySelector('button').type='button';
      box.replaceChildren(empty);
    } else {
      box.replaceChildren(...saved.map(([a,b],idx)=>{
        const row=document.createElement('div');
        row.className='saved-chip-item';
        const openBtn=element('button',net.stops.get(a).bn+' → '+net.stops.get(b).bn,()=>{
          isSample=false;
          open('local');
          $('vehicle').value='all';
          setPlace(0,net.stops.get(a));setPlace(1,net.stops.get(b));
        });
        openBtn.type='button';
        openBtn.className='saved-chip-open';
        const delBtn=element('button','×',()=>{
          saved.splice(idx,1);
          writeRaw(key,JSON.stringify(saved));
          renderSaved();
          notifySavedChanged();
          showToast('সংরক্ষিত রুট সরানো হয়েছে');
        });
        delBtn.type='button';
        delBtn.className='saved-chip-del';
        delBtn.setAttribute('aria-label',net.stops.get(a).bn+' থেকে '+net.stops.get(b).bn+' সরান');
        delBtn.title='সরান';
        row.append(openBtn,delBtn);
        return row;
      }));
    }
    const saveBtn=$('save-route');
    if(saveBtn){
      saveBtn.hidden=!pair().every(k=>net.stops.has(k));
      const isSaved=savedIndex()!==-1;
      saveBtn.textContent=isSaved?'★ সংরক্ষিত':'☆ সংরক্ষণ';
      saveBtn.setAttribute('aria-pressed',String(isSaved));
    }
  }
  $('save-route').onclick=()=>{
    const added=savedIndex()===-1;
    if(added)saved.push(pair());else saved.splice(savedIndex(),1);
    writeRaw(key,JSON.stringify(saved));
    renderSaved();
    notifySavedChanged();
    showToast(added?'রুটটি সংরক্ষণ করা হয়েছে':'সংরক্ষণ থেকে সরানো হয়েছে');
  };
  $('share-route').onclick=async()=>{
    if(!activeTrip||!selected[0]||!selected[1])return;
    const summary=activeTrip.legs.map((l,i)=>{
      const a=l.stops[0].bn,b=l.stops.at(-1).bn;
      return bn(i+1)+'. '+(l.mode==='walk'?a+' → '+b+' (হাঁটুন, প্রায় '+bn(Math.round(l.km*1000))+' মি)':label(l)+': '+a+' → '+b);
    }).join('\n');
    const text='জনযাত্রা রুট: '+selected[0].bn+' → '+selected[1].bn+
      '\nপ্রায় '+money(activeTrip.fare)+' · '+time(activeTrip.minutes)+'\n'+summary;
    try{
      if(navigator.share) await navigator.share({title:'জনযাত্রা রুট',text});
      else {
        await navigator.clipboard.writeText(text);
        showToast('রুটের বিবরণ কপি হয়েছে — এখন মেসেজ বা WhatsApp-এ পেস্ট করুন');
      }
    }catch(err){if(err.name!=='AbortError')showToast('শেয়ার করা যায়নি');}
  };
  $('download-card')?.addEventListener('click',async()=>{
    if(!activeTrip||!selected[0]||!selected[1])return;
    try{
      const blob=await renderRouteCardBlob(activeTrip,selected[0].bn,selected[1].bn);
      if(!blob){showToast('কার্ড তৈরি করা যায়নি');return;}
      const file=new File([blob],'jonojatra-route.png',{type:'image/png'});
      if(navigator.canShare && navigator.canShare({files:[file]})){
        await navigator.share({title:'জনযাত্রা রুট কার্ড',files:[file]});
        return;
      }
      const url=URL.createObjectURL(blob);
      const a=document.createElement('a');
      a.href=url;
      a.download='jonojatra-route.png';
      a.click();
      setTimeout(()=>URL.revokeObjectURL(url),4000);
      showToast('রুট কার্ড (PNG) ডাউনলোড হয়েছে — WhatsApp-এ পাঠাতে পারবেন');
    }catch(err){
      if(err.name!=='AbortError')showToast('রুট কার্ড সেভ করা যায়নি');
    }
  });

  function cancelPick(){
    $('pick-note').hidden=true;
    city.picking(null);
  }
  function setPlace(i,p){
    if(p.en==='Map point')p={...p,bn:i===0?'ম্যাপে যাত্রা শুরু':'ম্যাপে গন্তব্য'};
    selected[i]=p;
    fields[i].value=p.bn;
    fields[i].title=p.en||p.bn;
    options.hidden=true;cancelPick();updateClearButtons();search();
  }
  function suggestions(i){
    const raw=fields[i].value.trim();
    const matches=raw
      ? places
          .map(s=>({stop:s,score:matchStopQuery(s,raw)}))
          .filter(x=>x.score>0)
          .sort((a,b)=>b.score-a.score)
          .map(x=>x.stop)
      : places.filter(s=>POPULAR_NAMES.some(n=>normalizeQuery(n)===normalizeQuery(s.bn)));
    const items=matches.slice(0,12).map(s=>{
      const [kindLabel,kindCls]=stopKind(s);
      const btn=document.createElement('button');
      btn.type='button';
      btn.role='option';
      btn.className='place-option-btn';
      const main=document.createElement('span');
      main.className='place-option-main';
      main.append(element('strong',s.bn),element('small',s.en));
      const tag=element('span',kindLabel);
      tag.className='place-kind kind-'+kindCls;
      btn.append(main,tag);
      btn.onclick=()=>{isSample=false;setPlace(i,s);};
      return btn;
    });
    options.replaceChildren(...items);
    if(!matches.length && raw)status.textContent='“'+raw+'” পাওয়া যায়নি। কাছের পরিচিত স্টপ লিখুন বা ম্যাপে বাছুন।';
    options.hidden=!matches.length;
    options.classList.toggle('above',i===0);
  }
  fields.forEach((field,i)=>{
    field.onfocus=()=>{activeField=i;updateClearButtons();field.select();suggestions(i);};
    field.onclick=()=>{activeField=i;updateClearButtons();suggestions(i);};
    field.oninput=()=>{
      isSample=false;
      selected[i]=null;
      updateClearButtons();
      search();suggestions(i);
    };
    field.onkeydown=e=>{
      if(e.key==='Escape'){options.hidden=true;return;}
      if(options.hidden)return;
      if(e.key==='Enter'){
        if(e.isComposing||e.keyCode===229)return;
        e.preventDefault();
        options.firstChild?.click();
      }
      if(e.key==='ArrowDown'){e.preventDefault();options.firstChild?.focus();}
    };
    field.onchange=e=>{
      if(options.matches(':hover')||options.contains(e.relatedTarget))return;
      if(selected[i])return;
      const match=findBestStop(field.value);
      if(match){isSample=false;setPlace(i,match);}
    };
  });
  clears.forEach((btn,i)=>{
    if(!btn)return;
    btn.onclick=e=>{
      e.preventDefault();
      e.stopPropagation();
      isSample=false;
      selected[i]=null;
      fields[i].value='';
      fields[i].title='';
      activeField=i;
      updateClearButtons();
      search();
      fields[i].focus();
    };
  });
  options.onkeydown=e=>{
    if(e.key==='Escape'){options.hidden=true;fields[activeField]?.focus();return;}
    if(e.key==='ArrowDown'){e.preventDefault();document.activeElement?.nextElementSibling?.focus();}
    if(e.key==='ArrowUp'){e.preventDefault();(document.activeElement?.previousElementSibling||fields[activeField])?.focus();}
  };
  options.onmousedown=e=>e.preventDefault();
  document.addEventListener('click',e=>{if(!fields.includes(e.target)&&!options.contains(e.target))options.hidden=true;});
  $('flip-places').onclick=()=>{
    isSample=false;
    selected.reverse();
    fields.forEach((f,i)=>{f.value=selected[i]?.bn||'';f.title=selected[i]?.en||'';});
    updateClearButtons();
    search();
  };
  $('pick-place').onclick=()=>{
    const note=$('pick-note');note.hidden=false;
    note.replaceChildren(
      element('span','কোনটি বাছবেন?'),
      ...['শুরু','গন্তব্য'].map((name,i)=>{
        const b=element('button',name,()=>{
          note.replaceChildren(element('span','ম্যাপে '+name+'-এর জায়গায় ট্যাপ করুন'),element('button','বাতিল',cancelPick));
          city.picking(s=>{isSample=false;setPlace(i,s);});
        });
        b.type='button';
        return b;
      }),
      element('button','×',cancelPick)
    );
    $('city').scrollIntoView({block:'nearest'});
  };
  $('current-place').onclick=()=>{
    const fail=()=>{status.textContent='অবস্থান পাওয়া যায়নি। ফোনের Location চালু করুন অথবা স্টপের নাম লিখুন।';};
    if(!navigator.geolocation)return fail();
    status.textContent='আপনার অবস্থান খোঁজা হচ্ছে…';
    navigator.geolocation.getCurrentPosition(({coords:c})=>{
      if(!shown)return;
      if(c.accuracy>500){status.textContent='GPS নির্ভুল নয় (±'+bn(Math.round(c.accuracy))+' মি)। ম্যাপে বা লিখে শুরু বেছে নিন।';return;}
      isSample=false;
      setPlace(0,{lat:c.latitude,lon:c.longitude,bn:'আমার অবস্থান',en:'GPS'});
    },fail,{timeout:12000,enableHighAccuracy:true});
  };
  $('nearby-stops-btn')?.addEventListener('click',()=>{
    const box=$('nearby-stops-box');
    if(!box||!net)return;
    if(!box.hidden){box.hidden=true;return;}
    const fail=()=>{
      box.hidden=false;
      box.innerHTML='<div class="nearby-head"><strong>কাছের স্টপ</strong><button type="button" class="nearby-close" aria-label="বন্ধ">×</button></div><p class="nearby-msg">GPS চালু না থাকায় অবস্থান পাওয়া যায়নি। নিচে আপনার এলাকা লিখুন বা ম্যাপে বাছুন।</p>';
      box.querySelector('.nearby-close').onclick=()=>box.hidden=true;
    };
    if(!navigator.geolocation)return fail();
    box.hidden=false;
    box.innerHTML='<div class="nearby-head"><strong>আশেপাশের স্টপ খোঁজা হচ্ছে…</strong><button type="button" class="nearby-close" aria-label="বন্ধ">×</button></div>';
    box.querySelector('.nearby-close').onclick=()=>box.hidden=true;
    navigator.geolocation.getCurrentPosition(({coords:c})=>{
      const point={lat:c.latitude,lon:c.longitude};
      city.locate(point);
      const nearest5=[...net.stops.values()]
        .map(s=>({stop:s,km:distance(point,s)}))
        .sort((a,b)=>a.km-b.km)
        .slice(0,5);
      box.replaceChildren();
      const head=document.createElement('div');
      head.className='nearby-head';
      head.append(element('strong','আশেপাশের ৫টি স্টপ (সরল দূরত্ব)'));
      const closeBtn=element('button','×',()=>box.hidden=true);
      closeBtn.type='button';closeBtn.className='nearby-close';closeBtn.setAttribute('aria-label','বন্ধ');
      head.append(closeBtn);
      box.append(head);
      const list=document.createElement('div');
      list.className='nearby-list';
      for(const {stop,km} of nearest5){
        const row=document.createElement('div');
        row.className='nearby-item';
        const info=document.createElement('div');
        const distStr=km<1?bn(Math.round(km*1000))+' মি':bn(km.toFixed(1))+' কিমি';
        const lines=[...(stopLines.get(stop.key)||[])].slice(0,4).join(', ');
        info.append(element('strong',stop.bn+' · '+distStr),element('small',lines||'মেট্রো/বাস স্টপ'));
        const actions=document.createElement('div');
        actions.className='nearby-item-actions';
        const bStart=element('button','শুরু',()=>{isSample=false;setPlace(0,stop);box.hidden=true;});
        bStart.type='button';bStart.className='btn btn-sm';
        const bEnd=element('button','গন্তব্য',()=>{isSample=false;setPlace(1,stop);box.hidden=true;});
        bEnd.type='button';bEnd.className='btn btn-sm';
        actions.append(bStart,bEnd);
        row.append(info,actions);
        list.append(row);
      }
      box.append(list);
    },fail,{timeout:10000,enableHighAccuracy:true});
  });

  const speakStepBtn=$('speak-step');
  if(speakStepBtn && supportsSpeechOutput()){
    speakStepBtn.hidden=false;
    speakStepBtn.onclick=()=>{
      autoSpeak=!autoSpeak;
      speakStepBtn.setAttribute('aria-pressed',String(autoSpeak));
      if(autoSpeak && index>=0 && steps[index]){
        speakBengali(steps[index].action+'। '+steps[index].note);
      } else {
        stopSpeaking();
      }
    };
  }

  function stopGPS(){
    if(watch!==null)navigator.geolocation.clearWatch(watch);
    watch=null;
    $('follow').textContent='GPS চালু করুন';
    $('distance').textContent='';
    city.locate(null);
  }
  function step(i){
    index=i;
    $('live-step').hidden=i<0;
    $('go-route').hidden=i>=0;
    $('local').classList.toggle('riding',i>=0);
    if(i<0){stopGPS();stopSpeaking();city.focus(null);return;}
    navigator.vibrate?.(35);
    const s=steps[i];
    city.focus(s.point);
    $('ride-progress').max=steps.length;
    $('ride-progress').value=i+1;
    const pill=$('step-counter-pill');
    if(pill) pill.textContent='ধাপ '+bn(i+1)+' / '+bn(steps.length);
    $('instruction').textContent=s.action;
    $('step-detail').textContent=i===steps.length-1?'আপনি গন্তব্যে পৌঁছেছেন!':s.note;
    $('step-back').disabled=!i;
    $('step-forward').textContent=i===steps.length-1?'পৌঁছেছি ✓':'পরের ধাপ →';
    $('distance').textContent='';
    if(autoSpeak) speakBengali(s.action+'। '+(i===steps.length-1?'আপনি গন্তব্যে পৌঁছেছেন।':s.note));
    if(matchMedia('(max-width:850px)').matches)window.scrollTo(0,0);
    else $('live-step').scrollIntoView({block:'nearest'});
  }
  window.addEventListener('pagehide',()=>{stopGPS();stopSpeaking();});
  $('go-route').onclick=()=>step(0);
  $('finish-route').onclick=()=>step(-1);
  $('step-back').onclick=()=>step(index-1);
  $('step-forward').onclick=()=>step(index===steps.length-1?-1:index+1);
  $('follow').onclick=()=>{
    if(watch!==null)return stopGPS();
    const fail=()=>{stopGPS();$('distance').textContent='GPS পাওয়া যায়নি। নিজে ধাপ পরিবর্তন করুন।';};
    if(!navigator.geolocation)return fail();
    $('follow').textContent='GPS বন্ধ করুন';
    watch=navigator.geolocation.watchPosition(({coords:c})=>{
      if(watch===null||index<0)return;
      const point={lat:c.latitude,lon:c.longitude};
      city.locate(point);
      const meters=Math.round(distance(point,steps[index].point)*1000);
      $('distance').textContent='এই ধাপ পর্যন্ত সরল দূরত্ব '+bn(meters)+' মি · ±'+bn(Math.round(c.accuracy))+' মি। স্টপ নিশ্চিত করে এগিয়ে যান।';
    },fail,{enableHighAccuracy:true,timeout:20000,maximumAge:4000});
  };
  function display(trip){
    activeTrip=trip;
    $('share-route').disabled=false;
    steps=stepsFor(trip);
    view.legs=trip.legs;
    view.points=[...new Set(trip.legs.flatMap(l=>l.stops))];
    view.active=null;
    if(shown)city.journey(view);
    $('instructions').hidden=false;
    [...choices.children].forEach(b=>b.setAttribute('aria-pressed',String(b.trip===trip)));
    const summary=trip.legs.map(l=>l.mode==='walk'?'হাঁটা':l.name).join(' → ');
    $('totals').replaceChildren(element('span',summary),element('strong','আনুমানিক '+money(trip.fare)+' · '+time(trip.minutes)));

    const fareBox=$('fare-helper');
    if(fareBox){
      const fd=estimateFareDetails(trip);
      const notes=[];
      if(fd.hasMetro) notes.push('<strong>MRT/Rapid Pass-এ:</strong> প্রায় '+money(fd.totalWithPass)+' (মেট্রোতে ১০% সাশ্রয়)');
      if(fd.hasBus) notes.push('<strong>ছাত্র/শিক্ষার্থী টিপস:</strong> বৈধ আইডি কার্ড থাকলে বাসে হাফ ভাড়া প্রযোজ্য হতে পারে (প্রায় '+money(fd.studentBusEstimate)+')');
      fareBox.hidden=!notes.length;
      fareBox.innerHTML=notes.join('<br>');
    }

    const legs=$('legs');legs.replaceChildren();
    let boarded=false;
    trip.legs.forEach((l,legIdx)=>{
      const a=l.stops[0],b=l.stops.at(-1);
      const item=element('article','');item.className=l.mode;
      const stepTag=element('span','ধাপ '+bn(legIdx+1));
      stepTag.className='leg-step-badge';
      item.append(stepTag);
      if(l.mode!=='walk'&&boarded) item.append(element('strong',a.bn+' · এখানে গাড়ি বদল করুন (+৪ মিনিট)'));
      item.append(element('h3',label(l)),element('p',a.bn+' → '+b.bn));
      if(l.mode==='walk'){
        item.append(element('small','প্রায় '+bn(Math.round(l.km*1000))+' মিটার হাঁটা · '+time(l.minutes)+' (সরল দূরত্ব)'));
        const walkLink=document.createElement('a');
        walkLink.className='walk-maps-link';
        walkLink.href=walkingUrl(a,b);
        walkLink.target='_blank';
        walkLink.rel='noopener';
        walkLink.textContent='হাঁটার রাস্তা Google Maps-এ দেখুন ↗';
        item.append(walkLink);
      } else {
        boarded=true;
        item.append(element('small',l.stops[1].bn+' অভিমুখে · আনুমানিক '+money(l.fare)+' · '+time(l.minutes)+' (অপেক্ষা '+bn(l.wait)+' মি সহ)'));
        const d=element('details','');
        d.append(element('summary','মাঝের '+bn(Math.max(0,l.stops.length-2))+'টি স্টপ দেখুন'),element('p',l.stops.map(s=>s.bn).join(' → ')));
        item.append(d);
      }
      legs.append(item);
    });
    renderSaved();
  }
  function search(){
    if(!net)return;
    cancelPick();
    if(index>=0)step(-1);
    activeTrip=null;
    $('share-route').disabled=true;
    choices.replaceChildren();
    $('instructions').hidden=true;
    view.points=selected.filter(Boolean);view.legs=[];view.active=null;
    const [a,b]=selected;
    if(!a||!b||distance(a,b)<.015) {
      status.textContent=a&&b?'আলাদা দুটি স্থান বাছুন।':'উপরে শুরু ও গন্তব্য বেছে নিন, অথবা জনপ্রিয় স্থান ট্যাপ করুন।';
      if(shown)city.journey(view);
      return;
    }
    const trips=findTrips(net,a,b,$('vehicle').value);
    if(!trips.length){
      status.textContent='এই দুই স্থানের জন্য রুট মেলেনি। কাছের বড় মোড় বাছুন বা “বাস ও মেট্রো” চালু রাখুন।';
      view.points=[];
      if(shown)city.journey(view);
      return;
    }
    if(!isSample && a.key && b.key && net.stops.has(a.key) && net.stops.has(b.key)){
      pushRecentTrip(a.key,b.key);
      renderRecents();
    }
    const sort=$('preference').value;
    trips.sort((a,b)=>a[sort]-b[sort]||a.minutes-b.minutes);
    status.textContent=isSample
      ?'নমুনা যাত্রা দেখানো হচ্ছে (মিরপুর ১ → মতিঝিল)। নিজের রুট দেখতে উপরে শুরু ও গন্তব্য বদলান।'
      :'আনুমানিক ভাড়া ও সময় — ওঠার আগে বাসের নাম ও ভাড়া মিলিয়ে নিন।';
    const fastest=trips.reduce((x,y)=>x.minutes<=y.minutes?x:y);
    const cheapest=trips.reduce((x,y)=>x.fare<=y.fare?x:y);
    const fewest=trips.reduce((x,y)=>x.changes<=y.changes?x:y);
    const alternatives=[...new Set([trips[0],fastest,cheapest,fewest,...trips])].slice(0,3);
    for(const trip of alternatives){
      const btn=element('button','',()=>display(trip));
      btn.type='button';
      btn.trip=trip;
      const badgeText=trip===fastest?'সবচেয়ে দ্রুত':trip===cheapest?'কম ভাড়া':trip.changes===0?'সরাসরি':'কম বদল';
      const badge=element('em',badgeText);
      badge.className='choice-tag';
      const meta=element('span',money(trip.fare)+' · '+(trip.changes?bn(trip.changes)+' বদল':'সরাসরি'));
      const chain=element('small',tripChainSummary(trip));
      chain.className='choice-chain';
      btn.append(badge,element('strong',time(trip.minutes)),meta,chain);
      choices.append(btn);
    }
    display(trips[0]);
  }
  $('preference').onchange=$('vehicle').onchange=()=>{isSample=false;search();};
  setupVoiceSearch();
  fetch('./data/bus-network.json').then(r=>r.json()).then(data=>{
    net=network(data);places=[...net.stops.values()];
    for(const [lineName,stopKeys] of data.lines||[]){
      for(const sk of stopKeys){
        if(!stopLines.has(sk))stopLines.set(sk,new Set());
        stopLines.get(sk).add(lineName);
      }
    }
    for(const sk of net.stops.keys()){
      if(sk.startsWith('m')){
        if(!stopLines.has(sk))stopLines.set(sk,new Set());
        stopLines.get(sk).add('MRT Line 6');
      }
    }
    city.places.then(items=>{
      for(const s of items) {
        if(!s.bn||!s.en||places.some(p=>normalizeQuery(p.bn)===normalizeQuery(s.bn)||normalizeQuery(p.en)===normalizeQuery(s.en)))continue;
        if([...net.stops.values()].some(stop=>distance(stop,s)<=1))places.push(s);
      }
    });
    try{saved=JSON.parse(readRaw(key,'[]')).filter(s=>Array.isArray(s)&&s.length===2&&s.every(k=>net.stops.has(k)));}catch{saved=[];}
    renderShortcuts();
    renderRecents();
    renderPopularStops();
    renderSaved();
    notifySavedChanged();
    setPlace(0,net.stops.get('b3'));setPlace(1,net.stops.get('m15'));
  }).catch(()=>{status.textContent='রুট ডেটা লোড হয়নি। মেট্রো ট্যাবটি ব্যবহার করুন।';});
  return {visible(value){
    if(value===shown)return;
    shown=value;
    if(!value){cancelPick();if(index>=0)step(-1);city.journey(null);}
    else city.journey(view);
  }};
}
