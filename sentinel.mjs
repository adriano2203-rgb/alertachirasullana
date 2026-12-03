import {districts,districtNames} from './inteligencia-modelo.mjs';
import {districtFrom,districtPreference,districtSeries,latestCut,profileURL} from './chira-360-modelo.mjs';
import {readForecast,weatherTTL} from './inteligencia-fuentes.mjs';
import {addOptions,buildTable,dateLabel,drawPlot,element,lima,metric,sourceLink} from './inteligencia-ui.mjs';
import {getRules,moderated,official,reportTotals,scheduled,weatherCredit} from './sentinel-fuentes.mjs';
import {snapshotData,cleanHistory,compareWeekly,day,evaluate,hour,inspectCommunity,inspectWeather,mergeHistory,metrics,
  peruDay,recentDays,ruleDefinitions} from './sentinel-modelo.mjs';

const get=id=>document.getElementById(id);
const district=get('sentinel-district');
const status=get('sentinel-status');
const refresh=get('sentinel-refresh');
const historyKey='alerta-chira-v2:sentinel-history';
const qualities={ready:'Disponible',missing:'Sin datos suficientes',stale:'Dato antiguo',conflict:'Datos contradictorios'};
const outcome={active:'Activa · experimental',inactive:'Condición sin activar',insufficient:'Información insuficiente'};
const forecastByDistrict=new Map();
const allowDirect=()=>window.AlertaChiraPrivacy.allows('weather');
const date=()=>Date.now();
let archiveDate=null,sourceFailed=false;
let storage,rules,snapshot,request,community,report,officialView,loadedNotices;
let series=[],seriesAvailable=false,notices=[],noticesAvailable=false,localHistory=[],evaluatedAt=0,lastRefresh=0;
try {storage=window.localStorage;} catch { /* Storage is optional. */ }
function storedHistory(){
  try {return cleanHistory(JSON.parse(storage.getItem(historyKey)));}
  catch {return [];}
}
localHistory=storedHistory();

function cite(source,description=''){
  const node=element('p',undefined,{className:'intel-source'});
  node.append(sourceLink(source));
  if(description)node.append(' · '+description);
  return node;
}
function age(stamp,now){
  if(!Number.isFinite(stamp))return 'Fecha no disponible';
  const elapsed=Math.max(0,now-stamp);
  const minutes=Math.floor(elapsed/60000);
  const duration=elapsed>=day?Math.floor(elapsed/day)+' d':elapsed>=hour?Math.floor(elapsed/hour)+' h':minutes+' min';
  return lima.format(stamp)+' · hace '+duration;
}
function info(text){return element('p',text,{className:'sentinel-muted'});}
function ruleCard(issue,now){
  const section=element('article',undefined,{className:'sentinel-advice'});
  section.dataset.state=issue.status;
  section.append(element('p',outcome[issue.status],{className:'sentinel-status-label'}),element('h3',issue.title));
  if(issue.status==='active'){
    const steps=element('ul');
    steps.append(...issue.definition.measures.map(text=>element('li',text)));
    section.append(steps);
  }
  const detail=element('details');
  detail.append(element('summary','Variables, fuentes y límites'));
  const list=element('ul');
  for(const {variable,threshold,data} of issue.checks){
    const {label,unit}=metrics[variable];
    const text=variable==='approvedRecent'&&data.status==='ready'&&data.value===null?'muestra por debajo de 5':
      data.value===null?'sin dato':metric(data.value,unit);
    const row=element('li',label+' ≥ '+metric(threshold,unit)+' · '+text+' · '+qualities[data.status]);
    row.append(info(data.detail),cite(data.source,age(data.stamp,now)));
    list.append(row);
  }
  const reviewed=evaluatedAt?'Última evaluación '+lima.format(evaluatedAt):'Fecha de evaluación no disponible';
  detail.append(list,info(reviewed),cite(issue.definition.guideline,'Medidas preventivas'),info(issue.definition.limitations));
  section.append(detail);
  return section;
}

function renderHistory(){
  const now=date();
  const scheduledHistory=(snapshot?.history||[]).map(entry=>({...entry,programmed:true}));
  const own=localHistory.filter(item=>!scheduledHistory.some(other=>item.district===other.district&&item.rule===other.rule&&
    item.revision===other.revision&&item.first<=other.last+3*hour&&other.first<=item.last+3*hour));
  const episodes=[...scheduledHistory,...own].filter(item=>item.district===district.value&&item.last>=now-30*day&&item.last<=now)
    .sort((a,b)=>b.last-a.last);
  const target=get('sentinel-history');
  get('sentinel-clear').hidden=!localHistory.length;
  if(!episodes.length){target.replaceChildren(info('Todavía no hay recomendaciones guardadas para este distrito.'));return;}
  const list=element('ol',undefined,{className:'sentinel-timeline'});
  for(const item of episodes){
    const entry=element('li');
    const detail=element('details',undefined,{className:'sentinel-history'});
    const definition=ruleDefinitions[item.rule];
    detail.append(element('summary',definition.title+' · '+lima.format(item.last)),
      info('Primera activación '+lima.format(item.first)+' · Revisión '+item.revision+
        (item.programmed?' · Corte programado':' · Este navegador')));
    const triggers=element('ul');
    for(const trigger of item.trigger){
      const {label,unit}=metrics[trigger.variable];
      triggers.append(element('li',label+' · '+metric(trigger.value,unit)+' (umbral '+metric(trigger.threshold,unit)+
        ') · '+lima.format(trigger.stamp)));
    }
    detail.append(triggers,cite(definition.guideline,'Guía preventiva'));
    entry.append(detail);
    list.append(entry);
  }
  target.replaceChildren(list);
}

async function recordHistory(issues,forDistrict,route,now){
  const local=issues.filter(issue=>route==='directa'||issue.id==='comunidad');
  if(!rules||!local.length)return;
  const save=()=>{
    localHistory=mergeHistory(storage?storedHistory():localHistory,forDistrict,rules.revision,local,now);
    try {storage?.setItem(historyKey,JSON.stringify(localHistory));} catch { /* Use memory when blocked. */ }
    renderHistory();
  };
  if(navigator.locks&&storage){
    try {await navigator.locks.request(historyKey,save);return;}
    catch { /* Browser APIs can be absent in private contexts. */ }
  }
  save();
}

function viewWeather({record=false}={}){
  const now=date();
  const code=district.value;
  // Offline or delayed snapshots retain their original timestamps and quality.
  const programmed=snapshot?.weather[code];
  const direct=allowDirect()?forecastByDistrict.get(code):null;
  const entry=[programmed,direct].filter(Boolean).sort((a,b)=>{
    const score=value=>{const checked=inspectWeather(value,now);return ['rainRecent','rainAhead'].filter(key=>checked[key].status==='ready').length;};
    return score(b)-score(a)||b.fetchedAt-a.fetchedAt;
  })[0];
  const route=entry?(entry===direct?'directa':'programada'):'';
  const weather=inspectWeather(entry,now);
  const communityMetric=inspectCommunity(community,code,now);
  const issues=rules?evaluate(rules,{...weather,approvedRecent:communityMetric}):[];
  const summary=entry?'Consulta '+route+' · '+age(weather.temperature.stamp,now)+'.':'Corte meteorológico no disponible.';
  const archive=sourceFailed&&archiveDate?' Corte archivado del '+new Date(archiveDate).toLocaleString('es-PE',{timeZone:'America/Lima'})+' (Perú), disponible en Chira Open.':'';
  const copy=snapshot?.cached&&snapshot.cachedAt?'Copia guardada · '+age(Date.parse(snapshot.cachedAt),now)+'. ':'';
  status.textContent=(request?'Actualizando… ':window.AlertaChiraMode?.local||!navigator.onLine?'Sin conexión. ':'')+copy+summary+archive;
  get('sentinel-rules-status').textContent=rules?
    (issues.length?'Revisión '+rules.revision+' · '+issues.filter(issue=>issue.status==='active').length+' activas.':'Todas las reglas están desactivadas.'):
    'Reglas no disponibles. Los datos se muestran a título informativo.';
  get('sentinel-recommendations').replaceChildren(...issues.map(issue=>ruleCard(issue,now)));

  const grid=get('sentinel-metrics');
  grid.replaceChildren(...['temperature','humidity','rainRecent','wetRun','rainAhead'].map(key=>{
    const {label,unit}=metrics[key];
    const reading=weather[key];
    const block=element('div');
    const desc=element('dd',metric(reading.value,unit));
    desc.append(element('small',qualities[reading.status]));
    block.append(element('dt',label),desc);
    return block;
  }));
  const plot=get('sentinel-rain');
  if(weather.trend.some(row=>row.value!==null))drawPlot(plot,{
    title:'Precipitación diaria · estimaciones y pronóstico',selectLabel:'Día de lluvia',
    records:weather.trend.map(row=>({label:dateLabel(row.date)+' · '+row.kind,value:row.value,valueLabel:metric(row.value,'mm')})),
  });
  else plot.replaceChildren(info('Sin una serie reciente para la evolución de la lluvia.'));
  if(community)get('sentinel-community').textContent=communityMetric.detail+
    (communityMetric.value===null?'':' '+communityMetric.value+' observaciones.')+
    (communityMetric.stamp?' Consulta '+age(communityMetric.stamp,now)+'.':'')+
    (communityMetric.status==='stale'?' Dato antiguo.':'');
  if(record)void recordHistory(issues,code,route,now);
  renderHistory();
}

function renderOfficial(){
  const code=district.value;
  const target=get('sentinel-epi');
  const comparative=get('sentinel-comparison');
  const reportDistrict=seriesAvailable?compareWeekly(series,code):null;
  const content=[];
  if(reportDistrict){
    const {year,end,count,previous,recent,source,date:published,stale,points}=reportDistrict;
    content.push(info('Año '+year+' · SE '+end+' · '+count+' casos en el corte semanal. '+(stale?'Corte histórico.':'Corte oficial.')));
    const graph=element('div');
    drawPlot(graph,{
      title:'Casos notificados en la serie semanal',selectLabel:'Semana epidemiológica',
      records:points.map(item=>({label:'SE '+item.week,value:item.value,valueLabel:item.value===null?'Sin dato':item.value+' casos'})),
    });
    content.push(graph,info(previous===null?'Faltan semanas comparables para expresar un cambio de cuatro semanas.':
      'Cuatro semanas previas: '+previous+' casos. Últimas cuatro semanas del corte: '+recent+' casos.'),
      cite(source,published?'Publicado el '+dateLabel(published):'Fecha de publicación no disponible'));
    const rows=districts.map(([id,label])=>{
      const current=compareWeekly(series,id);
      const aligned=current?.year===year&&current?.end===end&&current?.source.url===source.url&&current?.date===published;
      return [label,aligned?String(current.count):'Sin corte comparable'];
    });
    comparative.replaceChildren(buildTable('Solo el mismo corte y fuente · '+year+' SE '+end,['Distrito','Casos'],rows));
  }else{
    content.push(info(seriesAvailable?'Sin serie semanal oficial de dengue para este distrito.':'No se pudo consultar el catálogo oficial.'));
    comparative.replaceChildren(info('El distrito seleccionado no tiene un corte semanal de referencia.'));
  }
  const cutoff=latestCut(districtSeries(series,code),'leptospirosis','cumulative');
  if(cutoff){
    const {row,series:group}=cutoff;
    const origin=row.source||group.source;
    const old=!origin.published||date()-Date.parse(origin.published+'T12:00:00-05:00')>90*day;
    content.push(info('Leptospirosis · '+group.year+' SE '+row.week+' · '+(row.count===null?'Sin dato distrital':row.count+' casos acumulados')+
      (old?'. Corte histórico.':'.')),
      cite(origin,origin.published?'Publicado el '+dateLabel(origin.published):'Fecha de publicación no disponible'));
  }
  target.replaceChildren(...content);

  const publishedNotices=notices.filter(item=>item.districts.includes(code)||!item.districts.length).slice(0,4);
  const noticeBox=get('sentinel-weather-notices');
  noticeBox.replaceChildren(element('h4','Productos meteorológicos del Atlas'));
  if(publishedNotices.length){
    const links=publishedNotices.map(item=>cite({name:item.name,url:item.link||item.source.url},
      'Producto del '+dateLabel(item.date)+' · '+(item.date<peruDay(date())?'Histórico':'Confirma la vigencia en SENAMHI')));
    noticeBox.append(...links,info(weatherCredit+'.'));
  }else noticeBox.append(info(noticesAvailable?'Sin productos georreferenciados disponibles para este distrito.':'Catálogo georreferenciado no disponible.'));
  officialView?.render();
}

function renderReport(){
  const output=get('sentinel-report-stats');
  if(!report)return;
  const cells=report.cells?.filter(cell=>cell.district===district.value);
  output.textContent=report.error||(!report.month?'Chira Report aún no ofrece un corte público para consultar.':
    'Chira Report · '+report.month.slice(0,7)+' · '+(cells.length?
      cells.reduce((sum,cell)=>sum+cell.count,0)+' incidencias en grupos publicados.':'Sin grupos publicados para este distrito.')+
      ' Los grupos pequeños se omiten.');
}

async function update(){
  request?.abort();
  if(document.hidden){request=null;return;}
  if(window.AlertaChiraMode?.local||!navigator.onLine){
    request=null;
    if(navigator.serviceWorker?.controller){
      const controller=new AbortController();
      const stored=await scheduled(controller.signal).catch(()=>null);
      if(stored?.cached)snapshot=stored;
    }
    viewWeather();
    return;
  }
  const controller=new AbortController();
  request=controller;
  lastRefresh=date();
  refresh.setAttribute('aria-disabled','true');
  viewWeather();
  const code=district.value;
  try {
    const saved=await scheduled(controller.signal).catch(()=>null);
    if(controller.signal.aborted)return;
    sourceFailed=!saved;
    if(!saved&&!archiveDate){
      try{
        const response=await fetch('./open-data/sentinel-archivo.json',{signal:controller.signal});
        if(!response.ok)throw Error();
        const raw=await response.json();
        archiveDate=snapshotData(raw,raw.fetchedAt).fetchedAt;
      }catch{}
    }
    if(controller.signal.aborted)return;
    snapshot=saved||snapshot;
    const condition=inspectWeather(saved?.weather[code]);
    const complete=['temperature','humidity','rainRecent','rainAhead'].every(key=>condition[key].status==='ready');
    if(!complete&&allowDirect()&&window.AlertaChiraMode?.value!=='lite'){
      try {
        const data=await readForecast(code,{signal:controller.signal,pastDays:recentDays});
        if(!controller.signal.aborted)forecastByDistrict.set(code,{data,fetchedAt:date()});
      } catch { /* The last dated reading can still be shown with its quality label. */ }
    }
  } finally {
    if(request===controller){
      request=null;
      refresh.removeAttribute('aria-disabled');
      evaluatedAt=date();
      viewWeather({record:true});
    }
  }
}

function selectDistrict(persist=false){
  const code=district.value;
  if(persist){
    try {storage?.setItem(districtPreference,JSON.stringify(districtNames.get(code)));} catch { /* Optional. */ }
    history.replaceState(null,'',profileURL(location.href,code));
  }
  get('sentinel-profile').href='./chira-360.html?distrito='+code;
  get('sentinel-intel').href='./inteligencia.html?distrito='+code+'#vigilancia';
  get('sentinel-atlas').href='./atlas.html?distrito='+code+'&capas=limites,avisos';
  evaluatedAt=date();
  renderOfficial();
  renderReport();
  void update();
}

get('sentinel-check-community').addEventListener('click',async event=>{
  const button=event.currentTarget;
  if(button.getAttribute('aria-disabled')==='true')return;
  button.setAttribute('aria-disabled','true');
  get('sentinel-community').textContent='Consultando datos moderados…';
  const [results,totals]=await Promise.allSettled([moderated(),reportTotals()]);
  community=results.status==='fulfilled'?results.value:{message:'No se pudo consultar la muestra moderada.'};
  report=totals.status==='fulfilled'?(totals.value||{}):{error:'No se pudo consultar el corte público de Chira Report.'};
  button.removeAttribute('aria-disabled');
  renderReport();
  evaluatedAt=date();
  viewWeather({record:true});
});
get('sentinel-check-notices').addEventListener('click',event=>{
  if(loadedNotices)return;
  loadedNotices=true;
  const target=get('sentinel-live');
  officialView=window.AlertaChiraAvisos.mount(target,()=>district.value);
  target.querySelector('[role="status"]').focus();
  event.currentTarget.hidden=true;
});
get('sentinel-clear').addEventListener('click',()=>{
  const clear=()=>{
    try {storage?.removeItem(historyKey);} catch { /* Optional. */ }
    localHistory=[];
    const feedback=get('sentinel-history-status');
    feedback.textContent='Historial de este navegador borrado.';
    feedback.tabIndex=-1;
    feedback.focus({preventScroll:true});
    renderHistory();
  };
  if(navigator.locks&&storage)void navigator.locks.request(historyKey,clear).catch(clear);
  else clear();
});
refresh.addEventListener('click',()=>{if(!request)void update();});
district.addEventListener('change',()=>selectDistrict(true));
window.addEventListener('storage',event=>{if(event.key===historyKey||event.key===null){localHistory=storedHistory();renderHistory();}});
window.addEventListener('chira-privacy-change',()=>{
  if(!allowDirect())forecastByDistrict.clear();
  void update();
});
window.addEventListener('offline',()=>{
  request?.abort();
  request=null;
  refresh.removeAttribute('aria-disabled');
  viewWeather();
});
window.addEventListener('online',()=>void update());
window.addEventListener('chira-mode-change',()=>void update());
function refreshVisible(){
  if(!document.hidden&&navigator.onLine&&!request&&date()-lastRefresh>=weatherTTL)void update();
}
document.addEventListener('visibilitychange',refreshVisible);
setInterval(refreshVisible,60000);
addOptions(district,[...districts].sort((a,b)=>a[1].localeCompare(b[1],'es-PE')));
district.value=districtFrom(location.href,storage);
district.disabled=false;
selectDistrict();
getRules().then(result=>{rules=result;viewWeather({record:!request});},()=>viewWeather());
official.epi().then(({series:result})=>{series=result;seriesAvailable=true;},()=>{}).then(renderOfficial);
official.records('avisos').then(result=>{notices=result;noticesAvailable=true;},()=>{}).then(renderOfficial);
