import {districtNames,isoDay} from './inteligencia-modelo.mjs';

export const hour=3600000;
export const day=24*hour;
export const maxWeatherAge=6*hour;
export const recentDays=3;
export const forecastDays=2;
export const weatherSource={name:'Open-Meteo · salida de modelos',url:'https://open-meteo.com/en/docs'};
const rainGuide={name:'MINSA · Temporadas de lluvia y salud',url:'https://www.gob.pe/21265-las-temporadas-de-lluvias-y-la-salud'};
const stagnantGuide={name:'MINSA · Prevención de la leptospirosis ante lluvias',
  url:'https://www.gob.pe/institucion/minsa/noticias/1358229-minsa-brinda-recomendaciones-para-evitar-contraer-leptospirosis-en-regiones-afectadas-por-lluvias'};
const containersGuide={name:'MINSA · Prevención de criaderos en casa',
  url:'https://www.gob.pe/institucion/minsa/noticias/1341720-como-prevenir-en-el-hogar-la-aparicion-del-zancudo-que-transmite-el-dengue'};
const communitySource={name:'Alerta Chira · Observaciones ambientales públicas',url:'./atlas.html?capas=limites,incidencias'};
export const metrics={
  temperature:{label:'Temperatura del modelo',unit:'°C',min:-60,max:65},
  humidity:{label:'Humedad relativa',unit:'%',min:0,max:100},
  rainRecent:{label:'Lluvia estimada en los últimos 3 días completos',unit:'mm',min:1,max:300},
  wetRun:{label:'Días consecutivos con al menos 1 mm, hasta ayer',unit:'días',min:1,max:recentDays},
  rainAhead:{label:'Lluvia prevista en los siguientes 2 días completos',unit:'mm',min:1,max:300},
  approvedRecent:{label:'Observaciones aprobadas en los últimos 7 días',unit:'registros',min:5,max:200},
};
export const ruleDefinitions={
  recipientes:{title:'Revisa los recipientes al terminar la lluvia',variables:['rainRecent','wetRun'],
    measures:['Vacía y voltea recipientes en desuso que junten agua.','Lava y escobilla los recipientes que utilizas y tápalos bien.'],
    limitations:'El modelo estima lluvia para un punto distrital. La regla tampoco observa recipientes ni confirma criaderos.',
    guideline:containersGuide},
  'lluvia-prevista':{title:'Prepara tus recorridos ante lluvia prevista',variables:['rainAhead'],
    measures:['Evita cruzar corrientes o zonas anegadas.','Consulta los avisos de SENAMHI y las indicaciones de las autoridades antes de salir.'],
    limitations:'La lluvia prevista puede cambiar. El umbral editorial no identifica una inundación ni activa una alerta oficial.',
    guideline:rainGuide},
  comunidad:{title:'Revisa el entorno y evita el contacto con agua estancada',variables:['approvedRecent'],
    measures:['Mantén residuos tapados o en bolsas cerradas.','Evita caminar por agua estancada o atravesar una inundación.'],
    limitations:'La muestra contiene hasta 200 observaciones aprobadas de la provincia. Su cobertura depende de la participación y la moderación.',
    guideline:stagnantGuide},
};
const tz='America/Lima';
const localDay=new Intl.DateTimeFormat('sv-SE',{timeZone:tz});
export const peruDay=now=>localDay.format(new Date(now));
export const shiftDay=(date,offset)=>new Date(Date.parse(date+'T12:00:00Z')+offset*day).toISOString().slice(0,10);
export const modelTimestamp=time=>typeof time==='string'&&/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)&&
  isoDay(time.slice(0,10))?Date.parse(time+'-05:00'):NaN;
const finite=(value,min,max)=>Number.isFinite(value)&&min<=value&&value<=max;
const keys=(value,allowed)=>Boolean(value&&typeof value==='object'&&!Array.isArray(value)&&
  Object.keys(value).length===allowed.length&&allowed.every(key=>Object.hasOwn(value,key)));

export function validateRules(value){
  if(!keys(value,['schema','revision','rules'])||value.schema!==1||
      typeof value.revision!=='string'||!/^\d{4}-\d{2}-\d{2}\.\d{1,3}$/.test(value.revision)||
      !isoDay(value.revision.slice(0,10))||!Array.isArray(value.rules)||
      value.rules.length!==Object.keys(ruleDefinitions).length)throw new Error('Formato o revisión de reglas inválidos.');
  const unique=new Set();
  for(const rule of value.rules){
    if(!keys(rule,['id','enabled','conditions'])||!Object.hasOwn(ruleDefinitions,rule.id)||
      unique.has(rule.id)||typeof rule.enabled!=='boolean')throw new Error('Hay una regla inválida o repetida.');
    const required=ruleDefinitions[rule.id].variables;
    if(!keys(rule.conditions,required)||!required.every(variable=>{
      const threshold=rule.conditions[variable];
      const {min,max}=metrics[variable];
      return Number.isInteger(threshold)&&finite(threshold,min,max);
    }))throw new Error('Los umbrales deben ser enteros y estar dentro del rango.');
    unique.add(rule.id);
  }
  return value;
}

function datum(value,status,{stamp=null,source=weatherSource,detail=''}={}){
  return {value,status,stamp,source,detail};
}
const usable=Number.isFinite;
const timestamp=value=>finite(value,0,8640000000000000);

export function inspectWeather(entry,now=Date.now(),unavailable='Sin consulta meteorológica disponible.'){
  const data=entry?.data;
  const measured=modelTimestamp(data?.modelTime);
  const fetched=entry?.fetchedAt;
  const status=!data?'missing':
    !Number.isFinite(measured)||!Number.isFinite(fetched)||fetched>now+5*60000||
      measured>fetched+20*60000?'conflict':
    now-fetched>maxWeatherAge||now-measured>maxWeatherAge?'stale':'ready';
  const stamp=Number.isFinite(measured)?measured:null;
  const modelDay=stamp?peruDay(stamp):null;
  const today=peruDay(now);
  const dateRows=Array.isArray(data?.days)?data.days:[];
  const byDate=new Map(dateRows.map(row=>[row.date,row]));
  const duplicate=byDate.size!==dateRows.length;
  function reading(value,quality,detail){
    return datum(value,quality,{stamp,detail});
  }
  function scalar(value,min,max){
    const quality=status==='ready'?(finite(value,min,max)?'ready':'missing'):status;
    const detail=status==='missing'?unavailable:quality==='missing'?'El modelo no entregó un valor en el rango esperado.':
      'Hora de la lectura de Open-Meteo en Perú.';
    return reading(finite(value,min,max)?value:null,quality,detail);
  }
  function period(offsets,label){
    const days=offsets.map(offset=>shiftDay(today,offset));
    const window=days.map(date=>byDate.get(date));
    const inverted=window.some(row=>row&&usable(row.minimum)&&usable(row.maximum)&&row.minimum>row.maximum);
    const valid=window.every(row=>row&&finite(row.rain,0,1500));
    const complete=status==='ready'&&modelDay===today;
    const quality=status!=='ready'?status:duplicate||inverted?'conflict':(!complete||!valid)?'missing':'ready';
    let reason='';
    if(status==='conflict')reason='Las marcas de consulta y del modelo son incompatibles.';
    else if(status==='missing')reason=unavailable;
    else if(status==='stale')reason='La consulta o la lectura del modelo supera seis horas.';
    else if(quality==='conflict')reason='Fechas duplicadas o temperatura mínima mayor que la máxima.';
    else if(quality==='missing')reason='Faltan días completos del modelo para la ventana esperada.';
    return {window,quality,detail:label+' · '+days[0]+' a '+days.at(-1)+(reason?' · '+reason:'')};
  }

  const past=period([-3,-2,-1],'Estimaciones retrospectivas del modelo');
  const future=period([1,2],'Pronóstico del modelo');
  const total=range=>range.window.every(row=>row&&finite(row.rain,0,1500))?
    Math.round(10*range.window.reduce((sum,row)=>sum+row.rain,0))/10:null;
  const recent=total(past);
  let wet=null;
  if(recent!==null){
    wet=0;
    for(const row of [...past.window].reverse()){
      if(row.rain<1)break;
      wet++;
    }
  }
  return {
    temperature:scalar(data?.temperature,-60,65),humidity:scalar(data?.humidity,0,100),
    rainRecent:reading(recent,past.quality,past.detail),
    wetRun:reading(wet,past.quality,past.detail),
    rainAhead:reading(total(future),future.quality,future.detail),
    trend:[-3,-2,-1,0,1,2].map(offset=>{
      const date=shiftDay(today,offset);
      const row=byDate.get(date);
      return {date,kind:offset<0?'Estimación retrospectiva':offset===0?'Día en curso':'Pronóstico',
        value:status==='ready'&&!duplicate&&row&&finite(row.rain,0,1500)&&
          !(usable(row.minimum)&&usable(row.maximum)&&row.minimum>row.maximum)?row.rain:null};
    }),
  };
}

export function inspectCommunity(dataset,district,now=Date.now()){
  const today=peruDay(now);
  const from=shiftDay(today,-7);
  const to=shiftDay(today,-1);
  const stamp=dataset?.fetchedAt??null;
  const fresh=finite(stamp,now-2*hour,now+60000);
  if(!dataset?.rows||!fresh)return datum(null,dataset?.rows?'stale':'missing',{
    stamp,source:communitySource,detail:dataset?.message||'Consulta moderada no disponible.',
  });
  const count=dataset.rows.filter(item=>item.district===district&&item.date>=from&&item.date<=to).length;
  return datum(count<5?null:count,'ready',{stamp,source:communitySource,
    detail:'Muestra moderada del '+from+' al '+to+'. '+(count<5?'Menos de 5 registros en la muestra.':'Recuento por distrito.')});
}

export function evaluate(rules,context){
  return rules.rules.filter(rule=>rule.enabled).map(rule=>{
    const definition=ruleDefinitions[rule.id];
    const checks=definition.variables.map(variable=>{
      const data=context[variable]||datum(null,'missing');
      return {variable,data,threshold:rule.conditions[variable]};
    });
    const quality=checks.every(item=>item.data.status==='ready');
    const active=quality&&checks.every(item=>item.data.value!==null&&item.data.value>=item.threshold);
    return {id:rule.id,title:definition.title,definition,checks,status:!quality?'insufficient':active?'active':'inactive'};
  });
}

// Episodios distritales. Una lectura insuficiente no cierra una recomendación activa.
export function mergeHistory(history,district,revision,issues,now=Date.now()){
  const seen=history.filter(item=>now-item.last<=30*day&&item.last<=now&&districtNames.has(item.district))
    .map(item=>({...item}));
  for(const issue of issues){
    const entry=seen.find(item=>item.district===district&&item.rule===issue.id&&item.revision===revision&&
      !item.closed&&now-item.last<=36*hour);
    if(issue.status==='active'){
      if(entry){entry.last=now;continue;}
      seen.unshift({district,rule:issue.id,revision,first:now,last:now,closed:false,
        trigger:issue.checks.map(({variable,threshold,data})=>({variable,threshold,value:data.value,stamp:data.stamp,detail:data.detail}))});
    } else if(issue.status==='inactive'&&entry)entry.closed=true;
  }
  return seen.slice(0,140);
}

export function cleanHistory(input){
  if(!Array.isArray(input))return [];
  return input.slice(0,140).filter(item=>item&&districtNames.has(item.district)&&Object.hasOwn(ruleDefinitions,item.rule)&&
    typeof item.revision==='string'&&/^\d{4}-\d{2}-\d{2}\.\d{1,3}$/.test(item.revision)&&
    timestamp(item.first)&&timestamp(item.last)&&item.first<=item.last&&
    typeof item.closed==='boolean'&&Array.isArray(item.trigger)&&item.trigger.length===ruleDefinitions[item.rule].variables.length&&
    item.trigger.every(trigger=>trigger&&ruleDefinitions[item.rule].variables.includes(trigger.variable)&&
      Number.isFinite(trigger.threshold)&&Number.isFinite(trigger.value)&&timestamp(trigger.stamp)&&
      typeof trigger.detail==='string'&&trigger.detail.length<350))
    .map(({district,rule,revision,first,last,closed,trigger})=>({district,rule,revision,first,last,closed,
      trigger:trigger.map(({variable,threshold,value,stamp,detail})=>({variable,threshold,value,stamp,detail}))}));
}

export function compareWeekly(series,district,now=Date.now()){
  const candidates=series.filter(item=>item.mode==='weekly'&&item.disease==='dengue')
    .map(item=>({...item,rows:item.rows.filter(row=>row.district===district&&row.count!==null)}))
    .filter(item=>item.rows.length)
    .sort((a,b)=>b.year-a.year||Math.max(...b.rows.map(r=>r.week))-Math.max(...a.rows.map(r=>r.week)));
  const item=candidates[0];
  if(!item)return null;
  const rows=new Map(item.rows.map(row=>[row.week,row]));
  const end=Math.max(...rows.keys());
  const final=rows.get(end);
  const source=final.source||item.source;
  const last8=Array.from({length:8},(_,i)=>rows.get(end-7+i));
  const complete=last8.every(Boolean);
  const sum=rows=>rows.reduce((amount,row)=>amount+row.count,0);
  const date=source.published;
  return {
    source,date,year:item.year,end,count:final.count,
    stale:!isoDay(date)||now-Date.parse(date+'T12:00:00-05:00')>90*day,
    previous:complete?sum(last8.slice(0,4)):null,
    recent:complete?sum(last8.slice(4)):null,
    points:last8.map((row,index)=>({week:end-7+index,value:row?.count??null})).filter(row=>row.week>=1),
  };
}

export function snapshotData(input,now=Date.now()){
  if(input?.schema!==1||!finite(input.fetchedAt,now-48*hour,now+5*60000)||
    !input.weather||typeof input.weather!=='object'||Array.isArray(input.weather))throw new Error('Corte programado no disponible.');
  const weather={};
  for(const [district,entry] of Object.entries(input.weather)){
    if(!districtNames.has(district)||!finite(entry?.fetchedAt,now-48*hour,now+5*60000)||
      !Number.isFinite(modelTimestamp(entry?.data?.modelTime))||!Array.isArray(entry.data.days)||entry.data.days.length>10||
      !entry.data.days.every(row=>row&&isoDay(row.date)))throw new Error('Corte programado inválido.');
    const {data,fetchedAt}=entry;
    const field=(value,min,max)=>finite(value,min,max)?value:null;
    weather[district]={fetchedAt,data:{modelTime:data.modelTime,temperature:field(data.temperature,-60,65),
      humidity:field(data.humidity,0,100),days:data.days.map(({date,rain,minimum,maximum})=>({
        date,rain:field(rain,0,1500),minimum:field(minimum,-60,65),maximum:field(maximum,-60,65),
      }))}};
  }
  return {schema:1,fetchedAt:input.fetchedAt,weather,history:cleanHistory(input.history)};
}
