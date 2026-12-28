import {setupCommute,confidence,alertDue} from './commute.js';
import {setupCoverage} from './connections.js';
import {track,tracking,stopGPS,nearby,nearbyText,precision,formatDistance} from './gps.js';
import {setTripClock} from './planning.js';
import {compare,range,renderCityGuide} from './compare.js';
import {renderCitySafety} from './safety.js';
import {localOptions} from './options.js';
import {cities,busNames} from '../../data/cities/local.js';
import {FUTURE_RAIL_LINES,FUTURE_STATUS_META} from '../../data/future-rail.js';
import {network,findTrips,easiestMetroRoute,buildMetroAssistedTrip,matchingFutureRail,distance,transferMinutes} from './router.js';
import {toBengaliDigits as bn} from './data-engine.js';
import {
  readRaw,
  writeRaw,
  getPinnedStop,
  setPinnedStop,
  getRecentTrips,
  pushRecentTrip,
  clearRecentTrips,
  getLastLocalTrip,
  setLastLocalTrip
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
  'উত্তরা উত্তর','মিরপুর ১','গাবতলী','মহাখালী','আব্দুল্লাহপুর','সদরঘাট',
  'গাজীপুর চৌরাস্তা / চান্দনা','টঙ্গী স্টেশন রোড','সাভার বাজার',
  'জাহাঙ্গীরনগর বিশ্ববিদ্যালয়','চাষাঢ়া, নারায়ণগঞ্জ','পূর্বাচল ৩০০ ফিট / নীলা মার্কেট'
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
  return leg.mode==='walk'?'হাঁটুন':(leg.mode==='bus'?'বাস · ':leg.mode==='metro'?'মেট্রো · ':'')+leg.name;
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
    steps.push({point:from,drop:to,action:from.bn+' থেকে '+leg.name+' ধরুন',
      note:(change?'এখানে যানবাহন বদল করুন। ':'')+leg.stops[1].bn+' অভিমুখে · নামবেন '+to.bn,ride:true});
    for(const stop of leg.stops.slice(1)){
      steps.push({point:stop,drop:to,action:stop===to?stop.bn+' এ নামুন':'পরবর্তী স্টপ · '+stop.bn,
        note:stop===to?'নামার পর পরের ধাপ দেখুন।':leg.name+' এ থাকুন · নামবেন '+to.bn});
    }
  }
  return steps;
}

export function setupTrips(city,open) {
  let net,places=[],shown=false,steps=[],index=-1,activeTrip=null;
  let activeField=0,autoSpeak=false;
  const stopLines=new Map();
  const fields=[$('from-place'),$('to-place')],clears=[$('clear-from'),$('clear-to')],selected=[null,null];
  const voiceBtns=[$('voice-from'),$('voice-to')];
  const options=$('place-options'),status=$('route-status'),choices=$('choices');
  const key='jonojatra.routes.1';
  let saved=[];
  const view={points:[],legs:[],active:null,choose:(s,start)=>{setPlace(start?0:1,s);}};
  const pair=()=>selected.map(s=>s?.key);
  const savedIndex=()=>saved.findIndex(ids=>ids.join()===pair().join());

  const commute=setupCommute(()=>activeTrip,(a,b)=>{
    setPlace(0,a,{persist:false,recordRecent:false});setPlace(1,b);
  });
  $('return-trip').onclick=()=>$('flip-places').click();
  function serializePlace(p){
    if(!p)return null;
    if(p.key&&net?.stops.has(p.key))return {key:p.key};
    if(Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&typeof p.bn==='string'){
      return {bn:p.bn,en:p.en||'',lat:p.lat,lon:p.lon};
    }
    return null;
  }
  function persistSelected(){
    setLastLocalTrip(serializePlace(selected[0]),serializePlace(selected[1]));
  }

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
    commute.shortcuts(net,saved);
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
              setPlace(0,s1);setPlace(1,s2);
              showToast('পাওয়া গেছে: '+s1.bn+' → '+s2.bn);
              return;
            }
          }
          const targetText=parsed.single||transcript;
          const match=findBestStop(targetText);
          if(match){
            setPlace(i,match);
            showToast('নির্বাচিত: '+match.bn);
          } else {
            fields[i].value=targetText;
            selected[i]=null;
            persistSelected();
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
    commute.shortcuts(net,saved);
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
      '\nআনুমানিক '+range(activeTrip)+' · '+time(activeTrip.minutes)+'\n'+summary;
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
  function setPlace(i,p,{persist=true,recordRecent=true}={}){
    if(p?.en==='Map point')p={...p,bn:i===0?'ম্যাপে যাত্রা শুরু':'ম্যাপে গন্তব্য'};
    selected[i]=p||null;
    fields[i].value=p?.bn||'';
    fields[i].title=p?.en||p?.bn||'';
    if(persist)persistSelected();
    options.hidden=true;cancelPick();updateClearButtons();search({recordRecent});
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
      btn.onclick=()=>{setPlace(i,s);};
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
      selected[i]=null;
      persistSelected();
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
      if(match){setPlace(i,match);}
    };
  });
  clears.forEach((btn,i)=>{
    if(!btn)return;
    btn.onclick=e=>{
      e.preventDefault();
      e.stopPropagation();
      selected[i]=null;
      fields[i].value='';
      fields[i].title='';
      activeField=i;
      persistSelected();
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
    selected.reverse();
    fields.forEach((f,i)=>{f.value=selected[i]?.bn||'';f.title=selected[i]?.en||'';});
    persistSelected();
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
          city.picking(s=>{setPlace(i,s);});
        });
        b.type='button';
        return b;
      }),
      element('button','×',cancelPick)
    );
    $('city').scrollIntoView({block:'nearest'});
  };
  const current=$('current-place'), nearbyButton=$('nearby-stops-btn'), box=$('nearby-stops-box');
  current.onclick=()=>{
    if(tracking(current))return stopGPS();
    track(current,point=>{
      setPlace(0,{lat:point.lat,lon:point.lon,bn:'আমার অবস্থান',en:'GPS'});
      status.textContent+=' · '+precision(point);
    },text=>status.textContent=text,()=>{status.textContent='';},true);
  };
  function closeNearby(){
    if(tracking(nearbyButton))stopGPS();
    box.hidden=true;
    box.replaceChildren();
  }
  nearbyButton.onclick=()=>{
    if(!net)return;
    if(!box.hidden)return closeNearby();
    const head=element('div','');
    head.className='nearby-head';
    const close=element('button','×',closeNearby);
    close.className='nearby-close';
    close.setAttribute('aria-label','GPS বন্ধ করুন');
    head.append(element('strong','কাছের বাস ও মেট্রো'),close);
    const note=element('p','');
    note.className='nearby-msg';
    note.setAttribute('role','status');
    const list=element('div','');
    list.className='nearby-list';
    function choose(i,stop){
      closeNearby();
      setPlace(i,stop);
    }
    function reset(text){
      box.hidden=false;
      box.replaceChildren(head,note,list);
      note.textContent=text;
      list.replaceChildren();
      city.locate(null);
    }
    track(nearbyButton,point=>{
      const matches=nearby(point,net.stops.values());
      note.textContent=nearbyText(point,matches);
      city.locate(point,matches.map(m=>m.stop));
      const rows=[];
      for(const {stop,km} of matches){
        let row=list.querySelector('[data-stop="'+stop.key+'"]');
        if(!row){
          row=element('div','');
          row.className='nearby-item';
          row.dataset.stop=stop.key;
          const details=element('div','');
          const lines=[...stopLines.get(stop.key)];
          if(stop.id!==undefined)lines.unshift(...lines.splice(lines.indexOf('এমআরটি লাইন ৬'),1));
          details.append(element('strong',''),element('small',lines.slice(0,4).join(', ')));
          const actions=element('div','');
          actions.className='nearby-item-actions';
          for(const [i,text] of ['শুরু','গন্তব্য'].entries()){
            const b=element('button',text,()=>choose(i,stop));
            b.className='btn btn-sm';
            actions.append(b);
          }
          row.append(details,actions);
        }
        row.querySelector('strong').textContent=stop.bn+' · '+formatDistance(km);
        rows.push(row);
      }
      if(rows.length!==list.children.length || rows.some((row,i)=>row!==list.children[i]))list.replaceChildren(...rows);
    },reset,()=>{
      box.hidden=true;
      box.replaceChildren();
      city.locate(null);
    });
  };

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

  let lastFix;
  const notified=new Set();
  const recovery=$('recover-stop');
  function clearFixUI(){
    recovery.replaceChildren();
    $('arrival-status').textContent='';
  }
  $('arrival-alert').onchange=()=>{
    $('arrival-status').textContent=$('arrival-alert').checked&&!lastFix?'সংকেত পেতে GPS চালু রাখুন ও অ্যাপ খোলা রাখুন।':'';
    if(lastFix)updateDistance(lastFix);
  };
  function updateDistance(point){
    const drop=steps[index].drop;
    if(drop && $('arrival-alert').checked && !notified.has(drop) && alertDue(point,distance(point,drop))){
      notified.add(drop);
      const message=drop.bn+' কাছাকাছি। নামার আগে স্টপ নিশ্চিত করুন।';
      $('arrival-status').textContent=message;
      navigator.vibrate?.([160,90,160]);
      if(autoSpeak)speakBengali(message);
    }
    const [match]=nearby(point,net.stops.values(),1);
    if(!match||match.km>.5||selected.some(p=>p?.key===match.stop.key))recovery.replaceChildren();
    else if(recovery.dataset.stop!==match.stop.key||!recovery.firstChild){
      recovery.dataset.stop=match.stop.key;
      const btn=element('button',match.stop.bn+' থেকে আবার পথ খুঁজুন',()=>{
        if(lastFix && Date.now()-lastFix.time<15000)setPlace(0,match.stop);
      });
      btn.className='btn';btn.type='button';
      recovery.replaceChildren(btn);
    }
    lastFix=point;
    city.locate(point);
    const km=distance(point,steps[index].point);
    $('distance').textContent='এই ধাপ পর্যন্ত সরল দূরত্ব '+formatDistance(km)+' · '+precision(point)+'। স্টপ নিশ্চিত করে এগিয়ে যান।';
  }
  function step(i){
    index=i;
    $('live-step').hidden=i<0;
    $('go-route').hidden=i>=0;
    $('local').classList.toggle('riding',i>=0);
    if(i<0){notified.clear();clearFixUI();stopGPS();stopSpeaking();city.focus(null);return;}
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
    $('arrival-status').textContent='';
    if(lastFix)updateDistance(lastFix);
    else if(!tracking($('follow')))$('distance').textContent='';
    if(autoSpeak) speakBengali(s.action+'। '+(i===steps.length-1?'আপনি গন্তব্যে পৌঁছেছেন।':s.note));
    if(matchMedia('(max-width:850px)').matches)window.scrollTo(0,0);
    else $('live-step').scrollIntoView({block:'nearest'});
  }
  window.addEventListener('pagehide',()=>{stopGPS();stopSpeaking();});
  $('go-route').onclick=()=>{stopGPS();step(0);};
  $('finish-route').onclick=()=>step(-1);
  $('step-back').onclick=()=>step(index-1);
  $('step-forward').onclick=()=>step(index===steps.length-1?-1:index+1);
  $('follow').onclick=()=>{
    const follow=$('follow');
    if(tracking(follow))return stopGPS();
    follow.textContent='GPS বন্ধ করুন';
    track(follow,updateDistance,text=>{
      clearFixUI();
      lastFix=null;
      city.locate(null);
      $('distance').textContent=text;
    },()=>{
      clearFixUI();
      follow.textContent='GPS চালু করুন';
      lastFix=null;
      $('distance').textContent='';
      city.locate(null);
    });
  };
  function display(trip){
    activeTrip=trip;
    commute.loadDraft();
    $('share-route').disabled=false;
    steps=stepsFor(trip);
    view.legs=trip.legs;
    view.points=[...new Set(trip.legs.flatMap(l=>l.stops))];
    view.active=null;
    if(shown)city.journey(view);
    $('instructions').hidden=false;
    setTripClock($('dhaka-clock'),trip);
    const summary=trip.legs.map(l=>l.mode==='walk'?'হাঁটা':l.name).join(' → ');
    $('totals').replaceChildren(element('span',summary),element('strong','আনুমানিক '+range(trip)+' · '+time(trip.minutes)));
    if(shown)city.setRouteSummary({fare:range(trip),meta:time(trip.minutes)+' · '+summary});

    const fareBox=$('fare-helper');
    if(fareBox){
      const fd=estimateFareDetails(trip);
      const ride=trip.legs.reduce((sum,l)=>sum+(l.ride||0),0);
      const wait=trip.legs.reduce((sum,l)=>sum+l.wait,0);
      const walk=trip.legs.reduce((sum,l)=>sum+(l.mode==='walk'?l.minutes:0),0);
      const parts=['যাত্রা '+bn(ride),'অপেক্ষা '+bn(wait)];
      if(walk) parts.push('হাঁটা '+bn(walk));
      if(trip.changes) parts.push('বদল '+bn(trip.changes*transferMinutes));
      const notes=['<strong>সময় (মিনিট)</strong> '+parts.join(' + ')];
      if(trip.note)notes.push(trip.note);
      if(fd.hasMetro && fd.hasBus) notes.push('বাস '+money(fd.busFare)+' + মেট্রো '+money(fd.metroFare));
      if(fd.hasMetro) notes.push('<strong>MRT/Rapid Pass-এ:</strong> প্রায় '+money(fd.totalWithPass)+' (মেট্রোতে ১০% সাশ্রয়)');
      const isDhakaCityStop=s=>!s?.key||/^[bmd]\d+/.test(s.key);
      const cityBusLegs=trip.legs.filter(l=>l.mode==='bus'&&isDhakaCityStop(l.stops[0])&&isDhakaCityStop(l.stops.at(-1)));
      if(cityBusLegs.length){
        const cityBusFare=cityBusLegs.reduce((sum,l)=>sum+(l.fare||0),0);
        const studentEst=Math.max(10,Math.round(cityBusFare*0.5));
        notes.push('<strong>ছাত্র/শিক্ষার্থী হাফ ভাড়া (শুধু ঢাকা সিটি বাস):</strong> বৈধ আইডি কার্ড থাকলে ঢাকা সিটি বাসে হাফ ভাড়া প্রযোজ্য হতে পারে (প্রায় '+money(studentEst)+')');
      }
      fareBox.hidden=!notes.length;
      fareBox.innerHTML=notes.join('<br>');
    }

    const legs=$('legs');legs.replaceChildren();
    let boarded=false;
    trip.legs.forEach((l,legIdx)=>{
      const a=l.stops[0],b=l.stops.at(-1);
      const item=element('details','');item.className=l.mode;
      item.open=true;
      const stepTag=element('summary','ধাপ '+bn(legIdx+1)+' · '+label(l));
      stepTag.className='leg-step-badge';
      item.append(stepTag);
      if(l.mode!=='walk'&&boarded){
        const prev=trip.legs[legIdx-1];
        const walk=prev.mode==='walk'?prev:null;
        item.append(element('strong',(walk?walk.stops[0].bn+' থেকে '+formatDistance(walk.km)+' হাঁটুন · ':'')+
          a.bn+' থেকে '+l.name+' ধরুন · '+(l.direction||l.stops[1]).bn+' অভিমুখে · বদল ও হাঁটা '+time(transferMinutes+(walk?.minutes||0))));
      }
      item.append(element('small',confidence(l)));
      item.append(element('p',a.bn+' → '+b.bn));
      if(l.mode==='walk'){
        item.append(element('small','প্রায় '+bn(Math.round(l.km*1000))+' মিটার হাঁটা · '+time(l.minutes)+' (আনুমানিক পথ)'));
        const walkLink=document.createElement('a');
        walkLink.className='walk-maps-link';
        walkLink.href=walkingUrl(a,b);
        walkLink.target='_blank';
        walkLink.rel='noopener';
        walkLink.textContent='হাঁটার রাস্তা Google Maps-এ দেখুন ↗';
        item.append(walkLink);
      } else {
        boarded=true;
        item.append(element('small',l.stops[1].bn+' অভিমুখে · প্রায় '+bn(l.km.toFixed(1))+' কিমি · '+range(l)+' · '+time(l.minutes)+' (যাত্রা '+bn(l.ride)+' + অপেক্ষা '+bn(l.wait)+')'));
        const d=element('details','');
        d.append(element('summary','মাঝের '+bn(Math.max(0,l.stops.length-2))+'টি স্টপ দেখুন'),element('p',l.stops.map(s=>s.bn).join(' → ')));
        if(l.stops.length>2)item.append(d);
      }
      legs.append(item);
    });
    renderSaved();
  }
  function search({recordRecent=true}={}){
    if(!net)return;
    if(tracking(current)||tracking(nearbyButton))stopGPS();
    $('traffic').disabled=$('vehicle').value==='metro';
    cancelPick();
    if(index>=0)step(-1);
    activeTrip=null;
    commute.refresh();
    $('share-route').disabled=true;
    choices.replaceChildren();
    $('instructions').hidden=true;
    view.points=selected.filter(Boolean);view.legs=[];view.active=null;
    const [a,b]=selected;
    if(!a||!b||distance(a,b)<.015) {
      status.textContent=a&&b
        ?'আলাদা দুটি স্থান বাছুন।'
        :a?'এবার গন্তব্য বেছে নিন।'
        :b?'এবার শুরুর স্থান বেছে নিন।'
        :'উপরে শুরু ও গন্তব্য বেছে নিন, অথবা জনপ্রিয় স্থান ট্যাপ করুন।';
      if(shown){city.journey(view);city.setRouteSummary(null);}
      return;
    }
    const vehicle=$('vehicle').value;
    const directOnly=$('direct-only').checked;
    const trips=findTrips(net,a,b,vehicle==='transit'?'all':vehicle,$('traffic').value,
      {directOnly,lessWalking:$('preference').value==='walk'});
    for(const trip of trips){
      trip.legs=trip.legs.map(l=>({...l,name:l.mode==='metro'?'এমআরটি লাইন ৬':l.name,high:l.mode==='bus'?Math.ceil(l.fare*1.15):l.fare}));
      trip.high=trip.legs.reduce((sum,l)=>sum+l.high,0);
    }
    const covered=p=>net.stops.has(p.key)||[...net.stops.values()].some(s=>distance(p,s)<=1);
    if(vehicle==='all'&&covered(a)&&covered(b))for(const t of localOptions('dhaka',a,b,$('traffic').value)){
      if(directOnly && (t.changes||t.legs.every(l=>l.mode==='walk')))continue;
      t.walkKm=t.legs.reduce((n,l)=>n+(l.mode==='walk'?l.km:0),0);
      trips.push(t);
    }
    if(!trips.length){
      status.textContent=directOnly?'সরাসরি যান মেলেনি। বদল ছাড়া পছন্দটি বন্ধ করে দেখুন।':'এই দুই স্থানের জন্য রুট মেলেনি। কাছের বড় মোড় বাছুন বা “বাস ও মেট্রো” চালু রাখুন।';
      view.points=[];
      if(shown){city.journey(view);city.setRouteSummary(null);}
      return;
    }
    if(recordRecent && a.key && b.key && net.stops.has(a.key) && net.stops.has(b.key)){
      pushRecentTrip(a.key,b.key);
      renderRecents();
    }
    const sort=$('preference').value;
    const formatTrip=trip=>{
      trip.legs=trip.legs.map(l=>({...l,name:l.mode==='metro'?'এমআরটি লাইন ৬':l.name,high:l.mode==='bus'?Math.ceil(l.fare*1.15):l.fare}));
      trip.high=trip.legs.reduce((sum,l)=>sum+l.high,0);
      return trip;
    };
    const traffic=$('traffic').value;
    let metro=easiestMetroRoute(trips);
    const assisted=(vehicle==='all'||vehicle==='transit')&&!directOnly?buildMetroAssistedTrip(net,a,b,traffic):null;
    if(assisted&&(!metro||(assisted.minutes+15<=metro.minutes&&assisted.changes<=metro.changes))){
      trips.push(assisted);
      metro=assisted;
    }
    let altMetro=null;
    if(!metro&&(vehicle==='bus'||directOnly)){
      const probe=findTrips(net,a,b,'all',traffic,{directOnly:false,lessWalking:sort==='walk'}).map(formatTrip);
      altMetro=easiestMetroRoute(probe)||buildMetroAssistedTrip(net,a,b,traffic);
    }
    const futureMatch=!metro&&!altMetro?matchingFutureRail(a,b,FUTURE_RAIL_LINES):null;
    const futureRail=futureMatch?{...futureMatch,meta:FUTURE_STATUS_META[futureMatch.line.status]}:null;
    status.textContent='ভাড়া ও সময় আনুমানিক। ওঠার আগে সেবা যাচাই করুন।';
    compare(choices,trips,display,sort,{
      metro,
      altMetro,
      futureRail,
      onSwitchMetro(){
        $('vehicle').value='transit';
        $('direct-only').checked=false;
        $('preference').value='metro';
        search({recordRecent:false});
      },
      onPreviewFuture(lineId){
        city.showNetwork(lineId);
        if(matchMedia('(max-width:850px)').matches)$('city')?.scrollIntoView({behavior:'smooth',block:'start'});
        showToast('মানচিত্রে ভবিষ্যৎ মেট্রো/মনোরেল রুট দেখানো হচ্ছে (এখনো চালু নয়)');
      }
    });
  }
  $('direct-only').onchange=$('traffic').onchange=$('preference').onchange=$('vehicle').onchange=()=>search({recordRecent:false});
  renderCitySafety($('dhaka-safety'),'dhaka',true);
  renderCityGuide($('dhaka-guide-body'),cities.dhaka);
  setupVoiceSearch();
  fetch('./data/bus-network.json').then(r=>r.json()).then(data=>{
    data.lines=data.lines.map(([name,ids,services])=>[busNames[name]||name,ids,services]);
    net=network(data);places=[...net.stops.values()];
    const lines=data.lines.flatMap(([name,ids,services])=>services?
      services.map(row=>[name+' → '+net.stops.get(row.stops.at(-1)).bn,row.stops]):[[name,ids]]);
    setupCoverage(net,data);
    for(const [lineName,stopKeys] of lines){
      for(const sk of stopKeys){
        if(!stopLines.has(sk))stopLines.set(sk,new Set());
        stopLines.get(sk).add(lineName);
      }
    }
    for(const sk of net.stops.keys()){
      if(sk.startsWith('m')){
        if(!stopLines.has(sk))stopLines.set(sk,new Set());
        stopLines.get(sk).add('এমআরটি লাইন ৬');
      }
    }
    city.setNetwork(net,lines,stopLines);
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
    const resolveCached=entry=>{
      if(!entry)return null;
      if(entry.key)return net.stops.get(entry.key)||null;
      if(Number.isFinite(entry.lat)&&Number.isFinite(entry.lon)&&typeof entry.bn==='string')return entry;
      return null;
    };
    const [cachedFrom,cachedTo]=getLastLocalTrip().map(resolveCached);
    selected[0]=cachedFrom;
    selected[1]=cachedTo;
    fields[0].value=cachedFrom?.bn||'';
    fields[0].title=cachedFrom?.en||cachedFrom?.bn||'';
    fields[1].value=cachedTo?.bn||'';
    fields[1].title=cachedTo?.en||cachedTo?.bn||'';
    updateClearButtons();
    search({recordRecent:false});
  }).catch(()=>{status.textContent='রুট ডেটা লোড হয়নি। মেট্রো ট্যাবটি ব্যবহার করুন।';});
  return {visible(value){
    if(value===shown)return;
    shown=value;
    if(!value){stopGPS();closeNearby();cancelPick();if(index>=0)step(-1);city.journey(null);city.setRouteSummary(null);}
    else {city.journey(view);if(activeTrip){const s=activeTrip.legs.map(l=>l.mode==='walk'?'হাঁটা':l.name).join(' → ');city.setRouteSummary({fare:range(activeTrip),meta:time(activeTrip.minutes)+' · '+s});}}
  }};
}
