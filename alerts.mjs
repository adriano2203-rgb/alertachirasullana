import {districtNames} from './inteligencia-modelo.mjs';
import {active,categories,preferences,visible} from './alerts-modelo.mjs';
import {account,activate,config,deviceRegistration,feed,markPublic,request,revoke,saveDevice,stored,supportsPush,wasRead} from './alerts-client.mjs';
import {addOptions,element,lima} from './inteligencia-ui.mjs';
import {row} from './alerts-ui.mjs';

const get=id=>document.getElementById(id);
const choices=get('alerts-options');
const state=get('alerts-state');
const district=get('alerts-district');
const category=get('alerts-category');
const pushButton=get('alerts-subscribe');
const revokeButton=get('alerts-revoke');
const list=get('alerts-list');
const markAll=get('alerts-mark-all');
const feedStatus=get('alerts-feed-status');
const watchStatus=get('alerts-watch-status');
let accountInfo;
let current=stored();
let items=[];
let selection=[];
let busy=false,ready=false,stale=false,generation=0;
const options=[['','Toda la provincia'],...[...districtNames].sort((a,b)=>a[1].localeCompare(b[1],'es-PE'))];
for(const control of [district,get('alerts-pref-district')])addOptions(control,options);
addOptions(category,[['','Todas las categorías'],...Object.entries(categories)]);

const descriptions={
  weather:'Pronósticos y avisos de los organismos meteorológicos.',health:'Comunicados publicados por autoridades sanitarias.',
  campaign:'Convocatorias de prevención con fuente y fecha.',environment:'Recomendaciones experimentales de Chira Sentinel.',
  education:'Actividades educativas anunciadas en la agenda.',report:'Actualizaciones de seguimientos vinculados a tu cuenta.',
  reminder:'Una revisión semanal para prevenir criaderos en casa.',
};
for(const [key,title] of Object.entries(categories)){
  const label=element('label',undefined,{className:'alerts-switch'});
  const copy=element('span');
  copy.append(element('strong',title),element('small',descriptions[key]));
  const input=element('input',undefined,{type:'checkbox',value:key,name:'channels'});
  label.append(copy,input);
  choices.append(label);
}

function populate(settings){
  district.value=settings.district;
  get('alerts-pref-district').value=settings.district;
  get('alerts-quiet-from').value=settings.quietFrom;
  get('alerts-quiet-to').value=settings.quietTo;
  for(const box of choices.querySelectorAll('input'))box.checked=settings.categories.includes(box.value);
}
function readForm(){
  const quietFrom=get('alerts-quiet-from').value;
  const quietTo=get('alerts-quiet-to').value;
  if(Boolean(quietFrom)!==Boolean(quietTo)||quietFrom&&quietFrom===quietTo)
    throw new Error('Elige dos horas diferentes o deja ambas vacías.');
  return preferences({district:get('alerts-pref-district').value,quietFrom,quietTo,
    categories:[...choices.querySelectorAll('input:checked:not(:disabled)')].map(input=>input.value)});
}
function showSection(){
  const settings=location.hash==='#preferencias';
  get('alerts-history').hidden=settings;
  get('alerts-preferences').hidden=!settings;
  for(const link of document.querySelectorAll('.alerts-view-nav a')){
    if((link.hash==='#preferencias')===settings)link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
}
function draw(){
  const filters={...current,district:district.value};
  selection=visible(items,filters,{history:true}).filter(item=>(!category.value||item.category===category.value)&&
    (state.value==='unread'?!wasRead(item):state.value==='active'?active(item):state.value==='archive'?!active(item):true));
  list.replaceChildren(...selection.map(event=>row(event,{onRead:mark})));
  markAll.hidden=!selection.some(item=>!wasRead(item));
  get('alerts-empty').hidden=!ready||Boolean(selection.length);
  get('alerts-result-count').textContent=ready?selection.length+' '+(selection.length===1?'publicación':'publicaciones'):'Consultando publicaciones…';
  feedStatus.textContent=stale?'Algunas fuentes no están disponibles. Puedes consultar las publicaciones guardadas.':'';
}
async function mark(rows,{quiet=false,from}={}){
  markPublic(rows);
  const ids=rows.filter(item=>item.category==='report').map(item=>item.id).slice(0,60);
  if(ids.length){
    try{
      await request('read',{ids});
      for(const item of items)if(ids.includes(item.id))item.read=true;
    }catch(error){feedStatus.textContent=error.message;return;}
  }
  if(!quiet){draw();if(from)(list.querySelector('a')||get('alerts-result-count')).focus();}
}
async function channelState(){
  const modes=accountInfo?.modes;
  const target=get('alerts-push-status');
  const subscription=await deviceRegistration().then(registration=>registration?.pushManager.getSubscription()).catch(()=>null);
  if(busy)return;
  pushButton.hidden=!modes?.push||!accountInfo.user||!supportsPush();
  revokeButton.hidden=!subscription;
  if(subscription){target.textContent='Hay una suscripción en este navegador.';pushButton.textContent='Renovar activación';}
  else if(accountInfo?.error)target.textContent=accountInfo.error;
  else if(!supportsPush())target.textContent='En este navegador puedes usar la bandeja web.';
  else if(!modes?.push)target.textContent='El envío al dispositivo está desactivado. La bandeja web está disponible.';
  else if(Notification.permission==='denied')target.textContent='El permiso está bloqueado en los ajustes del sitio.';
  else if(!accountInfo.user)target.textContent='Inicia sesión con tu cuenta personal para activar el envío.';
  else target.textContent='Tú decides si quieres recibir notificaciones aquí.';
}
function drawWatches(){
  const configured=config.chiraReportPilotEnabled===true&&accountInfo?.modes.managed;
  const allowed=Boolean(accountInfo?.user&&configured);
  choices.querySelector('input[value=report]').disabled=!allowed;
  get('alerts-watch-form').hidden=!allowed;
  get('alerts-login').hidden=allowed||!configured;
  watchStatus.textContent=accountInfo?.error||(!configured?'El vínculo privado todavía está desactivado. Puedes usar el seguimiento por código en Chira Report.':
    allowed?'':'Ingresa con tu cuenta personal para vincular un seguimiento.');
  const watches=get('alerts-watches');
  watches.replaceChildren(...(allowed?(accountInfo.data?.watches||[]).map(item=>{
    const li=element('li');
    const linked=element('span','Vinculada el '+lima.format(new Date(item.at)));
    const remove=element('button','Quitar vínculo',{type:'button',className:'alerts-text-button'});
    remove.addEventListener('click',async()=>{
      remove.disabled=true;
      try{await request('unwatch',{id:item.id});await refresh(false);}
      catch(error){watchStatus.textContent=error.message;remove.disabled=false;}
    });
    li.append(linked,remove);
    return li;
  }):[]));
}
async function refresh(force=false){
  const id=++generation;
  items=items.filter(item=>item.category!=='report');
  accountInfo=null;
  drawWatches();
  draw();
  const first=feed({refresh:force});
  const loaded=await account();
  const result=loaded.data?await feed({privateData:loaded.data}):await first;
  if(id!==generation)return;
  accountInfo=loaded;
  if(loaded.data?.preferences){
    const next=preferences(loaded.data.preferences);
    if(JSON.stringify(next)!==JSON.stringify(current))populate(next);
    current=next;
  }
  items=result.items;
  stale=result.unavailable;
  ready=true;
  draw();
  drawWatches();
  await channelState();
}

get('alerts-preferences-form').addEventListener('submit',async event=>{
  event.preventDefault();
  const button=get('alerts-save');
  const status=get('alerts-pref-status');
  button.disabled=true;
  status.textContent='';
  try {
    const next=readForm();
    if(accountInfo?.user)await request('preferences',{preferences:next});
    const device=saveDevice(next);
    current=accountInfo?.user?next:device;
    status.textContent='Preferencias guardadas.';
    district.value=current.district;
    draw();
  }catch(error){status.textContent=error.message;}
  finally {button.disabled=false;}
});
pushButton.addEventListener('click',async()=>{
  const target=get('alerts-push-status');
  busy=true;
  pushButton.disabled=true;
  try {
    const settings=readForm();
    if(!settings.categories.length)throw new Error('Selecciona al menos una categoría.');
    await activate(accountInfo?.modes,settings);
    target.textContent='Suscripción registrada en este dispositivo.';
    revokeButton.hidden=false;
    pushButton.textContent='Renovar activación';
  }catch(error){target.textContent=error.message;}
  finally{busy=false;pushButton.disabled=false;}
});
revokeButton.addEventListener('click',async()=>{
  const target=get('alerts-push-status');
  busy=true;
  revokeButton.disabled=true;
  try{await revoke();target.textContent='Suscripción desactivada en este dispositivo.';revokeButton.hidden=true;}
  catch(error){target.textContent=error.message;}
  finally{busy=false;revokeButton.disabled=false;}
});
get('alerts-watch-form').addEventListener('submit',async event=>{
  event.preventDefault();
  const code=get('alerts-report-code');
  const button=event.currentTarget.querySelector('button');
  button.disabled=true;
  const value=code.value;
  code.value='';
  try{await request('watch',{code:value});await refresh(false);watchStatus.textContent='Seguimiento vinculado. Activa Mis incidencias en tus preferencias.';}
  catch(error){watchStatus.textContent=error.message;}
  finally{button.disabled=false;}
});

for(const control of [state,district,category])control.addEventListener('change',draw);
markAll.addEventListener('click',()=>void mark(selection,{from:markAll}));
window.addEventListener('hashchange',showSection);
window.addEventListener('online',()=>void refresh(true));
window.addEventListener('offline',()=>void refresh(false));
window.addEventListener('pageshow',event=>{if(event.persisted)void refresh(true);});
window.addEventListener('chira-alerts-session',()=>void refresh(false));
navigator.serviceWorker?.addEventListener('message',event=>{
  if(event.data?.type==='chira-alerts-push')void refresh(true);
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh(false);});
populate(current);
showSection();
void refresh();
