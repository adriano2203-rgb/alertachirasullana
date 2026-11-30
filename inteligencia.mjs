import {districts,districtNames,diseases,measurements,defaultEpidemiology,summarize,
  epidemiologyCSV,stationMetrics,floodLevels,floodCSV} from './inteligencia-modelo.mjs';
import {createForecastCache,readEditorial,readForecast,weatherTTL} from './inteligencia-fuentes.mjs';

const get=id=>document.getElementById(id);
const number=new Intl.NumberFormat('es-PE',{maximumFractionDigits:1});
const date=new Intl.DateTimeFormat('es-PE',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const lima=new Intl.DateTimeFormat('es-PE',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Lima'});
const dateLabel=day=>date.format(new Date(day+'T12:00:00Z'));
const countLabel=count=>count===null?'Sin dato':number.format(count);
const metric=(value,unit)=>value===null?'Sin dato':number.format(value)+' '+unit;
const privacy=()=>window.AlertaChiraPrivacy?.allows('weather')===true;

function element(tag,content,props={}) {
  const node=document.createElement(tag);
  Object.assign(node,props);
  if(content!==undefined)node.textContent=content;
  return node;
}

function addOptions(select,list) {
  select.replaceChildren(...list.map(([value,name])=>element('option',name,{value:String(value)})));
}

function sourceLink(source) {
  return element('a',source.name,{href:source.url});
}

function cellSource(row,series) {
  const source=row.source||series.source;
  const span=element('span');
  span.append(sourceLink(source));
  if(source.published)span.append(' · '+dateLabel(source.published));
  return span;
}

function buildTable(caption,headings,rows) {
  const table=element('table',undefined,{className:'intel-table'});
  table.createCaption().textContent=caption;
  const head=table.createTHead().insertRow();
  for(const heading of headings)head.append(element('th',heading,{scope:'col'}));
  const body=table.createTBody();
  for(const row of rows){
    const tr=body.insertRow();
    for(const item of row)tr.insertCell().append(item);
  }
  return table;
}

function downloadCSV(filename,content){
  const blob=new Blob([content],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob);
  element('a',undefined,{href:url,download:filename}).click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

// Pointer interaction has a native select counterpart for touch, keyboard and assistive technology.
function drawPlot(target,{title,records,selectLabel,read}) {
  const max=Math.max(0,...records.map(record=>record.value??0));
  const figure=element('figure',undefined,{className:'intel-chart'});
  const bars=element('div',undefined,{className:'intel-bars'});
  bars.setAttribute('aria-hidden','true');
  bars.style.setProperty('--columns',records.length);
  const axis=element('div',undefined,{className:'intel-chart-axis'});
  axis.setAttribute('aria-hidden','true');
  axis.append(element('span',records[0].label),element('span',records.at(-1).label));
  const controls=element('div',undefined,{className:'intel-plot-controls'});
  const label=element('label',selectLabel);
  const select=element('select');
  const result=element('div',undefined,{className:'intel-plot-reading'});
  result.setAttribute('role','status');
  addOptions(select,records.map((record,index)=>[index,record.label]));
  const columns=records.map((record,index)=>{
    const column=element('span',undefined,{className:'intel-bar'});
    column.dataset.index=String(index);
    column.title=record.label+' · '+record.valueLabel;
    column.toggleAttribute('data-empty',record.value===null);
    column.style.setProperty('--amount',max?100*(record.value??0)/max+'%':'0%');
    return column;
  });
  let active;
  function show(index){
    columns[active]?.removeAttribute('data-selected');
    active=index;
    columns[active].toggleAttribute('data-selected',true);
    select.value=String(index);
    const record=records[index];
    result.replaceChildren(element('span',record.label+' · '+record.valueLabel));
    read?.(result,record);
  }
  bars.append(...columns);
  bars.addEventListener('click',event=>{
    const bar=event.target.closest('[data-index]');
    if(bar)show(Number(bar.dataset.index));
  });
  select.addEventListener('change',()=>show(Number(select.value)));
  label.append(select);
  controls.append(label,result);
  figure.append(element('figcaption',title+(max?' · escala de 0 a '+number.format(max):'')),bars,axis,controls);
  target.replaceChildren(figure);
  const initial=records.findLastIndex(record=>record.value!==null);
  show(Math.max(0,initial));
}

const district=get('intel-district');
const seriesSelector=get('epi-series');
const fromSelector=get('epi-from');
const toSelector=get('epi-to');
const exportButton=get('epi-export');
const weatherStatus=get('wx-status');
const weatherContent=get('wx-content');
const refreshButton=get('wx-refresh');
let storage;
try {storage=window.localStorage;} catch { /* Private browsing may deny access. */ }
const cache=createForecastCache(storage);
let weatherRequest=null;
let lastWeatherAttempt=0;
let currentExport=null;
let seriesList=defaultEpidemiology(window.ALERTA_CHIRA_SALUD,window.ALERTA_CHIRA_SEMANAS);
let editorial=null;
let editorialFailed=false;

addOptions(district,districts.map(([id,name])=>[id,name]));
const selected=new URLSearchParams(location.search).get('distrito');
let remembered;
try {remembered=JSON.parse(storage?.getItem('alerta-chira-v2:district')??'null');} catch { /* Invalid stored district. */ }
district.value=districtNames.has(selected)?selected:
  (districts.find(([,name])=>name===remembered)?.[0]??districts[0][0]);
get('intel-controls').hidden=false;

function populateSeries(){
  const previous=seriesSelector.value;
  addOptions(seriesSelector,seriesList.map(series=>[series.id,
    diseases[series.disease]+' '+series.year+' · '+series.source.name]));
  if(seriesList.some(series=>series.id===previous))seriesSelector.value=previous;
}

function selectedSeries(){
  return seriesList.find(series=>series.id===seriesSelector.value);
}

function setWeeks(){
  const series=selectedSeries();
  const bounds=series.rows.map(row=>row.week);
  const first=Math.min(...bounds);
  const last=Math.max(...bounds);
  const weeks=Array.from({length:last-first+1},(_,i)=>[first+i,'SE '+(first+i)]);
  addOptions(fromSelector,weeks);
  addOptions(toSelector,weeks);
  fromSelector.value=String(first);
  toSelector.value=String(last);
}

function renderComparison(comparison,cutoff,from,to){
  const list=element('ul',undefined,{className:'intel-comparison'});
  const max=Math.max(1,...comparison.map(item=>item.count??0));
  for(const item of comparison){
    const row=element('li');
    row.toggleAttribute('data-selected',item.district===district.value);
    const name=element('strong',item.name);
    const coverage=cutoff===null && item.count!==null
      ? ' · '+item.coverage+'/'+(to-from+1)+' SE con dato':'';
    const value=element('small',countLabel(item.count)+coverage);
    row.append(name,value);
    if(item.count!==null){
      const bar=element('meter',undefined,{value:item.count,max});
      bar.setAttribute('aria-hidden','true');
      row.append(bar);
    }
    list.append(row);
  }
  get('epi-compare-note').textContent=cutoff===null
    ? 'Suma de las semanas con dato dentro del mismo período. La cobertura se indica junto a cada recuento.'
    : cutoff?'Acumulado para el último corte con dato dentro del intervalo común (SE '+cutoff+').'
      :'El período seleccionado queda fuera de los cortes disponibles.';
  get('epi-comparison').replaceChildren(list);
}

function renderEpidemiology(){
  const series=selectedSeries();
  const from=Number(fromSelector.value);
  const to=Number(toSelector.value);
  const {range,cutoff,comparison}=summarize(series,from,to);
  const districtRows=new Map(range.filter(row=>row.district===district.value).map(row=>[row.week,row]));
  const available=comparison.find(item=>item.district===district.value);
  const weeks=Array.from({length:to-from+1},(_,i)=>from+i);
  const points=weeks.map(week=>{
    const row=districtRows.get(week);
    return {label:'SE '+week,value:row?.count??null,valueLabel:countLabel(row?.count??null),row};
  });
  const releases=range.map(row=>(row.source||series.source).published).filter(Boolean).sort();
  get('epi-definition').textContent=series.definition;
  get('epi-source').replaceChildren('Fuente ',sourceLink(series.source),
    releases.length?' · Última publicación del período: '+dateLabel(releases.at(-1)):' · Fecha de publicación del archivo sin verificar');
  const summaryLabel=series.mode==='weekly'?'Recuento en el período':measurements[series.mode];
  get('epi-summary').textContent=districtNames.get(district.value)+' · '+summaryLabel+': '+
    countLabel(available.count)+(cutoff ? ' en la SE '+cutoff
      : cutoff===null&&available.count!==null?' · '+available.coverage+' de '+weeks.length+' semanas con dato':'');
  if(points.some(point=>point.value!==null)){
    drawPlot(get('epi-plot'),{title:measurements[series.mode]+' · '+series.year,records:points,selectLabel:'Explorar semana',
      read:(target,point)=>{if(point.row&&point.value!==null)target.append(cellSource(point.row,series));}});
  }else get('epi-plot').replaceChildren(element('p','Sin registros publicados para este distrito en el período seleccionado.'));
  get('epi-table').replaceChildren(buildTable('Datos semanales de '+districtNames.get(district.value),
    ['Semana','Recuento','Fuente'],points.map(point=>[point.label,point.valueLabel,
      point.row&&point.value!==null?cellSource(point.row,series):'—'])));
  renderComparison(comparison,cutoff,from,to);
  currentExport={series,range};
  exportButton.disabled=!range.some(row=>row.count!==null);
}

function renderEnvironment(){
  const docs=(editorial?.documents??[]).filter(row=>!row.district||row.district===district.value);
  const records=(editorial?.stations??[]).filter(row=>row.district===district.value).sort((a,b)=>b.day.localeCompare(a.day));
  get('env-status').textContent=editorialFailed
    ? 'No se pudo abrir el catálogo de documentos. Los enlaces oficiales siguen disponibles.'
    : editorial?'Catálogo ambiental para '+districtNames.get(district.value)+'.'
      :'Preparando el catálogo ambiental…';
  const items=docs.map(doc=>{
    const row=element('li');
    row.append(element('a',doc.title,{href:doc.source.url}),element('small',
      doc.source.name+' · '+doc.year+(doc.district?' · '+districtNames.get(doc.district):' · Provincia de Sullana')));
    return row;
  });
  get('env-documents').replaceChildren(...items);
  renderFlood(editorial?.flood);
  const stations=get('env-stations');
  stations.replaceChildren(element('h3','Observaciones de estación'));
  if(!records.length){
    stations.append(element('p',editorial?'Sin observaciones de estación incorporadas para este distrito.':'Las mediciones del catálogo todavía no están disponibles.',{className:'intel-muted'}));
    return;
  }
  const list=element('ul',undefined,{className:'intel-documents'});
  for(const row of records.slice(0,12)){
    const kind=stationMetrics[row.metric];
    const item=element('li');
    const source=element('div',undefined,{className:'intel-source'});
    source.append(cellSource(row,row));
    item.append(element('strong',row.station+' · '+dateLabel(row.day)),
      element('div',kind.label+' · '+metric(row.value,kind.unit)),
      ...(row.note?[element('small',row.note)]:[]),source);
    list.append(item);
  }
  stations.append(list);
}

function renderFlood(flood){
  const panel=get('env-flood');
  panel.replaceChildren();
  if(!flood?.rows.length)return;
  const rows=flood.rows.filter(row=>row.district===district.value);
  const byLevel=new Map(rows.map(row=>[row.level,row]));
  const source=element('p',undefined,{className:'intel-source'});
  source.append(flood.reference+' · ',sourceLink(flood.source));
  const button=element('button','Descargar exposición CSV',{type:'button',className:'button secondary'});
  button.addEventListener('click',()=>downloadCSV('chira-exposicion-inundacion.csv',floodCSV(flood)));
  panel.append(
    element('h3','Exposición a inundaciones'),
    element('p','Estimación territorial del plan municipal a escala 1:100 000. Las celdas sin fila publicada se indican como «Sin dato».',{className:'intel-muted'}),
    buildTable('Población y viviendas expuestas · '+districtNames.get(district.value),
      ['Susceptibilidad','Personas','Viviendas'],Object.entries(floodLevels).map(([key,label])=>[
        label,countLabel(byLevel.get(key)?.people??null),countLabel(byLevel.get(key)?.homes??null),
      ])),
    source,button,
  );
}

function renderWeather(entry){
  weatherContent.replaceChildren();
  if(!entry)return;
  const data=entry.data;
  const today=data.days.find(day=>day.date===data.modelTime.slice(0,10));
  const grid=element('dl',undefined,{className:'intel-weather-grid'});
  for(const [label,value,unit] of [
    ['Temperatura estimada',data.temperature,'°C'],['Humedad relativa',data.humidity,'%'],
    ['Lluvia prevista hoy',today?.rain??null,'mm'],['Prob. máxima de precipitación',today?.probability??null,'%'],
  ]){
    const block=element('div');
    block.append(element('dt',label),element('dd',metric(value,unit)));
    grid.append(block);
  }
  const graph=element('div');
  weatherContent.append(element('p','Consultado '+lima.format(entry.fetchedAt)+' · Hora del modelo '+data.modelTime.replace('T',' ')+' (Perú).',{className:'intel-source'}),grid,graph);
  drawPlot(graph,{title:'Precipitación prevista por día (mm)',selectLabel:'Explorar día',
    records:data.days.map(day=>({...day,label:dateLabel(day.date),value:day.rain,valueLabel:metric(day.rain,'mm')})),
    read:(target,day)=>target.append(element('span',' · Mín. '+metric(day.minimum,'°C')+' · Máx. '+metric(day.maximum,'°C'))),
  });
}

async function updateWeather({force=false}={}){
  weatherRequest?.abort();
  const consent=privacy();
  refreshButton.hidden=!consent;
  if(!consent){
    cache.clear();
    renderWeather(null);
    weatherStatus.textContent='El servicio meteorológico externo está desactivado.';
    weatherContent.setAttribute('aria-busy','false');
    return;
  }
  const id=district.value;
  const saved=cache.get(id);
  renderWeather(saved);
  if(!navigator.onLine || (!force&&saved?.fresh)){
    weatherStatus.textContent=!navigator.onLine
      ? saved?'Sin conexión. Mostrando la última consulta guardada.':'Sin conexión y sin una consulta reciente para este distrito.'
      :'Pronóstico disponible para '+districtNames.get(id)+'.';
    weatherContent.setAttribute('aria-busy','false');
    return;
  }
  const controller=new AbortController();
  weatherRequest=controller;
  lastWeatherAttempt=Date.now();
  weatherStatus.textContent=saved?'Actualizando el pronóstico; la última consulta sigue visible.':'Cargando el pronóstico…';
  weatherContent.setAttribute('aria-busy','true');
  try{
    const data=await readForecast(id,{signal:controller.signal});
    if(controller.signal.aborted)return;
    cache.set(id,data);
    renderWeather(cache.get(id));
    weatherStatus.textContent='Pronóstico disponible para '+districtNames.get(id)+'.';
  }catch{
    if(!controller.signal.aborted)weatherStatus.textContent=saved
      ? 'No se pudo actualizar. Mostrando la última consulta guardada.'
      : 'No se pudo consultar el pronóstico. Puedes volver a intentarlo.';
  }finally{
    if(!controller.signal.aborted)weatherContent.setAttribute('aria-busy','false');
    if(weatherRequest===controller)weatherRequest=null;
  }
}

populateSeries();
setWeeks();
renderEpidemiology();
void readEditorial().then(data=>{
  editorial=data;
  if(data.epidemiology.length){
    seriesList=[...seriesList,...data.epidemiology];
    populateSeries();
  }
}).catch(()=>{editorialFailed=true;}).finally(renderEnvironment);
district.addEventListener('change',()=>{
  renderEpidemiology();
  renderEnvironment();
  void updateWeather();
});
seriesSelector.addEventListener('change',()=>{setWeeks();renderEpidemiology();});
fromSelector.addEventListener('change',()=>{
  if(Number(fromSelector.value)>Number(toSelector.value))toSelector.value=fromSelector.value;
  renderEpidemiology();
});
toSelector.addEventListener('change',()=>{
  if(Number(toSelector.value)<Number(fromSelector.value))fromSelector.value=toSelector.value;
  renderEpidemiology();
});
exportButton.addEventListener('click',()=>{
  const {series,range}=currentExport;
  downloadCSV('chira-intelligence-'+series.id+'.csv',epidemiologyCSV(series,range));
});
refreshButton.addEventListener('click',()=>void updateWeather({force:true}));
window.addEventListener('chira-privacy-change',()=>void updateWeather());
window.addEventListener('online',()=>void updateWeather({force:true}));
window.addEventListener('offline',()=>void updateWeather());
function refreshVisible(){
  if(!document.hidden && navigator.onLine && privacy() && !weatherRequest &&
      Date.now()-lastWeatherAttempt>=weatherTTL && !cache.get(district.value)?.fresh)void updateWeather();
}
document.addEventListener('visibilitychange',refreshVisible);
setInterval(refreshVisible,60000);
void updateWeather();
