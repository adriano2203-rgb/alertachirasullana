import {snapshotData} from '../sentinel-modelo.mjs';

const upstream='https://raw.githubusercontent.com/adriano2203-rgb/alertachirasullana/sentinel-data/sentinel-snapshot.json';
const maxBytes=200000;

export async function onRequestGet(){
  let reason='request-options';
  try {
    const signal=AbortSignal.timeout(4500);
    reason='provider-network';
    const result=await fetch(upstream,{
      redirect:'manual',signal,cf:{cacheEverything:true,cacheTtl:300},
    });
    reason=result.ok?'size':'provider-'+result.status;
    if(!result.ok||Number(result.headers.get('Content-Length'))>maxBytes)throw new Error('Corte no disponible.');
    const bytes=await result.arrayBuffer();
    if(bytes.byteLength>maxBytes)throw new Error('Corte demasiado grande.');
    reason='schema';
    return Response.json(snapshotData(JSON.parse(new TextDecoder().decode(bytes))),{headers:{
      'Cache-Control':'public, max-age=300','X-Content-Type-Options':'nosniff',
    }});
  } catch {
    return Response.json({status:'unavailable',reason},{status:503,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  }
}
