import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createContext,runInContext} from 'node:vm';
import {active,mergeEvents,normalizeEvent,preferences,reminder,visible} from '../alerts-modelo.mjs';
import {staticEvents} from '../alerts-fuentes.mjs';
import {classifyProvider,createHandler,endpointURL,subscription} from '../supabase/functions/chira-alerts/handler.mjs';

const now=Date.parse('2026-12-01T16:00:00Z');
const item=reminder(now);
assert.equal(item.id,'reminder:2026-11-30');
assert.equal(active(item,now),true);
assert.equal(active(item,item.expires),false);
assert.equal(visible([item],preferences({categories:['report']}),{now}).length,0);
assert.equal(visible([item],preferences({categories:['reminder']}),{now}).length,1);
assert.equal(mergeEvents([item],[item]).length,1);
assert.equal(normalizeEvent({...item,category:'report'}),null);
assert.equal(normalizeEvent({...item,official:true}),null);
const weather={date:'2026-12-01',name:'Caso de prueba',districts:['200601']};
const [archived]=await staticEvents([],[],[weather]);
assert.equal(archived.archive,true);
const [verified]=await staticEvents([],[],[{...weather,bulletin:'https://www.senamhi.gob.pe/',
  validFrom:'2026-12-01T09:00:00-05:00',validUntil:'2026-12-01T20:00:00-05:00'}]);
assert.equal(active(verified,now),true);
assert.equal(visible([verified],preferences({district:'200602'}),{now}).length,0);
assert.equal(endpointURL('https://fcm.googleapis.com.ejemplo.invalid/fcm/send/abc'),null);
assert.equal(endpointURL('https://fcm.googleapis.com/fcm/send/abc?x=1'),null);
const endpoint='https://fcm.googleapis.com/fcm/send/abcdefghijkl';
const testSub={endpoint,keys:{p256dh:'B'+'a'.repeat(86),auth:'b'.repeat(22)}};
assert.equal(subscription(testSub,now)?.endpoint,endpoint);
assert.equal(subscription({...testSub,expirationTime:now-10},now),null);
assert.deepEqual(classifyProvider(new Response(null,{status:410})),{kind:'invalid',after:0});
assert.deepEqual(classifyProvider(new Response(null,{status:202})),{kind:'accepted',after:0});
assert.deepEqual(classifyProvider(new Response(null,{status:429,headers:{'Retry-After':'700'}})),{kind:'temporary',after:700});
console.log('PASS fuentes y vigencia, estados, deduplicación, filtros, destino y política de proveedores');

const auth='aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
const origin='https://almacen.ejemplo.invalid';
const config={enabled:true,push:true,origins:[origin],publicKey:'public',vapidPublic:'B'+'k'.repeat(86),
  vapidPrivate:'fixture',subject:'mailto:fixture@example.invalid',jobSecret:'internal-a'.repeat(6)};
let sends=0;
const operations=[];
let mode=410;
const handlers={
  config,now:()=>now,
  async getUser(token){return token.endsWith('A')?{id:auth,app_metadata:{chira_account:'personal'},email:'a@cuentas.alertachira.invalid'}:null;},
  async rpc(action,args){
    operations.push({action,args});
    if(action==='claim')return [{endpoint,p256dh:testSub.keys.p256dh,auth_key:testSub.keys.auth,
      expires_at:new Date(now+5000).toISOString(),event_id:'report:34',claim:auth,attempts:1}];
    return true;
  },
  async send(device,payload,ttl){
    sends++;
    assert.equal(device.endpoint,endpoint);
    assert.ok(ttl>0);
    const json=JSON.parse(payload);
    assert.deepEqual(Object.keys(json),['v','tag','expires']);
    assert.match(json.tag,/^[a-f0-9]{32}$/);
    assert.doesNotMatch(payload,/report|abcdefghijkl|incidencia/);
    return new Response(null,{status:mode});
  },
};
const edge=createHandler(handlers);
const request=(json,headers={})=>new Request(origin,{method:'POST',headers,
  body:JSON.stringify(json)});
const userCall=(data,authorized=true)=>edge(request(data,{Origin:origin,apikey:'public',Authorization:'Bearer '+ 'x'.repeat(48)+(authorized?'A':'Z')}));
const job=(handler,secret)=>handler(request({scopes:['health'],events:[]},{'X-Chira-Job':secret}));
assert.equal((await userCall({action:'subscribe',subscription:testSub},false)).status,401);
assert.equal((await userCall({action:'subscribe',subscription:testSub,userId:'bad'})).status,200);
assert.equal(operations.find(x=>x.action==='device').args.p_actor,auth);
assert.equal((await userCall({action:'watch',code:'b'.repeat(32)})).status,200);
assert.match(operations.find(x=>x.action==='watch').args.p_hash,/^[a-f0-9]{64}$/);
assert.equal((await userCall({action:'revoke',endpoint})).status,200);
assert.equal(operations.filter(x=>x.action==='device').at(-1).args.p_remove,true);
assert.equal((await edge(request({action:'status'},{Origin:'https://otro.ejemplo.invalid'}))).status,403);
assert.equal((await job(edge,'incorrecto')).status,403);
const disabled=createHandler({...handlers,config:{...config,push:false}});
assert.equal((await (await job(disabled,config.jobSecret)).json()).processed,0);
assert.equal(sends,0);
assert.equal((await job(edge,config.jobSecret)).status,200);
assert.equal(operations.at(-1).args.p_result,'invalid');
mode=429;
await job(edge,config.jobSecret);
assert.equal(operations.at(-1).args.p_result,'temporary');
mode=202;
await job(edge,config.jobSecret);
assert.equal(operations.at(-1).args.p_result,'accepted');
assert.equal(sends,3);
console.log('PASS autenticación, suscripción, revocación, vínculo por hash y registro de respuestas del proveedor de prueba');

const listeners=new Map();
const stored=new Map();
const shown=[];
const locations=[];
const mock={URL,Response,Date,
  self:{registration:{scope:'https://almacen.ejemplo.invalid/',async getNotifications(){return [];},
    async showNotification(title,content){shown.push({title,content});}},
  addEventListener(type,fn){listeners.set(type,fn);},clients:{async matchAll(){return [];},async openWindow(url){locations.push(url);}}},
  caches:{async open(){return {async match(key){return stored.get(key);},async put(key,value){stored.set(key,value);},async keys(){return [...stored.keys()];}};}},
};
const worker=(await readFile(new URL('../sw.js',import.meta.url),'utf8')).replace('/* BUILD_OFFLINE */ null', '{"core":[],"audio":[]}');
const publicDownloads=await readFile(new URL('../lite-packs.js',import.meta.url),'utf8');
const context=createContext(mock);
mock.importScripts=path=>{
  assert.equal(path,'./lite-packs.js');
  runInContext(publicDownloads,context);
};
runInContext(worker,context);
function push(payload){
  return new Promise((resolve,reject)=>listeners.get('push')({data:{json:()=>payload},waitUntil:p=>p.then(resolve,reject)}));
}
const token='0'.repeat(32);
await push({v:1,tag:token,expires:Date.now()-100,body:'Dato ficticio sensible'});
assert.equal(shown.length,0);
await Promise.all([push({v:1,tag:token,expires:Date.now()+8000,body:'Dato ficticio sensible'}),push({v:1,tag:token,expires:Date.now()+8000})]);
assert.equal(shown.length,1);
assert.equal(shown[0].content.body,'Hay una novedad en tu bandeja. Ábrela para consultar los detalles.');
await new Promise((resolve,reject)=>listeners.get('notificationclick')({
  notification:{tag:'chira-alerts-'+token,data:{href:'https://otra.invalid/'},close(){}},waitUntil:p=>p.then(resolve,reject),
}));
assert.equal(locations[0],origin+'/alerts.html');
console.log('PASS contrato del Service Worker, expiración, deduplicación, privacidad y enlace fijo');
