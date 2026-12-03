/* El build inyecta la lista de archivos públicos y la huella del artefacto. */
const OFFLINE = /* BUILD_OFFLINE */ null;
if (!OFFLINE) throw new Error('Ejecuta npm run build y sirve dist.');

const core = new Set(OFFLINE.core);
const audio = new Set(OFFLINE.audio);
const root = new URL(self.registration.scope);
const urlFor = path => new URL(path,root).href;

importScripts('./lite-packs.js');
const inflightAudio=new Map();
const privatePages=new Set(['colegios','mi-plan','reporte-admin','academy-docente','sentinel-admin']);
const versioned=path=>/\.(?:css|woff2|m?js|png|webp)$/.test(path);
const runtimePublic=new Set(['sentinel-snapshot']);
// External map tiles and private API queries never enter the downloadable inventory.
const noCache=/\b(?:no-store|private)\b/i;

function cacheable(response,path){
  if(response?.status!==200||!response.url||new URL(response.url).origin!==root.origin||
    noCache.test(response.headers.get('Cache-Control')||'')||response.headers.get('Vary')?.includes('*'))return false;
  const type=response.headers.get('Content-Type')||'';
  return !type.includes('text/html')||path.endsWith('.html');
}

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(OFFLINE.key).then(cache=>cache.addAll(OFFLINE.boot.map(path=>
    new Request(urlFor(path),{credentials:'omit'})))));
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(key=>key.startsWith('alerta-chira-v')&&key!==OFFLINE.key).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});

async function cacheAudio(cache,path,local){
  const href=urlFor(path);
  const saved=(await cache.match(href))||await liteSaved(path);
  if(saved)return saved;
  if(local)return new Response(null,{status:503});
  if(!inflightAudio.has(path)){
    const work=(async()=>{
      const result=await fetch(href,{credentials:'omit'});
      if(cacheable(result,path))await cache.put(href,result.clone()).catch(()=>{});
      return result;
    })().finally(()=>inflightAudio.delete(path));
    inflightAudio.set(path,work);
  }
  return (await inflightAudio.get(path)).clone();
}

async function prepareAudio(files){
  const cache=await caches.open(OFFLINE.key);
  const local=(await liteRead()).mode==='offline';
  for(const path of files) if(!(await cacheAudio(cache,path,local)).ok)throw Error('audio');
}

self.addEventListener('message',event=>{
  if(event.data?.type!=='prepare-audio'||!event.ports[0])return;
  const files=Array.isArray(event.data.files)?[...new Set(event.data.files)].filter(path=>audio.has(path)):[];
  event.waitUntil(prepareAudio(files).then(()=>event.ports[0].postMessage({ready:files.length>0}),
    ()=>event.ports[0].postMessage({ready:false})));
});

async function serveAudio(cache,path,request,local){
  let response;
  try{response=await cacheAudio(cache,path,local);}
  catch{return new Response(null,{status:503});}
  const range=request.headers.get('Range');
  if(!response.ok||!range)return response;
  const bytes=await response.arrayBuffer();
  const length=bytes.byteLength;
  const match=/^bytes=(\d*)-(\d*)$/.exec(range);
  const invalid=()=>new Response(null,{status:416,headers:{'Content-Range':`bytes */${length}`}});
  if(!match||(!match[1]&&!match[2]))return invalid();
  const start=match[1]?Number(match[1]):Math.max(0,length-Number(match[2]));
  const end=match[1]&&match[2]?Math.min(Number(match[2]),length-1):length-1;
  if(start>=length||end<start)return invalid();
  return new Response(bytes.slice(start,end+1),{status:206,headers:{
    'Content-Type':'audio/mpeg','Accept-Ranges':'bytes','Content-Length':end-start+1,
    'Content-Range':`bytes ${start}-${end}/${length}`,
  }});
}

async function findStatic(cache,path){
  return (await cache.match(urlFor(path)))||await liteSaved(path);
}

function navigationResponse(saved,force=false){
  if(!saved||!force&&!saved.redirected)return saved;
  const headers=new Headers(saved.headers);
  headers.delete('Content-Encoding');
  headers.delete('Content-Length');
  return new Response(saved.body,{status:saved.status,statusText:saved.statusText,headers});
}

async function fallback(cache,path,request,local){
  const saved=await findStatic(cache,path);
  if(saved)return request.mode==='navigate'?navigationResponse(saved):saved;
  if(request.mode==='navigate'){
    const center=await findStatic(cache,'offline-centro.html');
    if(center)return navigationResponse(center,true);
  }
  return new Response(local?'Recurso sin descargar.':'Recurso no disponible.',{status:503});
}

async function publicData(path,request,local){
  const cache=await caches.open(litePublic);
  const key=urlFor(path);
  let failure;
  if(!local){
    try{
      const response=await fetch(key,{credentials:'omit',signal:AbortSignal.timeout(6500)});
      if(!response.ok)failure=response;
      if(cacheable(response,path)&&response.headers.get('Content-Type')?.includes('application/json')){
        const body=await response.clone().arrayBuffer();
        if(body.byteLength<=262144){
          const headers=new Headers({'Content-Type':'application/json','X-Chira-Fetched-At':new Date().toISOString()});
          await cache.put(key,new Response(body,{headers})).catch(()=>{});
        }
        return response;
      }
    }catch{}
  }
  const saved=await cache.match(key);
  if(!saved)return failure??new Response(null,{status:503});
  const headers=new Headers(saved.headers);
  headers.set('X-Chira-Offline','1');
  return new Response(saved.body,{headers});
}

self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||request.headers.has('Authorization')||request.headers.has('apikey'))return;
  const url=new URL(request.url);
  if(url.origin!==root.origin||!url.pathname.startsWith(root.pathname))return;
  if(['code','error','error_code','error_description','token','access_token','apikey','password','receipt'].some(key=>url.searchParams.has(key)))return;
  let path=url.pathname.slice(root.pathname.length)||'index.html';
  if(request.mode==='navigate'&&!path.includes('.')&&core.has(path+'.html'))path+='.html';
  const privateView=request.mode==='navigate'&&privatePages.has(path.replace(/\.html$/,''));
  if(!core.has(path)&&!audio.has(path)&&!runtimePublic.has(path)&&!privateView)return;
  event.respondWith((async()=>{
    const local=(await liteRead().catch(()=>({mode:'standard'}))).mode==='offline';
    const cache=await caches.open(OFFLINE.key);
    if(privateView){
      if(!local){try{return await fetch(request);}catch{}}
      return fallback(cache,'offline-centro.html',request,true);
    }
    if(runtimePublic.has(path))return publicData(path,request,local);
    if(audio.has(path))return serveAudio(cache,path,request,local);
    if(local)return fallback(cache,path,request,true);
    if(versioned(path)){
      const saved=await cache.match(urlFor(path));
      if(saved)return saved;
    }
    try{
      const response=await fetch(request);
      if(cacheable(response,path))await cache.put(urlFor(path),response.clone()).catch(()=>{});
      if(response.status<500)return response;
    }catch{}
    return fallback(cache,path,request,false);
  })());
});

// RFC Web Push. The payload carries a deduplication token and an expiry, without message details.
const deliveryCache='chira-alerts-push-v1';
const tokenPattern=/^[a-f0-9]{32}$/;
const tagPrefix='chira-alerts-';
let pushChain=Promise.resolve();

async function acceptPush(payload){
  if(payload?.v!==1||typeof payload.tag!=='string'||!tokenPattern.test(payload.tag)||
    !Number.isSafeInteger(payload.expires)||payload.expires<=Date.now()||payload.expires>Date.now()+3700000)return;
  const tag=tagPrefix+payload.tag;
  const key=new URL('alerts-dedup/'+payload.tag,root).href;
  const cache=await caches.open(deliveryCache).catch(()=>null);
  if(cache){
    const previous=await cache.match(key);
    if(previous&&Number(previous.headers.get('Expires'))>Date.now())return;
  }
  if((await self.registration.getNotifications({tag})).length)return;
  await self.registration.showNotification('Alerta Chira',{
    body:'Hay una novedad en tu bandeja. Ábrela para consultar los detalles.',
    icon:urlFor('icon-192.png'),badge:urlFor('icon-192.png'),tag,renotify:false,
  });
  if(cache){
    await cache.put(key,new Response(null,{headers:{Expires:String(payload.expires)}}));
    const keys=await cache.keys();
    await Promise.all(keys.slice(0,Math.max(0,keys.length-100)).map(entry=>cache.delete(entry)));
  }
}

self.addEventListener('push',event=>{
  let data;
  try{data=event.data?.json();}catch{return;}
  pushChain=pushChain.catch(()=>{}).then(()=>acceptPush(data));
  event.waitUntil(pushChain);
});

self.addEventListener('notificationclick',event=>{
  const tag=event.notification.tag;
  if(!tag?.startsWith(tagPrefix)||!tokenPattern.test(tag.slice(tagPrefix.length)))return;
  event.notification.close();
  event.waitUntil((async()=>{
    const destination=urlFor('alerts.html');
    const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const existing=windows.find(client=>{
      const url=new URL(client.url);
      return url.origin===root.origin&&[new URL('alerts',root).pathname,new URL(destination).pathname].includes(url.pathname);
    });
    if(existing){
      existing.postMessage({type:'chira-alerts-push'});
      await existing.focus();
    }else await self.clients.openWindow(destination);
  })());
});

self.addEventListener('message',event=>{
  if(event.data?.type!=='academy-ready'||!event.ports[0])return;
  event.waitUntil(liteRead().then(state=>event.ports[0].postMessage({ready:Boolean(state.packs.academy)}),
    ()=>event.ports[0].postMessage({ready:false})));
});
