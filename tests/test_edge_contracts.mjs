import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
import { runInNewContext } from 'node:vm';
import * as work from '../vendor/altcha/index.js';
import { evidenceType } from '../supabase/functions/colegio-evidencia/contenido.ts';

const origin='https://alertachirasullana.pages.dev';
const subject='00000000-0000-4000-8000-000000000001';
const fileRoute=subject+'/'+subject+'-prueba.png';

async function handler(name, dependencies, fetch) {
  const source=await readFile(new URL(`../supabase/functions/${name}/index.ts`,import.meta.url),'utf8');
  // Deno resolves imports in deployment. This unit test supplies the same functions locally.
  const application=stripTypeScriptTypes(source.replace(/^import [^;]+;\r?\n/m,''));
  let serve;
  runInNewContext(application,{
    ...dependencies,fetch,Response,Request,AbortSignal,crypto,TextEncoder,TextDecoder,
    Deno:{serve:fn=>{serve=fn;},env:{get:key=>key==='CHIRA_SITE_ORIGIN'?undefined:key==='SUPABASE_URL'?'https://backend.invalid':'test-credential'}},
  });
  return serve;
}

const registrationCalls=[];
const register=await handler('cuenta-personal',work,async url=>{
  registrationCalls.push(url);
  return url.endsWith('/registro_personal_admitir')?Response.json('ok'):
    new Response(null,{status:201});
});
const json=(value,type='application/json')=>new Request(origin,{
  method:'POST',headers:{origin,'Content-Type':type},body:JSON.stringify(value),
});
assert.equal((await register(json({action:'challenge'},'text/plain'))).status,415);
assert.equal((await register(json({usuario:'alumno',password:'muy-larga-de-prueba',accepted:true}))).status,400);
assert.equal(registrationCalls.length,0);
const challenge=await (await register(json({action:'challenge'}))).json();
const solution=await work.solveChallenge(challenge.challenge,challenge.salt,challenge.algorithm,challenge.maxnumber).promise;
assert.ok(solution);
const result=await register(json({usuario:'alumno',password:'muy-larga-de-prueba',accepted:true,
  proof:{...challenge,number:solution.number}}));
assert.equal(result.status,201);
assert.equal(registrationCalls.length,3);

const evidenceCalls=[];
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVQImWNgAAIAAAUAAWJVMogAAAAASUVORK5CYII=','base64');
const evidence=await handler('colegio-evidencia',{evidenceType},async url=>{
  evidenceCalls.push(url);
  if(url.endsWith('/auth/v1/user'))return Response.json({id:subject});
  if(url.endsWith('/colegio_reservar_evidencia'))return Response.json(fileRoute);
  return new Response(null,{status:200});
});
const submit=(type,size=png.length,authorization='Bearer token-de-prueba')=>new Request(origin,{
  method:'POST',headers:{origin,authorization,'Content-Type':type,'x-evidence-name':'prueba.png','x-evidence-size':String(size)},
  body:png,
});
assert.equal((await evidence(submit('text/plain'))).status,400);
assert.equal((await evidence(submit('application/octet-stream',png.length,''))).status,401);
assert.equal(evidenceCalls.length,0);
assert.equal((await evidence(submit('application/octet-stream',png.length+1))).status,415);
assert.ok(!evidenceCalls.some(url=>url.includes('/storage/')));
evidenceCalls.splice(0);
assert.equal((await evidence(submit('application/octet-stream'))).status,201);
assert.ok(evidenceCalls.some(url=>url.includes('/storage/')));
console.log('PASS contratos Edge con servicios simulados: esquemas, reto válido y comprobación de bytes');
