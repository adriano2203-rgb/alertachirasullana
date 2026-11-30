import {districts,districtNames,isoDay} from './inteligencia-modelo.mjs';

export const districtPreference='alerta-chira-v2:district';
export const mapSource={name:'MEF · Límites distritales del INEI',
  url:'https://ws.mineco.gob.pe/server/rest/services/cartografia_base_limites/MapServer/3'};
export const censusSource={name:'INEI · Censo 2017 (Cuadro 2 del plan provincial)',
  url:'https://sigrid.cenepred.gob.pe/sigridv3/documento/21359'};

export function districtFrom(url,storage) {
  const requested=new URL(url).searchParams.get('distrito');
  if(districtNames.has(requested))return requested;
  try {
    const saved=JSON.parse(storage.getItem(districtPreference));
    const match=districts.find(([,name])=>name===saved);
    if(match)return match[0];
  } catch { /* Storage is optional. */ }
  return '200601';
}

export function profileURL(href,code) {
  const url=new URL(href);
  url.search='';
  url.searchParams.set('distrito',code);
  url.hash='';
  return url;
}

export function validateTerritory(data) {
  const codes=new Set();
  if(!isoDay(data?.consulted)||!Array.isArray(data.districts)||data.districts.length!==districtNames.size)
    throw new Error('Catálogo territorial incompleto.');
  for(const {code,capital,population,rings} of data.districts){
    if(!districtNames.has(code)||codes.has(code)||typeof capital!=='string'||!capital.trim()||
        !Number.isInteger(population)||population<1||!Array.isArray(rings)||!rings.length)
      throw new Error('Ficha territorial inválida.');
    for(const ring of rings){
      if(!Array.isArray(ring)||ring.length<4||
          !ring.every(point=>Array.isArray(point)&&point.length===2&&point.every(Number.isFinite)&&
            point[0]>=-82&&point[0]<=-79&&point[1]>=-6&&point[1]<=-3)||
          ring[0][0]!==ring.at(-1)[0]||ring[0][1]!==ring.at(-1)[1])
        throw new Error('Límite distrital inválido.');
    }
    codes.add(code);
  }
  return data;
}

function contains(ring,lat,lon) {
  let inside=false;
  for(let i=1;i<ring.length;i++){
    const [a,b]=ring[i-1], [x,y]=ring[i];
    if((b>lat)!==(y>lat)&&lon<(x-a)*(lat-b)/(y-b)+a)inside=!inside;
  }
  return inside;
}

function clearsBoundary(ring,lat,lon,distance) {
  const degreesLatitude=111320;
  const degreesLongitude=degreesLatitude*Math.cos(lat*Math.PI/180);
  const limit=distance**2;
  for(let i=1;i<ring.length;i++){
    const [a,b]=ring[i-1], [x,y]=ring[i];
    const ax=(a-lon)*degreesLongitude, ay=(b-lat)*degreesLatitude;
    const dx=(x-a)*degreesLongitude, dy=(y-b)*degreesLatitude;
    const length=dx**2+dy**2;
    const t=length?Math.min(1,Math.max(0,-(ax*dx+ay*dy)/length)):0;
    if((ax+t*dx)**2+(ay+t*dy)**2<=limit)return false;
  }
  return true;
}

export function locateDistrict(profiles,{latitude,longitude,accuracy}) {
  if(![latitude,longitude,accuracy].every(Number.isFinite)||accuracy<0)return null;
  const matches=profiles.filter(({rings})=>contains(rings[0],latitude,longitude)&&
    !rings.slice(1).some(ring=>contains(ring,latitude,longitude)));
  if(matches.length!==1)return null;
  const [match]=matches;
  const boundaryAllowance=35;
  return match.rings.every(ring=>clearsBoundary(ring,latitude,longitude,accuracy+boundaryAllowance))?
    match.code:null;
}

export function mapPaths(profiles,width=560,height=400) {
  const points=profiles.flatMap(profile=>profile.rings.flat());
  const xs=points.map(([x])=>x), ys=points.map(([,y])=>y);
  const x0=Math.min(...xs), x1=Math.max(...xs), y0=Math.min(...ys), y1=Math.max(...ys);
  const aspect=Math.cos((y0+y1)/2*Math.PI/180);
  const scale=Math.min((width-32)/((x1-x0)*aspect),(height-32)/(y1-y0));
  const offsetX=(width-(x1-x0)*scale*aspect)/2, offsetY=(height-(y1-y0)*scale)/2;
  return profiles.map(({code,rings})=>[code,rings.map(ring=>
    ring.map(([x,y],i)=>(i?'L':'M')+((x-x0)*scale*aspect+offsetX).toFixed(1)+' '+
      ((y1-y)*scale+offsetY).toFixed(1)).join('')+'Z').join('')]);
}

export function districtSeries(series,district) {
  return series.map(item=>({...item,rows:item.rows.filter(row=>row.district===district).sort((a,b)=>a.week-b.week)}))
    .filter(item=>item.rows.length);
}

export function latestCut(series,disease,mode) {
  let latest=null;
  for(const item of series){
    if(item.disease!==disease||item.mode!==mode)continue;
    for(const row of item.rows){
      if(!latest||item.year>latest.series.year||
          (item.year===latest.series.year&&row.week>latest.row.week)||
          (item.year===latest.series.year&&row.week===latest.row.week&&
            ((row.source||item.source).published||'')>((latest.row.source||latest.series.source).published||'')))
        latest={series:item,row};
    }
  }
  return latest;
}
