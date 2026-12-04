import {snapshotData} from '../sentinel-modelo.mjs';

const upstream='https://raw.githubusercontent.com/adriano2203-rgb/alertachirasullana/sentinel-data/sentinel-snapshot.json';
const maxBytes=200000;

export async function onRequestGet(){
  let reason='provider-network';
  try {
    // Workers accepts manual redirects. A redirect is a failed source check.
    const result=await fetch(upstream,{
      redirect:'manual',signal:AbortSignal.timeout(4500),cf:{cacheEverything:true,cacheTtl:300},
    });
    if(!result.ok){reason='provider-http';throw Error();}
    reason='size';
    if(Number(result.headers.get('Content-Length'))>maxBytes)throw Error();
    const reader=result.body.getReader();
    const chunks=[];
    let length=0;
    while(true){
      const {value,done}=await reader.read();
      if(done)break;
      length+=value.length;
      if(length>maxBytes){await reader.cancel();throw Error();}
      chunks.push(value);
    }
    reason='schema';
    const raw=JSON.parse(await new Blob(chunks).text());
    if(Number.isFinite(raw.fetchedAt)&&Date.now()-raw.fetchedAt>48*3600000){reason='expired';throw Error();}
    const data=snapshotData(raw);
    if(!Object.keys(data.weather).length)throw Error();
    return Response.json(data,{headers:{'Cache-Control':'public, max-age=300',
      'X-Chira-Freshness':Date.now()-data.fetchedAt>6*3600000?'stale':'recent','X-Content-Type-Options':'nosniff'}});
  } catch {
    return Response.json({status:'unavailable',reason},{status:503,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  }
}
