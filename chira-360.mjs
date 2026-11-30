import {districts,districtNames,diseases,measurements,stationMetrics,defaultEpidemiology,isoDay} from './inteligencia-modelo.mjs';
import {createDistrictWeather,forecastDocs,readEditorial} from './inteligencia-fuentes.mjs';
import {addOptions,countLabel,dateLabel,drawPlot,element,lima,metric,sourceLink} from './inteligencia-ui.mjs';
import {censusSource,districtFrom,districtPreference,districtSeries,latestCut,locateDistrict,mapPaths,
  mapSource,profileURL,validateTerritory} from './chira-360-modelo.mjs';

const get=id=>document.getElementById(id);
const district=get('profile-district');
const names=[...districts].sort(([,a],[,b])=>a.localeCompare(b,'es-PE'));
const health=window.ALERTA_CHIRA_SALUD;
const barrio=window.ALERTA_CHIRA_BARRIO;
const base=defaultEpidemiology(health,window.ALERTA_CHIRA_SEMANAS);
const cloud=window.AlertaChiraCloud;
const officialNotices=window.AlertaChiraAvisos;
const map=get('profile-map');
const feedback=get('profile-feedback');
const weatherButton=get('profile-weather-retry');
const locationButton=get('profile-location');
const shareButton=get('profile-share');
const seriesSelect=get('profile-series');
const dateShort=new Intl.DateTimeFormat('es-PE',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
const ns='http://www.w3.org/2000/svg';
let storage;
try {storage=window.localStorage;} catch { /* Optional. */ }

let territory,editorial,series=[],weatherData=null,requestingLocation=false,revision=0;
let observations=null,observationsError=false,observationsAt=null,readingObservations=false;

function link(page,code,section){
  return './'+page+'.html?'+new URLSearchParams({distrito:code})+'#'+section;
}

function cite(source,date,when='Publicación'){
  const p=element('p',undefined,{className:'intel-source'});
  p.append(sourceLink(source),' · '+(date?when+' '+dateLabel(date):'Fecha de publicación no disponible'));
  return p;
}

function listing(target,nodes,empty=''){
  if(!nodes.length){
    target.replaceChildren(element('p',empty,{className:'intel-muted'}));
    return;
  }
  const ul=element('ul',undefined,{className:'profile-list'});
  for(const node of nodes)ul.append(node);
  target.replaceChildren(ul);
}

function row(title,...nodes){
  const li=element('li');
  li.append(element('h3',title),...nodes);
  return li;
}

function terms(pairs,className){
  const list=element('dl',undefined,{className});
  for(const [label,value] of pairs){
    const block=element('div');
    block.append(element('dt',label),element('dd',value));
    list.append(block);
  }
  return list;
}

function renderTerritory(){
  const selected=territory?.districts.find(({code})=>code===district.value);
  if(!selected)return;
  get('profile-facts').replaceChildren(
    terms([['Capital distrital',selected.capital],['Población censada en 2017',countLabel(selected.population)]],'profile-facts'),
    cite(censusSource,'2017-10-22','Censo del'));
  for(const path of map.children)path.toggleAttribute('data-active',path.dataset.district===selected.code);
  get('profile-map-source').replaceChildren('Límite referencial de '+districtNames.get(selected.code)+'. ',
    sourceLink(mapSource),' · Consulta del '+dateLabel(territory.consulted)+'.');
}

function renderCuts(){
  const sections=Object.entries(diseases).map(([id,label])=>{
    const card=element('article',undefined,{className:'profile-cut'});
    const cuts=Object.keys(measurements).map(mode=>latestCut(series,id,mode)).filter(Boolean);
    card.append(element('h3',label));
    if(!cuts.length)card.append(element('p','Sin cortes publicados para el distrito.'));
    for(const {row,series:item} of cuts){
      const source=row.source||item.source;
      card.append(element('strong',countLabel(row.count)),
        element('p','SE '+row.week+' de '+item.year+' · '+measurements[item.mode]),
        cite(source,source.published));
    }
    return card;
  });
  get('profile-cuts').replaceChildren(...sections);
}

function renderHistory(){
  const item=series.find(({id})=>id===seriesSelect.value);
  const definition=get('profile-series-definition');
  const target=get('profile-history');
  definition.textContent=item?item.definition:'No hay series oficiales disponibles para esta selección.';
  if(!item){target.replaceChildren();return;}
  const catalogue=new Map(item.rows.map(row=>[row.week,row]));
  const last=item.rows.at(-1).week;
  const first=item.mode==='cumulative'?item.rows[0].week:1;
  const records=Array.from({length:last-first+1},(_,offset)=>{
    const week=first+offset;
    const row=catalogue.get(week);
    const value=row?.count??null;
    return {label:'SE '+week,value,valueLabel:countLabel(value),source:row?.source||item.source};
  });
  target.replaceChildren();
  const chart=element('div');
  drawPlot(chart,{
    title:diseases[item.disease]+' · '+item.year+' · '+measurements[item.mode],
    records,selectLabel:'Explorar semana',
    read(result,record){
      result.append(' · ',sourceLink(record.source),record.source.published?
        ' · '+dateLabel(record.source.published):' · Fecha de publicación no disponible');
    },
  });
  target.append(chart);
  if(records.every(record=>record.value===null))target.append(element('p','La fuente no informa recuentos distritales en esta serie.',{className:'intel-muted'}));
}

function renderSurveillance(){
  const previous=seriesSelect.value;
  series=districtSeries([...base,...(editorial?.epidemiology||[])],district.value);
  addOptions(seriesSelect,series.map(({id,disease,year,mode})=>[id,diseases[disease]+' · '+year+' · '+measurements[mode]]));
  seriesSelect.disabled=!series.length;
  if(series.some(({id})=>id===previous))seriesSelect.value=previous;
  renderCuts();
  renderHistory();
  const target=get('profile-stations');
  target.replaceChildren();
  if(!editorial)return;
  const rows=editorial.stations.filter(({district:code})=>code===district.value);
  const details=element('details',undefined,{className:'intel-disclosure'});
  details.append(element('summary','Histórico de estaciones meteorológicas'));
  const list=element('div');
  listing(list,rows.map(record=>{
    const {label,unit}=stationMetrics[record.metric];
    return row(record.station,element('p',dateLabel(record.day)+' · '+label+' · '+metric(record.value,unit)),
      cite(record.source,record.source.published));
  }), 'No hay registros de estación incorporados para este distrito.');
  details.append(list);
  target.append(details);
}

function renderWeather({entry,allowed,busy,status}){
  get('profile-weather-status').textContent=status;
  weatherButton.hidden=!allowed;
  weatherButton.disabled=busy;
  get('profile-weather-consent').hidden=allowed;
  const target=get('profile-weather');
  target.replaceChildren();
  weatherData=entry?.data??null;
  renderPrevention();
  if(!entry)return;
  const {data,fetchedAt}=entry;
  const current=terms([['Temperatura actual',metric(data.temperature,'°C')],['Humedad relativa actual',metric(data.humidity,'%')]],'intel-weather-grid');
  const dates=element('ul',undefined,{className:'profile-days'});
  for(const day of data.days){
    const li=element('li');
    li.append(element('strong',dateShort.format(new Date(day.date+'T12:00:00Z'))),
      element('span','Mín. '+metric(day.minimum,'°C')),
      element('span','Máx. '+metric(day.maximum,'°C')),
      element('span','Lluvia '+metric(day.rain,'mm')),
      element('span','Probabilidad de lluvia '+metric(day.probability,'%')));
    dates.append(li);
  }
  const source=element('p',undefined,{className:'intel-source'});
  source.append(sourceLink({name:'Open-Meteo',url:forecastDocs}),' · Modelo del '+lima.format(new Date(data.modelTime+'-05:00'))+
    ' · Consulta '+lima.format(new Date(fetchedAt))+' · Hora de Perú');
  target.append(current,element('h3',data.days.length===7?'Pronóstico de 7 días':'Pronóstico parcial · '+data.days.length+' de 7 días'),
    dates,source);
}

function renderPlaces(){
  const target=get('profile-places');
  const list=element('div');
  const places=health.places.filter(place=>place.district===district.value);
  listing(list,places.map(place=>{
    const phone=place.phone&&element('a','Llamar al '+place.phone,{className:'profile-contact',href:'tel:'+place.phone.replace(/\D/g,'')});
    return row(place.name,element('p',place.address),...(place.hours?[element('p','Horario publicado · '+place.hours)]:[]),
      ...(phone?[phone]:[]));
  }),'No hay establecimientos distritales verificados en el directorio.');
  target.replaceChildren(list,cite({name:'SUSALUD · RENIPRESS',url:health.registry.source},health.registry.date,'Corte del'));
  if(places.length)target.append(element('p','Confirma el horario y los servicios antes de acudir.',{className:'intel-muted'}));
}

function archiveNotice(item){
  return row(item.title,element('p',item.scope+' · '+item.summary),cite({name:item.agency,url:item.source},item.date));
}

function renderNotices(){
  const local=health.notices.filter(item=>item.districts.includes(district.value)&&!item.type.includes('campaña'));
  const broader=health.notices.filter(item=>!item.districts.length);
  const details=element('details',undefined,{className:'intel-disclosure'});
  details.append(element('summary','Archivo oficial y publicaciones de alcance regional o nacional'));
  const list=element('div');
  listing(list,[...local,...broader].map(archiveNotice),'No hay publicaciones archivadas.');
  details.append(list);
  get('profile-notices').replaceChildren(details);
}

function renderCampaigns(){
  const target=get('profile-campaigns');
  const now=officialNotices.today();
  const upcoming=barrio.events.filter(event=>event.district===district.value&&event.date>=now&&
    ['programada','reprogramada'].includes(event.status))
    .sort((a,b)=>a.date.localeCompare(b.date));
  const list=element('div');
  listing(list,upcoming.map(event=>row(event.name,
    element('p',[dateLabel(event.date),event.status==='reprogramada'?'Reprogramada':'Programada',event.place,event.hour,event.organizer].filter(Boolean).join(' · ')),
    sourceLink({name:event.source[0],url:event.source[1]}))),
  'Sin campañas distritales vigentes verificadas.');
  target.replaceChildren(list,element('p','Agenda revisada el '+dateLabel(barrio.reviewedOn)+'.',{className:'intel-source'}));
  const archive=health.notices.filter(item=>item.districts.includes(district.value)&&item.type.includes('campaña')).map(archiveNotice);
  archive.push(...barrio.history.filter(event=>event.district===district.value).map(event=>
    row(event.name,element('p',event.result),
      cite({name:event.source[0],url:event.source[1]},event.date))));
  if(archive.length){
    const details=element('details',undefined,{className:'intel-disclosure'});
    details.append(element('summary','Campañas archivadas'));
    const rows=element('div');
    listing(rows,archive);
    details.append(rows);
    target.append(details);
  }
}

function renderObservations(){
  const target=get('profile-observations');
  const status=get('profile-observations-status');
  get('profile-observations-retry').hidden=!observationsError;
  target.replaceChildren();
  if(!cloud?.configured){status.textContent='La consulta de observaciones moderadas está desactivada.';return;}
  if(readingObservations){status.textContent='Consultando observaciones moderadas…';return;}
  if(observationsError){status.textContent='No se pudieron consultar las observaciones. Inténtalo con conexión.';return;}
  if(!observations){status.textContent='Consulta pendiente.';return;}
  const rows=observations.filter(row=>row.district===districtNames.get(district.value));
  status.textContent=rows.length?'Observaciones ciudadanas aprobadas para publicación.':'Sin observaciones aprobadas en los registros consultados.';
  const list=element('div');
  if(rows.length)listing(list,rows.map(item=>row(item.category,element('p',isoDay(item.observed_on)?
    'Observada el '+dateLabel(item.observed_on):'Fecha de observación no disponible'))));
  const source=element('p',undefined,{className:'intel-source'});
  source.append(element('a','Alerta Chira · Mapa comunitario',{href:link('index',districtNames.get(district.value),'territorio')}),
    ' · Consulta '+lima.format(observationsAt)+' (hora de Perú)');
  target.append(list,source);
}

async function readObservations(){
  if(!cloud?.configured||readingObservations)return;
  readingObservations=true;
  observationsError=false;
  renderObservations();
  let timer;
  try {
    if(!navigator.onLine)throw new Error('Sin conexión.');
    const data=await Promise.race([cloud.publicReports(),new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(new Error('Tiempo de consulta agotado.')),8000);
    })]);
    if(!Array.isArray(data))throw new Error('Respuesta de observaciones inválida.');
    observations=data.filter(item=>typeof item?.category==='string'&&item.category.length>0&&item.category.length<=100)
      .map(({category,observed_on,district:code})=>({category,observed_on,district:code}));
    observationsAt=new Date();
  }catch{observationsError=true;observations=null;}
  finally{clearTimeout(timer);readingObservations=false;renderObservations();}
}

function renderPrevention(){
  const current=district.value;
  const flood=editorial?.flood?.rows.some(item=>item.district===current);
  const rain=weatherData?.days.some(day=>day.rain>0);
  const context=get('profile-context');
  const target=get('profile-guides');
  const guideIds=['criaderos',flood||rain?'aniego':'agua'];
  const label=districtNames.get(current);
  context.textContent='Acciones de prevención para '+label+'.';
  if(rain)context.append(' El pronóstico disponible incluye lluvia.');
  if(flood){
    context.append(' El plan provincial incluye un escenario de inundación para el distrito. ',
      sourceLink(editorial.flood.source),' · Escenario de '+editorial.flood.year+'.');
  }
  target.replaceChildren(...guideIds.map(id=>{
    const guide=barrio.guides.find(item=>item.id===id);
    const article=element('article',undefined,{className:'profile-guide'});
    article.append(element('h3',guide.topic),element('p',guide.steps[0]),element('p',guide.steps[1]),
      cite({name:guide.source[0],url:guide.source[1]},barrio.reviewedOn,'Revisión del'));
    return article;
  }));
}

const weather=createDistrictWeather({currentDistrict:()=>district.value,storage,render:renderWeather});
const notices=officialNotices.mount(get('profile-live-notices'),()=>district.value);

function choose(code,{persist=false,navigate=false}={}){
  revision++;
  district.value=code;
  const name=districtNames.get(code);
  if(persist){try {storage.setItem(districtPreference,JSON.stringify(name));} catch { /* Session can still continue. */ }}
  if(navigate){
    const url=profileURL(location.href,code);
    url.hash=location.hash;
    if(url.href!==location.href)history.pushState(null,'',url);
  }
  get('profile-copy').hidden=true;
  get('profile-name').textContent=name;
  document.title=name+' · Chira 360 · Alerta Chira';
  get('profile-map-link').href=link('index',name,'territorio');
  get('profile-directory').href=link('salud',code,'lugares');
  get('profile-intel-link').href=link('inteligencia',code,'vigilancia');
  get('profile-agenda').href=link('barrio',code,'agenda');
  weatherData=null;
  renderTerritory();
  renderSurveillance();
  renderPlaces();
  renderNotices();
  renderCampaigns();
  renderObservations();
  notices.render();
  void weather.update();
}

async function readTerritory(){
  try {
    const response=await fetch('./assets/territorio/sullana.json',{signal:AbortSignal.timeout(8000)});
    if(!response.ok)throw new Error('Cartografía no disponible.');
    territory=validateTerritory(await response.json());
    const paths=mapPaths(territory.districts);
    map.replaceChildren(...paths.map(([code,data])=>{
      const path=document.createElementNS(ns,'path');
      path.setAttribute('d',data);
      path.setAttribute('fill-rule','evenodd');
      path.dataset.district=code;
      const title=document.createElementNS(ns,'title');
      title.textContent=districtNames.get(code);
      path.append(title);
      return path;
    }));
    map.removeAttribute('hidden');
    locationButton.disabled=false;
    renderTerritory();
  }catch{
    get('profile-facts').replaceChildren(element('p','La ficha general no se pudo cargar. Vuelve a abrir el perfil con conexión.'));
    get('profile-map-source').textContent='Límites distritales no disponibles.';
  }
}

function suggestDistrict(){
  if(!navigator.geolocation||!territory){
    feedback.textContent='Ubicación no disponible. Selecciona tu distrito en la lista.';
    return;
  }
  if(requestingLocation)return;
  requestingLocation=true;
  locationButton.setAttribute('aria-disabled','true');
  const started=revision;
  feedback.textContent='Buscando el distrito con tu ubicación…';
  const finish=()=>{
    requestingLocation=false;
    locationButton.removeAttribute('aria-disabled');
    return started===revision;
  };
  navigator.geolocation.getCurrentPosition(({coords})=>{
    if(!finish())return;
    const code=locateDistrict(territory.districts,coords);
    if(!code){
      feedback.textContent='No pudimos confirmar un distrito de Sullana con esta ubicación y precisión. Elige uno en la lista.';
      return;
    }
    choose(code,{persist:true,navigate:true});
    feedback.textContent='Distrito sugerido por tu ubicación · '+districtNames.get(code)+'.';
  },()=>{
    if(finish())feedback.textContent='No pudimos usar tu ubicación. Puedes elegir el distrito en la lista.';
  },{maximumAge:0,timeout:8000});
}

async function shareProfile(){
  const url=profileURL(location.href,district.value);
  const started=revision;
  try {
    if(navigator.share){await navigator.share({title:document.title,url:url.href});return;}
    await navigator.clipboard.writeText(url.href);
    if(started===revision)feedback.textContent='Enlace del perfil copiado.';
    return;
  }catch(error){if(error?.name==='AbortError'||started!==revision)return;}
  const input=get('profile-url');
  input.value=url.href;
  get('profile-copy').hidden=false;
  input.focus();
  input.select();
  feedback.textContent='Enlace del perfil listo para copiar.';
}

addOptions(district,names);
district.disabled=false;
shareButton.disabled=false;
function setFromControl(code){
  feedback.textContent='';
  choose(code,{persist:true,navigate:true});
}
district.addEventListener('change',()=>setFromControl(district.value));
seriesSelect.addEventListener('change',renderHistory);
locationButton.addEventListener('click',suggestDistrict);
shareButton.addEventListener('click',shareProfile);
weatherButton.addEventListener('click',()=>void weather.update({force:true}));
get('profile-observations-retry').addEventListener('click',readObservations);
map.addEventListener('click',event=>{
  const code=event.target.closest('[data-district]')?.dataset.district;
  if(districtNames.has(code))setFromControl(code);
});
window.addEventListener('popstate',()=>{
  const code=districtFrom(location.href,storage);
  if(code!==district.value){
    feedback.textContent='';
    choose(code);
  }
});
window.addEventListener('online',()=>{if(!observations||observationsError)void readObservations();});
choose(districtFrom(location.href,storage));
if(!districtNames.has(new URL(location.href).searchParams.get('distrito'))){
  const url=profileURL(location.href,district.value);
  url.hash=location.hash;
  history.replaceState(null,'',url);
}
void readTerritory();
void readObservations();
readEditorial().then(data=>{
  editorial=data;
  renderSurveillance();
  renderPrevention();
}).catch(()=>{get('profile-editorial-status').textContent='No se pudo cargar el archivo complementario. Se muestran los cortes incorporados en el sitio.';});
