import {districtNames,districts,isoDay} from './inteligencia-modelo.mjs';
import {element as el,addOptions,dateLabel,sourceLink} from './inteligencia-ui.mjs';
import {matches,periods,selection} from './open-model.mjs';

const view=document.getElementById('open-view');
const feedback=document.getElementById('open-feedback');
const nav=[...document.querySelectorAll('.open-tabs a')];
const sections=nav.map(item=>item.dataset.view);
const cache=new Map();
const size=12;
let sessionMetrics=null;
let labelId=0;
let manifest,activeSection='explorar',query='';
const statusNames={public:'Publicado',live:'Corte programado',reference:'Referencia',pending:'Pendiente'};
const number=new Intl.NumberFormat('es-PE',{maximumFractionDigits:2});
const display=value=>typeof value==='number'?number.format(value):(value??'Sin dato');
const date=value=>isoDay(value)?dateLabel(value):'Sin fecha declarada';

function box(className,...content){
  const node=el('section',undefined,{className});
  node.append(...content);
  return node;
}
function button(label,action,props={}){
  const node=el('button',label,{type:'button',...props});
  node.addEventListener('click',action);
  return node;
}
function label(name,control){
  const node=el('label');
  const caption=el('span',name,{id:'open-label-'+(++labelId)});
  control.setAttribute('aria-labelledby',caption.id);
  node.append(caption,control);
  return node;
}
function select(options,value=''){
  const control=el('select');
  addOptions(control,options);
  control.value=value;
  if(control.selectedIndex<0)control.selectedIndex=0;
  return control;
}
const rowOptions=id=>districts.map(([code,name])=>[code,name]).filter(([code])=>!id||id.includes(code));
const districtSelect=value=>select([['','Todos los distritos'],...rowOptions()],value);
function empty(text){
  return el('p',text,{className:'open-desc'});
}
function details(title,...content){
  const node=el('details',undefined,{className:'open-disclosure'});
  node.append(el('summary',title),...content);
  return node;
}
function metaList(values){
  const list=el('dl',undefined,{className:'open-meta'});
  for(const [title,value] of values){
    const description=el('dd');
    description.append(value??'Sin dato');
    list.append(el('dt',title),description);
  }
  return list;
}
function gridTable(caption,labels,rows){
  const frame=el('div',undefined,{className:'open-table-frame',tabIndex:0});
  frame.setAttribute('role','region');
  frame.setAttribute('aria-label',caption);
  const table=el('table',undefined,{className:'open-table'});
  table.createCaption().textContent=caption;
  const head=table.createTHead().insertRow();
  head.append(...labels.map(value=>el('th',value,{scope:'col'})));
  const tbody=table.createTBody();
  for(const row of rows){
    const tr=tbody.insertRow();
    row.forEach((value,i)=>{
      const cell=i===0?el('th',undefined,{scope:'row'}):el('td');
      cell.append(value instanceof Node?value:display(value));
      tr.append(cell);
    });
  }
  frame.append(table);
  return frame;
}
function list(items,render,cls='open-list'){
  const node=el('ul',undefined,{className:cls});
  for(const item of items){
    const entry=el('li');
    entry.append(...render(item));
    node.append(entry);
  }
  return node;
}

function json(path){
  if(!cache.has(path)){
    cache.set(path,fetch(path,{credentials:'omit',signal:AbortSignal.timeout(10000)})
      .then(response=>{
        if(!response.ok||!response.headers.get('Content-Type')?.includes('json'))throw Error('Archivo no disponible.');
        return response.json();
      }).catch(error=>{cache.delete(path);throw error;}));
  }
  return cache.get(path);
}
function entry(id){
  return manifest.datasets.find(item=>item.id===id);
}
async function records(item){
  if(!item||item.access==='pending')return [];
  if(item.access==='live'){
    const {snapshotData,inspectWeather}=await import('./sentinel-modelo.mjs');
    cache.delete('./sentinel-snapshot');
    let snapshot,archive;
    try{
      if(window.AlertaChiraMode?.local)throw Error('Sin conexión.');
      snapshot=snapshotData(await json('./sentinel-snapshot'));
      if(!Object.keys(snapshot.weather).length)throw Error('Corte sin distritos.');
    }catch{
      archive=await json('./open-data/sentinel-archivo.json');
      snapshot=snapshotData(archive,archive.fetchedAt);
    }
    return Object.entries(snapshot.weather).flatMap(([code,value])=>{
      const day=value.data.modelTime.slice(0,10);
      const conditions=inspectWeather(value,archive?value.fetchedAt:Date.now());
      return value.data.days.map(detail=>({
        district:code,period:detail.date,label:detail.date<day?'Estimación retrospectiva':
          detail.date===day?'Día del modelo':'Pronóstico del modelo',
        status:archive?'archivo':conditions.temperature.status==='stale'?'desactualizado':'estimado',
        values:{temperature:detail.date===day?value.data.temperature:null,humidity:detail.date===day?value.data.humidity:null,
          rain:detail.rain,wet:detail.date===day?conditions.wetRun.value:null},
        source:{...item.source,...(archive?{url:archive.origin}:{}),consulted:new Date(value.fetchedAt).toISOString(),modelTime:value.data.modelTime},
      }));
    });
  }
  const pack=await json('./open-data/'+item.id+'.json');
  if(pack.version!==item.version)throw Error('La edición del catálogo cambió. Recarga el sitio con conexión.');
  return pack.rows;
}
function stateFromURL(){
  const body=location.hash.slice(1);
  const [section,queryString]=body.split('?');
  return {section:sections.includes(section)?section:activeSection,
    params:new URLSearchParams(queryString||'')};
}
function href(section,data={}){
  const params=new URLSearchParams();
  for(const [key,value] of Object.entries(data))if(value)params.set(key,String(value));
  return '#'+section+(params.size?'?'+params:'');
}
function setViewState(section,data){
  history.replaceState(null,'',href(section,data));
}
function prepareLink(section,data,label){
  return el('a',label,{href:href(section,data)});
}
function share(callback){
  return button('Copiar enlace',async()=>{
    callback();
    try{
      await navigator.clipboard.writeText(location.href);
      feedback.textContent='Enlace copiado.';
    }catch{
      const fallback=el('input',undefined,{type:'url',value:location.href,readOnly:true});
      fallback.setAttribute('aria-label','Enlace de la consulta');
      feedback.replaceChildren(fallback);
      fallback.select();
    }
  });
}
function matchesDataset(item,search){
  return matches(search,[item.id,item.title,item.category,item.description,item.source.name].join(' '));
}
function recordDataset(id){
  if(!sessionMetrics)return;
  sessionMetrics.datasets.add(id);
  sessionMetrics.firstDatasetMs??=Math.round(performance.now()-sessionMetrics.started);
}
function sessionReview(){
  const area=el('div');
  function update(){
    const toggle=button(sessionMetrics?'Terminar medición':'Medir esta sesión',()=>{
      sessionMetrics=sessionMetrics?null:{started:performance.now(),datasets:new Set(),firstDatasetMs:null,reports:0,downloads:0};
      update();
      area.querySelector('button').focus();
    });
    area.replaceChildren(toggle);
    if(sessionMetrics){
      const sample={
        conjuntosConsultados:sessionMetrics.datasets.size,informesPreparados:sessionMetrics.reports,
        descargasIniciadas:sessionMetrics.downloads,segundosHastaPrimerConjunto:sessionMetrics.firstDatasetMs===null?null:Math.round(sessionMetrics.firstDatasetMs/1000),
      };
      area.append(metaList([
        ['Conjuntos consultados',String(sample.conjuntosConsultados)],
        ['Informes preparados',String(sample.informesPreparados)],
        ['Descargas iniciadas',String(sample.descargasIniciadas)],
        ['Segundos hasta el primer conjunto',sample.segundosHastaPrimerConjunto===null?'Aún sin consulta':String(sample.segundosHastaPrimerConjunto)],
      ]),button('Descargar resumen de la sesión',async()=>{
        const {saveFile}=await import('./open-export.mjs');
        saveFile('chira-open-sesion.json',JSON.stringify(sample,null,2),'application/json');
      }));
    }
  }
  update();
  return details('Medición voluntaria de uso',el('p','Los conteos se reinician al cerrar o recargar la página. El resumen queda en tu dispositivo.'),area);
}
function browse(){
  const featured=entry('base-dengue-2026')||manifest.datasets[0];
  const categories=[...new Set(manifest.datasets.map(item=>item.category))];
  const search=el('input',undefined,{type:'search',placeholder:'Ej. dengue, lluvias, RENIPRESS',maxLength:120});
  const results=el('div');
  const form=el('form',undefined,{className:'open-search'});
  form.append(label('Buscar conjuntos de datos',search),
    el('small','Puedes buscar por tema, institución o nombre del conjunto.'),
    el('button','Buscar en el catálogo',{type:'submit',className:'open-primary'}));
  form.addEventListener('submit',event=>{
    event.preventDefault();
    query=search.value;
    location.hash='catalogo';
  });
  search.addEventListener('input',()=>{
    if(!search.value.trim()){results.replaceChildren();return;}
    const found=manifest.datasets.filter(item=>matchesDataset(item,search.value)).slice(0,4);
    results.replaceChildren(found.length?list(found,item=>[prepareLink('catalogo',{conjunto:item.id},item.title)]):
      empty('Sin coincidencias. Prueba con otra palabra.'));
  });
  const main=box('open-feature',box('',el('h2','Investiga qué ocurre en tu distrito'),
    el('p','Encuentra un conjunto, revisa sus fuentes y compara los resultados en el laboratorio.'),
    prepareLink('catalogo',{conjunto:featured.id},'Explorar '+featured.title)),form);
  const chips=el('div',undefined,{className:'open-chips'});
  chips.append(...categories.map(value=>prepareLink('catalogo',{categoria:value},value)));
  const examples=['base-dengue-2026','poblacion-2017','exposicion-inundacion','establecimientos-renipress'].map(entry).filter(Boolean);
  const found=box('open-lineup',el('h2','Conjuntos destacados'),chips,results,
    list(examples,item=>[prepareLink('catalogo',{conjunto:item.id},item.title),
      el('p',item.source.name+' · '+(item.quality.areas.length?item.quality.areas.length+' distritos con filas':'Consulta su cobertura'),{className:'open-desc'})]));
  const updates=manifest.datasets.filter(item=>item.source.published&&item.access==='public')
    .sort((a,b)=>b.source.published.localeCompare(a.source.published)).slice(0,3);
  const news=box('open-lineup',el('h2','Publicaciones con fecha'),list(updates,item=>[
    el('p',date(item.source.published),{className:'open-desc'}),prepareLink('catalogo',{conjunto:item.id},item.title),
    el('p',item.source.name,{className:'open-desc'}),
  ]));
  const deck=el('div',undefined,{className:'open-deck'});
  deck.append(found,news);
  return [main,deck];
}

function datasetMetadata(item){
  const fields=item.variables.map(field=>[field.label,field.unit||'Texto']);
  const coverage=item.quality.areas.map(code=>districtNames.get(code)).join(', ')||'Provincial, multisectorial o aún sin cobertura distrital.';
  return box('open-doc-panel',el('h2','Ficha del conjunto'),el('p',item.id,{className:'open-desc'}),
    metaList([
      ['Institución y fuente',sourceLink(item.source)],['Publicación de la fuente',date(item.source.published)],
      ['Consulta de la fuente',date(item.consulted)],['Revisión editorial',date(item.reviewed)],['Cobertura territorial',coverage],
      ['Periodo',item.quality.periods.join(', ')||item.periodLabel||'Consultar ficha o fuente'],
      ['Frecuencia',item.frequency],['Licencia y condiciones',item.license],
      ['Formatos',item.formats.join(', ')||'Consulta en la web o en la fuente'],
    ]),
    details('Variables y unidades',metaList(fields)),
    details('Calidad e historial',metaList([
      ['Registros en el corte',String(item.quality.records)],['Filas con dato ausente',String(item.quality.missing)],
      ['Filas con supresión',String(item.quality.suppressed)],
      ['Valores atípicos según rango intercuartílico',Object.entries(item.quality.outliers)
        .map(([field,value])=>(item.variables.find(item=>item.id===field)?.label||field)+' '+value).join(', ')||'Sin cálculo para esta cobertura'],
    ]),list([...item.history].reverse(),release=>[el('p',date(release.reviewed)+' · '+release.version)]),el('p',item.limits)));
}

function resultTable(meta,rows,fields,caption,{sourceCells=true}={}){
  return gridTable(caption,['Distrito','Periodo','Registro',...fields.map(field=>field.unit?field.label+' ('+field.unit+')':field.label),
    ...(sourceCells?['Fuente']:[])],rows.map(item=>[
    districtNames.get(item.district)||'Sin UBIGEO distrital',item.period,item.label,
    ...fields.map(field=>item.status==='suprimido'?'Suprimido':item.values[field.id]),
    ...(sourceCells?[rowSource(item.source||meta.source,item.status)]:[]),
  ]));
}

function rowSource(source,status){
  const cell=el('span');
  cell.append(sourceLink(source));
  if(source.consulted)cell.append(el('span',' · Consulta '+source.consulted+' · '+status,{className:'open-desc'}));
  else if(source.published)cell.append(el('span',' · '+date(source.published),{className:'open-desc'}));
  return cell;
}
function filtersForm(params){
  const years=[...new Set(manifest.datasets.flatMap(item=>item.quality.periods))].sort().reverse();
  const area=districtSelect(params.get('distrito'));
  const from=select([['','Cualquier año'],...years.map(year=>[year,year])],params.get('desde'));
  const to=select([['','Cualquier año'],...years.map(year=>[year,year])],params.get('hasta'));
  return {area,from,to,read:()=>({district:area.value,from:from.value,to:to.value}),
    valid:()=>!from.value||!to.value||from.value<=to.value};
}
function datasetsFor({q,category,area,from,to}){
  return manifest.datasets.filter(item=>matchesDataset(item,q)&&(!category||item.category===category)&&
    (!area||item.quality.areas.includes(area)||item.access==='live')&&
    (!from&&!to||item.access==='live'||item.quality.periods.some(year=>(!from||year>=from)&&(!to||year<=to))));
}
function tableControls(data,draw,pageSize=size){
  let page=1;
  const label=el('span');
  label.setAttribute('aria-live','polite');
  const action=el('div',undefined,{className:'open-actions'});
  const back=button('Anterior',()=>{if(page>1){page--;render();}});
  const next=button('Siguiente',()=>{if(page<max()){page++;render();}});
  function max(){return Math.max(1,Math.ceil(data.length/pageSize));}
  function render(){
    label.textContent='Página '+page+' de '+max();
    back.disabled=page<=1;
    next.disabled=page>=max();
    draw(data.slice((page-1)*pageSize,page*pageSize));
  }
  action.append(back,label,next);
  render();
  return action;
}

function catalogView(params){
  const search=el('input',undefined,{type:'search',value:params.has('conjunto')||params.has('categoria')?'':query,placeholder:'Nombre o institución',maxLength:120});
  const category=select([['','Todas'],...[...new Set(manifest.datasets.map(item=>item.category))].map(item=>[item,item])],params.get('categoria'));
  const {area,from,to,read,valid}=filtersForm(params);
  const form=el('form',undefined,{className:'open-controls'});
  const selectors=el('div');
  const result=el('div');
  const inspector=el('div');
  const model={sort:'recent',rowRun:0,listRun:0,item:null};
  function persist(id=model.item?.id){
    const {district,from,to}=read();
    setViewState('catalogo',{conjunto:id,categoria:category.value,distrito:district,desde:from,hasta:to});
  }
  form.append(label('Buscar por tema o fuente',search),label('Categoría',category),label('Distrito',area),
    label('Desde',from),label('Hasta',to));
  async function show(item){
    const current=++model.rowRun;
    model.item=item;
    const meta=datasetMetadata(item);
    inspector.replaceChildren(meta);
    result.replaceChildren(el('h2',item.title),el('p',item.description),
      el('p',statusNames[item.access],{className:'open-chip'}));
    const controls=el('div',undefined,{className:'open-actions'});
    controls.append(prepareLink('laboratorio',{conjunto:item.id,distrito:area.value,desde:from.value,hasta:to.value},'Abrir en el laboratorio'),
      share(()=>persist(item.id)));
    result.append(controls);
    if(item.access==='pending'){result.append(empty(item.limits),sourceLink(item.source));return;}
    const table=el('div',undefined,{className:'open-data-region'});
    table.setAttribute('aria-busy','true');
    table.append(empty('Cargando las filas del conjunto…'));
    result.append(table);
    try {
      const rows=await records(item);
      if(current!==model.rowRun)return;
      if(rows.length)recordDataset(item.id);
      const selected=selection({rows},{...read(),sort:model.sort});
      table.setAttribute('aria-busy','false');
      if(!selected.length){table.replaceChildren(empty('No hay filas para el distrito o periodo elegido.'));return;}
      if(selected[0].status==='archivo')result.insertBefore(empty('Corte de archivo de Sentinel. Los valores y pronósticos corresponden a su fecha original.'),table);
      const fields=item.variables;
      const toggle=el('fieldset',undefined,{className:'open-stack'});
      toggle.append(el('legend','Columnas que quieres consultar'));
      const active=new Set(fields.map(field=>field.id));
      for(const field of fields){
        const control=el('input',undefined,{type:'checkbox',checked:true,value:field.id});
        control.addEventListener('change',()=>{
          if(control.checked)active.add(field.id);else active.delete(field.id);
          showRows();
        });
        toggle.append(label(field.label,control));
      }
      const sorting=select([['recent','Periodo más reciente'],['oldest','Periodo más antiguo']],model.sort);
      const panel=el('div');
      const filtered=()=>fields.filter(field=>active.has(field.id));
      function showRows(){
        const sorted=selection({rows:selected},{sort:sorting.value});
        const paged=el('div');
        const pagination=tableControls(sorted,slice=>paged.replaceChildren(resultTable(item,slice,filtered(),
          'Filas seleccionadas · '+sorted.length)));
        panel.replaceChildren(paged,pagination);
      }
      sorting.addEventListener('change',()=>{model.sort=sorting.value;showRows();});
      table.replaceChildren(el('div',undefined,{className:'open-controls'}),panel);
      table.firstElementChild.append(label('Orden',sorting),details('Columnas',toggle));
      showRows();
      if(item.access==='public'||item.access==='live'){
        controls.append(exportTools(item,selected,filtered));
      }
    }catch{
      if(current!==model.rowRun)return;
      table.setAttribute('aria-busy','false');
      table.replaceChildren(empty('Las filas no están disponibles. Si estás sin conexión, guarda Chira Open desde Datos y descargas.'),
        button('Volver a intentar',()=>void show(item)));
    }
  }
  const find=()=>datasetsFor({q:search.value,category:category.value,area:area.value,from:from.value,to:to.value});
  function refresh(preferred=params.get('conjunto')){
    query=search.value;
    ++model.rowRun;
    if(!valid()){
      selectors.replaceChildren(empty('El año inicial debe ser anterior o igual al año final.'));
      result.replaceChildren();
      inspector.replaceChildren();
      return;
    }
    const found=find();
    selectors.replaceChildren(el('p',found.length+' conjuntos',{className:'open-desc'}));
    if(!found.length){
      result.replaceChildren(empty('No hay conjuntos con estos filtros. Cambia el distrito, el periodo o el tema.'));
      inspector.replaceChildren();
      return;
    }
    const preferredItem=found.find(item=>item.id===preferred)||found.find(item=>item.access==='public')||found[0];
    const dataset=select(found.map(item=>[item.id,item.title+' · '+statusNames[item.access]]),preferredItem.id);
    selectors.append(label('Conjunto de datos',dataset));
    dataset.addEventListener('change',()=>{persist(dataset.value);void show(entry(dataset.value));});
    void show(preferredItem);
  }
  form.addEventListener('submit',event=>{event.preventDefault();refresh(model.item?.id);});
  search.addEventListener('input',()=>refresh(model.item?.id));
  for(const node of [category,area,from,to])node.addEventListener('change',()=>{refresh(model.item?.id);persist();});
  refresh();
  const head=box('open-catalog-controls',el('h2','Catálogo de datos'),form,selectors);
  const group=el('div',undefined,{className:'open-group'});
  group.append(box('open-data',result),inspector);
  return [head,group];
}

function getFormat(options){
  return select(options.map(value=>[value,value==='PDF'?'PDF (imprimir)':value]));
}

async function exportReport(format,meta,rows,fields,chart,analysis=[],includeTable=true){
  const {reportSheets,reportCSV,reportXLSX,saveFile}=await import('./open-export.mjs');
  const sheets=reportSheets(meta,rows,fields,analysis);
  const name='chira-open-'+meta.id;
  if(format==='CSV')saveFile(name+'.csv',reportCSV(sheets),'text/csv;charset=utf-8');
  if(format==='JSON')saveFile(name+'.json',JSON.stringify({schema:1,dataset:meta,variables:fields,analysis,
    rows:rows.map(row=>({...row,values:Object.fromEntries(fields.map(field=>[field.id,row.values[field.id]]))}))},null,2),'application/json');
  if(format==='XLSX')saveFile(name+'.xlsx',reportXLSX(sheets));
  if(format==='GeoJSON'){
    let layer;
    if(meta.geo==='ipress'){
      const ipress=new Set(rows.map(row=>row.values.ipress));
      layer=await json('./open-data/ipress.geo.json');
      layer={...layer,features:layer.features.filter(feature=>ipress.has(feature.properties.ipress))};
    }else if(meta.geo==='osm'){
      const hydro=await json('./assets/territorio/atlas-agua.json');
      const chosen=new Set(rows.map(row=>Number(row.label.split(' · ').at(-1))));
      layer={type:'FeatureCollection',license:meta.license,attribution:meta.source,
        features:hydro.records.flatMap((item,i)=>chosen.has(i+1)?[{type:'Feature',geometry:item.geometry,
          properties:{name:item.name,category:item.category,coverage:item.districts,date:item.date}}]:[])};
    }else return;
    saveFile(name+'.geojson',JSON.stringify({...layer,version:meta.version}),'application/geo+json');
  }
  if(format==='PDF'){
    const report=box('open-print',el('h1',meta.title),el('p','Alerta Chira Sullana · Informe de datos públicos'),
      metaList(sheets[1].rows.map(([key,value])=>[key,value==null?null:String(value)])));
    if(chart?.querySelector('svg'))report.append(chart.cloneNode(true));
    if(includeTable)report.append(resultTable(meta,rows,fields,'Selección de filas'));
    document.body.classList.add('open-printing');
    document.body.append(report);
    const dispose=()=>{report.remove();document.body.classList.remove('open-printing');};
    window.addEventListener('afterprint',dispose,{once:true});
    window.print();
  }
}

function exportTools(meta,rows,fields,chart,analysis){
  const formats=['CSV','JSON','XLSX','PDF',...(meta.geo?['GeoJSON']:[])];
  const format=getFormat(formats);
  const group=el('div',undefined,{className:'open-actions'});
  const includeTable=el('input',undefined,{type:'checkbox',checked:true});
  const includeChart=el('input',undefined,{type:'checkbox',checked:Boolean(chart)});
  const printable=el('fieldset',undefined,{className:'open-stack',hidden:true});
  printable.append(el('legend','Contenido del PDF'),label('Incluir tabla',includeTable));
  if(chart)printable.append(label('Incluir gráfico',includeChart));
  format.addEventListener('change',()=>{printable.hidden=format.value!=='PDF';});
  const send=button('Exportar selección',async()=>{
    send.disabled=true;
    feedback.textContent='Preparando el informe…';
    try{
      await exportReport(format.value,meta,rows,fields(),includeChart.checked?chart:null,analysis,includeTable.checked);
      if(sessionMetrics){sessionMetrics.reports++;if(format.value!=='PDF')sessionMetrics.downloads++;}
      feedback.textContent=format.value==='PDF'?'Elige «Guardar como PDF» en el diálogo de impresión.':'Archivo preparado.';
    }catch{feedback.textContent='No se pudo preparar el archivo. Comprueba que el conjunto esté disponible.';}
    finally{send.disabled=false;}
  });
  group.append(label('Formato',format),printable,send);
  return details('Exportar datos e informe',group);
}

function lab(params){
  const eligible=manifest.datasets.filter(item=>['public','live'].includes(item.access)&&item.variables.some(field=>field.type==='number'));
  const dataset=select(eligible.map(item=>[item.id,item.title]),params.get('conjunto')||'base-dengue-2026');
  const variable=el('select');
  const area=select([['','Todos los distritos'],...rowOptions() ],
    params.get('distrito')??(params.get('conjunto')?'':'200601'));
  const kind=select([['line','Serie temporal'],['bars','Barras por distrito'],['histogram','Histograma'],['scatter','Dispersión'],
    ['map','Mapa coroplético']],params.get('grafico')||'line');
  const {from,to,valid}=filtersForm(params);
  const cut=el('select');
  const subtype=el('select');
  const paired=select([['','Mismo conjunto'],...eligible.map(item=>[item.id,item.title])],params.get('comparar')||'');
  const axis=el('select');
  const more=details('Afina la muestra',label('Desde',from),label('Hasta',to),label('Periodo exacto',cut),label('Tipo de registro',subtype));
  const comparison=details('Variables para dispersión',label('Conjunto para el eje Y',paired),label('Variable del eje Y',axis));
  const includedDistricts=el('fieldset',undefined,{className:'open-stack'});
  includedDistricts.append(el('legend','Distritos para comparar'));
  const explicit=new Set((params.get('distritos')||'').split(',').filter(id=>districtNames.has(id)));
  const boxes=districts.map(([id,name])=>{
    const check=el('input',undefined,{type:'checkbox',value:id,checked:explicit.has(id)});
    includedDistricts.append(label(name,check));
    return check;
  });
  const compareAreas=details('Comparar varios distritos',includedDistricts,empty('Si marcas distritos aquí, la selección reemplaza el filtro de distrito.'));
  const rate=el('input',undefined,{type:'checkbox',checked:params.get('tasa')==='1'});
  const form=el('form',undefined,{className:'open-stack'});
  const indicator=label('Calcular tasa por 100.000 habitantes',rate);
  const submit=el('button','Actualizar análisis',{type:'submit',className:'open-primary'});
  const studyFilters=el('div',undefined,{className:'open-study-filters'});
  studyFilters.append(label('Conjunto',dataset),label('Variable',variable),label('Distrito',area),label('Visualización',kind));
  form.append(studyFilters,details('Opciones de análisis',compareAreas,more,comparison,indicator),submit);
  const result=box('open-result',el('h2','Resultados'));
  const settings=box('open-study',el('h2','Laboratorio estadístico'),form);
  const alternatives=['mean','median','deviation','min','max'];
  const statsLabels={mean:'Media',median:'Mediana',deviation:'Desv. estándar poblacional',min:'Mínimo',max:'Máximo'};
  let generation=0;
  function variables(control,item,value){
    const values=item.variables.filter(field=>field.type==='number');
    addOptions(control,values.map(field=>[field.id,field.label+(field.unit?' · '+field.unit:'')]));
    if(values.some(field=>field.id===value))control.value=value;
  }
  function refreshOptions(preserve=false){
    const item=entry(dataset.value);
    variables(variable,item,preserve?params.get('variable'):null);
    variables(axis,entry(paired.value)||item,preserve?params.get('eje'):null);
    comparison.hidden=kind.value!=='scatter';
    indicator.hidden=!item.id.startsWith('base-')&&!item.variables.some(field=>field.id==='cases');
    if(indicator.hidden)rate.checked=false;
  }
  function save(){
    const all=boxes.filter(box=>box.checked).map(box=>box.value);
    setViewState('laboratorio',{conjunto:dataset.value,variable:variable.value,distrito:area.value,distritos:all.join(','),
      grafico:kind.value,desde:from.value,hasta:to.value,periodo:cut.value,tipo:subtype.value,comparar:paired.value,eje:axis.value,tasa:rate.checked?'1':''});
  }
  function createPeriodOptions(rows,preferred,preferredType){
    const dated=[...new Set(rows.map(row=>row.period).filter(Boolean))].sort().reverse();
    const types=[...new Set(rows.map(row=>row.label))];
    const current=cut.value, currentType=subtype.value;
    addOptions(cut,[['','Todos los periodos'],...dated.map(item=>[item,item])]);
    addOptions(subtype,[['','Todos los tipos'],...types.slice(0,90).map(item=>[item,item])]);
    cut.value=dated.includes(preferred||current)?preferred||current:'';
    subtype.value=types.slice(0,90).includes(preferredType||currentType)?preferredType||currentType:'';
    if(!cut.value&&['bars','map'].includes(kind.value)&&dated.length>1)cut.value=dated[0];
  }
  async function update({initial=false}={}){
    const ticket=++generation;
    if(!valid()){
      result.replaceChildren(el('h2','Resultados'),empty('Corrige el intervalo de años.'));
      return;
    }
    result.setAttribute('aria-busy','true');
    result.replaceChildren(el('h2','Resultados'),empty('Preparando el análisis…'));
    try{
      const {summarize,populationRate,percentChange,pearson}=await import('./open-model.mjs');
      const {drawChart,pairedRows}=await import('./open-chart.mjs');
      const meta=entry(dataset.value),second=entry(paired.value)||meta;
      const options={district:boxes.some(box=>box.checked)?boxes.filter(box=>box.checked).map(box=>box.value):area.value,
        from:from.value,to:to.value,sort:'oldest'};
      const allRows=selection({rows:await records(meta)},options);
      const secondRows=second===meta?allRows:selection({rows:await records(second)},options);
      if(ticket!==generation)return;
      if(allRows.length)recordDataset(meta.id);
      if(second!==meta&&secondRows.length)recordDataset(second.id);
      createPeriodOptions(allRows,initial&&periods.test(params.get('periodo'))?params.get('periodo'):null,initial?params.get('tipo'):null);
      const apply=rows=>rows.filter(row=>(!cut.value||row.period===cut.value)&&(!subtype.value||row.label===subtype.value));
      const selected=apply(allRows);
      let field=meta.variables.find(item=>item.id===variable.value);
      let rows=selected;
      const analysis=[];
      if(rate.checked){
        const populations=await records(entry('poblacion-2017'));
        field={...field,label:'Tasa de casos notificados',unit:'por 100.000 habitantes'};
        rows=rows.map(row=>({...row,values:{...row.values,[field.id]:populationRate(row.values[field.id],row.period,row.district,populations)}}));
        analysis.push(['Denominador','Censo INEI 2017; exige distrito y año coincidentes.']);
      }
      const stats=summarize(rows.map(row=>row.values[field.id]));
      const metrics=el('dl',undefined,{className:'open-statistics'});
      const secondField=second.variables.find(item=>item.id===axis.value);
      const unit=field.unit?' · '+field.unit:'';
      const release=meta.access==='live'?el('p',rows[0]?.source?.consulted?(rows[0].status==='archivo'?'Corte de archivo · ':rows[0].status==='desactualizado'?'Corte desactualizado · ':'')+'Consulta del modelo '+rows[0].source.consulted+
        ' · lectura '+rows[0].source.modelTime+' (Perú).':'Sin consulta reciente.',{className:'open-desc'}):
        el('p','Fuente '+meta.source.name+' · revisión '+date(meta.reviewed)+'.',{className:'open-desc'});
      if(stats){
        const entries=[['Observaciones válidas',stats.n],...alternatives.map(key=>[statsLabels[key],stats[key]]),
          ['Moda',stats.modes.length?stats.modes.map(display).join(', '):'Sin moda']];
        const oneDistrict=new Set(rows.map(row=>row.district)).size===1;
        const ordered=rows.filter(row=>row.period&&Number.isFinite(row.values[field.id]));
        const change=oneDistrict&&ordered.length>1&&ordered[0].period!==ordered.at(-1).period?
          percentChange(ordered[0].values[field.id],ordered.at(-1).values[field.id]):null;
        if(change!==null)entries.push(['Variación entre primera y última observación',display(change)+' %']);
        for(const [title,value] of entries){
          const node=el('div');
          node.append(el('dt',title),el('dd',display(value)));
          metrics.append(node);
          analysis.push([title,value]);
        }
        analysis.push(['Método','Desviación estándar poblacional sobre valores presentes; moda solo con repeticiones.']);
      }
      let chart;
      const target=apply(secondRows);
      if(kind.value==='scatter'&&secondField){
        const pairs=pairedRows(rows,field.id,target,secondField.id);
        analysis.push(['Pares completos',pairs.length],['Pearson (exploratorio)',pearson(pairs)],['Fuente del eje Y',second.source.url],
          ['Límite de correlación','Emparejamiento por UBIGEO y periodo exactos. La correlación no demuestra causalidad.']);
      }
      if(window.AlertaChiraMode?.value!=='standard'&&kind.value==='map'){
        chart=box('open-light-chart',empty('La lista comparativa está disponible. El mapa se carga a petición.'));
        const load=button('Cargar mapa',async()=>{
          load.disabled=true;
          chart.replaceChildren(await drawChart({kind:'map',rows,field,limitation:meta.limits}));
        });
        chart.append(load);
      }else{
        chart=await drawChart({kind:kind.value,rows,field,secondRows:target,secondField,limitation:meta.limits});
      }
      if(ticket!==generation)return;
      const table=el('div');
      if(rows.length){
        const values=el('div');
        const pager=tableControls(rows,subset=>values.replaceChildren(resultTable(meta,subset,[field],'Detalle de la muestra')));
        table.append(values,pager);
      }else table.append(empty('No hay registros para los filtros seleccionados.'));
      const control=el('div',undefined,{className:'open-actions'});
      control.append(share(save),sourceLink(meta.source),prepareLink('catalogo',{conjunto:meta.id},'Volver a la ficha'));
      const frequency=stats?[...stats.frequencies].sort((a,b)=>b[1]-a[1]).slice(0,40):[];
      const values=rows.filter(row=>row.values[field.id]!==null).length;
      const summary=empty((rate.checked&&!stats?'Falta un denominador poblacional del mismo año y distrito para esta selección. ':
        values+' de '+rows.length+' registros con valor disponible. ')+meta.limits);
      result.replaceChildren(el('h2',field.label+unit),release,metrics,summary,chart,details('Tabla comparativa',table),
        ...(frequency.length?[details('Frecuencias de valores',gridTable('Hasta 40 valores con mayor frecuencia',
          ['Valor','Frecuencia'],frequency))]:[]),control,
        ...(rows.length?[exportTools(meta,rows,()=>[field],chart,analysis)]:[]));
      save();
    }catch{
      if(ticket!==generation)return;
      result.replaceChildren(el('h2','Resultados'),empty('El conjunto no está disponible para este análisis.'),
        button('Volver a intentar',()=>void update()));
    }finally{
      if(ticket===generation)result.setAttribute('aria-busy','false');
    }
  }
  form.addEventListener('submit',event=>{event.preventDefault();void update();});
  dataset.addEventListener('change',()=>{cut.value='';subtype.value='';refreshOptions();void update();});
  kind.addEventListener('change',()=>{comparison.hidden=kind.value!=='scatter';void update();});
  area.addEventListener('change',()=>{cut.value='';subtype.value='';void update();});
  paired.addEventListener('change',()=>variables(axis,entry(paired.value)||entry(dataset.value),null));
  refreshOptions(true);
  void update({initial:true});
  const group=el('div',undefined,{className:'open-group open-lab'});
  group.append(settings,result);
  return [group];
}

function developerView(){
  const apiPath='./api/open/v1/';
  const ready=window.AlertaChiraMode?.local!==true;
  const devTitle=el('h2','API de datos abiertos');
  const targets=manifest.datasets.filter(item=>item.access==='public');
  const selectDataset=select(targets.map(item=>[item.id,item.title]));
  const area=districtSelect();
  const form=el('form',undefined,{className:'open-controls'});
  const submit=el('button','Consultar API',{type:'submit',className:'open-primary',disabled:!ready});
  form.append(label('Conjunto para consultar',selectDataset),label('Distrito (UBIGEO)',area),submit);
  const sample=el('code'),code=el('pre',undefined,{className:'open-code',tabIndex:0});
  code.setAttribute('aria-label','Ejemplo de consulta');
  code.append(sample);
  const feedback=empty('Ejecuta la consulta para ver la respuesta del servidor.');
  feedback.setAttribute('role','status');
  const response=el('pre',undefined,{className:'open-code',hidden:true,tabIndex:0});
  response.setAttribute('aria-label','Respuesta de la API');
  const output=el('code');
  response.append(output);
  function example(){
    const params=new URLSearchParams({dataset:selectDataset.value,limit:'5'});
    if(area.value)params.set('district',area.value);
    return apiPath+'rows?'+params;
  }
  const update=()=>{
    const target=new URL(example(),location.href);
    sample.textContent='GET '+target.pathname+target.search;
  };
  form.addEventListener('change',update);
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(window.AlertaChiraMode?.local){
      feedback.textContent='La consulta de la API requiere conexión.';
      return;
    }
    submit.disabled=true;response.hidden=true;
    feedback.textContent='Consultando el despliegue…';
    const url=example();
    try{
      const result=await fetch(url,{credentials:'omit',signal:AbortSignal.timeout(10000)});
      if(!result.headers.get('Content-Type')?.includes('json'))throw Error('No JSON');
      const body=await result.json();
      feedback.textContent='HTTP '+result.status;
      output.textContent=JSON.stringify(body,null,2);
      response.hidden=false;
    }catch{feedback.textContent='La API no respondió en este alojamiento. El catálogo local sigue disponible.';}
    finally{submit.disabled=false;}
  });
  update();
  const docs=box('open-doc-panel',el('h2','Rutas y formatos'),
    metaList([['GET /api/open/v1/catalog','Conjuntos habilitados y sus variables.'],
      ['GET /api/open/v1/rows','Filas públicas por conjunto, UBIGEO y años.'],
      ['Paginación','Página desde 1. Límite entre 1 y 100 filas.'],
      ['Frecuencia','El servicio admite un máximo orientativo de 60 consultas por minuto y cliente en cada instancia.'],
      ['Exportación','CSV, JSON, XLSX, impresión a PDF y GeoJSON donde la fuente lo permite.']]),
    el('a','Descargar especificación OpenAPI',{href:'./open-data/openapi.json',download:'chira-open-openapi.json'}));
  const console=box('open-dev',devTitle,
    el('p','Consulta un conjunto publicado mediante HTTPS. Los filtros se aplican a las mismas filas que ves en el catálogo.'),
    ...(!ready?[empty('Estás sin conexión. La documentación sigue disponible en el dispositivo.')]:[]),
    form,code,feedback,response);
  const group=el('div',undefined,{className:'open-group'});
  group.append(console,docs);
  return [group];
}

function transparency(){
  const reviewed=box('open-doc-panel',el('h2','Calidad y alcance'),
    el('p','Las fichas separan fecha de publicación, de consulta y de revisión editorial. Una fecha o un valor desconocido se conserva como «Sin dato».'),
    metaList([
      ['Ausencia, cero y supresión','Cero es un valor publicado. Ausente indica falta de información. Suprimido oculta recuentos de 1 a 4 en los conjuntos de vigilancia de Chira Open.'],
      ['Cobertura','Un aviso provincial o multidistrital conserva su alcance. No se atribuye a un distrito por inferencia.'],
      ['Estimaciones','Sentinel identifica el origen del modelo, la hora de consulta y las ventanas de pronóstico.'],
      ['Versiones','Cada publicación conserva una huella derivada de datos y metadatos. El código e historial editorial están en GitHub.'],
      ['Licencias','Consulta la ficha para saber qué formatos se ofrecen y qué atribución solicita cada fuente.'],
    ]),
    el('a','Consultar el historial del proyecto',{href:'https://github.com/adriano2203-rgb/alertachirasullana'}),sessionReview());
  const filter=el('input',undefined,{type:'search',maxLength:120,placeholder:'Plan de inundación, dengue, residuos'});
  const area=districtSelect();
  const archive=el('input',undefined,{type:'checkbox'});
  const controls=el('div',undefined,{className:'open-controls'});
  controls.append(label('Buscar documentos',filter),label('Distrito',area));
  const docs=el('div');
  const library=box('open-data',el('h2','Biblioteca de fuentes'),
    el('p','Planes, avisos y recursos educativos con referencia al documento original.'),controls,
    details('Opciones de búsqueda',label('Incluir documentos históricos o vencidos',archive)),docs);
  let started=false;
  async function mount(){
    if(started)return;
    started=true;
    docs.replaceChildren(empty('Cargando las referencias…'));
    try{
      const [{retrievePublic},bundle]=await Promise.all([import('./open-rag.mjs'),json('./open-data/documents.json')]);
      const draw=()=>{
        const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Lima'}).format(new Date());
        const term=filter.value.trim();
        let found=term?retrievePublic(bundle,term,{district:area.value,at:today,includeObsolete:archive.checked,limit:20}):
          bundle.documents.filter(item=>(!item.validFrom||item.validFrom<=today)&&
            (archive.checked||!item.validUntil||item.validUntil>=today)&&(!area.value||!item.district||item.district===area.value)).slice(0,20);
        const count=el('p',found.length+' referencias',{className:'open-desc'});
        if(!found.length){
          docs.replaceChildren(count,empty('Sin coincidencias. Revisa el tema o incluye el archivo histórico.'));
          return;
        }
        const page=el('div');
        const pagination=tableControls(found,items=>page.replaceChildren(list(items,item=>[
          el('h3',item.title),el('p',item.topic+' · '+(districtNames.get(item.district)||'Alcance general')+
            (item.validUntil&&item.validUntil<today?' · Archivo histórico':''),{className:'open-desc'}),
          el('p',item.fragments[0].text),sourceLink(item.source),
        ],'open-doc-list')),4);
        docs.replaceChildren(count,page,...(found.length>4?[pagination]:[]));
      };
      filter.addEventListener('input',draw);area.addEventListener('change',draw);archive.addEventListener('change',draw);
      draw();
    }catch{
      started=false;
      docs.replaceChildren(empty('Las referencias no están disponibles.'),button('Volver a intentar',()=>void mount()));
    }
  }
  const layout=el('div',undefined,{className:'open-group'});
  layout.append(library,reviewed);
  void mount();
  return [layout];
}

const views={explorar:browse,catalogo:catalogView,laboratorio:lab,desarrolladores:developerView,transparencia:transparency};
function route({focus=false}={}){
  if(!manifest)return;
  const {section,params}=stateFromURL();
  activeSection=section;
  for(const item of nav){
    if(item.dataset.view===section)item.setAttribute('aria-current','page');else item.removeAttribute('aria-current');
  }
  feedback.textContent='';
  view.className='open-view open-'+section;
  view.replaceChildren(...views[section](params));
  view.setAttribute('aria-busy','false');
  if(focus){
    const title=view.querySelector('h2');
    if(title){title.tabIndex=-1;title.focus({preventScroll:true});}
  }
}
async function start(){
  view.setAttribute('aria-busy','true');
  try{
    manifest=await json('./open-data/catalog.json');
    if(manifest.schema!==1||!Array.isArray(manifest.datasets)||!manifest.datasets.length)throw Error('Catálogo inválido.');
    route();
  }catch{
    manifest=null;
    view.setAttribute('aria-busy','false');
    view.replaceChildren(box('open-data',el('h2','Catálogo sin cargar'),
      el('p','Comprueba la conexión o guarda Chira Open desde Datos y descargas antes de salir.'),
      button('Reintentar',()=>void start()),el('a','Abrir Datos y descargas',{href:'./offline-centro.html'})));
  }
}
addEventListener('hashchange',()=>{if(location.hash!=='#contenido')route({focus:true});});
void start();
