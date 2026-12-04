import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateEditorial } from '../inteligencia-modelo.mjs';
import { mapPaths,validateTerritory } from '../chira-360-modelo.mjs';
import { staticEvents } from '../alerts-fuentes.mjs';
import { checkCurriculum } from '../academy-modelo.mjs';
import { validateRules } from '../sentinel-modelo.mjs';
import { validateSnapshot } from '../atlas-modelo.mjs';
import { cacheInventory } from './paquetes.mjs';
import { buildOpen } from './open-build.mjs';

const source = fileURLToPath(new URL('../',import.meta.url));
const destination = resolve(source,'dist');
const files = [
  "chira-ai.html", "chira-ai.css", "chira-ai.mjs", "chira-ai-policy.mjs", "chira-ai-knowledge.mjs",
  "core-estado.mjs", "core-publico.mjs", "open.html", "open.css", "open.mjs", "open-model.mjs", "open-chart.mjs", "open-export.mjs", "open-rag.mjs", "open-data/history.json", "open-data/openapi.json", "open-data/sentinel-archivo.json",
  "offline-centro.html", "lite.css", "lite.mjs", "lite-client.mjs", "lite-packs.js",
  "_headers", "_routes.json", "app.js", "alerts.html", "alerts.css", "alerts-modelo.mjs", "alerts-fuentes.mjs",
  "alerts-client.mjs", "alerts-nav.mjs", "alerts-panel.mjs", "alerts-ui.mjs", "alerts.mjs", "apple-touch-icon.png", "avisos-admin.js", "avisos-salud.css",
  "avisos-salud.js", "barrio-datos.js", "barrio.css", "barrio.html", "barrio.js",
  "cloud-config.js", "cloud.js", "datos-locales.js", "ecosistemas.js", "tema.js", "tema.css", "respaldo-privado.js", "offline.js", "colegios.css", "colegios.html", "colegios.js",
  "academy.html", "academy-docente.html", "academy.css", "academy.mjs", "academy-cursos.mjs", "academy-modelo.mjs", "academy-ui.mjs", "academy-docente.mjs", "assets/academy/",
  "connect.html", "connect.css", "connect.mjs", "connect-modelo.mjs", "connect-ui.mjs", "institucion-auth.js",
  "cuenta-sesion.js", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "index.html",
  "inteligencia.html", "inteligencia.css", "inteligencia.mjs", "inteligencia-modelo.mjs",
  "reporte.html", "report-drafts.mjs", "reporte-admin.html", "reporte.css", "reporte-api.mjs", "reporte.mjs", "reporte-admin.mjs",
  "inteligencia-fuentes.mjs", "inteligencia-ui.mjs", "inteligencia-publica.json",
  "chira-360.html", "chira-360.css", "chira-360.mjs", "chira-360-modelo.mjs",
  "sentinel.html", "sentinel.css", "sentinel.mjs", "sentinel-fuentes.mjs", "sentinel-modelo.mjs", "sentinel-reglas.json",
  "sentinel-admin.html", "sentinel-admin.mjs",
  "atlas.html", "atlas.css", "atlas.mjs", "atlas-modelo.mjs", "atlas-fuentes.mjs",
  "lectura.css", "lectura.js", "manifest.json", "mi-cuenta.js", "mi-plan.css",
  "mi-plan.html", "mi-plan.js", "privacidad.css", "privacidad.html", "privacidad.js", "producto.mjs", "producto.css", "cartografia.mjs", "mapa-base.mjs",
  "salud-datos.js", "salud-facil-en.html", "salud-facil-pt.html", "salud-facil.css", "salud-facil.html",
  "salud-facil.js", "salud-semanas.js", "salud.css", "salud.html", "salud.js",
  "styles.css", "sw.js", "terminos.html", "turnstile.js", "zonas-datos.js",
  "zonas.css", "zonas.js",
  "registro-reto-worker.js", "avisos", "vendor/leaflet",
  "assets/barrio/", "assets/fonts/", "assets/salud-facil/", "assets/territorio/", "assets/zonas/", "vendor/altcha/index.js", "vendor/altcha/helpers.js", "vendor/altcha/LICENSE",
  "vendor/supabase/supabase.js", "vendor/supabase/LICENSE",
];

const staticTypes = /\.(?:html|css|m?js|json|xml|png|webp|woff2|mp3|txt)$/;
const secretPatterns = /sb_secret_[\w-]{20,}|gh[pousr]_[A-Za-z0-9]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY-----/;
const jwtPattern = /eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{14,}\.[A-Za-z0-9_-]{18,}/g;
const catalog = new Map();

function checkPublic(path, bytes) {
  if (path!=='_headers' && !/\.(?:html|css|m?js|json|xml|txt)$/.test(path)) return;
  const content = bytes.toString('utf8');
  if (secretPatterns.test(content)) throw new Error(`Credencial privada en archivo público: ${path}`);
  for (const match of content.matchAll(jwtPattern)) {
    let role;
    try { role=JSON.parse(Buffer.from(match[0].split('.')[1], 'base64url')).role; } catch { continue; }
    if (role==='service_role' || role==='supabase_admin') throw new Error(`JWT privilegiado en archivo público: ${path}`);
  }
}

async function inventory(path) {
  if (path.endsWith('/')) {
    for (const entry of await readdir(resolve(source,path),{withFileTypes:true})) {
      const nested = path + entry.name;
      if (entry.name.startsWith('.') || entry.isSymbolicLink()) throw new Error(`Entrada no autorizada: ${nested}`);
      if (entry.isDirectory()) await inventory(nested+'/');
      else if (staticTypes.test(entry.name) || entry.name==='LICENSE') await inventory(nested);
      else throw new Error(`Formato ajeno al sitio público: ${nested}`);
    }
    return;
  }
  const bytes = await readFile(resolve(source,path));
  checkPublic(path,bytes);
  catalog.set(path,bytes);
}

for (const path of files) await inventory(['avisos','vendor/leaflet'].includes(path)?path+'/':path);
const mapVendor = {
  "maplibre-gl-csp.js": "maplibre-gl/dist/maplibre-gl-csp.js",
  "maplibre-gl-csp-worker.js": "maplibre-gl/dist/maplibre-gl-csp-worker.js",
  "maplibre-gl.css": "maplibre-gl/dist/maplibre-gl.css",
  "LICENSE-MapLibre.txt": "maplibre-gl/dist/LICENSE.txt",
  "leaflet-maplibre-gl.js": "@maplibre/maplibre-gl-leaflet/leaflet-maplibre-gl.js",
  "LICENSE-Leaflet-MapLibre.txt": "@maplibre/maplibre-gl-leaflet/LICENSE",
};
for (const [name,path] of Object.entries(mapVendor)){
  const target="vendor/maplibre/"+name;
  const bytes=await readFile(resolve(source,"node_modules",path));
  checkPublic(target,bytes);
  catalog.set(target,bytes);
}

function verifySources(path, globalName, collections) {
  const context = {window:{}};
  runInNewContext(catalog.get(path).toString(),context,{timeout:1000});
  const records = context.window[globalName];
  for (const collection of collections) {
    for (const entry of records[collection]) {
      const source = Array.isArray(entry.source) ? entry.source[1] : entry.source;
      let link;
      try { link=new URL(source); } catch { throw new Error(`Falta la fuente en ${path}/${collection}`); }
      if (link.protocol!=='https:' || link.username || link.password ||
          /(?:^|[.])(?:localhost|example[.](?:com|org|net)|test|invalid)$/.test(link.hostname) ||
          entry.demo===true || entry.simulated===true || entry.fixture===true) {
        throw new Error(`Fuente de prueba o inválida en ${path}/${collection}`);
      }
    }
  }
  return records;
}

checkCurriculum();
validateRules(JSON.parse(catalog.get('sentinel-reglas.json')));
validateEditorial(JSON.parse(catalog.get('inteligencia-publica.json')));
const territory=validateTerritory(JSON.parse(catalog.get('assets/territorio/sullana.json')));
const overview=territory.districts.map(item=>({...item,rings:item.rings.map(ring=>{
  const kept=[ring[0]];
  for(const point of ring.slice(1,-1)){
    const last=kept.at(-1);
    if(Math.hypot(point[0]-last[0],point[1]-last[1])>=.01)kept.push(point);
  }
  return kept.length>=3?[...kept,ring.at(-1)]:ring;
})}));
catalog.set('assets/territorio/vista-general.json',Buffer.from(JSON.stringify(mapPaths(overview))));
for (const [layer,categories] of Object.entries({
  agua:['rio','canal','quebrada','dren','cuerpo'],inundacion:['pluvial','fluvial'],avisos:['lluvias'],
})) validateSnapshot(JSON.parse(catalog.get('assets/territorio/atlas-'+layer+'.json')),categories);

const health=verifySources('salud-datos.js','ALERTA_CHIRA_SALUD',['notices']);
const barrio=verifySources('barrio-datos.js','ALERTA_CHIRA_BARRIO',['events','history','services']);
const weather=JSON.parse(catalog.get('assets/territorio/atlas-avisos.json')).records;
const events=await staticEvents(health.notices,barrio.events,weather);
catalog.set('alerts-publico.json',Buffer.from(JSON.stringify({version:1,events})+'\n'));

for(const [path,data] of buildOpen(catalog,health,barrio)){
  const bytes=Buffer.from(JSON.stringify(data)+'\n');
  checkPublic(path,bytes);
  catalog.set(path,bytes);
}

// Preserve cascade order and let the first paint use one local stylesheet.
const homeStyles=[];
const entryHTML=catalog.get('index.html').toString().replace(/<link rel="stylesheet" href="\.\/([^"?]+)(?:\?[^"]*)?">/g,(_,path)=>{
  const text=catalog.get(path).toString();
  homeStyles.push(path==='assets/fonts/fonts.css'?text.replaceAll('url(./','url(./assets/fonts/'):text);
  return homeStyles.length===1?'<link rel="stylesheet" href="./inicio-core.css">':'';
});
catalog.set('index.html',Buffer.from(entryHTML));
catalog.set('inicio-core.css',Buffer.from(homeStyles.join('\n')));

const {version}=JSON.parse(await readFile(resolve(source,'package.json'),'utf8'));
const commit = process.env.CF_PAGES_COMMIT_SHA || process.env.GITHUB_SHA || '';
const revision = /^[0-9a-f]{40}$/i.test(commit) ? commit : null;
const audio = [...catalog.keys()].filter(path=>path.endsWith('.mp3'));
const core = [...catalog.keys()].filter(path=>staticTypes.test(path) && !path.endsWith('.txt') && !audio.includes(path) &&
  !['_routes.json','academy-docente.html','academy-docente.mjs','colegios.html','mi-plan.html','sentinel-admin.html','sentinel-admin.mjs','cloud-config.js','reporte-admin.html','sw.js','registro-reto-worker.js','vendor/supabase/supabase.js'].includes(path) &&
  !path.startsWith('vendor/maplibre/') && !path.startsWith('vendor/altcha/') && !path.startsWith('avisos/'));
const hash = createHash('sha256');
for (const [path,bytes] of [...catalog].sort(([a],[b])=>a.localeCompare(b))) hash.update(path+'\0').update(bytes);
const build = hash.digest('hex').slice(0,12);
const inventoryData=cacheInventory(catalog,core,audio,build);
const precache = {...inventoryData,key:`alerta-chira-v${version}-${build}`,core,audio};
catalog.set('release.json',Buffer.from(JSON.stringify({version, revision, build})+'\n'));
const worker=catalog.get('sw.js').toString().replace('/* BUILD_OFFLINE */ null',JSON.stringify(precache));
if (worker===catalog.get('sw.js').toString()) throw new Error('Falta el marcador de caché');
catalog.set('sw.js',Buffer.from(worker));

await rm(destination,{recursive:true,force:true});
await mkdir(destination,{recursive:true});
for (const [path,bytes] of catalog) {
  const directories = path.split('/').slice(0,-1);
  await mkdir(resolve(destination,...directories),{recursive:true});
  await writeFile(resolve(destination,path),bytes);
}
console.log(`Publicación ${version} en dist. ${inventoryData.boot.length} recursos iniciales y ${audio.length} audios bajo demanda.`);
