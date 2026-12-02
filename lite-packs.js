/* Public downloads. This classic script is loaded by the service worker. */
const liteDownloads='chira-lite-content-v1';
const litePublic='chira-lite-open-data-v1';
const liteMeta=urlFor('__chira_lite_state__');
const liteBlob=hash=>urlFor('__chira_lite_blob__/'+hash);
let liteQueue=Promise.resolve();
let liteState;
const liteActive=new Map();

async function liteRead(){
  liteState??=(async()=>{
    const store=await caches.open(liteDownloads);
    const response=await store.match(liteMeta);
    return response?await response.json():{mode:'standard',packs:{}};
  })().catch(error=>{liteState=null;throw error;});
  return liteState;
}

async function liteWrite(state){
  const store=await caches.open(liteDownloads);
  await store.put(liteMeta,new Response(JSON.stringify(state),{headers:{'Content-Type':'application/json'}}));
  liteState=Promise.resolve(state);
}

function liteInventory(state){
  const retained=new Map();
  for(const pack of Object.values(state.packs)){
    for(const asset of Object.values(pack.files))retained.set(asset.key,asset.bytes);
  }
  return retained;
}

async function litePrune(state){
  const store=await caches.open(liteDownloads);
  const kept=liteInventory(state);
  await Promise.all((await store.keys()).filter(request=>{
    const start=urlFor('__chira_lite_blob__/');
    return request.url.startsWith(start)&&!kept.has(request.url.slice(start.length));
  }).map(request=>store.delete(request)));
}

function liteSummary(state){
  const packages=Object.entries(OFFLINE.packages).map(([id,def])=>{
    const local=state.packs[id];
    return {id,title:def.title,group:def.group,href:def.href,bytes:def.bytes,edition:def.edition,
      savedAt:local?.savedAt??null,savedEdition:local?.edition??null,update:Boolean(local&&local.signature!==def.signature)};
  });
  return {packages,mode:state.mode,bytes:[...liteInventory(state).values()].reduce((a,b)=>a+b,0)};
}

async function liteSaved(path){
  const state=await liteRead();
  const latest=OFFLINE.entryMap[path]?.key;
  const store=await caches.open(liteDownloads);
  if(latest&&Object.values(state.packs).some(pack=>pack.files[path]?.key===latest)){
    const exact=await store.match(liteBlob(latest));
    if(exact)return exact;
  }
  const older=Object.values(state.packs).sort((a,b)=>b.savedAt-a.savedAt).find(pack=>pack.files[path]);
  return older?store.match(liteBlob(older.files[path].key)):null;
}

const liteFailures={
  unavailable:'Un recurso no llegó completo. Vuelve a intentarlo con conexión.',
  release:'Hay una edición nueva de Alerta Chira. Cierra las demás pestañas y vuelve a abrir la página.',
  canceled:'Se canceló la descarga.',
  quota:'El navegador no tiene espacio para completar la descarga.',
  storage:'No se pudo acceder al almacenamiento de este navegador.',
};

async function liteFetch(href,signal){
  try{
    return await fetch(href,{credentials:'omit',signal,cache:'reload'});
  }catch{
    throw new Error('unavailable');
  }
}

async function liteResponse(path,asset,signal){
  const href=urlFor(path);
  const runtime=await caches.open(OFFLINE.key);
  const response=(await runtime.match(href))||await liteFetch(href,signal);
  if(!cacheable(response,path))throw new Error('unavailable');
  const body=await response.clone().arrayBuffer();
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',body)),n=>n.toString(16).padStart(2,'0')).join('');
  if(body.byteLength!==asset.bytes||!digest.startsWith(asset.key)){
    if(!(await runtime.match(href)))throw new Error('release');
    const retry=await liteFetch(href,signal);
    if(!cacheable(retry,path))throw new Error('unavailable');
    const second=await retry.clone().arrayBuffer();
    const retryHash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',second)),n=>n.toString(16).padStart(2,'0')).join('');
    if(second.byteLength!==asset.bytes||!retryHash.startsWith(asset.key))throw new Error('release');
    return retry;
  }
  return response;
}

async function liteDownload(id,controller,port){
  const definition=OFFLINE.packages[id];
  const old=await liteRead();
  if(old.mode==='offline')throw new Error('unavailable');
  if(old.packs[id]?.signature===definition.signature)return liteSummary(old);
  const store=await caches.open(liteDownloads);
  let finished=0;
  const files={};
  try {
    for(const path of definition.files){
      if(controller.signal.aborted)throw new Error('canceled');
      const asset=OFFLINE.entryMap[path];
      const target=liteBlob(asset.key);
      if(!(await store.match(target)))await store.put(target,await liteResponse(path,asset,controller.signal));
      files[path]=asset;
      port.postMessage({progress:++finished,total:definition.files.length});
    }
    if(controller.signal.aborted)throw new Error('canceled');
    const state={...old,packs:{...old.packs,[id]:{signature:definition.signature,edition:definition.edition,savedAt:Date.now(),files}}};
    await liteWrite(state);
    await litePrune(state).catch(()=>{});
    return liteSummary(state);
  }catch(error){
    await litePrune(old).catch(()=>{});
    if(controller.signal.aborted)throw new Error('canceled');
    throw error;
  }
}

async function liteChanged(){
  for(const client of await self.clients.matchAll({type:'window',includeUncontrolled:true})){
    client.postMessage({type:'chira-lite-changed'});
  }
}

self.addEventListener('message',event=>{
  const {type,id,mode}=event.data||{};
  const port=event.ports[0];
  if(type==='lite-cancel'){liteActive.get(id)?.abort();return;}
  if(!port||!['lite-list','lite-load','lite-remove','lite-mode'].includes(type))return;
  if(['lite-load','lite-remove'].includes(type)&&!Object.hasOwn(OFFLINE.packages,id)){
    port.postMessage({error:liteFailures.storage});return;
  }
  if(type==='lite-load'&&liteActive.has(id)){
    port.postMessage({error:'Este contenido se está guardando en otra pestaña.'});return;
  }
  const controller=type==='lite-load'?new AbortController():null;
  if(controller)liteActive.set(id,controller);
  const action=async()=>{
    try{
      const state=await liteRead();
      let summary;
      if(type==='lite-mode'&&['standard','lite','offline'].includes(mode)){
        await liteWrite({...state,mode});
      }else if(type==='lite-load'){
        summary=await liteDownload(id,controller,port);
      }else if(type==='lite-remove'&&state.packs[id]){
        const next={...state,packs:{...state.packs}};
        delete next.packs[id];
        await liteWrite(next);
        await litePrune(next).catch(()=>{});
      }
      port.postMessage({data:summary||liteSummary(await liteRead())});
      if(type!=='lite-list')await liteChanged().catch(()=>{});
    }catch(error){
      port.postMessage({error:liteFailures[error?.name==='QuotaExceededError'?'quota':error?.message]||liteFailures.storage});
    }finally{
      if(controller)liteActive.delete(id);
    }
  };
  liteQueue=liteQueue.then(action,action);
  event.waitUntil(liteQueue);
});
