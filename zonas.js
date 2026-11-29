(() => {
  'use strict';
  const data = window.ALERTA_CHIRA_ZONAS_DATOS;
  const cloud = window.AlertaChiraCloud;
  const byId = id => document.getElementById(id);
  const labels = {dengue:'Dengue',leptospirosis:'Leptospirosis'};
  const reasons = {
    dengue:[['recipientes','Recipientes con agua'],['agua_estancada','Agua estancada'],['otro_indicio','Otro indicio ambiental']],
    leptospirosis:[['aniego','Agua de inundación o desagüe'],['roedores','Presencia de roedores'],['otro_indicio','Otro indicio ambiental']]
  };
  const palette = {
    dengue:{color:'#98520b',fillColor:'#d39421',fillOpacity:.24},
    leptospirosis:{color:'#59428e',fillColor:'#7654b1',fillOpacity:.24,dashArray:'6 4'}
  };
  const statuses = {pendiente:'Pendiente',aprobada:'Aprobada',rechazada:'No aprobada',retirada:'Retirada'};
  const band = new Map();
  for (const [row,first,last,code] of data.filas) {
    if (!band.has(row)) band.set(row,[]);
    band.get(row).push({first,last,code});
  }

  let map, updateExternalMap, draftLayer, publicLayer, searchMarker;
  let selecting=false, submitting=false, selected=null, requestId=null;
  let publicRows=[], catalogPromise=null, searchVersion=0, refreshing=false;

  const district = code => data.nombres[code] || 'Sullana';
  const bounds = (row,column) => [[row/100,column/100],[(row+1)/100,(column+1)/100]];
  const publicDate = iso => new Date(`${iso}T12:00:00-05:00`).toLocaleDateString('es-PE',{
    day:'numeric',month:'short',year:'numeric',timeZone:'America/Lima'
  });
  const normalized = value => value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/^av\b/,'avenida').replace(/^jr\b/,'jiron');
  const addressTerms = new Set(['avenida','calle','jiron','barrio','de','del','la','el','los','las']);

  function findCell(lat,lng){
    const row=Math.floor(lat*100), column=Math.floor(lng*100);
    const area=band.get(row)?.find(segment=>column>=segment.first && column<=segment.last);
    return area ? {row,column,code:area.code} : null;
  }

  function setSelectionMode(enabled){
    selecting=enabled;
    byId('zone-pick').setAttribute('aria-pressed',String(enabled));
    byId('zone-pick').textContent=enabled ? 'Terminar selección' : 'Seleccionar zona';
    byId('zone-center').hidden=!enabled;
    map.getContainer().classList.toggle('is-selecting-zone',enabled);
    byId('zone-selection-status').textContent=enabled ? 'Toca el mapa o usa su centro para elegir una zona.' : '';
  }

  function clearDraft(){
    if (draftLayer) draftLayer.remove();
    draftLayer=null;
    selected=null;
    requestId=null;
    byId('zone-proposal').reset();
    fillReasons();
    byId('zone-proposal').hidden=true;
  }

  function selectCell({lat,lng}){
    const cell=findCell(lat,lng);
    if (!cell) {
      byId('zone-selection-status').textContent='Elige una zona dentro de los límites de referencia de Sullana.';
      return false;
    }
    if (draftLayer) draftLayer.remove();
    draftLayer=L.rectangle(bounds(cell.row,cell.column),{
      color:'#12695b',fillColor:'#5ac6a7',fillOpacity:.33,weight:3,interactive:false,
      className:'zone-draft-outline'
    }).addTo(map);
    selected=cell;
    requestId=null;
    byId('zone-proposal').hidden=false;
    byId('zone-draft-area').textContent=`${district(cell.code)} · Cuadrícula de aproximadamente 1 km. Puedes cambiar la zona tocando otro punto.`;
    byId('zone-selection-status').textContent=`Zona seleccionada en ${district(cell.code)}. Añade el riesgo y el indicio debajo del mapa.`;
    updateSubmitState();
    return true;
  }

  function handleMapClick(latlng){
    if (!selecting) return false;
    if (!submitting) selectCell(latlng);
    return true;
  }

  function fillReasons(){
    const category=byId('zone-category').value;
    const choices=reasons[category] || [];
    byId('zone-reason').replaceChildren(new Option('Elige un indicio',''),
      ...choices.map(([code,label])=>new Option(label,code)));
    requestId=null;
  }

  function updateSubmitState(){
    byId('zone-submit').disabled=submitting || !cloud?.zoneSubmissionsEnabled || !navigator.onLine;
    const note=byId('zone-submit-status');
    if (!selected) return;
    if (!cloud?.zoneSubmissionsEnabled) note.textContent='La selección está disponible. El envío requiere activar el servicio de revisión y su CAPTCHA.';
    else if (!navigator.onLine) note.textContent='Conéctate a internet para enviar esta selección.';
    else if (!submitting) note.textContent='';
  }

  function centerMap(lat,lng,name){
    if (searchMarker) searchMarker.remove();
    searchMarker=L.circleMarker([lat,lng],{
      radius:7,weight:2,color:'#1c463f',fillColor:'#fff',fillOpacity:1,interactive:false
    }).addTo(map);
    map.setView([lat,lng],Math.max(map.getZoom(),15),{animate:false});
    updateExternalMap([lat,lng]);
    byId('map-search-status').textContent=`Mapa centrado en ${name}.`;
    map.getContainer().scrollIntoView({block:'nearest',behavior:'instant'});
  }

  function places(){
    if (!catalogPromise) {
      catalogPromise=fetch('./assets/zonas/lugares-sullana.json').then(response=>{
        if (!response.ok) throw new Error('Catálogo no disponible');
        return response.json();
      }).then(items=>items.map(([title,lat,lng,code,kind])=>({
        title,lat,lng,code,kind,name:normalized(title),full:normalized(`${title} ${district(code)}`)
      }))).catch(error=>{catalogPromise=null;throw error;});
    }
    return catalogPromise;
  }

  function resultButton(label,detail,activate){
    const item=document.createElement('li');
    const button=document.createElement('button');
    const title=document.createElement('strong');
    const meta=document.createElement('small');
    button.type='button';
    title.textContent=label;
    meta.textContent=detail;
    button.append(title,meta);
    button.addEventListener('click',activate);
    item.append(button);
    return item;
  }

  async function search(event){
    event.preventDefault();
    const input=byId('map-search-input').value.trim();
    const version=++searchVersion;
    const results=byId('map-search-results');
    const status=byId('map-search-status');
    results.hidden=true;
    results.replaceChildren();
    if (!input) return;
    const coords=/^(-?\d+(?:\.\d+)?)[,;\s]+(-?\d+(?:\.\d+)?)$/.exec(input);
    if (coords) {
      const lat=Number(coords[1]), lng=Number(coords[2]);
      const cell=findCell(lat,lng);
      if (cell) centerMap(lat,lng,`las coordenadas de ${district(cell.code)}`);
      else if (Math.abs(lat)<=90 && Math.abs(lng)<=180) {
        updateExternalMap([lat,lng]);
        status.textContent='Esas coordenadas quedan fuera de Sullana. Puedes abrirlas en Google Maps.';
      } else status.textContent='Revisa el formato de las coordenadas. Ejemplo: -4.903, -80.685.';
      return;
    }
    const query=normalized(input);
    if (!query) {
      status.textContent='Escribe un nombre de lugar o unas coordenadas.';
      return;
    }
    const googleLink=byId('google-map-link');
    googleLink.href=`https://www.google.com/maps/search/?${new URLSearchParams({api:'1',query:`${input}, provincia de Sullana, Piura, Perú`})}`;
    const words=query.split(' ');
    const terms=words.filter(word=>!addressTerms.has(word));
    status.textContent='Buscando en el catálogo de Sullana…';
    try {
      const index=await places();
      if (version!==searchVersion) return;
      const matches=index.filter(entry=>(terms.length?terms:words).every(term=>entry.full.includes(term)));
      const score=entry=>(entry.name===query?30:entry.name.startsWith(query)?20:entry.name.includes(query)?10:0) +
        (entry.kind==='localidad'?2:0);
      matches.sort((a,b)=>score(b)-score(a)||a.title.localeCompare(b.title,'es'));
      const displayed=[];
      for (const candidate of matches) {
        if (!displayed.some(row=>row.code===candidate.code && row.name===candidate.name &&
             Math.abs(row.lat-candidate.lat)<.003 && Math.abs(row.lng-candidate.lng)<.003)) displayed.push(candidate);
        if (displayed.length===8) break;
      }
      for (const entry of displayed) results.append(resultButton(entry.title,`${district(entry.code)} · ${entry.kind}`,
        ()=>centerMap(entry.lat,entry.lng,entry.title)));
      results.hidden=!displayed.length;
      status.textContent=displayed.length ? 'Selecciona un resultado para centrar el mapa.' :
        'Sin coincidencias en el catálogo local. Prueba otra referencia, unas coordenadas o abre la búsqueda en Google Maps.';
    } catch {
      if (version===searchVersion) status.textContent='El catálogo local no está disponible. Puedes ingresar coordenadas o abrir Google Maps.';
    }
  }

  function filterPublicRows(){
    return publicRows.filter(row=>byId(`zones-show-${row.categoria}`)?.checked);
  }

  function renderPublic(){
    publicLayer.clearLayers();
    const rows=filterPublicRows();
    const list=byId('zones-public-list');
    list.replaceChildren();
    for (const entry of rows) {
      const title=`${labels[entry.categoria]} · ${district(entry.ubigeo)}`;
      const tip=document.createElement('span');
      tip.textContent=`Posible riesgo ambiental de ${labels[entry.categoria].toLowerCase()} · ${district(entry.ubigeo)}`;
      const region=bounds(entry.fila,entry.columna);
      L.rectangle(region,{...palette[entry.categoria],weight:2,className:`zone-approved zone-${entry.categoria}`})
        .bindTooltip(tip,{sticky:true}).addTo(publicLayer);
      list.append(resultButton(title,`Revisada el ${publicDate(entry.fecha)}`,()=>{
        map.fitBounds(region,{maxZoom:15,animate:false});
        map.getContainer().scrollIntoView({block:'nearest',behavior:'instant'});
      }));
    }
    byId('zones-public-status').textContent=rows.length ? `${rows.length} ${rows.length===1?'zona visible':'zonas visibles'}.` :
      publicRows.length ? 'No hay zonas visibles con los filtros elegidos.' : 'Aún no hay zonas aprobadas en el mapa.';
  }

  async function refreshMy(){
    if (!cloud?.zonesConfigured || !navigator.onLine) return;
    const rows=await cloud.myZones();
    const list=byId('zones-my-list');
    list.replaceChildren();
    for (const row of rows) {
      const item=document.createElement('li');
      item.textContent=`${labels[row.categoria]} · ${district(row.ubigeo)} · ${statuses[row.estado]} · ${publicDate(row.fecha)}`;
      list.append(item);
    }
    byId('zones-my').hidden=!rows.length;
  }

  async function refresh(){
    if (!map || refreshing) return;
    if (!cloud?.zonesConfigured) {
      byId('zones-public-status').textContent='La publicación de zonas está pendiente de activar.';
      return;
    }
    const button=byId('zones-refresh');
    button.hidden=false;
    button.disabled=true;
    refreshing=true;
    try {
      publicRows=await cloud.publicZones();
      renderPublic();
    } catch (error) {
      byId('zones-public-status').textContent=`No se pudieron actualizar las zonas. ${error.message}`;
    } finally {
      refreshing=false;
      button.disabled=false;
    }
    await refreshMy().catch(()=>{});
  }

  async function send(event){
    event.preventDefault();
    if (!selected || submitting || !cloud?.zoneSubmissionsEnabled) return;
    const category=byId('zone-category').value;
    const reason=byId('zone-reason').value;
    if (!reasons[category]?.some(([code])=>code===reason)) return;
    requestId??=crypto.randomUUID();
    submitting=true;
    const status=byId('zone-submit-status');
    const controls=['zone-category','zone-reason','zone-clear','zone-center','zone-pick'].map(byId);
    for (const control of controls) control.disabled=true;
    updateSubmitState();
    status.textContent='Verificando y enviando la propuesta…';
    try {
      await cloud.sendZone({p_solicitud:requestId,p_fila:selected.row,p_columna:selected.column,
        p_categoria:category,p_motivo:reason});
      clearDraft();
      setSelectionMode(false);
      status.textContent='Zona enviada. Queda pendiente de revisión antes de aparecer en el mapa.';
      await refreshMy().catch(()=>{});
    } catch (error) {
      status.textContent=`No se pudo enviar la zona. ${error.message}`;
    } finally {
      submitting=false;
      for (const control of controls) control.disabled=false;
      byId('zone-submit').disabled=!cloud?.zoneSubmissionsEnabled || !navigator.onLine;
    }
  }

  function mount(instance, externalMapLink){
    if (map) return;
    map=instance;
    updateExternalMap=externalMapLink;
    publicLayer=L.layerGroup().addTo(map);
    byId('map-search-form').addEventListener('submit',search);
    byId('zone-pick').addEventListener('click',()=>setSelectionMode(!selecting));
    byId('zone-center').addEventListener('click',()=>selectCell(map.getCenter()));
    byId('zone-clear').addEventListener('click',()=>{
      clearDraft();
      setSelectionMode(false);
      byId('zone-submit-status').textContent='';
      byId('zone-pick').focus();
    });
    byId('zone-category').addEventListener('change',fillReasons);
    byId('zone-reason').addEventListener('change',()=>{requestId=null;});
    byId('zone-proposal').addEventListener('submit',send);
    byId('zones-refresh').addEventListener('click',refresh);
    for (const category of Object.keys(labels)) {
      byId(`zones-show-${category}`).addEventListener('change',()=>{
        if (publicRows.length) renderPublic();
      });
    }
    window.addEventListener('online',()=>{updateSubmitState();void refresh();});
    window.addEventListener('offline',updateSubmitState);
  }

  function focusFromLink(){
    if (!map) return;
    const zone=new URLSearchParams(location.hash.split('?')[1]).get('zona');
    if (!zone) return;
    const coordinates=/^(-?\d+),(-?\d+)$/.exec(zone);
    if (!coordinates) return;
    const row=Number(coordinates[1]),column=Number(coordinates[2]);
    const lat=(row+.5)/100,lng=(column+.5)/100;
    const cell=findCell(lat,lng);
    if (!cell) return;
    setSelectionMode(true);
    selectCell({lat,lng});
    centerMap(lat,lng,`la zona de ${district(cell.code)}`);
  }

  function reset(){
    if (!map) return;
    clearDraft();
    setSelectionMode(false);
    searchVersion++;
    searchMarker?.remove();
    searchMarker=null;
    byId('map-search-form').reset();
    const results=byId('map-search-results');
    results.replaceChildren();
    results.hidden=true;
    byId('map-search-status').textContent='';
    byId('zones-my-list').replaceChildren();
    byId('zones-my').hidden=true;
    byId('zone-submit-status').textContent='';
    void refresh();
  }

  window.AlertaChiraZones=Object.freeze({mount,handleMapClick,refresh,focusFromLink,reset,isSubmitting:()=>submitting});
})();
