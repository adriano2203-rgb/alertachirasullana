export const districts=new Map([
  [200601,'Sullana'],[200602,'Bellavista'],[200603,'Ignacio Escudero'],[200604,'Lancones'],
  [200605,'Marcavelica'],[200606,'Miguel Checa'],[200607,'Querecotillo'],[200608,'Salitral'],
]);
export const categories={
  agua_estancada:'Agua estancada',residuos:'Residuos acumulados',desague:'Desagüe o aguas servidas',
  inundacion:'Inundación',vectores:'Posible criadero o presencia de vectores',otro:'Otro problema ambiental',
};
export const statuses={
  recibido:'Recibido',pendiente:'Pendiente de revisión',validado:'Validado',derivado:'Derivado',
  en_atencion:'En atención',solucionado:'Solucionado',archivado:'Archivado',rechazado:'Rechazado',
};
export const institutional=new Set(['derivado','en_atencion','solucionado']);
export const config=window.ALERTA_CHIRA_SUPABASE;
const project=/^https:\/\/[a-z0-9]+\.supabase\.co$/;
export const configured=config?.chiraReportPilotEnabled===true&&project.test(config.url)&&
  typeof config.publishableKey==='string'&&window.AlertaChiraTurnstile?.validKey(config.turnstileSiteKey);

const messages={
  disabled:'El registro centralizado está desactivado.',
  unavailable:'No se pudo conectar con el servicio. Inténtalo de nuevo.',
  invalid:'Revisa los datos antes de enviar.',
  invalid_photo:'No se pudo verificar la fotografía. Elige otra o envía la incidencia sin foto.',
  quota:'Se alcanzó el límite temporal de solicitudes. Vuelve a intentarlo más tarde.',
  captcha:'La verificación antibots caducó o fue rechazada. Vuelve a intentarlo.',
  not_found:'No se encontró una incidencia con ese código.',
  session:'Vuelve a iniciar sesión.',
  mfa:'Completa la verificación en dos pasos.',
  forbidden:'Tu cuenta no tiene permiso para esta operación.',
  confirmation_required:'Hace falta una confirmación de una entidad autorizada y una referencia.',
  conflict:'El estado cambió. Actualiza la bandeja y vuelve a revisar.',
  retry_conflict:'El contenido cambió durante el reintento. Revisa los datos y vuelve a enviar.',
  invalid_duplicate:'El reporte seleccionado ya no cumple los criterios de posible duplicado.',
  transition:'Esta transición no está disponible.',
  reason_required:'Indica el motivo del cierre.',
};

export const byId=id=>document.getElementById(id);
export function element(tag,text,attrs={}){
  const node=document.createElement(tag);
  Object.assign(node,attrs);
  if(text!==undefined)node.textContent=text;
  return node;
}
export function options(select,items){
  select.replaceChildren(...[...items].map(([value,label])=>element('option',label,{value:String(value)})));
}
const date=new Intl.DateTimeFormat('es-PE',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Lima'});
export const displayDate=timestamp=>Number.isFinite(Date.parse(timestamp))?date.format(new Date(timestamp)):'—';
export const messageFor=error=>messages[error?.code]||messages.unavailable;

export async function api(payload,token){
  if(window.AlertaChiraMode?.local)throw Object.assign(new Error('Conexión requerida'),{code:'unavailable'});
  const headers={apikey:config.publishableKey,'Content-Type':'application/json'};
  if(token)headers.Authorization='Bearer '+token;
  const response=await fetch(config.url+'/functions/v1/chira-report',{
    method:'POST',headers,body:JSON.stringify(payload),signal:AbortSignal.timeout(18000),
  });
  const result=await response.json();
  if(!response.ok||result?.error)throw Object.assign(new Error('Chira Report'),{code:result?.error});
  return result;
}
export function captcha(target,action){
  return window.AlertaChiraTurnstile.verify(target,{siteKey:config.turnstileSiteKey,action,focus:true})
    .catch(()=>{throw Object.assign(new Error('Turnstile'),{code:'captcha'});});
}
