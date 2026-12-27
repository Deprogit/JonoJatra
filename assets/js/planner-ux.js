import {normalizeQuery} from './ux-helpers.js';
import {hubs} from '../../data/intercity/hubs.js';

const $=id=>document.getElementById(id);
const normalize=s=>normalizeQuery(s.replace(/['’]/g,''));

export function districtMatches(districts,query){
  const q=normalize(query);
  if(!q)return [];
  const matches=[];
  for(const d of districts){
    const terms=[d.nameBn,d.nameEn,d.id,...(hubs[d.id]||[])].filter(Boolean).map(normalize);
    const rank=terms.some(t=>t===q)?0:terms.some(t=>t.startsWith(q))?1:terms.some(t=>t.includes(q))?2:-1;
    if(rank>=0)matches.push({d,rank});
  }
  return matches.sort((x,y)=>x.rank-y.rank).map(m=>m.d);
}

export function setupDistrictFields(districts){
  const names=new Map(districts.map(d=>[d.id,d.nameBn]));
  const start=$('start-district'),end=$('end-district');
  const sync=[];
  for(const [field,search] of [[start,$('find-from')],[end,$('find-to')]]){
    const menu=$(search.getAttribute('aria-controls'));
    let active=-1,rows=[];
    function close(){
      active=-1;
      rows=[];
      menu.replaceChildren();
      search.setAttribute('aria-expanded','false');
      search.removeAttribute('aria-activedescendant');
    }
    function restore(){
      close();
      search.value=names.get(field.value)||'';
    }
    sync.push(restore);
    function choose(id){
      field.value=id;
      restore();
      field.dispatchEvent(new Event('change'));
      search.blur();
      if(field===start&&id&&!end.value)$('find-to').focus();
    }
    function mark(index){
      if(!rows.length)return;
      active=(index+rows.length)%rows.length;
      for(const [i,item] of [...menu.children].entries())item.setAttribute('aria-selected',String(i===active));
      const item=menu.children[active];
      search.setAttribute('aria-activedescendant',item.id);
      item.scrollIntoView({block:'nearest'});
    }
    function show(){
      close();
      const q=search.value.trim();
      rows=q?districtMatches(districts,q):districts;
      search.setAttribute('aria-expanded','true');
      for(const d of rows){
        const item=document.createElement('div');
        item.setAttribute('role','option');
        item.setAttribute('aria-selected','false');
        item.id=menu.id+'-'+d.id;
        item.textContent=d.nameBn+' · '+d.nameEn;
        item.onmousedown=e=>e.preventDefault();
        item.onclick=()=>choose(d.id);
        menu.append(item);
      }
      if(!rows.length)menu.textContent='জেলা পাওয়া যায়নি। অন্য বানান চেষ্টা করুন।';
    }
    search.onfocus=()=>{
      search.select();
      if(matchMedia('(max-width:850px)').matches){
        requestAnimationFrame(()=>{
          if(document.activeElement===search){
            const top=search.getBoundingClientRect().top;
            if(top>innerHeight*.45||top<165)window.scrollBy({top:top-175,behavior:'instant'});
          }
        });
      }
    };
    search.onclick=()=>{if(search.value===names.get(field.value))search.select();};
    search.oninput=()=>{
      show();
      if(rows.length===1&&search.value.trim())mark(0);
    };
    search.onkeydown=e=>{
      if(e.isComposing)return;
      if(e.key==='Escape'){e.preventDefault();restore();search.blur();}
      if(e.key==='Enter'){
        e.preventDefault();
        if(!search.value.trim())choose('');
        else if(rows.length)choose(rows[Math.max(active,0)].id);
        return;
      }
      if(['ArrowDown','ArrowUp'].includes(e.key)){
        e.preventDefault();
        if(!menu.children.length)show();
        mark(active<0?(e.key==='ArrowUp'?rows.length-1:0):active+(e.key==='ArrowDown'?1:-1));
      }
    };
    search.onblur=()=>{
      if(!search.value.trim()&&field.value)choose('');
      else restore();
    };
  }
  return ()=>sync.forEach(fn=>fn());
}

export function setupTripJumps(){
  const nav=$('trip-jumps'),sidebar=$('sidebar');
  const buttons=[...nav.querySelectorAll('button')];
  const small=matchMedia('(max-width:850px)');
  function targets(){
    const [edit,options,steps]=!$('intercity').hidden?['intercity','inter-options','inter-panel']:
      !$('local').hidden?['local','choices','instructions']:['sample-local','sample-options','sample-panel'];
    return {edit:$(edit),options:$(options),steps:$(steps)};
  }
  function markSection(){
    if(!nav.offsetHeight)return;
    const {options,steps}=targets();
    const edge=nav.getBoundingClientRect().bottom+38;
    const part=steps.getBoundingClientRect().top<=edge?'steps':
      options.getBoundingClientRect().top<=edge?'options':
      small.matches&&nav.getBoundingClientRect().top>innerHeight*.4?'map':'edit';
    for(const button of buttons)button.setAttribute('aria-current',String(button.dataset.jump===part));
  }
  let pending=false;
  function schedule(){
    if(pending)return;
    pending=true;
    requestAnimationFrame(()=>{pending=false;markSection();});
  }
  window.addEventListener('scroll',schedule,{passive:true});
  sidebar.addEventListener('scroll',schedule,{passive:true});
  const resize=new ResizeObserver(schedule);
  for(const el of [nav,sidebar,$('intercity'),$('local'),$('sample-local')])resize.observe(el);
  for(const button of buttons){
    button.onclick=()=>{
      const dest=button.dataset.jump;
      const motion=matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth';
      if(dest==='map'){
        window.scrollTo({top:0,behavior:motion});
        return;
      }
      const target=targets()[dest];
      const mobile=small.matches;
      const offset=mobile?parseFloat(getComputedStyle(nav).top):
        sidebar.getBoundingClientRect().top;
      const top=target.getBoundingClientRect().top-offset-nav.offsetHeight-10;
      target.tabIndex=-1;
      target.focus({preventScroll:true});
      (mobile?window:sidebar).scrollBy({top,behavior:motion});
    };
  }
}
