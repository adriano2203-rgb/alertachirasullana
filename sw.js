/* Alerta Chira · cache del contenido propio y degradación sin conexión.
   Las consultas meteorológicas, la geolocalización y los mapas requieren conexión.
*/
const VERSION='alerta-chira-v4.17.1';
const APP=['./','./index.html','./privacidad.js?v=4.12.0','./privacidad.css?v=4.12.0','./terminos.html','./assets/fonts/fonts.css','./assets/fonts/dm-sans-latin.woff2','./assets/fonts/dm-sans-latin-ext.woff2','./assets/fonts/manrope-latin.woff2','./assets/fonts/manrope-latin-ext.woff2','./lectura.css?v=4.12.0','./lectura.js?v=4.12.0','./salud-facil.html','./salud-facil-en.html','./salud-facil-pt.html','./salud-facil.css?v=4.12.0','./salud-facil.js?v=4.13.0','./assets/salud-facil/alarmas.mp3','./assets/salud-facil/dengue.mp3','./assets/salud-facil/leptospirosis.mp3','./assets/salud-facil/alarmas-en.mp3','./assets/salud-facil/dengue-en.mp3','./assets/salud-facil/leptospirosis-en.mp3','./assets/salud-facil/alarmas-pt.mp3','./assets/salud-facil/dengue-pt.mp3','./assets/salud-facil/leptospirosis-pt.mp3','./styles.css?v=4.17.0','./app.js?v=4.17.0','./portada.js?v=4.17.0','./vendor/gsap/gsap.min.js','./vendor/lenis/lenis.mjs','./vendor/lenis/lenis.css','./assets/fonts/instrument-serif.woff2','./assets/fonts/instrument-serif-italic.woff2','./zonas.css?v=4.8.0','./zonas-datos.js?v=4.8.0','./zonas.js?v=4.8.0','./assets/zonas/lugares-sullana.json','./vendor/leaflet/leaflet.css','./vendor/leaflet/leaflet.js','./vendor/leaflet/images/layers.png','./vendor/leaflet/images/layers-2x.png','./vendor/leaflet/images/marker-icon.png','./vendor/leaflet/images/marker-icon-2x.png','./vendor/leaflet/images/marker-shadow.png','./turnstile.js?v=4.6.1','./cloud.js?v=4.16.0','./colegios.html','./colegios.css?v=4.17.1','./colegios.js?v=4.17.1','./vendor/supabase/supabase.js?v=2.119.2','./barrio.html','./barrio.css?v=4.6.0','./barrio-datos.js?v=4.4.0','./barrio.js?v=4.12.0','./assets/barrio/aniego.mp3','./assets/barrio/criaderos.mp3','./assets/barrio/agua.mp3','./avisos-salud.js?v=4.13.0','./avisos-salud.css?v=4.13.0','./avisos-admin.js?v=4.13.0','./mi-plan.html','./mi-plan.css?v=4.15.0','./mi-plan.js?v=4.14.0','./cuenta-sesion.js?v=4.16.0','./mi-cuenta.js?v=4.16.0','./salud.html','./salud.css?v=4.6.0','./salud.js?v=4.13.0','./salud-datos.js?v=4.12.0','./salud-semanas.js?v=4.6.0','./privacidad.html','./manifest.json','./icon-192.png','./icon-512.png','./icon-maskable-512.png','./apple-touch-icon.png','./assets/portada/rio-chira-760.webp','./assets/portada/rio-chira-1440.webp'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(VERSION).then(cache=>cache.addAll(APP)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('alerta-chira-')&&k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
async function cachedAudioRange(cache, request){
  const cached = await cache.match(request,{ignoreSearch:true,ignoreVary:true});
  if(!cached)return fetch(request);
  const bytes = await cached.arrayBuffer();
  const length = bytes.byteLength;
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('Range'));
  if(!range || (!range[1]&&!range[2]))return new Response(null,{status:416,headers:{'Content-Range':`bytes */${length}`}});
  const start = range[1]?Number(range[1]):Math.max(0,length-Number(range[2]));
  const end = range[1]&&range[2]?Math.min(Number(range[2]),length-1):length-1;
  if(start>=length || end<start)return new Response(null,{status:416,headers:{'Content-Range':`bytes */${length}`}});
  return new Response(bytes.slice(start,end+1),{status:206,headers:{
    'Content-Type':'audio/mpeg','Accept-Ranges':'bytes','Content-Length':end-start+1,
    'Content-Range':`bytes ${start}-${end}/${length}`
  }});
}
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method!=='GET'||req.headers.has('Authorization'))return;
  const url=new URL(req.url);
  if(url.origin!==self.location.origin||url.pathname.endsWith('/cloud-config.js'))return;
  const planPage=/\/mi-plan(?:\.html)?\/?$/.test(url.pathname);
  if(planPage && ['code','error','error_code','error_description'].some(key=>url.searchParams.has(key)))return;
  event.respondWith((async()=>{
    const cache=await caches.open(VERSION);
    if(req.headers.has('Range') && /\/assets\/(barrio|salud-facil)\/[a-z-]+\.mp3$/.test(url.pathname)){
      return cachedAudioRange(cache,req);
    }
    try{
      const response=await fetch(req);
      if(response.status===200)await cache.put(req,response.clone()).catch(()=>{});
      return response;
    }catch{
      const cached=await cache.match(planPage ? './mi-plan.html' : req,{ignoreSearch:true});
      if(cached)return cached;
      if(req.mode==='navigate')return await cache.match('./index.html')||Response.error();
      return Response.error();
    }
  })());
});
