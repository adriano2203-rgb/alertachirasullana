import {selection} from '../../../../open-model.mjs';
import {districtNames} from '../../../../inteligencia-modelo.mjs';

const limits=new Map();
const minute=60000, windowLimit=60;
const originHeaders={'Access-Control-Allow-Origin':'*','X-Content-Type-Options':'nosniff'};
const respond=(body,status=200,headers={})=>Response.json(body,{status,headers:{...originHeaders,
  'Cache-Control':status===200?'public, max-age=120':'no-store',...headers}});
const fail=(status,code,message,headers)=>respond({error:{code,message}},status,headers);

export function allowRequest(key,now=Date.now()){
  if(!key)return true;
  const current=Math.floor(now/minute);
  const entry=limits.get(key);
  if(entry?.current===current){
    if(entry.count>=windowLimit)return false;
    entry.count++;
    return true;
  }
  if(limits.size>=1500){
    for(const [client,prior] of limits)if(prior.current!==current)limits.delete(client);
    if(limits.size>=1500)return false;
  }
  limits.set(key,{current,count:1});
  return true;
}

function checkedInputs(params){
  const allowed=new Set(['dataset','district','from','to','page','limit','sort']);
  const seen=new Set();
  for(const [key] of params){
    if(seen.has(key)||!allowed.has(key))return null;
    seen.add(key);
  }
  const get=key=>params.get(key)||'';
  const input={dataset:get('dataset'),district:get('district'),from:get('from'),to:get('to'),sort:get('sort')||'recent'};
  const page=params.get('page')??'1',limit=params.get('limit')??'25';
  if(!/^[a-z][a-z0-9-]{2,64}$/.test(input.dataset)||
     input.district&&!districtNames.has(input.district)||
     [input.from,input.to].some(year=>year&&!/^(?:19|20|21)\d{2}$/.test(year))||
     input.from&&input.to&&input.from>input.to||!['recent','oldest'].includes(input.sort)||
     !/^[1-9]\d{0,3}$/.test(page)||!/^[1-9]\d{0,2}$/.test(limit)||Number(limit)>100)return null;
  return {...input,page:Number(page),limit:Number(limit)};
}

export async function onRequest({request,env}){
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{...originHeaders,'Access-Control-Allow-Methods':'GET, OPTIONS'}});
  if(request.method!=='GET')return fail(405,'metodo','Usa GET.',{Allow:'GET, OPTIONS'});
  const url=new URL(request.url);
  if(url.search.length>512)return fail(400,'parametros','La consulta supera el tamaño permitido.');
  if(!allowRequest(request.headers.get('CF-Connecting-IP')))return fail(429,'frecuencia','Vuelve a intentarlo en un minuto.',{'Retry-After':'60'});
  const resource=url.pathname.replace(/\/$/,'').split('/').at(-1);
  if(!['catalog','rows'].includes(resource))return fail(404,'ruta','Consulta el catálogo o las filas del conjunto.');
  if(resource==='catalog'&&url.search)return fail(400,'parametros','El catálogo no recibe parámetros.');
  const params=resource==='rows'?checkedInputs(url.searchParams):null;
  if(resource==='rows'&&!params)return fail(400,'parametros','Revisa el conjunto, UBIGEO, periodo y paginación.');
  const read=async path=>{
    const response=await env.ASSETS.fetch(new URL('/open-data/'+path+'.json',url));
    if(!response.ok)throw Error('Archivo de publicación no disponible.');
    return response.json();
  };
  try{
    const manifest=await read('catalog');
    const datasets=manifest.datasets.filter(item=>item.access==='public');
    if(resource==='catalog')return respond({schema:manifest.schema,reviewed:manifest.reviewed,datasets});
    const metadata=datasets.find(item=>item.id===params.dataset);
    if(!metadata)return fail(404,'conjunto','El conjunto no está habilitado para la API pública.');
    const dataset=await read(metadata.id);
    if(dataset.version!==metadata.version)throw Error('Versión de datos en transición.');
    const rows=selection(dataset,params);
    const offset=(params.page-1)*params.limit;
    return respond({dataset:{id:metadata.id,version:metadata.version,source:metadata.source,variables:metadata.variables,
      license:metadata.license,limits:metadata.limits},page:params.page,limit:params.limit,total:rows.length,
      rows:rows.slice(offset,offset+params.limit)});
  }catch{return fail(503,'publicacion','El conjunto no está disponible en este momento.');}
}
