import {createHash} from 'node:crypto';
import {posix} from 'node:path';
import {toolPaths} from '../chira-ai-knowledge.mjs';
import {districts} from '../inteligencia-modelo.mjs';

const edition='2026-12-02';
const help='salud-facil.html';
const assets='assets/territorio/';
const audio='assets/salud-facil/';
const leaflet=['vendor/leaflet/leaflet.js','vendor/leaflet/leaflet.css'];
const definitions=[
  ['dengue','Prevenir el dengue','Salud',help+'#reproducir-dengue',[help]],
  ['leptospirosis','Prevenir la leptospirosis','Salud',help+'#reproducir-leptospirosis',[help]],
  ['alarmas','Señales de alarma','Salud',help+'#alarmas',[help]],
  ['emergencias','Números de emergencia','Salud',help+'#atencion-ahora',[help]],
  ['directorios','Directorio sanitario','Salud','salud.html#lugares',['salud.html']],
  ['audios','Audios de prevención y alarma','Salud',help+'#reproducir-alarmas',[help,...['alarmas','dengue','leptospirosis'].map(name=>audio+name+'.mp3')]],
  ['academy','Lecciones y actividades de Academy','Educación','academy.html',['academy.html','lite-client.mjs']],
  ['barrio','Guía educativa del barrio','Educación','barrio.html',['barrio.html']],
  ['atlas','Atlas y cartografía local','Territorio','atlas.html?modo=lite#atlas-list',['atlas.html',...leaflet,assets+'sullana.json',assets+'atlas-agua.json',assets+'atlas-inundacion.json','inteligencia-publica.json']],
  ...districts.map(([code,name])=>['perfil-'+code,'Perfil de '+name,'Territorio','chira-360.html?distrito='+code,['chira-360.html',assets+'sullana.json','inteligencia-publica.json']]),
  ['intelligence','Intelligence · cortes publicados','Territorio','inteligencia.html#vigilancia',['inteligencia.html','inteligencia-publica.json']],
  ['sentinel','Sentinel · reglas y antecedentes','Territorio','sentinel.html',['sentinel.html','sentinel-reglas.json','inteligencia-publica.json','open-data/sentinel-archivo.json']],
  ['alerts','Archivo público de avisos','Servicios','alerts.html',['alerts.html','alerts-publico.json']],
  ['connect','Panorama público de Connect','Servicios','connect.html',['connect.html',...leaflet,assets+'sullana.json']],
  ['open','Catálogo y laboratorio de Chira Open','Territorio','open.html',['open.html','open-rag.mjs','open-chart.mjs','open-export.mjs','sentinel-modelo.mjs','open-data/sentinel-archivo.json',
    'open-data/catalog.json','open-data/documents.json','open-data/openapi.json','open-data/base-dengue-2026.json','open-data/base-lepto-2026.json',
    'open-data/poblacion-2017.json','open-data/exposicion-inundacion.json','open-data/establecimientos-renipress.json','open-data/ipress.geo.json']],
  ['chira-ai','Chira AI · Consulta documental','Educación','chira-ai.html',['chira-ai.html','open-chart.mjs',...Object.values(toolPaths)]],
  ['report','Borradores de Chira Report','Servicios','reporte.html',['reporte.html']],
];

export function cacheInventory(catalog,core,audios,build){
  const allowed=new Set([...core,...audios]);
  function closure(entries){
    const found=new Set();
    function visit(path){
      if(!allowed.has(path)||found.has(path))return;
      found.add(path);
      const source=catalog.get(path).toString('utf8');
      const rules=path.endsWith('.html')?[/<(?:script|link)\b[^>]*?\b(?:src|href)=["'](\.\/[^"']+)["']/gi]:
        path.endsWith('.mjs')?[/\bfrom\s*['"](\.\/[^'"]+)['"]/g]:[];
      for(const rule of rules){
        for(const [,relative] of source.matchAll(rule))visit(posix.normalize(posix.join(posix.dirname(path),relative.split(/[?#]/)[0])));
      }
    }
    entries.forEach(visit);
    return [...found].sort();
  }
  const boot=closure(['index.html','offline-centro.html','salud-facil.html','privacidad.html','terminos.html']);
  const entryMap=Object.fromEntries([...allowed].map(path=>{
    const blob=catalog.get(path);
    return [path,{key:createHash('sha256').update(blob).digest('hex').slice(0,32),bytes:blob.length}];
  }));
  const packages=Object.fromEntries(definitions.map(([id,title,group,href,entries])=>{
    if(entries.some(path=>!allowed.has(path)))throw Error('Paquete con recurso fuera de la lista pública: '+id);
    const files=closure(entries);
    const signature=createHash('sha256').update(files.map(path=>entryMap[path].key).join(':')).digest('hex').slice(0,16);
    const bytes=files.reduce((sum,path)=>sum+entryMap[path].bytes,0);
    return [id,{title,group,href,files,signature,bytes,edition}];
  }));
  return {boot,entryMap,packages,build};
}
