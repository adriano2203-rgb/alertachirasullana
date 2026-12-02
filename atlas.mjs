import {element,addOptions,dateLabel,sourceLink} from './inteligencia-ui.mjs';
import {districts,districtNames} from './inteligencia-modelo.mjs';
import {districtFrom,districtPreference,locateDistrict} from './chira-360-modelo.mjs';
import {categories,clusterPoints,defaults,freshState,invalidDates,kinds,layers,matches,search,sharedURL,stateFrom} from './atlas-modelo.mjs';
import {communityRecords,createSources,epiRecords,sources,weatherCredit} from './atlas-fuentes.mjs';

const get=id=>document.getElementById(id);
const layerPanel=get('atlas-controls');
const mapElement=get('atlas-map');
const viewer=get('atlas-viewer');
const query=get('atlas-query');
const status=get('atlas-status');
const shareDialog=get('atlas-share-dialog');
const selectDistrict=get('atlas-district');
const selectCategory=get('atlas-category');
const from=get('atlas-from');
const to=get('atlas-to');
const source=createSources();
const catalogue=new Map();
const messages=new Map();
const requests=new Map();
const checkboxes=new Map();
const pageSize=16;
let preference;
try {
  if(localStorage.getItem(districtPreference))preference=districtFrom(location.href,localStorage);
} catch {}
const light=window.AlertaChiraMode?.value!=='standard';
let state=stateFrom(location.href,preference);
if(light&&!new URL(location.href).searchParams.has('capas'))state.visible.delete('agua');
let map,tiles,vectorGroup,pointGroup,baseMap,renderedShapes;
let entrySelection=null,page=0,records=[],previousFocus=null,geoRevision=0;

const descriptions={
  limites:'Capa INEI servida por el MEF. Límites de referencia y capitales distritales.',
  salud:'Corte RENIPRESS del 30 de octubre de 2026. Confirma horarios en el directorio.',
  inundacion:'Puntos públicos de los cuadros 45–58 y exposición distrital del cuadro 62. Ámbito y clasificación del Plan provincial 2025–2030.',
  agua:'Extracto de OpenStreetMap del 24 de noviembre de 2026. Cobertura referencial con tramos y cuerpos seleccionados.',
  infraestructura:'Sedes institucionales de la Guía del barrio con ubicación en OpenStreetMap.',
  epidemiologia:'Último corte disponible para cada indicador. Los recuentos se agrupan por distrito y conservan su semana y modalidad.',
  incidencias:'Solo registros ambientales aprobados. Se agrupan por distrito y se enmascaran los totales de uno a cuatro.',
  avisos:'Producto de 24 horas de SENAMHI. La copia conserva la fecha publicada y requiere consultar la vigencia en la fuente oficial.',
};

function renderSources(){
  get('atlas-sources-list').replaceChildren(...Object.entries(layers).map(([key,layer])=>{
    const item=element('li');
    item.append(element('strong',layer.title+' · '+kinds[layer.kind]),element('p',descriptions[key]),
      sourceLink(sources[key]));
    if(key==='agua')item.append(' · ',element('a','Datos ODbL del Atlas',{href:'./assets/territorio/atlas-agua.json'}));
    if(key==='avisos')item.append(element('p',weatherCredit+' · '),element('a','Términos de SENAMHI',{href:'https://www.senamhi.gob.pe/?p=terminos-condiciones'}));
    return item;
  }));
}

function mountControls(){
  for(const [key,layer] of Object.entries(layers)){
    const input=element('input',undefined,{id:'layer-'+key,type:'checkbox',value:key});
    const swatch=element('span',undefined,{className:'atlas-swatch'});
    const text=element('span');
    const hint=element('small',kinds[layer.kind]);
    swatch.setAttribute('aria-hidden','true');
    swatch.dataset.kind=layer.kind;
    swatch.style.setProperty('--swatch',layer.color);
    text.append(element('strong',layer.title),hint);
    const label=element('label',undefined,{className:'atlas-layer-item',htmlFor:input.id});
    label.append(input,swatch,text);
    get('atlas-layers').append(label);
    checkboxes.set(key,{input,hint});
    input.addEventListener('change',()=>{
      if(input.checked){state.visible.add(key);void load(key);}
      else state.visible.delete(key);
      update();
    });
  }
  addOptions(selectDistrict,[['','Toda la provincia'],...districts.map(([code,name])=>[code,name])]);
  addOptions(selectCategory,[['','Todas las categorías'],...Object.entries(categories)]);
  selectDistrict.addEventListener('change',()=>selectArea(selectDistrict.value));
  selectCategory.addEventListener('change',()=>{state.category=selectCategory.value;update();});
  for(const [field,key] of [[from,'from'],[to,'to']]){
    field.addEventListener('change',()=>{state[key]=field.value;update();});
  }
  get('atlas-reset').addEventListener('click',()=>{
    state={...freshState(),visible:state.visible};
    geoRevision++;
    syncControls();
    update();
    fitDistrict();
  });
  get('atlas-close-controls').addEventListener('click',()=>{
    layerPanel.open=false;
    layerPanel.querySelector('summary').focus();
  });
}

function syncControls(){
  selectDistrict.value=state.district;
  selectCategory.value=state.category;
  from.value=state.from;
  to.value=state.to;
}
function statuses(){
  get('atlas-layer-count').textContent=state.visible.size+' de '+Object.keys(layers).length;
  for(const [key,{input,hint}] of checkboxes){
    input.checked=state.visible.has(key);
    const message=messages.get(key);
    hint.textContent=kinds[layers[key].kind]+(message?' · '+message:'');
  }
  get('atlas-filter-status').textContent=invalidDates(state)?'La fecha inicial debe ser anterior o igual a la final.':'';
  const warnings=[...state.visible].map(key=>messages.get(key)).filter(Boolean);
  status.textContent=!map?(viewer.hasAttribute('data-lite')?'Vista en lista. Usa los filtros para explorar.':'Mapa interactivo no disponible. Usa la lista.'):warnings.includes('Cargando')?'Cargando capas…':
    warnings.find(item=>item!=='Cargando')||'';
}

function available(){
  const records=[];
  for(const key of state.visible){
    if(!catalogue.has(key))continue;
    const items=catalogue.get(key);
    if(key==='epidemiologia')records.push(...epiRecords(items,state));
    else if(key==='incidencias')records.push(...communityRecords(items.data,items.territory,state));
    else records.push(...items);
  }
  return records;
}

async function load(layer){
  if(catalogue.has(layer)||requests.has(layer))return;
  messages.set(layer,'Cargando');
  const pending=Promise.resolve().then(async()=>{
    if(layer==='epidemiologia')return source.epi();
    if(layer==='incidencias'){
      const data=await source.community();
      if(data===null)return null;
      return {data,territory:await source.map()};
    }
    return source.records(layer);
  });
  requests.set(layer,pending);
  try {
    const loaded=await pending;
    if(loaded===null)messages.set(layer,'Consulta comunitaria desactivada');
    else {
      catalogue.set(layer,loaded);
      if(layer==='incidencias'&&!loaded.data.length)messages.set(layer,'Sin registros aprobados en la consulta');
      else if(Array.isArray(loaded)&&!loaded.length)messages.set(layer,'Sin registros cartográficos');
      else messages.delete(layer);
    }
  } catch {messages.set(layer,'No se pudo cargar '+layers[layer].title.toLowerCase());}
  finally {
    requests.delete(layer);
    update({reset:false});
  }
}

function selectArea(code){
  geoRevision++;
  state.district=districtNames.has(code)?code:'';
  syncControls();
  update();
  fitDistrict();
}
function fitDistrict(){
  if(!map||!baseMap)return;
  const shapes=baseMap.districts.filter(item=>!state.district||item.code===state.district);
  const positions=shapes.flatMap(item=>item.rings[0].map(([lon,lat])=>[lat,lon]));
  if(positions.length)map.fitBounds(positions,{padding:[32,35],animate:false,maxZoom:14});
}

function districtLinks(code){
  return [element('a','Perfil Chira 360',{href:'./chira-360.html?distrito='+code}),
    element('a','Chira Intelligence',{href:'./inteligencia.html?distrito='+code+'#vigilancia'})];
}
function showContext(item,{focus=false}={}){
  const heading=get('atlas-context-title');
  const tag=get('atlas-context-kind');
  const body=get('atlas-context-body');
  entrySelection=item?.id??null;
  if(item){
    tag.textContent=kinds[layers[item.layer].kind]+' · '+categories[item.category];
    heading.textContent=item.name;
    const districtsLabel=item.districts.map(code=>districtNames.get(code)).join(', ');
    const date=item.date?' · '+dateLabel(item.date):'';
    body.replaceChildren(element('p',districtsLabel+date));
    if(item.description)body.append(element('p',item.description));
    if(item.lines?.length){
      const list=element('ul');
      list.append(...item.lines.map(line=>element('li',line)));
      body.append(list);
    }
    body.append(sourceLink(item.source));
    if(item.link)body.append(element('a',item.linkLabel,{href:item.link}));
  } else {
    const area=state.district&&districtNames.get(state.district);
    tag.textContent='Provincia de Sullana · Piura';
    heading.textContent=area||'Ocho distritos';
    body.replaceChildren(element('p',area?'Límite de referencia del distrito seleccionado.':
      'Explora el territorio o activa capas para consultar sus fuentes.'));
    if(area)body.append(...districtLinks(state.district));
    else {
      const districts=element('ul',undefined,{className:'atlas-district-shortcuts'});
      for(const [code,name] of districtNames){
        const row=element('li');
        const shortcut=element('button',name,{type:'button'});
        shortcut.addEventListener('click',()=>{
          selectArea(code);
          heading.focus({preventScroll:true});
        });
        row.append(shortcut);districts.append(row);
      }
      body.append(districts);
    }
  }
  get('atlas-context-close').hidden=!item;
  if(focus){heading.focus({preventScroll:true});}
}

function rowButton(item,handler){
  const button=element('button',undefined,{type:'button',className:'atlas-button'});
  button.append(element('span',item.name),element('small',categories[item.category]));
  button.addEventListener('click',()=>handler(item));
  const row=element('li');
  row.append(button);
  return row;
}
function list(){
  const pages=Math.max(1,Math.ceil(records.length/pageSize));
  page=Math.min(page,pages-1);
  get('atlas-list-status').textContent=invalidDates(state)?'Revisa el intervalo de fechas.':
    records.length?records.length+' elementos con las capas y filtros actuales.':'Sin elementos para las capas y filtros actuales.';
  const section=get('atlas-rows');
  section.replaceChildren(...records.slice(page*pageSize,(page+1)*pageSize).map(item=>rowButton(item,record=>{
    openRecord(record,true);
    viewer.scrollIntoView({block:'start',behavior:'instant'});
  })));
  get('atlas-pagination').hidden=pages<=1;
  get('atlas-prev').disabled=page<=0;
  get('atlas-next').disabled=page>=pages-1;
  get('atlas-page').textContent='Página '+(page+1)+' de '+pages;
}

function update({reset=true}={}){
  if(reset)page=0;
  const availability=available();
  records=availability.filter(item=>matches(item,state));
  showContext(records.find(item=>item.id===entrySelection));
  const base=state.visible.has('limites')?(catalogue.get('limites')||[]):[];
  drawGeometry([
    ...base,
    ...records.filter(item=>item.layer!=='limites'&&item.geometry&&
      (item.layer!=='epidemiologia'||item.category===(state.category||'dengue'))),
  ]);
  drawPoints();
  statuses();
  list();
}

function makeMap(){
  if(!window.L){status.textContent='Mapa interactivo no disponible. Usa la lista.';return;}
  map=L.map(mapElement,{zoomControl:false,preferCanvas:true,zoomSnap:.25,zoomDelta:.75,minZoom:8,maxZoom:18,
    maxBounds:[[-5.79,-81.55],[-3.53,-79.62]],maxBoundsViscosity:.9,
    zoomAnimation:!matchMedia('(prefers-reduced-motion:reduce)').matches}).setView([-4.75,-80.60],9);
  L.control.zoom({position:'bottomright',zoomInTitle:'Acercar',zoomOutTitle:'Alejar'}).addTo(map);
  vectorGroup=L.layerGroup().addTo(map);
  pointGroup=L.layerGroup().addTo(map);
  tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18});
  map.on('moveend',drawPoints);
  const observer=new ResizeObserver(()=>map.invalidateSize({pan:false,debounceMoveend:true}));
  observer.observe(mapElement);
  function applyBase(){
    if(window.AlertaChiraPrivacy?.allows('map'))tiles.addTo(map);
    else tiles.remove();
    credits();
  }
  window.addEventListener('chira-privacy-change',applyBase);
  tiles.on('tileerror',()=>{status.textContent='Parte del mapa base no respondió. Las capas locales siguen disponibles.';});
  applyBase();
}

function credits(){
  const at=get('atlas-attribution');
  const labels=[];
  if(state.visible.has('limites'))labels.push(sourceLink({...sources.limites,name:'MEF · INEI'}));
  if(state.visible.has('agua')||window.AlertaChiraPrivacy?.allows('map'))labels.push(sourceLink({...sources.agua,name:'© OpenStreetMap'}));
  if(state.visible.has('avisos'))labels.push(sourceLink(sources.avisos));
  at.replaceChildren(...labels.flatMap((label,index)=>index?[' · ',label]:[label]));
  at.hidden=!labels.length;
}

function drawGeometry(shapes){
  credits();
  if(!vectorGroup)return;
  const dark=document.documentElement.dataset.theme==='dark';
  const revision=JSON.stringify([state.district,dark,shapes.map(item=>[item.id,item.description])]);
  if(revision===renderedShapes)return;
  renderedShapes=revision;
  vectorGroup.clearLayers();
  const top=Math.max(1,...shapes.filter(item=>item.layer==='epidemiologia').map(item=>item.count));
  const palettes={
    limites:{color:dark?'#9bbdb0':'#5b7970',weight:1.3,fillColor:dark?'#375a49':'#94bba0',fillOpacity:.27},
    agua:{color:dark?'#75bfdc':'#387ba0',weight:1.9,fillColor:dark?'#438da9':'#66a9c7',fillOpacity:.65},
    inundacion:{color:dark?'#e9a772':'#985214',weight:2,dashArray:'6 5',fillColor:'#d59453',fillOpacity:.17},
    incidencias:{color:dark?'#dcb2eb':'#74488b',weight:2,dashArray:'2 5',fillColor:'#a263b3',fillOpacity:.17},
    avisos:{color:dark?'#f1a7c4':'#973f63',weight:2,dashArray:'8 4',fillColor:'#c65986',fillOpacity:.22},
    epidemiologia:{color:dark?'#b7c6ff':'#3d54a5',weight:2,fillColor:'#576fd1'},
  };
  const data=shapes.map(item=>({type:'Feature',geometry:item.geometry,properties:item}));
  function style({properties:item}){
    const rules={...palettes[item.layer]};
    if(item.layer==='limites'&&item.districts[0]===state.district){
      rules.weight=2.9;
      rules.color=dark?'#d2f4dd':'#254f3e';
      rules.fillOpacity=.45;
    }
    if(item.layer==='epidemiologia')rules.fillOpacity=item.count===0 ? .08 : .15+item.count/top*.48;
    return rules;
  }
  L.geoJSON(data,{style,onEachFeature:({properties},shape)=>shape.on('click',()=>openRecord(properties,false))}).addTo(vectorGroup);
}

function pointIcon(group){
  const first=group[0];
  const icon=element('span',group.length>1?String(group.length):undefined,{className:'atlas-feature-icon'});
  icon.setAttribute('aria-hidden','true');
  icon.dataset.layer=first.layer;
  if(group.length>1)icon.setAttribute('data-cluster','');
  else {
    const ns='http://www.w3.org/2000/svg';
    const glyph=document.createElementNS(ns,'svg');
    glyph.setAttribute('viewBox','0 0 24 24');
    const mark=document.createElementNS(ns,'path');
    const paths={salud:'M12 5v14M5 12h14',infraestructura:'m3 9 9-5 9 5M5 10v9m5-9v9m4-9v9m5-9v9M3 20h18',inundacion:'M2 9c3 3 5-3 8 0s5-3 8 0 3 0 4 0M2 15c3 3 5-3 8 0s5-3 8 0 3 0 4 0'};
    mark.setAttribute('d',paths[first.layer]||'M9 12h6');
    glyph.append(mark);icon.append(glyph);
  }
  return L.divIcon({className:'atlas-pin',html:icon,iconSize:[32,32],iconAnchor:[16,16]});
}

function drawPoints(){
  if(!pointGroup)return;
  pointGroup.clearLayers();
  const bounds=map.getBounds().pad(.1);
  const points=records.filter(item=>item.point&&bounds.contains(item.point));
  for(const group of clusterPoints(points,point=>map.project(point),48)){
    const center=group.reduce(([lat,lon],{point})=>[lat+point[0]/group.length,lon+point[1]/group.length],[0,0]);
    const label=group.length===1?group[0].name:group.length+' elementos agrupados';
    const marker=L.marker(center,{icon:pointIcon(group),title:label,alt:label}).addTo(pointGroup);
    marker.getElement().setAttribute('aria-label',label);
    marker.on('click',()=>{
      if(group.length===1){openRecord(group[0],false);return;}
      if(map.getZoom()<map.getMaxZoom())map.fitBounds(group.map(item=>item.point),{padding:[38,38],animate:false,maxZoom:map.getZoom()+2});
      setSearchResults(group,label);
    });
  }
}

function openRecord(item,move){
  if(move&&map){
    if(item.point)map.setView(item.point,Math.max(map.getZoom(),15),{animate:false});
    else if(item.geometry){
      const bounds=L.geoJSON(item.geometry).getBounds();
      if(bounds.isValid())map.fitBounds(bounds,{padding:[45,45],animate:false,maxZoom:14});
    }
  }
  showContext(item,{focus:move});
}

function setSearchResults(items,label){
  get('atlas-search-panel').hidden=false;
  get('atlas-search-status').textContent=label;
  get('atlas-search-results').replaceChildren(...items.map(item=>rowButton(item,record=>{
    get('atlas-search-panel').hidden=true;
    query.value='';
    if(record.layer==='limites')selectArea(record.districts[0]);
    if(!state.visible.has(record.layer)){state.visible.add(record.layer);update();}
    openRecord(record,true);
  })));
}

get('atlas-search').addEventListener('submit',event=>{
  event.preventDefault();
  if(!query.value.trim())return;
  const known=[...new Map([...(catalogue.get('limites')||[]),...(catalogue.get('salud')||[]),
    ...(catalogue.get('infraestructura')||[]),...records.filter(item=>item.layer==='agua'||item.layer==='inundacion')]
      .map(item=>[item.id,item])).values()];
  const results=search(known,query.value);
  setSearchResults(results,results.length?results.length+' coincidencias.':'Sin resultados en el catálogo público.');
});
query.addEventListener('input',()=>{if(!query.value)get('atlas-search-panel').hidden=true;});
query.addEventListener('keydown',event=>{
  if(event.key==='Escape')get('atlas-search-panel').hidden=true;
});

get('atlas-geo').addEventListener('click',()=>{
  if(!navigator.geolocation||!baseMap){
    status.textContent='Ubicación no disponible. Elige el distrito en los filtros.';
    return;
  }
  const started=++geoRevision;
  status.textContent='Buscando el distrito en este dispositivo…';
  navigator.geolocation.getCurrentPosition(({coords})=>{
    if(started!==geoRevision)return;
    const code=locateDistrict(baseMap.districts,coords);
    if(!code){status.textContent='Ubicación fuera de cobertura o sin precisión distrital suficiente.';return;}
    selectArea(code);
    status.textContent='Distrito sugerido · '+districtNames.get(code);
  },()=>{
    if(started===geoRevision)status.textContent='No se pudo usar la ubicación. Puedes elegir un distrito.';
  },{maximumAge:0,timeout:8000});
});

const full=get('atlas-full');
const fullscreen=()=>document.fullscreenElement===viewer||viewer.hasAttribute('data-fullscreen');
function syncFullscreen(){full.setAttribute('aria-pressed',String(fullscreen()));}
async function leaveFullscreen(){
  if(document.fullscreenElement===viewer)await document.exitFullscreen();
  viewer.removeAttribute('data-fullscreen');
  syncFullscreen();
}
full.addEventListener('click',async()=>{
  if(fullscreen()){await leaveFullscreen();return;}
  try {
    if(!viewer.requestFullscreen)throw new Error('Modo de página completa');
    await viewer.requestFullscreen();
  } catch {viewer.setAttribute('data-fullscreen','');}
  syncFullscreen();
});
document.addEventListener('fullscreenchange',syncFullscreen);
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'){
    if(viewer.hasAttribute('data-fullscreen'))void leaveFullscreen();
    if(!get('atlas-search-panel').hidden){get('atlas-search-panel').hidden=true;query.focus();}
  }
});
get('atlas-list-link').addEventListener('click',async event=>{
  event.preventDefault();
  await leaveFullscreen();
  get('atlas-list').focus({preventScroll:true});
  get('atlas-list').scrollIntoView({block:'start',behavior:'instant'});
});
get('atlas-return').addEventListener('click',()=>{viewer.scrollIntoView({behavior:'instant'});query.focus({preventScroll:true});});
get('atlas-context-close').addEventListener('click',()=>{showContext();query.focus({preventScroll:true});});
get('atlas-prev').addEventListener('click',()=>{if(page>0){page--;list();}});
get('atlas-next').addEventListener('click',()=>{page++;list();});
get('atlas-share').addEventListener('click',()=>{
  previousFocus=document.activeElement;
  get('atlas-share-url').value=sharedURL(location.href,state);
  get('atlas-share-status').textContent='';
  shareDialog.showModal();
  get('atlas-share-url').select();
});
get('atlas-copy').addEventListener('click',async()=>{
  try {
    await navigator.clipboard.writeText(get('atlas-share-url').value);
    get('atlas-share-status').textContent='Enlace copiado.';
  } catch {
    get('atlas-share-url').select();
    get('atlas-share-status').textContent='Selecciona el enlace para copiarlo.';
  }
});
shareDialog.addEventListener('close',()=>previousFocus?.focus());

async function loadMap(){
  const button=get('atlas-load-map');
  button.disabled=true;
  try{
    if(!window.L){
      const style=document.createElement('link');
      style.rel='stylesheet';style.href='./vendor/leaflet/leaflet.css';
      document.head.append(style);
      await new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        script.src='./vendor/leaflet/leaflet.js';
        script.onload=resolve;
        script.onerror=()=>{script.remove();style.remove();reject(new Error());};
        document.head.append(script);
      });
    }
    viewer.removeAttribute('data-lite');
    mapElement.hidden=false;
    get('atlas-full').hidden=false;
    button.hidden=true;
    makeMap();
    fitDistrict();
    update({reset:false});
    if(light)mapElement.focus({preventScroll:true});
  }catch{
    status.textContent='No se pudo abrir el mapa. La lista sigue disponible.';
    viewer.setAttribute('data-lite','');
    mapElement.hidden=true;
    get('atlas-full').hidden=true;
    button.hidden=false;
  }finally{button.disabled=false;}
}

mountControls();
syncControls();
renderSources();
if(light){
  viewer.setAttribute('data-lite','');
  mapElement.hidden=true;
  get('atlas-full').hidden=true;
  get('atlas-load-map').hidden=window.AlertaChiraMode?.local===true;
  get('atlas-load-map').addEventListener('click',()=>void loadMap());
  addEventListener('online',()=>{if(!map&&!window.AlertaChiraMode?.local)get('atlas-load-map').hidden=false;});
}else void loadMap();
for(const key of new Set([...defaults.filter(key=>key!=='agua'),...state.visible]))void load(key);
source.map().then(data=>{baseMap=data;fitDistrict();}).catch(()=>{status.textContent='No se pudo cargar el límite provincial.';});
new MutationObserver(()=>update({reset:false})).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
update();
