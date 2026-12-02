import {districts,isoDay,validateEditorial} from './inteligencia-modelo.mjs';

export const forecastDocs='https://open-meteo.com/en/docs';
export const weatherTTL=20*60*1000;
const maxAge=6*60*60*1000;
const cacheKey='alerta-chira-v2:inteligencia-meteo';
const limaTime=/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/;
const field=(value,min,max)=>Number.isFinite(value)&&min<=value&&value<=max ? value : null;

export async function readEditorial(fetcher=fetch) {
  const response=await fetcher('./inteligencia-publica.json',{signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw new Error('El catálogo editorial no se pudo cargar.');
  return validateEditorial(await response.json());
}

export function forecastRequest(district,{pastDays=0}={}) {
  const point=districts.find(([id])=>id===district);
  if(!point)throw new Error('Distrito no disponible.');
  const endpoint=new URL('https://api.open-meteo.com/v1/forecast');
  endpoint.search=new URLSearchParams({
    latitude:point[2],longitude:point[3],timezone:'America/Lima',forecast_days:7,
    current:'temperature_2m,relative_humidity_2m',
    daily:'precipitation_sum,precipitation_probability_max,temperature_2m_min,temperature_2m_max',
  });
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
    temperature:field(current.temperature_2m,-60,65),
    humidity:field(current.relative_humidity_2m,0,100),
    days:days.map((date,index)=>({
      date,rain:field(daily.precipitation_sum?.[index],0,1500),
      probability:field(daily.precipitation_probability_max?.[index],0,100),
      minimum:field(daily.temperature_2m_min?.[index],-60,65),
      maximum:field(daily.temperature_2m_max?.[index],-60,65),
    })),
  };
  if(result.temperature===null&&result.humidity===null&&result.days.every(day=>Object.values(day).slice(1).every(value=>value===null))){
    throw new Error('Pronóstico sin mediciones válidas.');
  }
  return result;
}

export async function readForecast(district,{fetcher=fetch,signal,pastDays=0}={}) {
  const timeout=AbortSignal.timeout(10000);
  const response=await fetcher(forecastRequest(district,{pastDays}),{signal:signal?AbortSignal.any([timeout,signal]):timeout});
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
        const {modelTime,temperature,humidity,days}=entry.data;
        // Check the cached representation with the same validator before displaying it.
        const normalized=normalizeForecast({
          current:{time:modelTime,temperature_2m:temperature,relative_humidity_2m:humidity},
          daily:{time:days.map(d=>d.date),precipitation_sum:days.map(d=>d.rain),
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
  let lastAttempt=0;
  function show(status,entry=null,busy=false) {
    render({allowed:canFetch(),status,entry,busy});
  }

  async function update({force=false}={}) {
    current?.abort();
    current=null;
    if(!canFetch()){
      cache.clear();
      show('El servicio meteorológico externo está desactivado.');
      return;
    }
    const id=currentDistrict();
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
    if(!force&&saved?.fresh){show(ready,saved);return;}
    const request=new AbortController();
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
  document.addEventListener('visibilitychange',refreshVisible);
  setInterval(refreshVisible,60000);
  return {update};
}
