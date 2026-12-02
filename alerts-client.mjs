import {mergeEvents,normalizeEvent,preferences,reminder} from './alerts-modelo.mjs';
import {healthEvents,sentinelEvents,storedPreferences} from './alerts-fuentes.mjs';

const prefsKey='alerta-chira-v2:alerts-preferences';
const seenKey='alerta-chira-v2:alerts-read';
const publicHistoryKey='alerta-chira-v2:alerts-public-history';
let setting,readState;
let localFeed;
let currentAccount=null;
let capability;
let live=[];
let archived=[];
let lastUpdate=0;
let run;
export let config=window.ALERTA_CHIRA_SUPABASE||{};
let loadingConfig;
let loadingAccount;

function script(path){
  return new Promise((resolve,reject)=>{
    const node=document.createElement('script');
    node.src=path;
    const timeout=setTimeout(()=>{node.remove();reject(new Error('Tiempo de espera agotado.'));},6000);
    node.onload=()=>{clearTimeout(timeout);resolve();};
    node.onerror=()=>{clearTimeout(timeout);node.remove();reject(new Error('Recurso no disponible.'));};
    document.head.append(node);
  });
}
async function cloudConfiguration(){
  if(window.ALERTA_CHIRA_SUPABASE){
    config=window.ALERTA_CHIRA_SUPABASE;
  }else if(navigator.onLine){
    // cloud-config.js intentionally stays out of the precache.
    loadingConfig??=script('./cloud-config.js').then(()=>{
      config=window.ALERTA_CHIRA_SUPABASE||{};
    }).catch(()=>{}).finally(()=>{loadingConfig=null;});
    await loadingConfig;
  }
}

function local(key,value){
  try {return value===undefined?JSON.parse(localStorage.getItem(key)):localStorage.setItem(key,JSON.stringify(value));}
  catch{return null;}
}
export const stored=()=>preferences(local(prefsKey)||setting);
const seen=()=>({...readState,...local(seenKey)});
export function wasRead(event){
  return event.category==='report'?event.read===true:!!seen()[event.id];
}
export function markPublic(events){
  const state=seen();
  for(const event of events)if(event.category!=='report')state[event.id]=Date.now();
  readState=Object.fromEntries(Object.entries(state).filter(([key,t])=>/^[a-z0-9:_-]{3,130}$/.test(key)&&
    Number.isFinite(t)&&t>Date.now()-94*86400000).sort((a,b)=>b[1]-a[1]).slice(0,250));
  local(seenKey,readState);
}
export function saveDevice(input){
  setting=preferences(storedPreferences(input));
  local(prefsKey,setting);
  return setting;
}

const backend=()=>config.chiraAlertsEnabled===true&&/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(config.url||'')&&
  /^sb_publishable_[a-z0-9_-]+$/i.test(config.publishableKey||'');
const available={managed:false,push:false,publicKey:null};
const messages={session:'Inicia sesión con tu cuenta personal.',conflict:'No se pudo vincular. Revisa el código o los límites de la cuenta.',
  quota:'Alcanzaste el límite temporal. Inténtalo más tarde.',disabled:'El servicio todavía está desactivado.',
  invalid:'Revisa los datos del formulario.',unavailable:'El servicio no pudo responder. Inténtalo con conexión.'};
async function session(){
  if(!backend())return null;
  if(!window.AlertaChiraCuenta){
    loadingAccount??=script('./cuenta-sesion.js').catch(()=>{}).finally(()=>{loadingAccount=null;});
    await loadingAccount;
  }
  if(!window.AlertaChiraCuenta)return null;
  const provider=window.AlertaChiraCuenta;
  const client=await provider.getClient();
  if(currentAccount!==client){
    currentAccount=client;
    client.auth.onAuthStateChange(event=>{
      if(event==='SIGNED_OUT'||event==='SIGNED_IN'){window.dispatchEvent(new Event('chira-alerts-session'));}
    });
  }
  const {data}=await client.auth.getSession();
  return provider.personal(data.session)?data.session:null;
}
export async function request(action,payload={},user){
  if(window.AlertaChiraMode?.local)throw new Error(messages.unavailable);
  if(!backend())throw new Error(messages.disabled);
  const headers={apikey:config.publishableKey,'Content-Type':'application/json'};
  if(action!=='status'){
    const own=user||await session();
    if(!own)throw new Error(messages.session);
    headers.Authorization='Bearer '+own.access_token;
  }
  const response=await fetch(config.url+'/functions/v1/chira-alerts',{method:'POST',headers,
    body:JSON.stringify({action,...payload}),signal:AbortSignal.timeout(12000),cache:'no-store'});
  const result=await response.json();
  if(!response.ok||result?.error)throw new Error(messages[result?.error]||messages.unavailable);
  return result;
}
export async function account(){
  if(window.AlertaChiraMode?.local)return {modes:available,user:null,data:null,error:''};
  await cloudConfiguration();
  if(!backend())return {modes:available,user:null,data:null,error:''};
  try{
    capability=await request('status');
    if(!capability.managed)return {modes:capability,user:null,data:null,error:''};
    const auth=await session();
    if(!auth)return {modes:capability,user:null,data:null,error:''};
    const viewer=await request('inbox',{},auth);
    const current=await session();
    if(current?.user.id!==auth.user.id){return {modes:capability,user:null,data:null,error:''};}
    return {modes:capability,user:auth.user.id,data:viewer,error:''};
  } catch {

    return {modes:capability||available,user:null,data:null,error:messages.unavailable};
  }
}

function publicItems(){
  localFeed??=fetch('./alerts-publico.json',{signal:AbortSignal.timeout(6500)}).then(response=>{
    if(!response.ok)throw new Error();
    return response.json();
  }).then(payload=>{
    if(payload?.version!==1||!Array.isArray(payload.events))throw new Error();
    return payload.events.map(row=>normalizeEvent(row)).filter(Boolean);
  }).catch(error=>{localFeed=null;throw error;});
  return localFeed;
}
function retainPublicHistory(recent){
  const previous=local(publicHistoryKey);
  const cutoff=Date.now()-90*86400000;
  const known=mergeEvents(archived,Array.isArray(previous)?previous.map(item=>normalizeEvent(item)):[],recent)
    .filter(item=>['health','environment'].includes(item.category)&&item.expires>cutoff).slice(0,120);
  const historical=known.map(item=>({...item,archive:true}));
  if(recent.length||previous?.length)local(publicHistoryKey,historical);
  return historical;
}

export async function feed({refresh=false,privateData=null}={}){
  const official=await publicItems().then(items=>({items,error:false}),()=>({items:[],error:true}));
  if(navigator.onLine&&!window.AlertaChiraMode?.local&&(refresh||Date.now()-lastUpdate>=60000)){
    await cloudConfiguration();
    run??=Promise.allSettled([
      healthEvents(config),
      fetch('./sentinel-snapshot',{credentials:'omit',signal:AbortSignal.timeout(5000)}).then(async response=>{
        if(!response.ok)return [];
        return sentinelEvents(await response.json());
      }),
    ]).then(values=>{
      live=values.flatMap(value=>value.status==='fulfilled'?value.value:[]);
      archived=retainPublicHistory(live);
      lastUpdate=Date.now();
      return values[0].status==='rejected';
    }).finally(()=>{run=null;});
    const error=await run;
    official.error||=error;
  }
  const daily=reminder();
  const recent=navigator.onLine&&!window.AlertaChiraMode?.local?live:[];
  const history=archived.length?archived:retainPublicHistory([]);
  const catalogue=official.items.filter(item=>!recent.some(newer=>item.archive&&newer.source===item.source&&newer.category===item.category&&
    newer.start===item.start&&newer.districts.join(',')===item.districts.join(',')));
  return {items:mergeEvents(catalogue,history,recent,[daily],(privateData?.events||[]).map(row=>normalizeEvent(row,{privateOK:true}))),
    unavailable:official.error||!navigator.onLine||window.AlertaChiraMode?.local===true};
}

export const supportsPush=()=>isSecureContext&&'Notification' in window&&'serviceWorker' in navigator&&'PushManager' in window;
export async function deviceRegistration(){
  if(!supportsPush())return null;
  return navigator.serviceWorker.getRegistration();
}
export async function activate(modes,options){
  // Called only from the explicit click handler. Preserve WebKit's user gesture on the permission call.
  if(!modes.push||!supportsPush()||!modes.publicKey)throw new Error(messages.disabled);
  const permission=await Notification.requestPermission();
  if(permission!=='granted')throw new Error(permission==='denied'?'El navegador bloqueó el permiso. Puedes cambiarlo en los ajustes del sitio.':'No se otorgó el permiso.');
  const registration=await deviceRegistration();
  if(!registration?.active)throw new Error('La aplicación todavía se está preparando. Vuelve a intentarlo.');
  const existing=await registration.pushManager.getSubscription();
  const subscription=existing||await registration.pushManager.subscribe({
    userVisibleOnly:true,applicationServerKey:Uint8Array.from(atob(modes.publicKey.replaceAll('-','+').replaceAll('_','/')+'='),value=>value.charCodeAt(0)),
  });
  try {
    await request('preferences',{preferences:options});
    await request('subscribe',{subscription:subscription.toJSON()});
  }catch(error){
    if(!existing)await subscription.unsubscribe().catch(()=>{});
    throw error;
  }
}
export async function revoke(){
  const registration=await deviceRegistration();
  const subscription=await registration?.pushManager.getSubscription();
  if(!subscription)return;
  try {await request('revoke',{endpoint:subscription.endpoint});}
  finally {
    if(!await subscription.unsubscribe())throw new Error('La revocación quedó pendiente. Inténtalo con conexión.');
  }
}
