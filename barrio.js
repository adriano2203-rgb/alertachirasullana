'use strict';

const data = window.ALERTA_CHIRA_BARRIO;
const byId = id => document.getElementById(id);
const escape = value => String(value ?? '').replace(/[&<>"']/g,
  char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const districtNames = new Map(data.districts);
const categories = {
  salud:'Salud', agua:'Agua segura', albergue:'Albergues', orientacion:'Orientación municipal'
};
const statuses = {programada:'Programada', reprogramada:'Reprogramada', cancelada:'Cancelada'};
const dateLong = new Intl.DateTimeFormat('es-PE', {
  day:'numeric', month:'long', year:'numeric', timeZone:'America/Lima'
});
const peruDate = new Intl.DateTimeFormat('en-CA',{
  year:'numeric',month:'2-digit',day:'2-digit',timeZone:'America/Lima'
});
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const districtSelect = byId('barrio-district');
const typeSelect = byId('service-category');
let selectedDistrict = '';
let showMap = false;
let activeMap = null;
let activeLayers = null;
let serviceRows = [];
let historyRows = [];

function todayInPeru(){
  const parts = Object.fromEntries(peruDate.formatToParts(new Date()).map(part=>[part.type,part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function readableDate(date){
  return dateLong.format(new Date(`${date}T12:00:00-05:00`));
}

function scopeName(district){
  return districtNames.get(district) || 'Provincia de Sullana';
}

function matchesDistrict(item){
  return !selectedDistrict || !item.district || item.district===selectedDistrict;
}

function sourceLink([title,url]){
  return `<a class="source-link" href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(title)}</a>`;
}

function download(name,mediaType,content){
  const url = URL.createObjectURL(new Blob([content],{type:mediaType}));
  const link = document.createElement('a');
  link.href=url;
  link.download=name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}

function printGuide(guide){
  byId('print-sheet').innerHTML = `<header><strong>Alerta Chira · Guías del barrio</strong></header>
    <h1>${escape(guide.topic)}</h1><p>${escape(guide.intro)}</p>
    <ol>${guide.steps.map(step=>`<li>${escape(step)}</li>`).join('')}</ol>
    <p>Fuente: ${escape(guide.source[0])}</p><p class="print-url">${escape(guide.source[1])}</p>`;
  document.body.dataset.printing='true';
  byId('print-sheet').removeAttribute('aria-hidden');
  window.print();
}

function whatsApp(guide){
  const page = new URL(location.href);
  page.hash=`ficha-${guide.id}`;
  const publicLink = page.protocol==='https:' ? `\n\n${page.href}` : '';
  const message = [`Alerta Chira · ${guide.topic}`,...guide.steps].join('\n')+publicLink;
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

function renderGuides(){
  byId('guide-list').innerHTML=data.guides.map(guide=>`<details class="guide" id="guia-${escape(guide.id)}">
    <summary>${escape(guide.title)}</summary>
    <div class="guide-body">
      <p><strong>${escape(guide.intro)}</strong></p>
      <ol>${guide.steps.map(step=>`<li>${escape(step)}</li>`).join('')}</ol>
      ${sourceLink(guide.source)}
      <div class="controls">
        <a class="button" href="#${escape(guide.action[1])}">${escape(guide.action[0])}</a>
        <a class="button secondary" href="#ficha-${escape(guide.id)}">Ver audio y ficha</a>
      </div>
    </div>
  </details>`).join('');

  byId('library-list').innerHTML=data.guides.map(guide=>`<article class="panel resource" id="ficha-${escape(guide.id)}">
    <h3>${escape(guide.topic)}</h3>
    <p class="info-body">${escape(guide.intro)}</p>
    <audio controls preload="none" aria-label="Escuchar: ${escape(guide.topic)}"
      src="./assets/barrio/${escape(guide.id)}.mp3"></audio>
    <div class="controls">
      <button class="button secondary" type="button" data-print="${escape(guide.id)}">Imprimir ficha</button>
      <a class="button secondary" href="./assets/barrio/${escape(guide.id)}.mp3" download>Descargar audio</a>
      <a class="button" data-share="${escape(guide.id)}" href="${whatsApp(guide)}" target="_blank" rel="noopener noreferrer">Compartir por WhatsApp</a>
    </div>
    <p class="note"><a href="#guia-${escape(guide.id)}" data-guide="${escape(guide.id)}">Leer la guía del audio</a></p>
  </article>`).join('');
}

function renderAgenda(){
  const today=todayInPeru();
  const rows=data.events.filter(item=>matchesDistrict(item) && item.date>=today &&
    Object.hasOwn(statuses,item.status)).sort((first,second)=>first.date.localeCompare(second.date));
  byId('event-list').innerHTML=rows.length ? rows.map(event=>`<article class="agenda-event">
    <p class="date"><time datetime="${escape(event.date)}">${readableDate(event.date)}</time> · ${statuses[event.status]}</p>
    <h3>${escape(event.name)}</h3><p class="info-body">${escape(event.organizer)} · ${escape(scopeName(event.district))}
    ${event.place?` · ${escape(event.place)}`:''} ${event.hour?` · ${escape(event.hour)}`:''}</p>
    ${event.note?`<p class="info-body">${escape(event.note)}</p>`:''}${sourceLink(event.source)}
  </article>`).join('') : `<h3>Sin jornadas próximas publicadas aquí</h3>
    <p class="info-body">${escape(scopeName(selectedDistrict))}. Consulta los canales de abajo para confirmar las convocatorias más recientes.</p>`;
}

function downloadReminder(){
  const day=new Date(`${todayInPeru()}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate()+((6-day.getUTCDay()+7)%7 || 7));
  const start=day.toISOString().slice(0,10).replaceAll('-','');
  const timestamp=new Date().toISOString().replace(/[-:]|\.\d{3}/g,'');
  download('alerta-chira-revision-semanal.ics','text/calendar;charset=utf-8',[
    'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Alerta Chira//Prevencion del hogar//ES',
    'BEGIN:VEVENT','UID:revision-semanal-recipientes@alertachira.local',`DTSTAMP:${timestamp}`,
    `DTSTART;VALUE=DATE:${start}`,'RRULE:FREQ=WEEKLY',
    'SUMMARY:Revisar recipientes que acumulan agua','END:VEVENT','END:VCALENDAR',''
  ].join('\r\n'));
}

function listServices(){
  const category=typeSelect.value;
  const today=todayInPeru();
  serviceRows=data.services.filter(item=>matchesDistrict(item) && (!category || item.category===category) &&
    (!item.starts || item.starts<=today) && (!item.until || item.until>=today));
  const hasTemporary=serviceRows.some(item=>item.until);
  byId('service-availability').textContent = hasTemporary
    ? 'Confirma con el organizador antes de acudir. Se muestra la vigencia publicada de cada punto temporal.'
    : 'Directorio de referencia. Esta vista no tiene puntos temporales de agua o albergues con vigencia confirmada.';
  byId('service-list').innerHTML=serviceRows.length?serviceRows.map(item=>`<article class="panel">
    <p class="service-type">${categories[item.category]} · ${escape(scopeName(item.district))}</p>
    <h3>${escape(item.name)}</h3>
    <p class="info-body">${item.address?`<strong>${escape(item.address)}</strong><br>`:''}${escape(item.note)}</p>
    ${item.until?`<p class="note">Vigencia publicada hasta ${readableDate(item.until)}.</p>`:''}
    <div class="links">
      ${item.coordinates?`<button type="button" class="text-button" data-map-point="${escape(item.id)}">Ver en mapa</button>`:''}
      ${item.phone?`<a href="tel:${escape(item.phone)}">Llamar al ${escape(item.phone)}</a>`:''}
      ${sourceLink(item.source)}
    </div>
  </article>`).join('') : '<p class="panel">Aún no hay fichas de esta categoría para el distrito seleccionado.</p>';
  if(showMap)renderMap();
}

function openMap(selectedPoint=null){
  showMap=true;
  byId('services-map-view').hidden=false;
  byId('service-list').hidden=true;
  byId('services-map-button').setAttribute('aria-pressed','true');
  byId('services-list-button').setAttribute('aria-pressed','false');
  renderMap(selectedPoint);
  if(selectedPoint)byId('services-map-button').focus();
}

function openList(){
  showMap=false;
  byId('service-list').hidden=false;
  byId('services-map-view').hidden=true;
  byId('services-list-button').setAttribute('aria-pressed','true');
  byId('services-map-button').setAttribute('aria-pressed','false');
}

function renderMap(selectedPoint){
  const notice = byId('map-notice');
  if(!window.L){
    notice.textContent='El mapa integrado no está disponible. Cambia a Lista para consultar direcciones y canales.';
    return;
  }
  const center=[-4.890568,-80.687832];
  if(!activeMap){
    activeMap=window.L.map('service-map',{
      scrollWheelZoom:false,zoomAnimation:!reducedMotion.matches
    }).setView(center,12);
    const tiles=window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
      attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom:19
    });
    let failed=false;
    tiles.on('loading',()=>{failed=false;});
    tiles.on('tileerror',()=>{
      failed=true;
      notice.textContent='No se cargó parte del mapa base. La lista sigue disponible.';
    });
    tiles.on('load',()=>{if(!failed)notice.textContent='';});
    const updateTiles=()=>{
      if(window.AlertaChiraPrivacy?.allows('map')){
        if(!activeMap.hasLayer(tiles))tiles.addTo(activeMap);
      } else {
        tiles.remove();
        failed=false;
      }
    };
    window.addEventListener('online',()=>{if(failed && activeMap.hasLayer(tiles))tiles.redraw();});
    window.addEventListener('chira-privacy-change',updateTiles);
    updateTiles();
    activeLayers=window.L.featureGroup().addTo(activeMap);
  }
  activeMap.invalidateSize({debounceMoveend:true});
  activeLayers.clearLayers();
  let chosen=null;
  for(const item of serviceRows.filter(row=>row.coordinates)){
    const popup=document.createElement('div');
    const name=document.createElement('strong');
    name.textContent=item.name;
    const note=document.createElement('p');
    note.textContent='Ubicación aproximada · '+scopeName(item.district);
    const source=document.createElement('a');
    source.href=item.coordinatesSource;
    source.textContent='Referencia cartográfica';
    source.target='_blank';
    source.rel='noopener noreferrer';
    popup.append(name,note,source);
    const marker=window.L.marker(item.coordinates,{title:item.name,alt:item.name}).addTo(activeLayers);
    marker.bindPopup(popup);
    if(item.id===selectedPoint)chosen=marker;
  }
  if(chosen){
    activeMap.setView(chosen.getLatLng(),16,{animate:false});
    chosen.openPopup();
  }else if(activeLayers.getLayers().length){
    activeMap.fitBounds(activeLayers.getBounds(),{padding:[25,25],maxZoom:15,animate:false});
  }else{
    activeMap.setView(center,12,{animate:false});
  }
  const count=serviceRows.filter(item=>!item.coordinates).length;
  byId('unmapped-services').textContent=!activeLayers.getLayers().length
    ? 'No hay puntos georreferenciados para este filtro. Usa Lista para ver los canales disponibles.'
    : count ? 'La lista incluye los canales de consulta que no tienen un punto en el mapa.' : 'Ubicaciones aproximadas.';
}

function renderHistory(){
  historyRows=data.history.filter(item=>!selectedDistrict || item.district===selectedDistrict)
    .sort((a,b)=>b.year-a.year || (b.date||'').localeCompare(a.date||''));
  byId('download-history').disabled=!historyRows.length;
  byId('history-list').innerHTML=historyRows.length?historyRows.map(item=>`<article class="panel">
    <div>
      <p class="date">${item.date?`<time datetime="${escape(item.date)}">${readableDate(item.date)}</time>`:escape(item.year)}</p>
      <p class="note">${escape(scopeName(item.district))}<br>${escape(item.type)}</p>
    </div>
    <div>
      <h3>${escape(item.name)}</h3>
      <p class="info-body">${escape(item.result)}</p>
      <p class="note">${escape(item.organizer)}</p>
      ${sourceLink(item.source)}
    </div>
  </article>`).join(''):'<p class="panel">No hay acciones documentadas aquí para este distrito. Selecciona toda la provincia para ver el historial disponible.</p>';
}

function historyCsv(){
  const rows=[['Fecha o año','Ámbito','Actividad','Organizador','Resultado publicado','Fuente'],
    ...historyRows.map(row=>[row.date||row.year,scopeName(row.district),row.name,row.organizer,row.result,row.source[1]])];
  const csvCell=value=>`"${String(value).replace(/^[\s]*[=+@\-\t\r]/,"'$&").replaceAll('"','""')}"`;
  download('alerta-chira-historial.csv','text/csv;charset=utf-8','\uFEFF'+
    rows.map(row=>row.map(csvCell).join(',')).join('\r\n'));
}

function initialDistrict(){
  const requested=new URLSearchParams(location.search).get('distrito');
  if(requested!==null)return districtNames.has(requested)?requested:'';
  try{
    const stored=JSON.parse(localStorage.getItem('alerta-chira-v2:district'));
    return data.districts.find(([,name])=>name===stored)?.[0] || '';
  }catch{return '';}
}

function redraw(){
  renderAgenda();
  listServices();
  renderHistory();
}

function openLinkedGuide(){
  const match=/^#guia-([a-z]+)$/.exec(location.hash);
  const guide=match?byId(`guia-${match[1]}`):null;
  if(guide)guide.open=true;
  requestAnimationFrame(()=>byId(location.hash.slice(1))?.scrollIntoView({behavior:'instant'}));
}

function updateNetwork(){
  byId('barrio-network').hidden=navigator.onLine;
}

for(const [code,name] of data.districts)districtSelect.add(new Option(name,code));
selectedDistrict=initialDistrict();
districtSelect.value=selectedDistrict;
byId('announcement-list').innerHTML=data.announcements.map(item=>
  `<li>${sourceLink([item.name,item.url])}<p class="note">${escape(item.detail)}</p></li>`).join('');
byId('barrio-reviewed').textContent=`Fuentes revisadas el ${readableDate(data.reviewedOn)}`;
renderGuides();
redraw();
updateNetwork();

districtSelect.addEventListener('change',()=>{
  selectedDistrict=districtSelect.value;
  const url=new URL(location.href);
  url.searchParams.set('distrito',selectedDistrict);
  window.history.replaceState(null,'',url);
  for(const button of document.querySelectorAll('[data-share]')){
    const guide=data.guides.find(item=>item.id===button.dataset.share);
    button.href=whatsApp(guide);
  }
  redraw();
});
typeSelect.addEventListener('change',listServices);
byId('services-map-button').addEventListener('click',()=>openMap());
byId('services-list-button').addEventListener('click',openList);
byId('service-list').addEventListener('click',event=>{
  const button=event.target.closest('[data-map-point]');
  if(button)openMap(button.dataset.mapPoint);
});
byId('library-list').addEventListener('click',event=>{
  const button=event.target.closest('[data-print]');
  if(button)printGuide(data.guides.find(guide=>guide.id===button.dataset.print));
  const link=event.target.closest('[data-guide]');
  if(link)byId(`guia-${link.dataset.guide}`).open=true;
});
byId('download-reminder').addEventListener('click',downloadReminder);
byId('download-history').addEventListener('click',historyCsv);
window.addEventListener('afterprint',()=>{
  delete document.body.dataset.printing;
  byId('print-sheet').setAttribute('aria-hidden','true');
});
window.addEventListener('hashchange',openLinkedGuide);
window.addEventListener('online',updateNetwork);
window.addEventListener('offline',updateNetwork);
if(location.hash)openLinkedGuide();
if('serviceWorker' in navigator && location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
