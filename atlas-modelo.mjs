import {districtNames,isoDay} from './inteligencia-modelo.mjs';

export const layers={
  limites:{title:'Límites de distrito',kind:'oficial',color:'#557768'},
  salud:{title:'Establecimientos sanitarios',kind:'oficial',color:'#197151'},
  incidencias:{title:'Incidencias moderadas',kind:'ciudadana',color:'#844ba1'},
  inundacion:{title:'Exposición a inundaciones',kind:'estimacion',color:'#a75c20'},
  agua:{title:'Ríos, canales y cuerpos de agua',kind:'cartografia',color:'#24729c'},
  infraestructura:{title:'Infraestructura pública',kind:'oficial',color:'#454780'},
  epidemiologia:{title:'Vigilancia epidemiológica',kind:'oficial',color:'#516ac3'},
  avisos:{title:'Avisos meteorológicos',kind:'estimacion',color:'#9c4b70'},
};

export const kinds={oficial:'Fuente oficial',ciudadana:'Observación ciudadana',estimacion:'Estimación oficial',cartografia:'Cartografía abierta'};
export const categories={
  distrito:'Distrito',hospital:'Hospital',centro:'Centro de salud',rio:'Río',canal:'Canal',quebrada:'Quebrada',dren:'Dren',
  cuerpo:'Cuerpo de agua',municipalidad:'Municipalidad',dengue:'Dengue',leptospirosis:'Leptospirosis',
  moderados:'Observaciones moderadas',exposicion:'Exposición distrital',pluvial:'Punto de inundación pluvial',
  fluvial:'Punto de inundación fluvial',lluvias:'Lluvias a corto plazo',
};
export const defaults=['limites','agua','salud','infraestructura'];
export const freshState=()=>({district:'',category:'',from:'',to:'',visible:new Set(defaults)});
export const normalized=value=>String(value??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim();
const day=value=>isoDay(value)?value:'';

export function stateFrom(href, fallback=''){
  const p=new URL(href).searchParams;
  const district=p.get('distrito');
  const layerList=p.get('capas');
  const category=p.get('categoria');
  return {
    district:districtNames.has(district)?district:district===null&&districtNames.has(fallback)?fallback:'',
    category:Object.hasOwn(categories,category)?category:'',
    from:day(p.get('desde')),to:day(p.get('hasta')),
    visible:new Set(layerList===null?defaults:layerList.split(',').filter(layer=>Object.hasOwn(layers,layer))),
  };
}

export function sharedURL(href,state){
  const result=new URL(href);
  result.search='';
  result.hash='';
  result.searchParams.set('distrito',state.district);
  result.searchParams.set('capas',Object.keys(layers).filter(layer=>state.visible.has(layer)).join(','));
  for(const [key,value] of [['categoria',state.category],['desde',state.from],['hasta',state.to]]){
    if(value)result.searchParams.set(key,value);
  }
  return result;
}

export const invalidDates=state=>Boolean(state.from&&state.to&&state.from>state.to);
export function inDate(date,state){
  return (!state.from&&!state.to)||Boolean(date&&(!state.from||date>=state.from)&&(!state.to||date<=state.to));
}

export function matches(record,state){
  if(!state.visible.has(record.layer)||invalidDates(state))return false;
  if(state.district&&!record.districts.includes(state.district))return false;
  if(state.category&&record.category!==state.category)return false;
  return record.intervalAggregated===true||inDate(record.date,state);
}

export function search(records,query,limit=8){
  const queryText=normalized(query);
  if(!queryText)return [];
  const terms=queryText.split(/\s+/);
  return records.map(record=>{
    const label=normalized(record.name);
    const context=label+' '+normalized(categories[record.category]||'');
    return {record,rank:label===queryText?3:label.startsWith(queryText)?2:terms.every(term=>context.includes(term))?1:0};
  }).filter(item=>item.rank>0).sort((a,b)=>b.rank-a.rank).slice(0,limit).map(item=>item.record);
}

export function extractModerated(rows){
  const dataset=[];
  const districts=new Map([...districtNames].map(([code,name])=>[name,code]));
  for(const raw of Array.isArray(rows)?rows.slice(0,200):[]){
    const district=districts.get(raw?.district);
    if(district&&isoDay(raw.observed_on))dataset.push({district,date:raw.observed_on});
  }
  return dataset;
}

export function moderatedGroups(rows,state){
  const counts=new Map();
  for(const item of rows){
    if(!inDate(item.date,state))continue;
    counts.set(item.district,(counts.get(item.district)||0)+1);
  }
  return counts;
}

export function clusterPoints(records,project,size=48){
  const grid=new Map();
  for(const record of records){
    const point=project(record.point);
    const key=Math.floor(point.x/size)+':'+Math.floor(point.y/size);
    if(!grid.has(key))grid.set(key,[]);
    grid.get(key).push(record);
  }
  const groups=[...grid.values()];
  const center=group=>project(group.reduce(([lat,lon],{point})=>[
    lat+point[0]/group.length,lon+point[1]/group.length,
  ],[0,0]));
  const gap=Math.min(36,size);
  const centers=groups.map(center);
  // Adjacent cells can have centers almost on top of each other.
  for(let i=0;i<groups.length;i++){
    for(let j=0;j<i;j++){
      if(Math.abs(centers[i].x-centers[j].x)>=gap||Math.abs(centers[i].y-centers[j].y)>=gap)continue;
      groups[j].push(...groups[i]);
      centers[j]=center(groups[j]);
      groups.splice(i,1);
      centers.splice(i,1);
      i=j-1;
      break;
    }
  }
  return groups;
}

export function coordinate(value){
  return Array.isArray(value)&&value.length===2&&value.every(Number.isFinite)&&
    value[0]>=-81.02&&value[0]<=-80.17&&value[1]>=-5.32&&value[1]<=-4.06;
}

const layouts={Point:0,LineString:1,MultiLineString:2,Polygon:2,MultiPolygon:3};
function geometryOK(geometry){
  let vertices=0;
  const depth=Object.hasOwn(layouts,geometry?.type)?layouts[geometry.type]:-1;
  const check=(array,level)=>{
    if(level===0){vertices++;return coordinate(array);}
    return Array.isArray(array)&&array.length>0&&array.length<=16000&&array.every(part=>check(part,level-1));
  };
  return depth>=0&&check(geometry.coordinates,depth)&&vertices<=30000;
}

export function validateSnapshot(data,allowed,max=300){
  if(data?.version!==1||!Array.isArray(data.records)||data.records.length>max)
    throw new Error('Formato cartográfico no admitido.');
  for(const record of data.records){
    if(typeof record?.name!=='string'||record.name.length<1||record.name.length>160||
      !allowed.includes(record.category)||!Array.isArray(record.districts)||!record.districts.length||
      record.districts.length>districtNames.size||!record.districts.every(code=>districtNames.has(code))||
      !(record.date===null||isoDay(record.date))||!geometryOK(record.geometry)||
      (Object.hasOwn(record,'description')&&(typeof record.description!=='string'||record.description.length>400))||
      (Object.hasOwn(record,'recommendation')&&(typeof record.recommendation!=='string'||record.recommendation.length>400)))
      throw new Error('Registro cartográfico inválido.');
  }
  return data.records;
}
