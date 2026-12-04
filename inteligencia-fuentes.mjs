import {districts,isoDay,validateEditorial} from './inteligencia-modelo.mjs';

export const forecastDocs='https://open-meteo.com/en/docs';
export const weatherTTL=20*60*1000;
const maxAge=6*60*60*1000;
const cacheKey='alerta-chira-v2:inteligencia-meteo';
const limaTime=/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/;
const field=(value,min,max)=>Number.isFinite(value)&&min<=value&&value<=max ? value : null;

const currentFields={temperature_2m:[-60,65],apparent_temperature:[-90,85],relative_humidity_2m:[0,100],
  wind_speed_10m:[0,450],cloud_cover:[0,100],precipitation:[0,1500],weather_code:[0,99]};
const hourFields={...currentFields,precipitation_probability:[0,100]};
function values(row,fields){
  return Object.fromEntries(Object.entries(fields).map(([key,range])=>[key,field(row[key],...range)]));
}
export function weatherContext(data,now=Date.now()){
  if(!data)return 'Activa la consulta meteorológica para ver el modelo del distrito.';
  const age=now-Date.parse(data.modelTime+':00-05:00');
  if(!Number.isFinite(age)||age>3600000||age < -900000)return 'El último intervalo del modelo está desactualizado. Actualiza antes de planificar actividades.';
  const current=data.current;
  if(current?.precipitation>0)return 'El modelo estima precipitación en el intervalo actual. Evita los cruces con agua acumulada.';
  const upcoming=data.hours?.find(row=>row.time>data.modelTime&&row.precipitation>0);
  if(upcoming)return 'El modelo prevé precipitación el '+upcoming.time.replace('T',' a las ')+' (Perú). Revisa el pronóstico antes de salir.';
  if(current?.apparent_temperature>=32)return 'La sensación térmica estimada alcanza '+current.apparent_temperature+' °C. Busca sombra y lleva agua.';
  return current?.precipitation===0?'El modelo estima 0 mm en el intervalo actual. Consulta los cambios por hora antes de salir.':'El modelo no ofrece precipitación para el intervalo actual.';
}

export async function readEditorial(fetcher=fetch) {
  const response=await fetcher('./inteligencia-publica.json',{signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw new Error('El catálogo editorial no se pudo cargar.');
  return validateEditorial(await response.json());
}

export function forecastRequest(district,{pastDays=0,detail=true}={}) {
  const point=districts.find(([id])=>id===district);
  if(!point)throw new Error('Distrito no disponible.');
  const endpoint=new URL('https://api.open-meteo.com/v1/forecast');
  endpoint.search=new URLSearchParams({
    latitude:point[2],longitude:point[3],timezone:'America/Lima',forecast_days:7,
    current:'temperature_2m,relative_humidity_2m',
    daily:'precipitation_sum,precipitation_probability_max,temperature_2m_min,temperature_2m_max',
  });
  if(detail){
    endpoint.searchParams.set('current',Object.keys(currentFields).join(','));
    endpoint.searchParams.set('hourly',Object.keys(hourFields).join(','));
    endpoint.searchParams.set('daily',endpoint.searchParams.get('daily')+',weather_code');
    endpoint.searchParams.set('past_hours','24');
    endpoint.searchParams.set('forecast_hours','49');
  }
  if(pastDays)endpoint.searchParams.set('past_days',String(pastDays));
  return endpoint;
}

export function normalizeForecast(payload,{maxDays=7}={}) {
  const {current={},daily={}}=payload||{};
  const days=daily?.time;
  if(!limaTime.test(current?.time) || !isoDay(current.time.slice(0,10)) ||
      !Array.isArray(days)||days.length<1||days.length>maxDays||!days.every(isoDay)||
      days.some((date,index)=>index>0&&date<=days[index-1]))throw new Error('Pronóstico sin intervalo válido.');
  const result={
    modelTime:current.time,
    current:{...values(current,currentFields),time:current.time,interval:field(current.interval,1,3600)},
    hours:[],

    temperature:field(current.temperature_2m,-60,65),
    humidity:field(current.relative_humidity_2m,0,100),
    days:days.map((date,index)=>({
      date,code:field(daily.weather_code?.[index],0,99),rain:field(daily.precipitation_sum?.[index],0,1500),
      probability:field(daily.precipitation_probability_max?.[index],0,100),
      minimum:field(daily.temperature_2m_min?.[index],-60,65),
      maximum:field(daily.temperature_2m_max?.[index],-60,65),
    })),
  };
  const hourly=payload.hourly;
  if(Array.isArray(hourly?.time)&&hourly.time.length<=264){
    const stamp=Date.parse(current.time+':00-05:00');
    let previous='';
    for(const [index,time] of hourly.time.entries()){
      if(!limaTime.test(time)||!isoDay(time.slice(0,10))||time<=previous)continue;
      previous=time;
      const delta=Date.parse(time+':00-05:00')-stamp;
      if(delta < -24*3600000||delta>48*3600000)continue;
      const row=Object.fromEntries(Object.keys(hourFields).map(key=>[key,hourly[key]?.[index]]));
      result.hours.push({time,...values(row,hourFields)});
    }
  }
  if(result.temperature===null&&result.humidity===null&&result.days.every(day=>Object.values(day).slice(1).every(value=>value===null))){
    throw new Error('Pronóstico sin mediciones válidas.');
  }
  return result;
}

export async function readForecast(district,{fetcher=fetch,signal,pastDays=0}={}) {
  const timeout=AbortSignal.timeout(10000);
  const response=await fetcher(forecastRequest(district,{pastDays,detail:!pastDays}),{signal:signal?AbortSignal.any([timeout,signal]):timeout});
  if(!response.ok)throw new Error('Open-Meteo no respondió.');
  return normalizeForecast(await response.json(),{maxDays:7+pastDays});
}

export function createForecastCache(storage,now=Date.now) {
  const entries=new Map();
  try {
    const saved=JSON.parse(storage.getItem(cacheKey));
    for(const [district] of districts){
      const entry=saved?.[district];
      const age=now()-entry?.fetchedAt;
      if(age>=0&&age<=maxAge&&limaTime.test(entry.data?.modelTime)&&Array.isArray(entry.data.days)){
        const {modelTime,temperature,humidity,days,current,hours=[]}=entry.data;
        // Check the cached representation with the same validator before displaying it.
        const normalized=normalizeForecast({
          hourly:Object.fromEntries(['time',...Object.keys(hourFields)].map(key=>[key,hours.slice(0,74).map(row=>row[key])])),
          current:{...current,time:modelTime,temperature_2m:temperature,relative_humidity_2m:humidity},
          daily:{time:days.map(d=>d.date),weather_code:days.map(d=>d.code),precipitation_sum:days.map(d=>d.rain),
            precipitation_probability_max:days.map(d=>d.probability),
            temperature_2m_min:days.map(d=>d.minimum),temperature_2m_max:days.map(d=>d.maximum)},
        });
        entries.set(district,{fetchedAt:entry.fetchedAt,data:normalized});
      }
    }
  } catch { /* Private browsing or outdated cache. */ }

  return {
    get(district){
      const entry=entries.get(district);
      if(!entry||now()-entry.fetchedAt>maxAge)return null;
      return {...entry,fresh:now()-entry.fetchedAt<weatherTTL};
    },
    set(district,data){
      entries.set(district,{data,fetchedAt:now()});
      try {storage.setItem(cacheKey,JSON.stringify(Object.fromEntries(entries)));}
      catch { /* The same visit can continue with its in-memory cache. */ }
    },
    clear(){
      entries.clear();
      try {storage.removeItem(cacheKey);} catch { /* Storage unavailable. */ }
    },
  };
}

export function createDistrictWeather({currentDistrict,storage,render}) {
  const cache=createForecastCache(storage);
  const canFetch=()=>window.AlertaChiraPrivacy?.allows('weather')===true;
  let current;
  let lastAttempt=0,attempts=[];
  function show(status,entry=null,busy=false) {
    render({allowed:canFetch(),status,entry,busy});
  }

  async function update({force=false}={}) {
    const id=currentDistrict();
    if(current?.district===id&&canFetch()&&navigator.onLine&&!window.AlertaChiraMode?.local&&!document.hidden)return;
    current?.abort();
    current=null;
    if(!canFetch()){
      cache.clear();
      show('El servicio meteorológico externo está desactivado.');
      return;
    }
    const saved=cache.get(id);
    const ready='Pronóstico disponible para '+districts.find(([district])=>district===id)?.[1]+'.';
    if(!navigator.onLine||window.AlertaChiraMode?.local){
      show(saved?'Sin conexión. Mostrando la última consulta guardada.':'Sin conexión y sin una consulta reciente para este distrito.',saved);
      return;
    }
    if(!force&&window.AlertaChiraMode?.value==='lite'){
      show(saved?'Copia de la última consulta.':'Pulsa Actualizar clima para consultar el pronóstico.',saved);
      return;
    }
    if(document.hidden){show('Consulta en pausa mientras la pestaña está oculta.',saved);return;}
    if(!force&&saved?.fresh){show(ready,saved);return;}
    const now=Date.now();
    attempts=attempts.filter(time=>now-time<60000);
    if(attempts.length>=12){show('Límite temporal de actualización. Vuelve a intentarlo en un minuto.',saved);return;}
    attempts.push(now);
    const request=new AbortController();
    request.district=id;
    current=request;
    lastAttempt=Date.now();
    show(saved?'Actualizando el pronóstico; la última consulta sigue visible.':'Cargando el pronóstico…',saved,true);
    try{
      const data=await readForecast(id,{signal:request.signal});
      if(request.signal.aborted)return;
      cache.set(id,data);
      show(ready,cache.get(id));
    }catch{
      if(!request.signal.aborted)show(saved?'No se pudo actualizar. Mostrando la última consulta guardada.':
        'No se pudo consultar el pronóstico. Puedes volver a intentarlo.',saved);
    }finally{
      if(current===request)current=null;
    }
  }

  function refreshVisible(){
    if(!document.hidden && navigator.onLine && canFetch() && !current &&
        Date.now()-lastAttempt>=weatherTTL && !cache.get(currentDistrict())?.fresh)void update();
  }
  window.addEventListener('chira-privacy-change',()=>void update());
  window.addEventListener('online',()=>void update({force:window.AlertaChiraMode?.value!=='lite'}));
  window.addEventListener('chira-mode-change',()=>void update());
  window.addEventListener('offline',()=>void update());
  document.addEventListener('visibilitychange',()=>{if(document.hidden){current?.abort();current=null;}else refreshVisible();});
  setInterval(refreshVisible,60000);
  return {update};
}
