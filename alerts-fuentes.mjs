import {districtNames} from './inteligencia-modelo.mjs';
import {cleanHistory,hour,ruleDefinitions,snapshotData} from './sentinel-modelo.mjs';
import {categories,endsDay,localDate,mergeEvents,normalizeEvent,officialURL,stableId} from './alerts-modelo.mjs';

const weatherSource='https://www.senamhi.gob.pe/?p=avisos-meteorologicos';
const zonedISO=/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?(?:Z|[+-]\d\d:\d\d)$/;
const weatherCredit='Información recopilada y trabajada por el Servicio Nacional de Meteorología e Hidrología del Perú. El uso que se da a esta información es de nuestra entera responsabilidad';

async function catalogEntry(item,category){
  return normalizeEvent({...item,category,id:await stableId(category,item.key),official:true});
}

export async function staticEvents(health,agenda,weather){
  const results=await Promise.all([
    ...health.map(item=>{
      const category=item.type?.endsWith('campaña')?'campaign':'health';
      const start=localDate(item.date);
      return catalogEntry({key:'archivo:'+item.id,title:item.title,summary:item.summary,publisher:item.agency,
        source:item.source,districts:item.districts,start,expires:start,priority:'normal',archive:true},category);
    }),
    ...agenda.filter(item=>['programada','reprogramada'].includes(item.status)).map(item=>{
      const category=item.category==='educacion'?'education':'campaign';
      return catalogEntry({key:'agenda:'+item.id,title:item.name,summary:item.note||'Consulta fecha y lugar en la convocatoria.',
        publisher:item.organizer,source:item.source?.[1],districts:item.district?[item.district]:[],
        start:localDate(item.published||item.date),expires:endsDay(item.date),priority:'normal'},category);
    }),
    ...weather.filter(item=>item.date).map(item=>{
      const start=Date.parse(item.validFrom);
      const expires=Date.parse(item.validUntil);
      const bulletin=officialURL(item.bulletin);
      const verified=bulletin&&/(^|\.)senamhi\.gob\.pe$/.test(new URL(bulletin).hostname)&&
        zonedISO.test(item.validFrom)&&zonedISO.test(item.validUntil)&&Number.isFinite(start)&&Number.isFinite(expires)&&
        expires>start&&expires<=start+7*86400000;
      return catalogEntry({key:'atlas:'+item.date+':'+item.name,title:item.name,
      summary:(verified?'Vigencia publicada por SENAMHI.':'Producto fechado del Atlas. Consulta la vigencia en SENAMHI.')+' '+weatherCredit+'.',
      publisher:'SENAMHI',source:verified?item.bulletin:weatherSource,districts:item.districts,
      start:verified?start:localDate(item.date),expires:verified?expires:localDate(item.date),priority:'high',archive:!verified},'weather');
    }),
  ]);
  if(results.some(item=>!item))throw new Error('Fuente pública de Chira Alerts inválida.');
  return mergeEvents(results);
}

export async function healthEvents(config,{fetcher=fetch,signal}={}){
  if(!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(config?.url||'')||
    !/^sb_publishable_[a-z0-9_-]+$/i.test(config?.publishableKey||''))return [];
  const url=new URL('/rest/v1/avisos_salud',config.url);
  url.search=new URLSearchParams({
    select:'distrito,titulo,resumen,organismo,fuente_url,fecha_fuente,vigente_hasta',
    estado:'eq.publicado',order:'fecha_fuente.desc,publicado_en.desc',limit:'60',
  });
  const response=await fetcher(url,{headers:{apikey:config.publishableKey},cache:'no-store',signal:signal||AbortSignal.timeout(7000)});
  if(!response.ok)throw new Error('No se pudieron consultar los comunicados.');
  const rows=await response.json();
  if(!Array.isArray(rows))throw new Error('Comunicados inválidos.');
  return (await Promise.all(rows.slice(0,60).map(async row=>{
    const source=officialURL(row?.fuente_url);
    if(!source||!['200601','200602'].includes(row.distrito))return null;
    return catalogEntry({key:source+'|'+row.fecha_fuente+'|'+row.distrito,title:row.titulo,summary:row.resumen,
      publisher:row.organismo,source,districts:[row.distrito],start:localDate(row.fecha_fuente),
      expires:endsDay(row.vigente_hasta),priority:'normal'},'health');
  }))).filter(Boolean);
}

export async function sentinelEvents(input,now=Date.now()){
  const {history}=snapshotData(input,now);
  return Promise.all(cleanHistory(history).filter(item=>districtNames.has(item.district)&&item.last<=now).map(async item=>{
    const rule=ruleDefinitions[item.rule];
    return normalizeEvent({
      id:await stableId('environment',[item.rule,item.district,item.revision,item.first].join('|')),
      category:'environment',priority:'low',districts:[item.district],start:item.first,expires:item.last+6*hour,
      title:rule.title,summary:rule.measures[0],publisher:'Chira Sentinel · Experimental',
      source:rule.guideline.url,official:false,archive:item.closed,
    });
  }));
}

export function destination(event){
  if(event.category==='environment'&&event.districts[0])return './sentinel.html?distrito='+event.districts[0]+'#recomendaciones';
  if(event.category==='report')return './reporte.html';
  return event.source;
}

export function storedPreferences(input){
  // A browser shared by several people only stores public channels and basic device preferences.
  if(!Array.isArray(input?.categories))return null;
  return {...input,categories:input.categories.filter(key=>key!=='report'&&Object.hasOwn(categories,key))};
}
