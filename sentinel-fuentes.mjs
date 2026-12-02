import {createSources} from './atlas-fuentes.mjs';
import {api,configured} from './reporte-api.mjs';
import {districtNames,isoDay} from './inteligencia-modelo.mjs';
import {snapshotData,validateRules} from './sentinel-modelo.mjs';

export {weatherCredit} from './atlas-fuentes.mjs';
export const official=createSources();

export async function getRules(){
  const result=await fetch('./sentinel-reglas.json',{cache:'no-cache',signal:AbortSignal.timeout(6000)});
  if(!result.ok)throw new Error('Reglas no disponibles.');
  return validateRules(await result.json());
}

export async function scheduled(signal){
  const result=await fetch('./sentinel-snapshot',{credentials:'omit',signal:AbortSignal.any([signal,AbortSignal.timeout(6500)])});
  if(!result.ok)throw new Error('Corte programado no disponible.');
  const cached=result.headers.get('X-Chira-Offline')==='1';
  const cachedAt=result.headers.get('X-Chira-Fetched-At');
  const stamp=Date.parse(cachedAt);
  if(cached&&(!Number.isFinite(stamp)||Date.now()-stamp>30*86400000))throw Error('Copia demasiado antigua.');
  return {...snapshotData(await result.json(),cached?stamp:Date.now()),cached,cachedAt};
}

export async function moderated(){
  const rows=await createSources().community();
  return rows===null?{message:'El servicio de observaciones moderadas está desactivado.'}:{rows,fetchedAt:Date.now()};
}

export async function reportTotals(){
  if(!configured||!(await api({action:'status'})).statistics)return null;
  const {months}=await api({action:'statistics'});
  if(!Array.isArray(months))throw new Error('Corte de Chira Report inválido.');
  return months.filter(month=>isoDay(month?.month)&&Array.isArray(month.cells)).slice(0,24)
    .map(({month,cells})=>({month,cells:cells.filter(cell=>districtNames.has(String(cell?.district))&&
      Number.isSafeInteger(cell.count)&&cell.count>=5).map(({district,count})=>({district:String(district),count}))}))
    .sort((a,b)=>b.month.localeCompare(a.month))[0]??{month:null,cells:[]};
}
