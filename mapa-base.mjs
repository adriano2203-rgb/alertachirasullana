const origin='https://tiles.openfreemap.org';
const vectorSource='openmaptiles';
export const baseCredits=[
  {url:'https://openfreemap.org/',name:'OpenFreeMap'},
  {url:'https://www.openmaptiles.org/',name:'© OpenMapTiles'},
  {url:'https://www.openstreetmap.org/copyright',name:'© OpenStreetMap'},
];
const attribution=baseCredits.map(({url,name})=>`<a href="${url}">${name}</a>`).join(' · ');
const messages={
  loading:'Cargando mapa base de OpenFreeMap…',
  ready:'Mapa base operativo · OpenFreeMap.',
  blocked:'Acceso al mapa base bloqueado. Puedes usar la cartografía local.',
  error:'Error del proveedor del mapa base. Puedes usar la cartografía local.',
  offline:'Sin conexión o en modo local. Solo se muestran las capas guardadas en este equipo.',
  coverage:'Cobertura insuficiente del mapa base para la vista actual. Las capas locales siguen disponibles.',
  consent:'Mapa base pendiente de autorización. Puedes explorar la cartografía local.',
  local:'Cartografía local. Puedes cargar el mapa base cuando lo necesites.',
  webgl:'Cartografía local. Este equipo no pudo iniciar WebGL.',
};

const directory=new URL('./vendor/maplibre/',import.meta.url);
let rendererRequest;

function loadScript(file){
  return new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src=new URL(file,directory);
    script.onload=resolve;
    script.onerror=()=>{script.remove();reject(Error('No se pudo cargar el visor vectorial.'));};
    document.head.append(script);
  });
}

function renderer(){
  rendererRequest??=(async()=>{
    if(!window.maplibregl){
      const style=document.createElement('link');
      style.rel='stylesheet';style.href=new URL('maplibre-gl.css',directory);
      document.head.append(style);
      try{await loadScript('maplibre-gl-csp.js');}catch(error){style.remove();throw error;}
      window.maplibregl.setWorkerUrl(new URL('maplibre-gl-csp-worker.js',directory).href);
      window.maplibregl.setWorkerCount(2);
    }
    if(!window.MaplibreGLLeaflet)await loadScript('leaflet-maplibre-gl.js');
    return window.MaplibreGLLeaflet.maplibreGL;
  })().catch(error=>{rendererRequest=null;throw error;});
  return rendererRequest;
}

function permittedRequest(value){
  const url=new URL(value);
  if(url.origin!==origin||url.username||url.password)throw Error('Origen cartográfico no autorizado.');
  return {url:url.href,credentials:'omit'};
}

async function styleFor(theme,signal){
  const response=await fetch(`${origin}/styles/${theme}`,{credentials:'omit',signal,redirect:'error'});
  if(!response.ok)throw Object.assign(Error('Estilo no disponible.'),{status:response.status});
  const style=await response.json();
  const source=style.sources?.[vectorSource];
  if(style.version!==8||source?.type!=='vector'||!Array.isArray(style.layers))throw Error('Estilo incompatible.');
  // Draw only the validated vector data. An image alone cannot mark the base as ready.
  style.sources={[vectorSource]:{type:'vector',url:permittedRequest(source.url).url}};
  style.layers=style.layers.filter(item=>item.type==='background'||item.source===vectorSource);
  return style;
}

function errorState(error){
  return [401,403,451].includes(error?.status)?'blocked':'error';
}

export function mapBase(map,status,onStatus){
  const container=map.getContainer();
  const action=document.createElement('button');
  action.type='button';
  action.className='map-base-action';
  action.hidden=true;
  status.after(action);
  let layer,controller,timeout,theme,failed,manual=false,closed=false;
  let generation=0;
  const desiredTheme=()=>document.documentElement.dataset.theme==='dark'?'dark':'positron';

  function report(state){
    if(status.dataset.mapBase===state)return;
    status.dataset.mapBase=state;
    status.textContent=messages[state];
    action.hidden=!['local','error','blocked','coverage'].includes(state);
    action.textContent=state==='local'?'Cargar mapa base':'Reintentar mapa base';
    onStatus?.(state);
  }

  function stop(){
    generation++;
    clearTimeout(timeout);
    timeout=undefined;
    controller?.abort();
    controller=null;
    if(layer){
      // Leaflet owns the overlays and remains usable without the background.
      layer.remove();
      layer=null;
    }
  }

  function fail(state){
    stop();
    failed=state;
    report(state);
  }

  function drawState(gl,current){
    if(current!==generation||!gl.loaded())return;
    clearTimeout(timeout);
    timeout=undefined;
    const rendered=gl.queryRenderedFeatures().some(feature=>feature.source===vectorSource);
    report(rendered?'ready':'coverage');
  }

  function awaitingData(){
    if(timeout!==undefined)return;
    report('loading');
    timeout=setTimeout(()=>fail('error'),16000);
  }

  async function start(nextTheme){
    theme=nextTheme;
    const current=++generation;
    controller=new AbortController();
    const signal=controller.signal;
    awaitingData();
    try{
      const probe=document.createElement('canvas').getContext('webgl2');
      if(!probe){fail('webgl');return;}
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      const [makeLayer,style]=await Promise.all([renderer(),styleFor(theme,signal)]);
      if(current!==generation)return;
      layer=makeLayer({
        style,interactive:false,renderWorldCopies:false,fadeDuration:0,
        pixelRatio:Math.min(window.devicePixelRatio||1,1.5),
        attributionControl:{customAttribution:attribution},transformRequest:permittedRequest,
      });
      // A GPU can pass probing and still fail when the renderer creates its context.
      const remove=layer.onRemove;
      layer.onRemove=function(leafletMap){
        if(this.getMaplibreMap())remove.call(this,leafletMap);
        else this.getContainer()?.remove();
      };
      layer.addTo(map);
      const gl=layer.getMaplibreMap();
      const canvas=gl.getCanvas();
      canvas.setAttribute('aria-hidden','true');
      canvas.removeAttribute('tabindex');
      gl.on('error',event=>{
        if(current===generation)queueMicrotask(()=>{if(current===generation)fail(errorState(event.error));});
      });
      gl.on('webglcontextlost',()=>{if(current===generation)fail('webgl');});
      gl.on('sourcedataloading',event=>{
        if(current===generation&&event.sourceId===vectorSource&&event.sourceDataType==='content')awaitingData();
      });
      gl.on('idle',()=>drawState(gl,current));
    }catch(error){
      if(current===generation)fail(errorState(error));
    }
  }

  function update(){
    if(closed)return;
    const nextTheme=desiredTheme();
    let pause;
    if(!navigator.onLine||window.AlertaChiraMode?.local)pause='offline';
    else if(!window.AlertaChiraPrivacy?.allows('map'))pause='consent';
    else if(!container.clientWidth||!container.clientHeight||
        (window.AlertaChiraMode?.value==='lite'&&!manual))pause='local';
    if(pause){
      if(controller||layer)stop();
      failed=undefined;
      if(pause==='consent'||pause==='offline')manual=false;
      report(pause);
    }else if(!failed&&(!controller||theme!==nextTheme)){
      if(controller||layer)stop();
      void start(nextTheme);
    }
  }

  action.addEventListener('click',()=>{
    stop();
    failed=undefined;
    manual=true;
    container.focus({preventScroll:true});
    update();
  });
  const events=['chira-privacy-change','chira-mode-change','online','offline'];
  for(const event of events)window.addEventListener(event,update);
  const resize=new ResizeObserver(update);
  resize.observe(container);
  const appearance=new MutationObserver(update);
  appearance.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  map.once('unload',()=>{
    // Leaflet removes its own layers after the unload event.
    closed=true;
    generation++;
    clearTimeout(timeout);
    controller?.abort();
    for(const event of events)window.removeEventListener(event,update);
    resize.disconnect();
    appearance.disconnect();
    action.remove();
  });
  update();
}
