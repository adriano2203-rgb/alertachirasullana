import {districtNames} from './inteligencia-modelo.mjs';
import {addOptions,dateLabel,element,lima} from './inteligencia-ui.mjs';
import {categories,statuses} from './reporte-api.mjs';
import {assignable,csv,incidentOptions,organizations,recordOptions,recordStates,resources,roles} from './connect-modelo.mjs';
import {action,field,grid,navIcons,pill,territoryFields} from './connect-ui.mjs';

const by=id=>document.getElementById(id);
const config=window.ALERTA_CHIRA_SUPABASE||{};
const districtName=code=>districtNames.get(String(code))||'—';
const publicOverview=[...by('connect-overview-content').childNodes];
const scope=by('connect-scope');
const org=by('connect-org');
const district=by('connect-district');
const state=by('connect-incident-state');
const nav=[...by('connect-nav').querySelectorAll('a')];
const login=by('connect-login');
const authStatus=by('connect-access-status');
const globalStatus=by('connect-global-status');
const editor=by('connect-editor');
const editorForm=by('connect-editor-form');
const save=by('connect-editor-save');
const editorStatus=by('connect-editor-status');
const allDistricts=[...districtNames.keys()].map(Number);
let client,factor,accounts=[],selected,data,scopeVersion=0,epoch=0,manager=false,editing,opener;
let mapPaths;
const mapCanvas=by('connect-map-canvas');
const has=(key,value)=>Object.hasOwn(key,value);
const errorMessage=error=>({
  '42501':'Tu sesión, rol o distrito no tiene acceso a esta operación.',
  '22023':'Revisa los campos y el estado del registro.',
  '40001':'El registro cambió. Actualiza tu espacio y vuelve a intentarlo.',
  '23505':'El registro ya existe.',
  'PGRST202':'Chira Connect todavía no está configurado en el servidor.',
  conflict:'La incidencia cambió. Actualiza tu espacio y vuelve a intentarlo.',
  confirmation_required:'Confirma el folio de la intervención.',
})[error?.code]||'No fue posible completar la solicitud. Vuelve a intentarlo.';

async function rpc(name,params={}){
  if(!navigator.onLine||window.AlertaChiraMode?.local)throw Error('Conexión requerida.');
  const {data:result,error}=await client.rpc('chira_connect_'+name,params).abortSignal(AbortSignal.timeout(12000));
  if(error)throw error;
  if(result?.error)throw Object.assign(new Error('Respuesta institucional'),{code:result.error});
  return result;
}
function result(response){
  if(response.error)throw response.error;
  return response.data;
}
function renderNavigation(moveFocus=false){
  const available=new Set(['panorama','acceso']);
  if(data?.reportsEnabled)available.add('operaciones');
  if(data?.kinds.length)available.add('agenda');
  if(data?.reportsEnabled||data?.role==='investigador')available.add('indicadores');
  if(manager||data?.manageDistricts.length)available.add('equipo');
  const requested=location.hash.slice(1);
  const view=available.has(requested)?requested:'panorama';
  for(const link of nav){
    const key=link.hash.slice(1);
    link.hidden=!available.has(key);
    if(key===view)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
    by('connect-'+key).hidden=key!==view;
  }
  if(moveFocus){
    const heading=by('connect-'+view).querySelector('h2');
    heading.tabIndex=-1;
    heading.focus();
  }
}
let interactiveMap,interactiveLayer,fitInteractive,geometry,displayedDistrict;
async function togglePublicMap(){
  const button=by('connect-map-open'),panel=by('connect-interactive');
  const opening=panel.hidden;
  panel.hidden=!opening;
  mapCanvas.hidden=opening;
  button.setAttribute('aria-expanded',String(opening));
  button.textContent=opening?'Cerrar mapa interactivo':'Explorar mapa interactivo';
  if(!opening){
    interactiveMap?.remove();interactiveMap=null;interactiveLayer=null;
    return;
  }
  button.disabled=true;
  try{
    const {loadLeaflet,mapBase,fitTerritory,territoryData}=await import('./cartografia.mjs');
    if(!interactiveMap){
      const [L,territory]=await Promise.all([loadLeaflet(),territoryData()]);
      geometry=territory.districts;
      interactiveMap=L.map(by('connect-leaflet'),{minZoom:2,maxZoom:19,zoomAnimation:false});
      fitInteractive=code=>fitTerritory(interactiveMap,geometry,code);
      fitInteractive('');
      interactiveLayer=L.geoJSON(geometry.map(item=>({type:'Feature',properties:{code:item.code},
        geometry:{type:'Polygon',coordinates:item.rings}})),{
        onEachFeature:(feature,layer)=>layer.on('click',()=>{
          if(selected)return;
          by('connect-map-district').value=feature.properties.code;
          drawMap();
        })
      }).addTo(interactiveMap);
      mapBase(interactiveMap,L,message=>{by('connect-base-status').textContent=message;});
      const observer=new ResizeObserver(()=>interactiveMap?.invalidateSize({pan:false}));
      observer.observe(by('connect-leaflet'));
      interactiveMap.once('unload',()=>observer.disconnect());
    }
    displayedDistrict=undefined;
    drawMap();
  }catch{by('connect-base-status').textContent='No se pudo cargar la cartografía. Cierra y vuelve a abrir el mapa para reintentar.';}
  finally{button.disabled=false;}
}
by('connect-map-open').addEventListener('click',togglePublicMap);

function drawMap(){
  if(!mapPaths)return;
  const activeDistricts=new Set((data?.districts||[]).map(String));
  const filter=selected?district.value:by('connect-map-district').value;
  by('connect-map-public').hidden=Boolean(selected);
  if(interactiveLayer&&!by('connect-interactive').hidden){
    interactiveLayer.setStyle(({properties})=>({color:'#397857',weight:properties.code===filter?3:1,
      fillOpacity:properties.code===filter ? .48 : .16}));
    if(displayedDistrict!==filter){fitInteractive(filter);displayedDistrict=filter;}
  }
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 440 270');
  svg.setAttribute('aria-hidden','true');
  for(const [code,points] of mapPaths){
    const area=document.createElementNS(svg.namespaceURI,'path');
    area.setAttribute('d',points);
    area.setAttribute('fill-rule','evenodd');
    area.dataset.highlight=filter===code?'current':activeDistricts.has(code)?'included':'';
    svg.append(area);
  }
  mapCanvas.replaceChildren(svg);
  const caption=filter?districtName(filter):activeDistricts.size?
    activeDistricts.size+(activeDistricts.size===1?' distrito autorizado':' distritos autorizados'):'8 distritos · Piura';
  by('connect-map-caption').textContent=caption;
  by('connect-atlas').href=filter?'./atlas.html?distrito='+filter:'./atlas.html';
}
async function loadMap(){
  try{
    const {territoryData,mapPaths:toPaths,mapSource}=await import('./cartografia.mjs');
    const {districts:geometry}=await territoryData();
    mapPaths=toPaths(geometry,440,270);
    by('connect-map-source').href=mapSource.url;
    by('connect-map-source').textContent='Límites del INEI';
    drawMap();
  }catch{mapCanvas.textContent='Cartografía temporalmente no disponible.';}
}

function renderOverview(){
  const target=by('connect-overview-content');
  by('connect-public').hidden=Boolean(selected||manager);
  by('connect-overview-title').textContent=selected?.name||(manager?'Administración general':'Espacio institucional');
  if(!selected&&!manager){target.replaceChildren(...publicOverview);return;}
  if(!selected){
    target.replaceChildren(element('p','Crea una organización para asignar el alcance territorial y las cuentas.'),
      action('Gestionar organizaciones',()=>{location.hash='equipo';},true));
    return;
  }
  const note=element('div',undefined,{className:'connect-access-note'});
  note.append(element('strong',roles[data?.role]||(manager?roles.administrador_general:'Acceso institucional')),
    element('p',data?.districts.length?data.districts.map(districtName).join(' · '):
      'Gestión de organización y equipo. Los recursos operativos requieren una membresía propia.'));
  const next=data?.reportsEnabled?['Abrir incidencias','operaciones']:data?.kinds.length?['Abrir agenda','agenda']:
    data?.role==='investigador'?['Consultar indicadores','indicadores']:['Abrir equipo','equipo'];
  target.replaceChildren(element('p',organizations[selected.kind]||''),note,
    element('a',next[0],{href:'#'+next[1],className:'connect-primary'}));
  if(selected.kind==='educacion')target.append(element('a','Evidencias escolares',{href:'./colegios.html',className:'connect-return'}));
}
function detailText(summary){
  const item=element('details');
  item.append(element('summary','Ver descripción'),element('p',summary));
  return item;
}
function renderIncidents(){
  const items=(data?.incidents||[]).filter(item=>!state.value||item.status===state.value);
  grid(by('connect-incidents'),'Últimas 40 incidencias autorizadas',['Incidencia','Distrito','Estado','Acción'],items.map(item=>{
    const title=element('div',categories[item.category]||'Incidencia');
    title.append(element('small',lima.format(new Date(item.updated_at))));
    const controls=element('div',undefined,{className:'connect-actions'});
    const choices=incidentOptions(item.status,item.assigned,data.role==='moderador');
    if(choices.length)controls.append(action('Actualizar',event=>editIncident(item,choices,event.currentTarget)));
    if(item.evidence)controls.append(action('Ver evidencia',event=>showEvidence(item,event.currentTarget)));
    if(data.kinds.includes('intervencion')&&item.assigned)
      controls.append(action('Coordinar',event=>editRecord(null,event.currentTarget,item)));
    return [title,districtName(item.district),pill(statuses[item.status]||item.status,item.status),controls];
  }),'Sin incidencias autorizadas para este filtro.');
}
function renderRecords(){
  grid(by('connect-records'),'Últimos 50 registros habilitados',['Registro','Distrito','Fecha','Estado','Acción'],(data?.records||[]).map(item=>{
    const info=element('div',item.title);
    info.append(element('small',resources[item.kind]||''),detailText(item.summary));
    const edit=recordOptions[item.state]?.length?action('Editar',event=>editRecord(item,event.currentTarget)):'—';
    return [info,districtName(item.district),dateLabel(item.date),pill(recordStates[item.state]||item.state,item.state),edit];
  }));
}
function indicatorRows(){
  return (data?.indicators||[]).map(item=>[districtName(item.district),item.period?item.period.slice(0,7):'Actual',
    (item.period?categories[item.state]:statuses[item.state])||item.state,String(item.total)]);
}
function renderIndicators(){
  const rows=indicatorRows();
  const research=data?.role==='investigador';
  by('connect-indicators-subtitle').textContent=research?'Cortes mensuales sellados de Chira Report. Cada grupo publicado contiene al menos cinco incidencias.':
    'Incidencias asignadas a la organización, agrupadas por distrito y estado.';
  by('connect-export').hidden=!rows.length;
  grid(by('connect-indicators'),research?'Cortes agregados disponibles':'Resumen operativo',['Distrito','Periodo','Categoría o estado','Total'],rows,'Sin indicadores disponibles en este alcance.');
}
function renderTeam(){
  const available=Boolean(selected&&(manager||data?.manageDistricts.length));
  by('connect-org-new').hidden=!manager;
  by('connect-org-edit').hidden=!manager||!selected;
  by('connect-member-new').hidden=!available;
  grid(by('connect-team'),'Hasta 100 miembros visibles',['Cuenta','Rol','Distritos','Acceso','Acción'],(data?.team||[]).map(person=>{
    const edit=assignable(selected.kind,manager).includes(person.role)?action('Editar',event=>editMember(person,event.currentTarget)):'—';
    return [person.email,roles[person.role]||person.role,person.districts.map(districtName).join(', '),
      pill(person.active?'Activo':'Revocado',person.active?'activo':'archivado'),edit];
  }),selected?'Sin cuentas vinculadas dentro de tu alcance.':'Selecciona o crea una organización.');
  const changes={registro_creado:'Registro creado',registro_actualizado:'Registro actualizado',membresia_actualizada:'Membresía actualizada',
    membresia_revocada:'Membresía revocada',organizacion_actualizada:'Organización actualizada'};
  grid(by('connect-audit'),'Últimos 40 cambios visibles',['Acción','Distrito','Fecha'],(data?.audit||[]).map(item=>
    [changes[item.action]||statuses[item.action.replace('incidencia_','')]||'Incidencia actualizada',districtName(item.district)||'—',
      lima.format(new Date(item.at))]),'Sin actividad registrada en este alcance.');
}
function redraw(){
  renderOverview();
  renderIncidents();
  renderRecords();
  renderIndicators();
  renderTeam();
  renderNavigation();
  drawMap();
}
async function workspace(preserve=false){
  const request=++scopeVersion;
  selected=accounts.find(item=>item.id===org.value);
  const choice=preserve?district.value:'';
  if(!preserve)district.value='';
  data=null;
  redraw();
  if(!selected){globalStatus.textContent='';return;}
  globalStatus.textContent='Consultando espacio institucional…';
  try{
    const loaded=await rpc('workspace',{p_org:selected.id,p_district:choice?Number(choice):null});
    if(request!==scopeVersion)return;
    data=loaded;
    addOptions(district,[['','Distritos autorizados'],...data.districts.map(code=>[code,districtName(code)])]);
    district.value=choice;
    district.disabled=!data.districts.length;
    by('connect-role').textContent=roles[data.role]||(manager?roles.administrador_general:'');
    globalStatus.textContent='';
    redraw();
  }catch(error){if(request===scopeVersion){globalStatus.textContent=errorMessage(error);district.disabled=true;}}
}
async function openWorkspace(context,focus=true){
  const generation=epoch;
  accounts=context.organizations||[];
  manager=context.general===true;
  login.hidden=true;
  by('connect-mfa').hidden=true;
  authStatus.textContent='Sesión institucional verificada.';
  scope.hidden=!accounts.length;
  const previous=org.value;
  addOptions(org,accounts.map(item=>[item.id,item.name+(item.active?'':' · Inactiva')]));
  if(accounts.some(item=>item.id===previous))org.value=previous;
  await workspace();
  if(focus&&generation===epoch)location.hash=manager&&!accounts.length?'equipo':'panorama';
}

function openEditor(title,fields,submit,trigger,{readOnly=false}={}){
  opener=trigger;
  editing=submit;
  by('connect-editor-title').textContent=title;
  by('connect-editor-fields').replaceChildren(...fields);
  editorStatus.textContent='';
  save.hidden=readOnly;
  editor.showModal();
}
function editRecord(item,trigger,incident){
  const linked=item?.incident_id||incident?.id||null;
  const orgId=selected.id;
  const chosen=item?.district||incident?.district||district.value||data.districts[0];
  const fields=[
    field('Tipo de registro','kind',{choices:(item?[item.kind]:incident?['intervencion']:data.kinds).map(key=>[key,resources[key]]),value:item?.kind|| (incident?'intervencion':data.kinds[0]),disabled:Boolean(item||incident)}),
    field('Distrito','district',{choices:data.districts.map(code=>[code,districtName(code)]),value:chosen,disabled:Boolean(item||incident)}),
    field('Título','title',{value:item?.title,minLength:3,maxLength:120}),
    element('p','Describe el trabajo realizado o previsto. Evita datos de pacientes y domicilios particulares.',{className:'connect-status'}),
    field('Resumen institucional','summary',{type:'textarea',value:item?.summary,maxLength:1000}),
    field('Fecha','date',{type:'date',value:item?.date||new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Lima'}).format(Date.now())}),
    field('Estado','state',{choices:recordOptions[item?.state||'new'].map(key=>[key,recordStates[key]]),value:item?.state||'borrador'}),
  ];
  openEditor(item?'Editar registro':incident?'Coordinar intervención':'Nuevo registro',fields,async form=>{
    await rpc('record',{p_org:orgId,p_id:item?.id||null,p_revision:item?.revision||null,
      p_kind:item?.kind||(incident?'intervencion':form.get('kind')),p_district:Number(item?.district||incident?.district||form.get('district')),
      p_title:form.get('title'),p_summary:form.get('summary'),p_date:form.get('date'),p_state:form.get('state'),p_incident:linked});
  },trigger);
}
function editIncident(item,choices,trigger){
  const verified=data.role!=='moderador';
  const orgId=selected.id;
  const fields=[field('Nuevo estado','state',{choices:choices.map(key=>[key,statuses[key]]),value:choices[0]}),
    field(verified?'Folio o acta institucional':'Referencia o motivo','reference',{maxLength:120,minLength:verified?8:0,required:verified})];
  if(verified){
    const url=field('Enlace oficial al acta, si está publicada','url',{type:'url',maxLength:500,required:false});
    const confirm=element('label',undefined,{className:'connect-check'});
    confirm.append(element('input',undefined,{type:'checkbox',name:'proof',required:true}),'Confirmo que el folio corresponde a esta intervención.');
    const select=fields[0].querySelector('select');
    const update=()=>{url.hidden=select.value!=='solucionado';url.querySelector('input').disabled=url.hidden;};
    select.addEventListener('change',update);
    update();
    fields.push(url,confirm);
  }
  openEditor('Actualizar incidencia',fields,async form=>{
    await rpc('transition',{p_org:orgId,p_incident:item.id,p_expected:item.status,p_next:form.get('state'),
      p_reference:form.get('reference')||null,p_attested:form.has('proof'),p_url:form.get('url')||null});
  },trigger);
}
function showEvidence(item,trigger){
  const evidence=item.evidence;
  const fields=[element('p','Folio o acta · '+evidence.reference),element('p','Registrada el '+lima.format(new Date(evidence.at)))];
  if(evidence.official_url&&/^https:\/\/([a-z0-9-]+\.)*gob\.pe(?:\/|$)/.test(evidence.official_url))
    fields.push(element('a','Consultar acta publicada',{href:evidence.official_url}));
  openEditor('Evidencia de resolución',fields,null,trigger,{readOnly:true});
}
function editMember(person,trigger){
  const rolesInScope=assignable(selected.kind,manager);
  const orgId=selected.id;
  const fields=[field('Correo confirmado en Alerta Chira','email',{type:'email',value:person?.email,disabled:Boolean(person),maxLength:254}),
    field('Rol','role',{choices:rolesInScope.map(key=>[key,roles[key]]),value:person?.role||rolesInScope[0]}),
    territoryFields(data?.manageDistricts||selected.districts,person?.districts||[]),
    field('Acceso','active',{value:person?.active===false?'false':'true',choices:[['true','Activo'],['false','Revocado']]})];
  openEditor(person?'Editar membresía':'Vincular cuenta',fields,async form=>{
    const districts=form.getAll('districts').map(Number);
    if(!districts.length)throw Object.assign(Error(),{code:'22023'});
    await rpc('member',{p_org:orgId,p_email:person?.email||form.get('email'),p_role:form.get('role'),
      p_districts:districts,p_active:form.get('active')==='true'});
  },trigger);
}
function editOrganization(item,trigger){
  const fields=[field('Nombre de la organización','name',{value:item?.name,minLength:3,maxLength:120}),
    field('Tipo de institución','kind',{choices:Object.entries(organizations),value:item?.kind||'municipal',disabled:Boolean(item)})];
  if(!item)fields.push(territoryFields(allDistricts));
  fields.push(field('Acceso','active',{value:item?.active?'true':'false',choices:[['false','Inactiva'],['true','Activa']]}));
  openEditor(item?'Editar organización':'Nueva organización',fields,async form=>{
    const districts=form.getAll('districts').map(Number);
    if(!item&&!districts.length)throw Object.assign(Error(),{code:'22023'});
    await rpc('organization',{p_org:item?.id||null,p_name:form.get('name'),p_kind:form.get('kind'),
      p_districts:districts.length?districts:null,p_active:form.get('active')==='true'});
    return {reloadAccess:true};
  },trigger);
}
editorForm.addEventListener('submit',async event=>{
  event.preventDefault();
  if(!editing||save.disabled)return;
  save.disabled=true;
  const generation=epoch;
  editorStatus.textContent='';
  try{
    const result=await editing(new FormData(editorForm));
    if(generation!==epoch)return;
    editor.close();
    if(result?.reloadAccess){
      const context=await rpc('context');
      if(generation===epoch)await openWorkspace(context,false);
    }else await workspace(true);
    if(generation===epoch){
      globalStatus.textContent='Cambios guardados.';
      globalStatus.focus({preventScroll:true});
    }
  }catch(error){if(generation===epoch)editorStatus.textContent=errorMessage(error);}
  finally{save.disabled=false;}
});
editor.addEventListener('close',()=>{
  editing=null;
  by('connect-editor-fields').replaceChildren();
  if(opener?.isConnected)opener.focus({preventScroll:true});
});
by('connect-editor-cancel').addEventListener('click',()=>editor.close());
by('connect-new-record').addEventListener('click',event=>editRecord(null,event.currentTarget));
by('connect-member-new').addEventListener('click',event=>editMember(null,event.currentTarget));
by('connect-org-new').addEventListener('click',event=>editOrganization(null,event.currentTarget));
by('connect-org-edit').addEventListener('click',event=>editOrganization(selected,event.currentTarget));
by('connect-export').addEventListener('click',()=>{
  const text=csv([['Distrito','Periodo','Categoría o estado','Total'],...indicatorRows()]);
  const url=URL.createObjectURL(new Blob(['\ufeff',text],{type:'text/csv;charset=utf-8'}));
  element('a',undefined,{href:url,download:'chira-connect-indicadores.csv'}).click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});

async function afterSignIn(){
  const generation=epoch;
  const context=await rpc('context');
  if(generation!==epoch)return;
  if(context.access==='staff'){await openWorkspace(context);return;}
  if(context.access!=='mfa'){
    await client.auth.signOut({scope:'local'});
    clearSession(context.access==='disabled'?'El acceso institucional todavía no está habilitado.':
      'Esta cuenta conserva el acceso ciudadano. Solicita una invitación para abrir un espacio institucional.');
    return;
  }
  const {totp,all}=result(await client.auth.mfa.listFactors());
  if(generation!==epoch)return;
  const available=totp.find(item=>item.status==='verified');
  let id=available?.id;
  if(!id){
    const pending=all.find(item=>item.status==='unverified'&&item.friendly_name==='Chira Connect'&&item.factor_type==='totp');
    if(pending)result(await client.auth.mfa.unenroll({factorId:pending.id}));
    const entry=result(await client.auth.mfa.enroll({factorType:'totp',friendlyName:'Chira Connect'}));
    if(generation!==epoch)return;
    id=entry.id;
    by('connect-secret').textContent=entry.totp.secret;
    by('connect-mfa-setup').hidden=false;
  }
  factor=id;
  login.hidden=true;
  by('connect-mfa').hidden=false;
  authStatus.textContent='Introduce el código de tu aplicación de autenticación.';
  by('connect-code').focus();
}
function clearSession(message=''){
  epoch++;
  scopeVersion++;
  factor=null;
  accounts=[];
  manager=false;
  selected=null;
  data=null;
  org.replaceChildren();
  district.replaceChildren();
  by('connect-role').textContent='';
  scope.hidden=true;
  if(editor.open)editor.close();
  by('connect-mfa').hidden=true;
  by('connect-mfa-setup').hidden=true;
  by('connect-secret').textContent='';
  by('connect-code').value='';
  by('connect-logout').hidden=true;
  login.reset();
  login.hidden=config.chiraConnectEnabled!==true||!navigator.onLine||window.AlertaChiraMode?.local;
  authStatus.textContent=message;
  globalStatus.textContent='';
  redraw();
}
login.addEventListener('submit',async event=>{
  event.preventDefault();
  const submit=login.querySelector('button');
  if(submit.disabled||config.chiraConnectEnabled!==true||!navigator.onLine||window.AlertaChiraMode?.local)return;
  submit.disabled=true;
  authStatus.textContent='Comprobando la cuenta…';
  const generation=epoch;
  try{
    if(!client){
      client=await window.AlertaChiraInstitucion.open('connect');
      client.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'&&!by('connect-logout').hidden)
        queueMicrotask(()=>clearSession('Sesión cerrada.'));});
    }
    const captchaToken=await window.AlertaChiraTurnstile.verify(by('connect-captcha'),{
      siteKey:config.turnstileSiteKey,action:'chira_connect_login',focus:true,
    });
    if(generation!==epoch)return;
    result(await client.auth.signInWithPassword({email:by('connect-email').value.trim(),password:by('connect-password').value,
      options:{captchaToken}}));
    if(generation!==epoch){await client.auth.signOut({scope:'local'});return;}
    by('connect-logout').hidden=false;
    await afterSignIn();
  }catch(error){if(generation===epoch)authStatus.textContent=errorMessage(error);}
  finally{by('connect-password').value='';submit.disabled=false;}
});
by('connect-mfa').addEventListener('submit',async event=>{
  event.preventDefault();
  if(!factor||!navigator.onLine||window.AlertaChiraMode?.local)return;
  const button=event.currentTarget.querySelector('button');
  if(button.disabled)return;
  button.disabled=true;
  const generation=epoch;
  try{
    result(await client.auth.mfa.challengeAndVerify({factorId:factor,code:by('connect-code').value}));
    if(generation!==epoch)return;
    by('connect-secret').textContent='';
    by('connect-mfa-setup').hidden=true;
    await afterSignIn();
  }catch(error){if(generation===epoch)authStatus.textContent=errorMessage(error);}
  finally{by('connect-code').value='';button.disabled=false;}
});
addOptions(by('connect-map-district'),[['','Toda la provincia'],...[...districtNames]]);
by('connect-map-district').addEventListener('change',drawMap);
by('connect-logout').addEventListener('click',async()=>{
  clearSession('Sesión cerrada.');
  location.hash='acceso';
  await client?.auth.signOut({scope:'local'}).catch(()=>{});
});
window.addEventListener('pagehide',()=>{
  if(!client)return;
  clearSession();
  void client.auth.signOut({scope:'local'}).catch(()=>{});
});
function connectionState(){
  if(!navigator.onLine||window.AlertaChiraMode?.local){
    clearSession('Las operaciones institucionales requieren conexión y una sesión vigente.');
    void client?.auth.signOut({scope:'local'}).catch(()=>{});
  }else login.hidden=config.chiraConnectEnabled!==true;
}
for(const event of ['online','offline','chira-mode-change'])addEventListener(event,connectionState);
window.addEventListener('hashchange',()=>renderNavigation(true));
org.addEventListener('change',()=>void workspace());
district.addEventListener('change',()=>void workspace(true));
state.addEventListener('change',renderIncidents);
navIcons();
addOptions(state,[['','Todos los estados'],...Object.entries(statuses)]);
authStatus.textContent=config.chiraConnectEnabled===true?
  'Ingresa con la cuenta que tu organización haya vinculado.':'El acceso al piloto institucional aún no está habilitado.';
connectionState();
renderNavigation();
void loadMap();
