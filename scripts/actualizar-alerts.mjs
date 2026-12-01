import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {active,mergeEvents,normalizeEvent,reminder} from '../alerts-modelo.mjs';
import {healthEvents,sentinelEvents} from '../alerts-fuentes.mjs';

const input=name=>readFile(new URL('../'+name,import.meta.url),'utf8');
const context={window:{}};
runInNewContext(await input('cloud-config.js'),context,{timeout:1000});
const config=context.window.ALERTA_CHIRA_SUPABASE;
const site='https://alertachirasullana.pages.dev';
const dryRun=process.argv.includes('--dry-run');
const key=process.env.CHIRA_ALERTS_JOB_SECRET;
if(!dryRun&&(!key||key.length<32))throw new Error('Falta el secreto de la tarea.');
if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(config.url))throw new Error('Configuración de Supabase inválida.');

const catalog=JSON.parse(await input('dist/alerts-publico.json')).events.map(item=>normalizeEvent(item)).filter(Boolean);
const now=Date.now();
const [published,environment]=await Promise.allSettled([
  healthEvents(config),
  fetch(site+'/sentinel-snapshot',{redirect:'error',signal:AbortSignal.timeout(7500)}).then(async response=>{
    if(!response.ok)throw new Error('Corte de Sentinel no disponible.');
    return sentinelEvents(await response.json(),now);
  }),
]);
const scopes=['weather','campaign','education','reminder'];
if(published.status==='fulfilled')scopes.push('health');
if(environment.status==='fulfilled')scopes.push('environment');
const events=mergeEvents(catalog,[reminder(now)],published.value||[],environment.value||[])
  .filter(event=>active(event,now)).map(({id,category,priority,districts,start,expires})=>({id,category,priority,districts,start,expires}));
if(dryRun){
  console.log('Fuentes disponibles: '+scopes.join(', ')+'. Eventos vigentes: '+events.length+'. No se llamó al despachador.');
}else{
  const response=await fetch(config.url+'/functions/v1/chira-alerts',{method:'POST',redirect:'error',
    headers:{'Content-Type':'application/json','X-Chira-Job':key},body:JSON.stringify({scopes,events}),signal:AbortSignal.timeout(80000)});
  if(!response.ok)throw new Error('El despachador rechazó la ejecución ('+response.status+').');
  const {ingested,processed,errors}=await response.json();
  console.log('Eventos procesados: '+ingested+' · Intentos del lote: '+processed+'.');
  if(errors)throw new Error('Algunos intentos quedaron pendientes de confirmación.');
}
