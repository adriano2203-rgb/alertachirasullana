import {dateLabel,element,sourceLink} from './inteligencia-ui.mjs';
import {districts} from './inteligencia-modelo.mjs';

const get=id=>document.getElementById(id);
const shell=document.body.classList.contains('product-shell');
const svgNS='http://www.w3.org/2000/svg';
const triggerText={es:'Buscar herramientas',en:'Find tools',pt:'Buscar ferramentas'};
const closeText={es:'Cerrar',en:'Close',pt:'Fechar'};
const emptyText={es:'Sin coincidencias. Prueba con otra palabra.',en:'No tools matched. Try another word.',pt:'Nenhum resultado. Tente outra palavra.'};
const language=document.documentElement.lang.slice(0,2);
const label=triggerText[language]||triggerText.es;
const normalized=text=>text.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
const catalogue=window.AlertaChiraEcosistemas.catalogue;
const historyKey='alerta-chira-v2:tool-history';
const quickLinks=['./salud-facil.html#atencion-ahora','./atlas.html','./reporte.html','./academy.html'];
const searchCopy={
  es:['Accesos rápidos','Abiertos recientemente','Borrar historial'],
  en:['Quick access','Recently opened','Clear history'],
  pt:['Acesso rápido','Abertos recentemente','Limpar histórico'],
};
const [quickText,recentText,clearText]=searchCopy[language]||searchCopy.es;

function editDistance(a,b){
  let previous=Array.from({length:b.length+1},(_,i)=>i),before;
  for(let i=1;i<=a.length;i++){
    const current=[i];
    for(let j=1;j<=b.length;j++){
      current[j]=Math.min(previous[j]+1,current[j-1]+1,previous[j-1]+Number(a[i-1]!==b[j-1]));
      if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])current[j]=Math.min(current[j],before[j-2]+1);
    }
    before=previous;previous=current;
  }
  return previous.at(-1);
}

function searchRecord(record){
  const title=normalized(record.title);
  const index=title+' '+normalized(record.group+' '+record.description);
  return {...record,index,titleIndex:title,words:[...new Set(index.split(/[^a-z0-9]+/).filter(Boolean))]};
}

function match(record,terms){
  let score=0;
  for(const term of terms){
    if(record.titleIndex===term)score+=12;
    else if(record.titleIndex.includes(term))score+=8;
    else if(record.index.includes(term))score+=5;
    else {
      const limit=term.length>=8?2:1;
      const close=term.length>=4&&record.words.some(word=>word.length>=4&&
        Math.abs(word.length-term.length)<=limit&&editDistance(word,term)<=limit);
      if(!close)return 0;
      score+=1;
    }
  }
  return score;
}

function searchIcon(){
  const svg=document.createElementNS(svgNS,'svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  svg.setAttribute('fill','none');
  svg.setAttribute('stroke','currentColor');
  svg.setAttribute('stroke-width','1.75');
  const path=document.createElementNS(svgNS,'path');
  path.setAttribute('d','M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 5 5');
  svg.append(path);
  return svg;
}

function mountSearch(){
  let trigger=document.querySelector('[data-product-search]');
  if(!trigger){
    const bar=document.querySelector('body > header :is(.header-inner,.portal-inner,.easy-bar,.atlas-header-actions,.privacy-wrap)')||
      document.querySelector('body > header');
    if(!bar)return;
    trigger=element('button',undefined,{type:'button',className:'product-search product-search-compact'});
    trigger.setAttribute('aria-label',label);
    trigger.append(searchIcon(),element('span',label));
    bar.append(trigger);
  }
  trigger.setAttribute('aria-haspopup','dialog');
  trigger.setAttribute('aria-keyshortcuts','Control+K Meta+K');
  const modal=element('dialog',undefined,{className:'product-search-dialog'});
  modal.setAttribute('aria-labelledby','tool-search-title');
  const title=element('h2',label,{id:'tool-search-title'});
  const field=element('input',undefined,{type:'search',placeholder:label+'…',maxLength:100,autocomplete:'off'});
  field.setAttribute('aria-label',label);
  field.setAttribute('enterkeyhint','search');
  const close=element('button','×',{type:'button'});
  close.setAttribute('aria-label',closeText[language]||closeText.es);
  const row=element('div',undefined,{className:'search-input-row'});
  const status=element('p');
  status.setAttribute('role','status');
  const list=element('div',undefined,{className:'chira-command-results'});
  const clear=element('button',clearText,{type:'button',className:'chira-command-clear',hidden:true});
  row.append(field,close);
  modal.append(title,row,status,list,clear);
  document.body.append(modal);

  const records=[...catalogue,{title:'Datos y descargas',description:'Modo Lite y recursos sin conexión',href:'./offline-centro.html',group:'Preferencias'}].map(searchRecord);
  const known=new Map(records.map(record=>[record.href,record]));
  let loadingCourses;
  function history(){
    try{
      const items=JSON.parse(localStorage.getItem(historyKey));
      return Array.isArray(items)?[...new Set(items.filter(href=>known.has(href)))].slice(0,5):[];
    }catch{return [];}
  }
  function populateCourses(){
    loadingCourses??=import('./academy-cursos.mjs').then(({courses})=>{
      for(const course of courses){
        for(const record of [
          {title:course.title,description:course.intro,href:'./academy.html#curso/'+course.id,group:'Chira Academy'},
          ...course.lessons.map((lesson,index)=>({title:lesson.title,description:course.title+' '+lesson.summary,
            href:'./academy.html#leccion/'+course.id+'/'+(index+1),group:'Chira Academy'})),
        ]){
          const entry=searchRecord(record);
          records.push(entry);known.set(entry.href,entry);
        }
      }
      if(modal.open&&document.activeElement===field)filter();
    }).catch(()=>{loadingCourses=undefined;});
  }
  function groupResults(group,hits){
    const section=element('section');
    const items=element('ul');
    section.append(element('h3',group),items);
    for(const record of hits){
      const href=!shell&&record.href.startsWith('#')?'./index.html'+record.href:record.href;
      const link=element('a',undefined,{href});
      link.dataset.searchResult=record.href;
      link.append(element('strong',record.title),element('small',record.description));
      const item=element('li');item.append(link);items.append(item);
    }
    return section;
  }
  function filter(){
    const query=normalized(field.value).trim().split(/\s+/).filter(Boolean).slice(0,8);
    const recent=history();
    const groups=new Map();
    if(query.length){
      const hits=records.map(record=>[record,match(record,query)]).filter(([,score])=>score>0)
        .sort((a,b)=>b[1]-a[1]);
      const added=new Set();
      for(const [record] of hits){
        if(added.has(record.href))continue;
        if(!groups.has(record.group))groups.set(record.group,[]);
        groups.get(record.group).push(record);added.add(record.href);
        if(added.size===12)break;
      }
    }else{
      if(recent.length)groups.set(recentText,recent.map(href=>known.get(href)));
      groups.set(quickText,quickLinks.filter(href=>!recent.includes(href)).map(href=>known.get(href)));
    }
    clear.hidden=query.length>0||recent.length===0;
    list.replaceChildren(...[...groups].filter(([,hits])=>hits.length).map(([group,hits])=>groupResults(group,hits)));
    status.textContent=groups.size?'':(emptyText[language]||emptyText.es);
  }
  function open(){
    if(modal.open||get('sidebar')?.classList.contains('open')||document.querySelector('dialog[open]'))return;
    document.querySelectorAll('.chira-disclosure[open]').forEach(details=>details.open=false);
    populateCourses();
    field.value='';
    modal.returnValue='';
    filter();
    modal.showModal();
    field.focus();
  }
  field.addEventListener('input',filter);
  trigger.addEventListener('click',open);
  close.addEventListener('click',()=>modal.close());
  clear.addEventListener('click',()=>{
    try{localStorage.removeItem(historyKey);}catch{}
    filter();field.focus();
  });
  modal.addEventListener('click',event=>{
    const result=event.target.closest('a[data-search-result]');
    if(!result)return;
    const href=result.dataset.searchResult;
    if(known.has(href)){
      const next=[href,...history().filter(item=>item!==href)].slice(0,5);
      try{localStorage.setItem(historyKey,JSON.stringify(next));}catch{}
    }
    modal.close('navigate');
  });
  modal.addEventListener('close',()=>{if(modal.returnValue!=='navigate')trigger.focus();});
  document.addEventListener('keydown',event=>{
    if(!(event.metaKey||event.ctrlKey)||event.key.toLowerCase()!=='k'||event.altKey)return;
    if(document.querySelector('dialog[open]')&&!modal.open)return;
    event.preventDefault();
    if(modal.open)modal.close();
    else open();
  });
  modal.addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();modal.close();return;}
    const links=[...list.querySelectorAll('a')];
    if(event.target===field&&event.key==='Enter'&&links.length){
      event.preventDefault();
      links[0].click();
      return;
    }
    if(!['ArrowDown','ArrowUp'].includes(event.key)||!links.length)return;
    const order=[field,...links];
    const index=order.indexOf(event.target);
    if(index===-1)return;
    event.preventDefault();
    const move=event.key==='ArrowDown'?1:-1;
    order[(index+move+order.length)%order.length].focus();
  });
}

function mountDisclosures(){
  const all=[...document.querySelectorAll('.chira-public-header .chira-disclosure')];
  const close=except=>all.forEach(details=>{if(details!==except)details.open=false;});
  document.addEventListener('click',event=>{
    const details=event.target.closest('.chira-disclosure');
    close(details);
    if(event.target.closest('.chira-dropdown a'))close();
  });
  document.addEventListener('focusin',event=>close(event.target.closest('.chira-disclosure')));
  document.addEventListener('keydown',event=>{
    const details=event.target.closest('.chira-disclosure[open]');
    if(event.key==='Escape'&&details){event.preventDefault();details.open=false;details.querySelector('summary').focus();}
  });
  window.addEventListener('chira-view-change',()=>close());
}

function mountHome(){
  const map=get('product-map');
  const caption=get('product-map-caption');
  const profile=get('product-profile-link');
  const district=get('district-select');
  let data,notices,started=false;
  const districtNames=new Map(districts.map(([code,name])=>[name,code]));

  function showDistrict(){
    const code=districtNames.get(district.value);
    document.querySelector('[data-core-district]').textContent=district.value;
    document.querySelector('[data-core-profile]').href='./chira-360.html?distrito='+code;
    profile.href='./chira-360.html'+(code?'?distrito='+code:'');
    notices?.render();
    const target=get('home-epidemiology');
    const record=window.ALERTA_CHIRA_SALUD.surveillance2026?.dengue;
    const count=record?.counts[code]?.[record.week-1];
    if(Number.isInteger(count)){
      const number=element('strong',count.toLocaleString('es-PE'));
      const source=element('a','Boletín original',{href:record.source});
      source.dataset.homeEpiSource='';
      target.replaceChildren(number,document.createTextNode('Casos de dengue en '+district.value+' · SE '+record.week+' de '+record.date.slice(0,4)),element('br'),source);
    }else target.textContent='No hay un corte distrital disponible para esta selección.';
    for(const path of map.children)path.toggleAttribute('data-active',path.dataset.district===code);
    if(data)caption.textContent='Límites de referencia · '+district.value;
  }
  get('home-notices-query').addEventListener('click',event=>{
    const target=get('home-live-notices');
    notices=window.AlertaChiraAvisos.mount(target,()=>districtNames.get(district.value));
    target.querySelector('[role="status"]').focus({preventScroll:true});
    event.currentTarget.hidden=true;
  });
  function start(){
    if(started)return;
    started=true;
    showDistrict();
    const publication=window.ALERTA_CHIRA_SALUD.notices.find(item=>!item.districts.length);
    if(publication){
      const featured=get('home-notice-publication');
      const link=sourceLink({name:publication.title,url:publication.source});
      featured.replaceChildren(element('p',publication.scope+' · '+dateLabel(publication.date)),link);
      featured.hidden=false;
    }
    const art=document.querySelector('[data-standard-art][data-src]');
    if(window.AlertaChiraMode?.value!=='standard'||window.AlertaChiraMode.local){
      art?.remove();
      return;
    }
    if(art){
      art.addEventListener('error',()=>art.remove(),{once:true});
      art.src=art.dataset.src;
    }
    fetch('./assets/territorio/vista-general.json').then(async response=>{
      if(!response.ok)throw Error();
      data=await response.json();
      for(const [code,shape] of data){
        const path=document.createElementNS(svgNS,'path');
        path.setAttribute('d',shape);
        path.setAttribute('fill-rule','evenodd');
        path.dataset.district=code;
        map.append(path);
      }
      map.removeAttribute('hidden');
      showDistrict();
    }).catch(()=>{caption.textContent='Cartografía de referencia no disponible.';});
  }
  const quiz=document.querySelector('.quiz-card');
  const quizHome=document.createComment('Ubicación del ejercicio en Aprende y previene');
  quiz.before(quizHome);
  let stations;
  async function stationObservation(){
    if(document.querySelector('.view.active')?.dataset.view!=='clima')return;
    const node=get('core-station');
    try{
      stations??=import('./inteligencia-fuentes.mjs').then(module=>module.readEditorial()).then(data=>data.stations);
      const rows=(await stations).filter(row=>row.district===districtNames.get(district.value));
      const latest=rows.sort((a,b)=>b.day.localeCompare(a.day))[0];
      node.textContent=latest?'Estación '+latest.station+' · observación histórica del '+dateLabel(latest.day)+' · '+latest.value+(latest.metric==='precipitation'?' mm.':' °C.'):'Sin observaciones de estación disponibles para este distrito.';
    }catch{stations=null;node.textContent='Catálogo de observaciones de estación no disponible.';}
  }
  window.addEventListener('chira-district-change',stationObservation);
  function syncView(view,pointer=false){
    if(view==='educacion')get('education-practice').append(quiz);
    else if(quiz.previousSibling!==quizHome)quizHome.after(quiz);
    const group=window.AlertaChiraEcosistemas.parents[view]||view;
    const bar=document.querySelector('.chira-tabbar');
    const tabs=[...bar.querySelectorAll('[data-mobile-nav]')];
    const active=tabs.find(tab=>tab.dataset.mobileNav===group);
    bar.toggleAttribute('data-no-tab',!active);
    bar.toggleAttribute('data-tab-motion',pointer);
    bar.style.setProperty('--active-tab',tabs.indexOf(active));
    for(const tab of tabs){
      if(tab===active)tab.setAttribute('aria-current',tab.dataset.mobileNav===view?'page':'location');
      else tab.removeAttribute('aria-current');
    }
    if(view==='inicio')start();
    if(view==='clima')void stationObservation();
  }
  showDistrict();
  window.addEventListener('chira-district-change',showDistrict);
  window.addEventListener('chira-view-change',event=>syncView(event.detail.view,event.detail.pointer));
  syncView(document.querySelector('.view.active').dataset.view);
}

function mountOfflineStatus(){
  const target=shell?document.querySelector('.chira-context'):document.querySelector('body > header');
  if(!target)return;
  const callout=element('p',undefined,{className:'chira-local-status',hidden:true});
  const state=element('span','Sin conexión');
  state.setAttribute('role','status');
  callout.append(state,' · ',element('a','Datos y descargas',{href:'./offline-centro.html'}));
  target.after(callout);
  function update(){
    const mode=window.AlertaChiraMode?.value;
    callout.hidden=navigator.onLine&&mode!=='offline'&&mode!=='lite';
    state.textContent=!navigator.onLine?'Sin conexión':mode==='offline'?'Modo sin conexión':'Modo Lite';
  }
  for(const event of ['online','offline','chira-mode-change'])addEventListener(event,update);
  update();
}

mountSearch();
mountOfflineStatus();
if(shell){mountDisclosures();mountHome();}
