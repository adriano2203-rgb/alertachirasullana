import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root=fileURLToPath(new URL('..',import.meta.url));
const temp=await mkdtemp(join(tmpdir(),'chira-publicacion-'));
const skipped=new Set(['dist','node_modules','.git','.github']);
function build(env = process.env) {
  return spawnSync(process.execPath,['scripts/publicar.mjs'],{cwd:temp,encoding:'utf8',env});
}

try {
  for(const entry of await readdir(root)) {
    if(!skipped.has(entry))await cp(join(root,entry),join(temp,entry),{recursive:true});
  }
  await symlink(join(root,'node_modules'),join(temp,'node_modules'),'junction');
  const sha='1234567890abcdef'.repeat(2)+'12345678';
  const good=build({...process.env,CF_PAGES_COMMIT_SHA:sha});
  assert.equal(good.status,0,good.stderr);
  const files=await readdir(join(temp,'dist'));
  const release=JSON.parse(await readFile(join(temp,'dist','release.json'),'utf8'));
  assert.equal(release.revision,sha);
  assert.ok(files.includes('_headers')&&files.includes('reporte.html')&&files.includes('inteligencia.html'));
  for(const excluded of ['tests','scripts','supabase','AUDIT.md','ROADMAP.md','.git'])assert.ok(!files.includes(excluded));

  const worker=await readFile(join(temp,'dist','sw.js'),'utf8');
  assert.ok(!worker.includes('vendor/maplibre/'),'El motor WebGL solo se descarga bajo demanda');
  const renderers=await readdir(join(temp,'dist','vendor','maplibre'));
  assert.deepEqual(renderers.sort(),['LICENSE-Leaflet-MapLibre.txt','LICENSE-MapLibre.txt','leaflet-maplibre-gl.js','maplibre-gl-csp-worker.js','maplibre-gl-csp.js','maplibre-gl.css']);

  const config=join(temp,'cloud-config.js');
  const original=await readFile(config,'utf8');
  const fixtureCredential='sb_'+'secret_'+'A'.repeat(40);
  await writeFile(config,original+`\n// ${fixtureCredential}\n`);
  const blocked=build();
  assert.notEqual(blocked.status,0);
  assert.match(blocked.stderr,/Credencial privada en archivo público/);
  assert.ok(!blocked.stderr.includes(fixtureCredential));
  await writeFile(config,original);

  const data=join(temp,'barrio-datos.js');
  await writeFile(data,(await readFile(data,'utf8'))+
    '\nwindow.ALERTA_CHIRA_BARRIO.events.push({demo:true,source:["Prueba","https://example.invalid/"]});\n');
  const visualFixture=build();
  assert.notEqual(visualFixture.status,0);
  assert.match(visualFixture.stderr,/Fuente de prueba o inválida/);
  console.log('PASS build de Cloudflare Pages, revisión Git y exclusión de material interno, credenciales falsas y fixture bloqueados');
} finally {
  await rm(temp,{recursive:true,force:true});
}
