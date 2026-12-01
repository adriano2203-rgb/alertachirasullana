import {snapshotData} from '../sentinel-modelo.mjs';

const upstream='https://raw.githubusercontent.com/adriano2203-rgb/alertachirasullana/sentinel-data/sentinel-snapshot.json';
const maxBytes=200000;

export async function onRequestGet(){
  try {
    const result=await fetch(upstream,{
      redirect:'error',signal:AbortSignal.timeout(4500),cf:{cacheEverything:true,cacheTtl:300},
    });
    if(!result.ok||Number(result.headers.get('Content-Length'))>maxBytes)throw new Error('Corte no disponible.');
    const bytes=await result.arrayBuffer();
    if(bytes.byteLength>maxBytes)throw new Error('Corte demasiado grande.');
    return Response.json(snapshotData(JSON.parse(new TextDecoder().decode(bytes))),{headers:{
      'Cache-Control':'public, max-age=300','X-Content-Type-Options':'nosniff',
    }});
  } catch {
    return Response.json({status:'unavailable'},{status:503,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  }
}
