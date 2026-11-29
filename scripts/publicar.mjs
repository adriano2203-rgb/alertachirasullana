import { cp, mkdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('../',import.meta.url));
const destination = resolve(source,'dist');
const files = [
  "_headers", "app.js", "apple-touch-icon.png", "avisos-admin.js", "avisos-salud.css",
  "avisos-salud.js", "barrio-datos.js", "barrio.css", "barrio.html", "barrio.js",
  "cloud-config.js", "cloud.js", "colegios.css", "colegios.html", "colegios.js",
  "cuenta-sesion.js", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "index.html",
  "lectura.css", "lectura.js", "manifest.json", "mi-cuenta.js", "mi-plan.css",
  "mi-plan.html", "mi-plan.js", "privacidad.css", "privacidad.html", "privacidad.js", "portada.js",
  "salud-datos.js", "salud-facil-en.html", "salud-facil-pt.html", "salud-facil.css", "salud-facil.html",
  "salud-facil.js", "salud-semanas.js", "salud.css", "salud.html", "salud.js",
  "styles.css", "sw.js", "terminos.html", "turnstile.js", "zonas-datos.js",
  "zonas.css", "zonas.js",
  "registro-reto-worker.js", "assets", "avisos", "vendor/leaflet", "vendor/altcha/index.js", "vendor/altcha/helpers.js", "vendor/altcha/LICENSE",
  "vendor/gsap/gsap.min.js", "vendor/lenis/lenis.mjs", "vendor/lenis/lenis.css", "vendor/lenis/LICENSE",
  "vendor/supabase/supabase.js", "vendor/supabase/LICENSE",
];

await rm(destination,{recursive:true,force:true});
await mkdir(destination,{recursive:true});
for (const path of files) {
  await cp(resolve(source,path),resolve(destination,path),{recursive:true});
}
console.log('Publicación estática preparada en dist.');
