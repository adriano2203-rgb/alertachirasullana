import assert from 'node:assert/strict';
import jpeg from 'jpeg-js';
import {createReportHandler,cleanPhoto} from '../supabase/functions/chira-report/handler.mjs';

const origin='https://revision.example.test';
const base='https://supabase.example.test';
const config={base,origins:[origin],service:'private-test',publicKey:'public-test',
  secret:'test-only-long-signing-key-1234567890',captchaSecret:'captcha-test',pilot:true,statistics:false,
  ipHeader:'x-test-network'};
const uid='01000000-0000-0000-0000-000000000001';
const id='02000000-0000-0000-0000-000000000002';
const bearer=level=>'Bearer test.'+Buffer.from(JSON.stringify({sub:uid,aal:level,role:'authenticated'})).toString('base64url')+'.test';
const pixel=jpeg.encode({width:5,height:5,data:Buffer.alloc(100,120)},70).data;
const note=Buffer.from('Exif\x00\x00synthetic-metadata');
const metadata=Buffer.concat([pixel.subarray(0,2),Buffer.from([255,225,0,note.length+2]),note,pixel.subarray(2)]);
const photo=metadata.toString('base64');
assert.ok(cleanPhoto(photo,jpeg));
assert.equal(Buffer.from(cleanPhoto(photo,jpeg)).includes(note),false);
assert.equal(cleanPhoto(Buffer.from('texto').toString('base64'),jpeg),null);

let allowed=true;
let action='chira_report_submit';
let captchaHost='revision.example.test';
let limited=false;
let modes={intake:true,statistics:true};
let calls=[];
function fetcher(input,init={}){
  const url=String(input);
  calls.push({url,init});
  if(url.endsWith('/siteverify'))return Response.json({success:allowed,action,hostname:captchaHost});
  if(url.endsWith('/auth/v1/user'))return Response.json({id:uid,is_anonymous:false});
  if(!url.startsWith(base+'/rest/v1/rpc/'))throw new Error('unexpected URL');
  if(url.endsWith('_modes'))return Response.json(modes);
  if(url.endsWith('_rate'))return Response.json(!limited);
  if(url.endsWith('_submit'))return Response.json({status:'recibido',created_at:'2026-11-29T12:00:00Z'});
  if(url.endsWith('_track'))return Response.json(null);
  if(url.endsWith('_transition'))return Response.json({status:'derivado'});
  if(url.endsWith('_queue'))return Response.json({moderator:true,incidents:[]});
  if(url.endsWith('_statistics'))return Response.json([]);
  throw Error('unexpected database function');
}
const handler=createReportHandler(config,{fetcher,jpeg});
const post=(payload,{authorization,handler:fn=handler,from=origin}={})=>fn(new Request(origin,{
  method:'POST',headers:{'Content-Type':'application/json',origin:from,apikey:config.publicKey,
    ...(authorization?{authorization}:{})},body:JSON.stringify(payload),
}));
const report={action:'submit',nonce:'a'.repeat(32),district:200601,category:'residuos',
  description:'Residuos acumulados cerca de una zona pública de prueba.',grid:[-245,-4034],
  photo,captcha:'captcha-valid-test-token'};

let response=await post(report,{handler:createReportHandler({...config,pilot:false},{fetcher,jpeg})});
assert.equal(response.status,503);
assert.equal(calls.length,0);
modes={intake:false,statistics:true};
assert.deepEqual(await (await post({action:'status'})).json(),{intake:false,statistics:false});
modes={intake:true,statistics:true};
assert.equal((await post(report,{from:'https://other.example.test'})).status,403);
assert.equal((await post({...report,lat:-4.9})).status,400);
assert.equal((await post({...report,grid:[-4.9,-80.6]})).status,400);
assert.equal((await post({...report,photo:'q'.repeat(580000)})).status,400);
allowed=false;
assert.equal((await post(report)).status,403);
assert.equal(calls.filter(call=>call.url.endsWith('_submit')).length,0);
allowed=true;
captchaHost='other.example.test';
assert.equal((await post(report)).status,403);
captchaHost='revision.example.test';
limited=true;
assert.equal((await post(report)).status,429);
limited=false;
assert.equal((await post({...report,photo:'a'.repeat(120)})).status,415);
response=await post(report);
assert.equal(response.status,200);
assert.equal(response.headers.get('cache-control'),'no-store');
const receipt=await response.json();
assert.match(receipt.code,/^[a-f0-9]{32}$/);
const submission=JSON.parse(calls.findLast(call=>call.url.endsWith('_submit')).init.body);
assert.match(submission.p_code_hash,/^[0-9a-f]{64}$/);
assert.equal(submission.p_code_hash.includes(receipt.code),false);
assert.equal(submission.p_grid_y,-245);
assert.ok(submission.p_photo.startsWith('\\x'));
assert.equal(Buffer.from(submission.p_photo.slice(2),'hex').includes(note),false);
assert.equal((await (await post(report)).json()).code,receipt.code);
action='chira_report_track';
const tracking=await post({action:'track',code:receipt.code,captcha:report.captcha});
assert.equal(tracking.status,404);
assert.equal(JSON.parse(calls.findLast(call=>call.url.endsWith('_track')).init.body).p_hash,submission.p_code_hash);

assert.equal((await post({action:'list'})).status,401);
const aal1=await post({action:'list'},{authorization:bearer('aal1')});
assert.equal((await aal1.json()).error,'mfa');
assert.equal(calls.filter(call=>call.url.endsWith('_queue')).length,0);
assert.equal((await post({action:'list'},{authorization:bearer('aal2')})).status,200);
assert.equal((await post({action:'list',actor:uid},{authorization:bearer('aal2')})).status,400);
const transition={action:'transition',id,current:'validado',next:'derivado',reference:'Folio de prueba'};
assert.equal((await post(transition,{authorization:bearer('aal2')})).status,422);
assert.equal((await post({...transition,attested:true},{authorization:bearer('aal2')})).status,200);
assert.equal((await post({action:'statistics'})).status,503);
assert.equal((await post({action:'statistics'},{handler:createReportHandler({...config,statistics:true},{fetcher,jpeg})})).status,200);
console.log('PASS función HTTP: compuertas, validación, CAPTCHA, límites, re-encodificación, privacidad y AAL2');
