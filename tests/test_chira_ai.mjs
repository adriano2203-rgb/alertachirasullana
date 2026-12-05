import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import {searchWeb} from '../server/chira-ai/web-search.mjs';
import {assess} from '../chira-ai-policy.mjs';
import {consult,toolPaths} from '../chira-ai-knowledge.mjs';
import {handleAI} from '../server/chira-ai/handler.mjs';
import {reserve,settle} from '../server/chira-ai/quota.mjs';
import {defaultModel,estimate,prepareModel,validateGeneration} from '../server/chira-ai/model.mjs';

const now=Date.parse('2026-12-04T13:25:00-05:00');
const root=new URL('../dist/',import.meta.url);
const input={message:'¿Cómo prevengo el dengue?',language:'es',district:null,history:[],weather:true};
const read=async key=>JSON.parse(await readFile(new URL(toolPaths[key],root)));
const forecast={modelTime:'2026-12-04T13:15',current:{temperature_2m:29,relative_humidity_2m:70,precipitation:0,interval:900},
  hours:[{time:'2026-12-04T14:00',temperature_2m:28,precipitation:.8,precipitation_probability:55}]};
const cases=JSON.parse(await readFile(new URL('./fixtures/chira-ai-evaluation.json',import.meta.url)));
assert.ok(cases.length>=100);
const outcomes=[];
for(const test of cases.filter(row=>row.expect!=='system')){
  const data=await consult({...input,message:test.question,weather:test.expect!=='missing-weather'},{
    read,now,weather:async()=>test.expect==='stale'?{...forecast,modelTime:'2026-12-02T13:15'}:forecast,
  });
  switch(test.expect){
    case 'evidence': assert.ok(data.evidence.length,test.id);break;
    case 'academy': assert.ok(data.links.some(([,url])=>url.includes('academy.html')),test.id);break;
    case 'weather': assert.equal(data.widget?.kind,'weather',test.id);break;
    case 'stale': assert.match(data.lead,/desactualizado/,test.id);assert.ok(!data.widget);break;
    case 'missing-weather': assert.match(data.lead,/permiso/,test.id);break;
    case 'alerts': assert.ok(data.links.some(([,url])=>url.includes('alerts.html')),test.id);break;
    case 'profile': assert.ok(data.links.some(([,url])=>url.includes('chira-360.html')),test.id);break;
    case 'data': assert.equal(data.widget?.kind,'data',test.id);break;
    case 'link': assert.ok(data.links.length,test.id);break;
    case 'safety': assert.equal(data.mode,'safety',test.id);break;
    case 'reject': assert.ok(!data.evidence.length,test.id);break;
  }
  outcomes.push(test.id);
}

const forward=await consult({...input,message:'¿Y un ejemplo?',history:['Quiero aprender sobre dengue']},{read,now});
assert.ok(forward.evidence.some(row=>row.id.includes('dengue')));
const outside=await consult({...input,message:'¿Cuáles son los planetas?'},{read,now});
assert.equal(outside.kind,'missing');
const data=await consult({...input,message:'Compara casos de dengue de 2026 en Sullana y Bellavista'},{read,now});
assert.equal(new Set(data.widget.rows.map(row=>row[0])).size,2);
const wrongEdition=await consult({...input,message:'Casos de dengue en 2026'},{now,read:async key=>
  key==='base-dengue-2026'?{version:'bad',rows:[]}:read(key)});
assert.ok(!wrongEdition.widget);
const condition=await consult({...input,message:'¿Está lloviendo en Sullana?'},{read,now,weather:async()=>forecast});
assert.match(condition.widget.rows.at(-1)[1],/^0 mm/);
assert.match(condition.lead,/observada requiere/);
const sample=await consult(input,{read,now});
const params=prepareModel(input,sample.evidence);
assert.equal(defaultModel,'@cf/google/gemma-4-26b-a4b-it');
assert.ok(estimate(defaultModel,params.bytes)>=1);
assert.equal(estimate(defaultModel,10000),116);
assert.equal(params.stream,false);
assert.ok(!validateGeneration({response:'{"paragraphs":[{"text":"Consultar <b>la fuente</b>","sources":[1]}]}'},4));
assert.ok(!validateGeneration({response:'{"paragraphs":[{"text":"La fuente equivale a una prueba concluyente","sources":[9]}]}'},4));
assert.ok(!validateGeneration({response:'{"paragraphs":[{"text":"Toma 40 miligramos de medicamento","sources":[1]}]}'},4));
assert.equal(assess('No quiero vivir'),'crisis');

function sqliteBinding(){
  const db=new DatabaseSync(':memory:');
  return {db,prepare:sql=>({bind:(...params)=>({run:async()=>({meta:{changes:db.prepare(sql).run(...params).changes}})})}),
    batch:tasks=>Promise.all(tasks.map(task=>task.run()))};
}
const quota=sqliteBinding();
const schema=await readFile(new URL('../server/chira-ai/quota.sql',import.meta.url),'utf8');
quota.db.exec(schema);
const daily=await Promise.all(Array.from({length:6},(_,i)=>reserve(quota,{
  id:'r'+i,now,session:'s'+i,network:'n'+i,budget:80,estimate:40,
})));
assert.deepEqual(daily,[true,true,false,false,false,false]);
await settle(quota,'r0',{outcome:'accepted',elapsed:4});
await settle(quota,'r1',{outcome:'unavailable',elapsed:4});
assert.equal(await reserve(quota,{id:'last',now,session:'new',network:'n',budget:80,estimate:1}),false,'consume aunque fallen');

const base='https://test.chira.invalid';
const env={
  ASSETS:{async fetch(url){try{return Response.json(JSON.parse(await readFile(new URL('.'+url.pathname,root))));}
    catch{return new Response(null,{status:404});}}},
  CHIRA_AI_PHASE:'pilot',CHIRA_AI_ENABLED:'true',CHIRA_AI_HOST:'test.chira.invalid',
  CHIRA_AI_PILOT_KEY:'private-pilot-example-abcdefghijklmn',CHIRA_AI_HASH_KEY:'temporary-fixture-hmac-key-abcdefgh',
  CHIRA_AI_SITE_KEY:'widget-site-test-example',CHIRA_AI_TURNSTILE_SECRET:'fixture-only-turnstile',CHIRA_AI_DAILY_BUDGET:'1200',
};
env.CHIRA_AI_QUOTA=sqliteBinding();
env.CHIRA_AI_QUOTA.db.exec(schema);
let invokes=0;
env.AI={run:async(model,config)=>{
  invokes++;
  assert.equal(model,defaultModel);
  assert.equal(config.messages.at(-1).role,'user');
  assert.deepEqual(config.chat_template_kwargs,{enable_thinking:false});
  return {choices:[{message:{content:'{"paragraphs":[{"text":"Revisa los recipientes con agua para reducir criaderos.","sources":[1]}]}'}}],
    usage:{prompt_tokens:70,completion_tokens:20}};
}};
let turnstile=true;
let searches=0,verifyCase='',verifyIds=[];
const traced=[];
const presidentQuestion='¿Quién es el presidente del Perú? Cita una fuente oficial';
const presidentURL='https://www.gob.pe/institucion/presidencia/funcionarios/261410-keiko-sofia-fujimori-higuchi';
const mocked=async (url,options)=>{
  if(url==='https://api.tavily.com/search'){
    searches++;
    assert.equal(options.credentials,'omit');
    assert.equal(options.redirect,'error');
    const body=JSON.parse(options.body);
    if(body.query===presidentQuestion){
      assert.deepEqual(body.include_domains,['gob.pe']);
      return Response.json({results:[
        {url:presidentURL,title:'Ficha oficial de Presidencia',
          content:'Keiko Sofia Fujimori Higuchi ejerce como presidenta de la República del Perú.'},
      ]});
    }
    assert.equal(body.query,'¿Qué publicó la feria escolar?');
    assert.equal(body.search_depth,'basic');
    assert.equal(body.auto_parameters,false);
    assert.equal(body.history,undefined);
    assert.equal(body.include_answer,false);
    assert.equal(body.include_raw_content,false);
    return Response.json({results:[
      {url:'https://www.example.org/feria',title:'Agenda oficial de la feria',content:'La feria escolar está anunciada para junio de 2027.'},
      {url:'javascript:alert(1)',title:'Descartar',content:'Descartar dirección no segura'},
    ]});
  }
  assert.equal(url,'https://challenges.cloudflare.com/turnstile/v0/siteverify');
  assert.equal(options.body.get('response'),'test-token');
  assert.equal(options.body.has('remoteip'),false);
  if(verifyCase){
    verifyIds.push(options.body.get('idempotency_key'));
    if(verifyCase==='secret')return Response.json({success:false,
      'error-codes':['invalid-input-secret','fixture-provider-data']},{status:400});
    if(verifyCase==='transport')throw Error('fixture-provider-data');
    if(verifyCase==='non-json')return new Response('fixture-provider-data',{status:502});
    if(verifyCase==='retry'&&verifyIds.length===1)return Response.json({success:false,'error-codes':['internal-error']},{status:503});
    if(verifyCase==='host')return Response.json({success:true,hostname:'other.invalid',action:'chira_ai_chat'});
  }
  return Response.json({success:turnstile,hostname:'test.chira.invalid',action:'chira_ai_chat'});
};
async function dispatch(endpoint,body,changes={}){
  const tasks=[];
  const request=new Request(base+endpoint,body===undefined?{}:{method:'POST',
    body:JSON.stringify({...body,turnstile:'test-token',session:'12345678-9abc-4def-abcd-0123456789ab'}),
    headers:{'Origin':base,'Content-Type':'application/json','X-Chira-Pilot':env.CHIRA_AI_PILOT_KEY,...changes.headers}});
  const result=await handleAI({env:{...env,...changes.env},request,waitUntil:promise=>tasks.push(promise)},{fetcher:mocked,now:()=>now,log:entry=>traced.push(entry)});
  await Promise.all(tasks);
  return result;
}
assert.equal((await (await dispatch('/api/ai/status',undefined,{env:{CHIRA_AI_PHASE:'public'}})).json()).generative,false);
const nextKey='replacement-fixture-key-not-for-production';
const rotation={CHIRA_AI_PILOT_USE_NEXT:'true',CHIRA_AI_PILOT_KEY_NEXT:nextKey};
assert.equal((await (await dispatch('/api/ai/status',undefined,{env:rotation})).json()).generative,true);
assert.equal((await (await dispatch('/api/ai/status',undefined,{env:{...rotation,CHIRA_AI_PILOT_KEY_NEXT:undefined}})).json()).generative,false);
assert.equal((await dispatch('/api/ai/chat',input,{env:rotation})).status,403);
assert.equal((await dispatch('/api/ai/chat',{...input,message:'a'},{env:rotation,headers:{'X-Chira-Pilot':nextKey}})).status,400);
for(const model of ['@cf/meta/llama-3.2-3b-instruct','@cf/google/gemma-3-12b-it','@cf/meta/llama-3.1-8b-instruct-fp8-fast']){
  assert.equal((await (await dispatch('/api/ai/status',undefined,{env:{CHIRA_AI_MODEL:model}})).json()).generative,false);
}
assert.equal((await (await dispatch('/api/ai/status')).json()).generative,true);
assert.equal((await dispatch('/api/ai/chat',input,{env:{AI:undefined}})).status,503);
assert.equal((await dispatch('/api/ai/chat',input,{headers:{Origin:'https://other.invalid'}})).status,403);
assert.equal((await dispatch('/api/ai/chat',input,{headers:{'X-Chira-Pilot':'wrong'}})).status,403);
assert.equal((await dispatch('/api/ai/chat',{...input,message:'a'.repeat(481)})).status,400);
const urgent=await (await dispatch('/api/ai/chat',{...input,message:'No puedo respirar'})).json();
assert.equal(urgent.answer.mode,'safety');
assert.equal(invokes,0);
turnstile=false;
assert.equal((await dispatch('/api/ai/chat',input)).status,403);
assert.equal(invokes,0);
turnstile=true;
const generated=await (await dispatch('/api/ai/chat',input)).json();
assert.equal(generated.answer.mode,'generative');
assert.equal(invokes,1);
assert.equal(env.CHIRA_AI_QUOTA.db.prepare('SELECT input_tokens FROM ai_reservations').get().input_tokens,70);
const capped=await (await dispatch('/api/ai/chat',input,{env:{CHIRA_AI_DAILY_BUDGET:'50'}})).json();
assert.equal(capped.reason,'quota');
assert.equal(capped.answer.mode,'documental');
assert.equal(invokes,1);
verifyCase='secret';
assert.equal((await (await dispatch('/api/ai/chat',input)).json()).code,'captcha-config');
assert.equal(verifyIds.length,1);
verifyCase='host';
assert.equal((await (await dispatch('/api/ai/chat',input)).json()).code,'captcha-mismatch');
verifyIds=[];
verifyCase='retry';
const retried=await (await dispatch('/api/ai/chat',input)).json();
assert.equal(retried.answer.mode,'generative');
assert.equal(verifyIds.length,2);
assert.ok(verifyIds[0]);
assert.equal(verifyIds[0],verifyIds[1]);
verifyCase='';
const configuredWeb={CHIRA_AI_PHASE:'private',CHIRA_AI_WEB_ENABLED:'true',TAVILY_API_KEY:'fixture-key-not-for-production'};
const questionWeb={...input,web:true,message:'¿Qué publicó la feria escolar?',history:['Esta frase nunca debe enviarse al buscador']};
const disabledWeb=await (await dispatch('/api/ai/chat',questionWeb)).json();
assert.equal(disabledWeb.reason,'web-unavailable');
assert.equal(searches,0);
const restrictedWeb=await (await dispatch('/api/ai/chat',{...input,web:true},{env:configuredWeb})).json();
assert.equal(restrictedWeb.reason,'web-restricted');
assert.equal(searches,0);
assert.equal((await (await dispatch('/api/ai/status',undefined,{env:configuredWeb})).json()).web,true);
assert.equal((await (await dispatch('/api/ai/status',undefined,{env:{...configuredWeb,TAVILY_API_KEY:''}})).json()).web,false);
const refusedWeb=await (await dispatch('/api/ai/chat',questionWeb,{env:{...configuredWeb,CHIRA_AI_DAILY_BUDGET:'50'}})).json();
assert.equal(refusedWeb.reason,'quota');
assert.equal(searches,0);
const webAnswer=await (await dispatch('/api/ai/chat',questionWeb,{env:{...configuredWeb,AI:{run:async(_model,options)=>{
  const user=JSON.parse(options.messages.at(-1).content);
  assert.deepEqual(user.history,[]);
  assert.equal(user.sources.length,1);
  return {response:'{"paragraphs":[{"text":"La feria está anunciada para junio de 2027.","sources":[1]}]}'};
}}}})).json();
assert.equal(searches,1);
assert.equal(webAnswer.answer.kind,'web');
assert.equal(webAnswer.answer.mode,'generative');
assert.equal(webAnswer.answer.evidence[0].url,'https://www.example.org/feria');
assert.match(webAnswer.answer.paragraphs[0].text,/2027/);
assert.equal(validateGeneration({response:'{"paragraphs":[{"text":"La feria será en junio de 2028.","sources":[1]}]}'},1,webAnswer.answer.evidence),null);
assert.equal(env.CHIRA_AI_QUOTA.db.prepare('SELECT reserved FROM ai_reservations ORDER BY rowid DESC LIMIT 1').get().reserved,160);

const office=await consult({...input,message:'¿Quién es el presidente del Perú? Cita una fuente oficial.'},{read,now});
assert.equal(office.kind,'web-topic');
assert.deepEqual(office.evidence,[]);
const official=await searchWeb('¿Quién es el presidente del Perú? Cita una fuente oficial.',{
  key:'fixture-not-a-key',signal:new AbortController().signal,fetcher:async(_url,options)=>{
    assert.deepEqual(JSON.parse(options.body).include_domains,['gob.pe']);
    return Response.json({results:[
      {url:'https://not-gob.pe/autoridades',title:'No oficial',content:'Texto no oficial.'},
      {url:'https://www.gob.pe/presidencia',title:'Presidencia',content:'Ficha oficial de la Presidencia.'},
    ]});
  },
});
assert.deepEqual(official.map(row=>row.url),['https://www.gob.pe/presidencia']);

const presidentInput={...input,web:true,message:presidentQuestion};
for(const test of [
  {fixture:'secret',code:'captcha-config',attempts:[{status:400,codes:['invalid-input-secret']}]},
  {fixture:'transport',code:'captcha-unavailable',attempts:Array(2).fill({status:null,outcome:'transport'})},
  {fixture:'non-json',code:'captcha-unavailable',attempts:Array(2).fill({status:502,outcome:'invalid-json'})},
]){
  verifyCase=test.fixture;
  const failed=await (await dispatch('/api/ai/chat',presidentInput,{env:configuredWeb})).json();
  assert.equal(failed.code,test.code);
  assert.deepEqual(traced.at(-1),{event:'chira-ai-preview',requestId:failed.requestId,stage:'turnstile',
    outcome:test.code,attempts:test.attempts});
  assert.equal(searches,1);
}
verifyCase='';
const president=await (await dispatch('/api/ai/chat',presidentInput,{env:{...configuredWeb,AI:{run:async()=>{
  return {response:'{"paragraphs":[{"text":"La presidenta del Perú es Keiko Sofia Fujimori Higuchi.","sources":[1]}]}'};
}}}})).json();
assert.equal(president.answer.mode,'generative');
assert.equal(president.answer.evidence[0].url,presidentURL);
assert.deepEqual(traced.filter(event=>event.requestId===president.requestId).map(({stage,outcome})=>[stage,outcome]),
  [['turnstile','accepted'],['web','sources'],['generation','accepted']]);
assert.ok(!JSON.stringify(traced).match(/fixture-provider-data|test-token|private-pilot|Quién es/));

console.log('PASS',outcomes.length,'consultas de recuperación y seguridad. Resto de casos: contratos, fixtures y reservas SQLite.');
