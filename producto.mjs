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
    const bar=document.querySelector('body > header :is(.header-inner,.portal-inner,.easy-bar)')||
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
  const list=element('ul');
  row.append(field,close);
  modal.append(title,row,status,list);
  document.body.append(modal);

  const records=catalogue.map(record=>({...record,index:normalized(record.title+' '+record.group+' '+record.description)}));
  function filter(){
    const query=normalized(field.value).trim().split(/\s+/).filter(Boolean);
    const results=records.filter(record=>query.every(term=>record.index.includes(term))).slice(0,8);
    list.replaceChildren(...results.map(record=>{
      const href=!shell&&record.href.startsWith('#')?'./index.html'+record.href:record.href;
      const link=element('a',undefined,{href});
      link.append(element('strong',record.title),element('small',record.group));
      const item=element('li');
      item.append(link);
      return item;
    }));
    status.textContent=results.length?'':(emptyText[language]||emptyText.es);
  }
  function open(){
    if(modal.open||get('sidebar')?.classList.contains('open')||document.querySelector('dialog[open]'))return;
    field.value='';
    modal.returnValue='';
    filter();
    modal.showModal();
    field.focus();
  }
  field.addEventListener('input',filter);
  trigger.addEventListener('click',open);
  close.addEventListener('click',()=>modal.close());
  modal.addEventListener('click',event=>{if(event.target.closest('a'))modal.close('navigate');});
  modal.addEventListener('close',()=>{if(modal.returnValue!=='navigate')trigger.focus();});
  document.addEventListener('keydown',event=>{
    if(!(event.metaKey||event.ctrlKey)||event.key.toLowerCase()!=='k'||event.altKey)return;
    if(document.querySelector('dialog[open]')&&!modal.open)return;
    event.preventDefault();
    if(modal.open)modal.close();
    else open();
  });
  modal.addEventListener('keydown',event=>{
    const links=[...list.querySelectorAll('a')];
    if(event.target===field&&event.key==='Enter'&&links.length){
      event.preventDefault();
      links[0].click();
      return;
    }
    if(!['ArrowDown','ArrowUp'].includes(event.key)||!links.length)return;
    event.preventDefault();
    const order=[field,...links];
    const index=order.indexOf(event.target);
    if(index===-1)return;
    const move=event.key==='ArrowDown'?1:-1;
    order[(index+move+order.length)%order.length].focus();
  });
}

function mountRail(){
  const button=get('collapse-rail');
  let collapsed=false;
  function render(){
    document.body.dataset.rail=collapsed?'collapsed':'open';
    button.setAttribute('aria-expanded',String(!collapsed));
    button.setAttribute('aria-label',collapsed?'Expandir navegación':'Contraer navegación');
  }
  try {collapsed=localStorage.getItem('alerta-chira-v2:rail')==='collapsed';} catch {}
  button.addEventListener('click',()=>{
    collapsed=!collapsed;
    render();
    try {localStorage.setItem('alerta-chira-v2:rail',document.body.dataset.rail);} catch {}
  });
  render();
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
    profile.href='./chira-360.html'+(code?'?distrito='+code:'');
    notices?.render();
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
    import('./cartografia.mjs').then(async ({territoryData,mapPaths})=>{
      data=await territoryData();
      for(const [code,shape] of mapPaths(data.districts)){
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
  document.querySelector('[data-home-jump]').addEventListener('click',()=>{
    const resources=get('home-resources-title');
    resources.focus({preventScroll:true});
    resources.scrollIntoView({block:'start',behavior:'instant'});
  });
  const quiz=document.querySelector('.quiz-card');
  const quizHome=document.createComment('Ubicación del ejercicio en Aprende y previene');
  quiz.before(quizHome);
  function syncView(view){
    if(view==='educacion')get('education-practice').append(quiz);
    else if(quiz.previousSibling!==quizHome)quizHome.after(quiz);
    for(const item of document.querySelectorAll('[data-mobile-nav]')){
      if(item.dataset.mobileNav===view)item.setAttribute('aria-current','page');
      else item.removeAttribute('aria-current');
    }
    if(view==='inicio')start();
  }
  window.addEventListener('chira-district-change',showDistrict);
  window.addEventListener('chira-view-change',event=>syncView(event.detail.view));
  syncView(document.querySelector('.view.active').dataset.view);
}

mountSearch();
if(shell){mountRail();mountHome();}
