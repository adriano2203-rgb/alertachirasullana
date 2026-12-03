import {districtNames} from './inteligencia-modelo.mjs';
import {validateTerritory} from './chira-360-modelo.mjs';
export {mapPaths,mapSource} from './chira-360-modelo.mjs';

let request;
export function territoryData(){
  request??=fetch(new URL('./assets/territorio/sullana.json',import.meta.url),{signal:AbortSignal.timeout(8000)})
    .then(response=>{
      if(!response.ok)throw new Error('Cartografía no disponible.');
      return response.json();
    }).then(validateTerritory).catch(error=>{
      request=undefined;
      throw error;
    });
  return request;
}

export async function addTerritorialLayer(map,leaflet,{checkbox,status,selected}){
  try {
    const data=await territoryData();
    const pane=map.createPane('district-boundaries');
    pane.style.zIndex='350';
    pane.style.pointerEvents='none';
    const layer=leaflet.geoJSON({
      type:'FeatureCollection',
      features:data.districts.map(({code,rings})=>({
        type:'Feature',properties:{code},geometry:{type:'Polygon',coordinates:rings},
      })),
    },{interactive:false,pane:'district-boundaries'});
    function repaint(){
      const name=selected();
      layer.setStyle(feature=>{
        const active=name===districtNames.get(feature.properties.code);
        return {color:active?'#1a6f55':'#507164',weight:active?2.5:1.5,
          fillColor:active?'#66a77f':'#c8e3d1',fillOpacity:active ? .21 : .12};
      });
      if(checkbox.checked)layer.addTo(map);
      else layer.remove();
    }
    checkbox.disabled=false;
    status.textContent='';
    checkbox.addEventListener('change',repaint);
    window.addEventListener('chira-district-change',repaint);
    repaint();
  } catch {status.textContent='Límites distritales no disponibles.';}
}

let leafletRequest;
export function loadLeaflet(){
  if(window.L)return Promise.resolve(window.L);
  if(!leafletRequest){
    leafletRequest=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      const style=document.createElement('link');
      style.rel='stylesheet';style.href='./vendor/leaflet/leaflet.css';
      script.src='./vendor/leaflet/leaflet.js';
      script.onload=()=>resolve(window.L);
      script.onerror=()=>{script.remove();style.remove();leafletRequest=null;reject(Error('Leaflet no disponible.'));};
      document.head.append(style,script);
    });
  }
  return leafletRequest;
}

export function mapBase(map,L,onStatus){
  const base=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
    maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  });
  const allowed=()=>navigator.onLine&&!window.AlertaChiraMode?.local&&window.AlertaChiraPrivacy?.allows('map');
  function update(){
    if(allowed()){
      if(!map.hasLayer(base)){onStatus('Cargando mapa base…');base.addTo(map);}
    }else{
      base.remove();
      onStatus(!navigator.onLine||window.AlertaChiraMode?.local?'Sin conexión. Se muestran las capas públicas disponibles en este equipo.':'Mapa base pendiente de autorización. Puedes explorar los límites locales.');
    }
  }
  let failed=false;
  base.on('loading',()=>{failed=false;});
  base.on('tileerror',()=>{if(allowed()){failed=true;onStatus('Error del proveedor del mapa base. Las capas locales siguen disponibles.');}});
  base.on('load',()=>{if(allowed()&&!failed)onStatus('Mapa base disponible. Cobertura analítica de los ocho distritos de Sullana.');});
  for(const event of ['chira-privacy-change','chira-mode-change','online','offline'])window.addEventListener(event,update);
  map.once('unload',()=>{for(const event of ['chira-privacy-change','chira-mode-change','online','offline'])window.removeEventListener(event,update);});
  update();
  return base;
}

export function fitTerritory(map,districts,code){
  const positions=districts.filter(item=>!code||item.code===code).flatMap(item=>item.rings[0].map(([lon,lat])=>[lat,lon]));
  if(positions.length)map.fitBounds(positions,{padding:[30,32],maxZoom:14,animate:false});
}
