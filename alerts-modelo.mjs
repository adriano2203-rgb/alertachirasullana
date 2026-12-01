import {districtNames,isoDay} from './inteligencia-modelo.mjs';

export const categories={
  weather:'Avisos meteorológicos',health:'Comunicados sanitarios',campaign:'Campañas preventivas',
  environment:'Recomendaciones ambientales',education:'Actividades educativas',
  report:'Mis incidencias',reminder:'Recordatorios de prevención',
};
export const priorities={high:'Prioridad alta',normal:'Prioridad normal',low:'Prioridad baja'};
export const routes={weather:'./atlas.html?capas=limites,avisos',health:'./salud.html#avisos',
  campaign:'./barrio.html#agenda',environment:'./sentinel.html#recomendaciones',
  education:'./barrio.html#agenda',report:'./reporte.html',reminder:'./mi-plan.html'};
const lima=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Lima'});
export const localDay=(time=Date.now())=>lima.format(time);
const day=86400000;
export const localDate=(date,hour='00:00')=>isoDay(date)?Date.parse(date+'T'+hour+':00-05:00'):NaN;
export const endsDay=date=>localDate(date)+day;
const sourceHost=/^(?:[a-z0-9-]+\.)*(?:gob\.pe|senamhi\.gob\.pe|defensoria\.gob\.pe)$/;
const text=(value,max)=>typeof value==='string'&&value.trim().length>0&&value.length<=max;
const idPattern=/^[a-z0-9:_-]{3,130}$/;
export const timePattern=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
const defaults={district:'',categories:Object.keys(categories).filter(key=>!['report','reminder'].includes(key)),quietFrom:'',quietTo:''};

export function preferences(input={}){
  const {district=defaults.district,categories:chosen=defaults.categories,quietFrom='',quietTo=''}=input||{};
  return {
    district:districtNames.has(district)?district:'',
    categories:Array.isArray(chosen)?[...new Set(chosen.filter(key=>typeof key==='string'&&Object.hasOwn(categories,key)))]:[...defaults.categories],
    quietFrom:timePattern.test(quietFrom)&&timePattern.test(quietTo)&&quietFrom!==quietTo?quietFrom:'',
    quietTo:timePattern.test(quietFrom)&&timePattern.test(quietTo)&&quietFrom!==quietTo?quietTo:'',
  };
}

export function officialURL(value){
  try {
    const url=new URL(value);
    return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&sourceHost.test(url.hostname)?url.href:null;
  }catch{return null;}
}

export async function stableId(category,key){
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key)));
  return category+':'+Array.from(hash.slice(0,20),byte=>byte.toString(16).padStart(2,'0')).join('');
}

export function normalizeEvent(item,{privateOK=false}={}){
  if(!item||typeof item.category!=='string'||!Object.hasOwn(categories,item.category)||!idPattern.test(item.id)||
    !Number.isFinite(item.start)||!Number.isFinite(item.expires)||item.start<=0||item.expires<item.start||
    item.expires>8640000000000000||!Array.isArray(item.districts)||!item.districts.every(code=>districtNames.has(code))||
    !text(item.title,200)||!text(item.summary,500)||!text(item.publisher,120)||
    !Object.hasOwn(priorities,item.priority))return null;
  const priv=item.category==='report';
  if(priv&&!privateOK)return null;
  const source=item.source===null?null:officialURL(item.source);
  const official=item.official===true&&Boolean(source)&&['weather','health','campaign','education'].includes(item.category);
  if(item.official===true&&!official)return null;
  return {
    id:item.id,category:item.category,districts:[...new Set(item.districts)],priority:item.priority,
    start:item.start,expires:item.expires,title:item.title.trim(),summary:item.summary.trim(),
    publisher:item.publisher.trim(),source,official,archive:item.archive===true,
    ...(priv?{read:item.read===true}:{}),
  };
}

export function mergeEvents(...lists){
  const items=new Map();
  for(const event of lists.flat())if(event)items.set(event.id,event);
  return [...items.values()].sort((a,b)=>b.start-a.start||a.id.localeCompare(b.id));
}
export function active(event,now=Date.now()){
  return !event.archive&&event.start<=now&&event.expires>now;
}
export function visible(items,options,{now=Date.now(),history=false}={}){
  return items.filter(item=>item.start<=now&&(history||active(item,now))&&options.categories.includes(item.category)&&
    (!options.district||!item.districts.length||item.districts.includes(options.district)));
}

export function reminder(now=Date.now()){
  const limaDate=localDay(now);
  const weekday=new Date(localDate(limaDate)).getUTCDay();
  const monday=new Date(localDate(limaDate)-((weekday+6)%7)*day).toISOString().slice(0,10);
  const start=localDate(monday,'09:00');
  return normalizeEvent({id:'reminder:'+monday,category:'reminder',priority:'low',districts:[],
    start,expires:start+7*day,title:'Revisión semanal de recipientes',
    summary:'Tapa los recipientes que usas para guardar agua y retira los objetos que juntan lluvia.',
    publisher:'Alerta Chira',source:null,official:false});
}
