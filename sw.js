/* El build inyecta la lista de archivos públicos y la huella del artefacto. */
const OFFLINE = /* BUILD_OFFLINE */ null;
if (!OFFLINE) throw new Error('Ejecuta npm run build y sirve dist.');

const core = new Set(OFFLINE.core);
const audio = new Set(OFFLINE.audio);
const root = new URL(self.registration.scope);
const urlFor = path => new URL(path,root).href;

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(OFFLINE.key).then(cache=>cache.addAll([...core].map(urlFor))));
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const versions=await caches.keys();
    await Promise.all(versions.filter(key=>key.startsWith('alerta-chira-v')&&key!==OFFLINE.key).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});

async function cacheAudio(cache, path) {
  const href=urlFor(path);
  const saved=await cache.match(href);
  if (saved) return saved;
  const response=await fetch(href);
  if (response.ok && response.status===200) await cache.put(href,response.clone());
  return response;
}

self.addEventListener('message',event=>{
  if (event.data?.type!=='prepare-audio' || !event.ports[0]) return;
  const files=Array.isArray(event.data.files) ? [...new Set(event.data.files)].filter(path=>audio.has(path)) : [];
  event.waitUntil((async()=>{
    try {
      const cache=await caches.open(OFFLINE.key);
      for (const path of files) if (!(await cacheAudio(cache,path)).ok) throw new Error();
      event.ports[0].postMessage({ready:files.length>0});
    } catch {
      event.ports[0].postMessage({ready:false});
    }
  })());
});

async function serveAudio(cache,path,request) {
  let response;
  try { response=await cacheAudio(cache,path); }
  catch { return new Response(null,{status:503}); }
  const range=request.headers.get('Range');
  if (!response.ok || !range) return response;
  const bytes=await response.arrayBuffer();
  const length=bytes.byteLength;
  const match=/^bytes=(\d*)-(\d*)$/.exec(range);
  const invalid=()=>new Response(null,{status:416,headers:{'Content-Range':`bytes */${length}`}});
  if (!match || (!match[1]&&!match[2])) return invalid();
  const start=match[1]?Number(match[1]):Math.max(0,length-Number(match[2]));
  const end=match[1]&&match[2]?Math.min(Number(match[2]),length-1):length-1;
  if (start>=length || end<start) return invalid();
  return new Response(bytes.slice(start,end+1),{status:206,headers:{
    'Content-Type':'audio/mpeg','Accept-Ranges':'bytes','Content-Length':end-start+1,
    'Content-Range':`bytes ${start}-${end}/${length}`,
  }});
}

async function offlineResponse(cache,path,request) {
  const saved=await cache.match(urlFor(path));
  if(saved && (request.mode!=='navigate'||!saved.redirected))return saved;
  if(saved && new URL(saved.url).origin===root.origin){
    // Pages redirige los .html a rutas limpias. La navegación requiere una respuesta nueva.
    const headers=new Headers(saved.headers);
    headers.delete('Content-Encoding');
    headers.delete('Content-Length');
    return new Response(saved.body,{status:saved.status,statusText:saved.statusText,headers});
  }
  return new Response('No disponible sin conexión.',{status:503});
}

self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||request.headers.has('Authorization'))return;
  const url=new URL(request.url);
  if(url.origin!==root.origin||!url.pathname.startsWith(root.pathname))return;
  if(['code','error','error_code','error_description','token','access_token'].some(key=>url.searchParams.has(key)))return;
  let path=url.pathname.slice(root.pathname.length) || 'index.html';
  if(request.mode==='navigate'&&!path.includes('.')&&core.has(path+'.html'))path+='.html';
  if(!core.has(path)&&!audio.has(path))return;

  event.respondWith((async()=>{
    const cache=await caches.open(OFFLINE.key);
    if(audio.has(path))return serveAudio(cache,path,request);
    try {
      const response=await fetch(request);
      if(response.status<500)return response;
    }catch{}
    return offlineResponse(cache,path,request);
  })());
});
