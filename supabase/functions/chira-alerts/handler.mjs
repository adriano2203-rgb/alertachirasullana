const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const categorySet=new Set(['weather','health','campaign','environment','education','report','reminder']);
const providers=new Map([
  ['fcm.googleapis.com',/^\/fcm\/send\/[a-zA-Z0-9_:%-]+$/],
  ['updates.push.services.mozilla.com',/^\/wpush\/v2\/[a-zA-Z0-9_%-]+$/],
  ['web.push.apple.com',/^\/[a-zA-Z0-9_%-]+$/],
]);
const time=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
const h=3600000;
const validKey=(value,length)=>typeof value==='string'&&value.length===length&&/^[a-zA-Z0-9_-]+$/.test(value);
const status=(error)=>({invalid:400,session:401,forbidden:403,quota:429,unavailable:503,disabled:503,conflict:409})[error]||200;
const fail=error=>({error});
const enc=new TextEncoder();
const toHex=buffer=>Array.from(new Uint8Array(buffer),byte=>byte.toString(16).padStart(2,'0')).join('');
const sha=async text=>toHex(await crypto.subtle.digest('SHA-256',enc.encode(text)));

export function endpointURL(value){
  if(typeof value!=='string'||value.length>2048)return null;
  try{
    const url=new URL(value);
    return url.protocol==='https:'&&!url.port&&!url.username&&!url.password&&!url.hash&&!url.search&&
      providers.get(url.hostname)?.test(url.pathname)?url.href:null;
  }catch{return null;}
}
export function subscription(input,now=Date.now()){
  const endpoint=endpointURL(input?.endpoint);
  const {p256dh,auth}=input?.keys||{};
  const expiration=input?.expirationTime??now+90*24*h;
  if(!endpoint||!validKey(p256dh,87)||!p256dh.startsWith('B')||!validKey(auth,22)||
      !Number.isSafeInteger(expiration)||expiration<=now||expiration>8640000000000000)return null;
  return {endpoint,keys:{p256dh,auth},expirationTime:Math.min(expiration,now+90*24*h)};
}
export function options(input){
  const {categories,district,quietFrom,quietTo}=input||{};
  if(!Array.isArray(categories)||categories.length>categorySet.size||!categories.every(item=>categorySet.has(item))||
    (district!==''&&!/^20060[1-8]$/.test(district))||
    !((quietFrom===''&&quietTo==='')||(time.test(quietFrom)&&time.test(quietTo)&&quietFrom!==quietTo)))return null;
  return {p_categories:[...new Set(categories)],p_district:district,p_from:quietFrom||null,p_to:quietTo||null};
}

async function readJson(request,limit){
  const bytes=request.body?.getReader();
  if(!bytes||Number(request.headers.get('Content-Length'))>limit)return null;
  const chunks=[];
  let size=0;
  try{
    while(true){
      const {done,value}=await bytes.read();
      if(done)break;
      size+=value.byteLength;
      if(size>limit){void bytes.cancel();return null;}
      chunks.push(value);
    }
    const data=new Uint8Array(size);
    let position=0;
    for(const chunk of chunks){data.set(chunk,position);position+=chunk.length;}
    return JSON.parse(new TextDecoder().decode(data));
  }catch{return null;}
}
async function equalSecret(actual,expected){
  if(typeof actual!=='string'||actual.length>240||expected.length<32)return false;
  const hashes=await Promise.all([actual,expected].map(value=>crypto.subtle.digest('SHA-256',enc.encode(value))));
  const [a,b]=hashes.map(value=>new Uint8Array(value));
  return a.reduce((diff,byte,i)=>diff|(byte^b[i]),0)===0;
}
function trustedEvents(input,now){
  if(!Array.isArray(input)||input.length>240)return null;
  const byId=new Map();
  for(const item of input){
    const {id,category,priority,districts,start,expires}=item||{};
    if(typeof id!=='string'||!/^[a-z0-9:_-]{3,130}$/.test(id)||!id.startsWith(category+':')||
      !categorySet.has(category)||category==='report'||!['high','normal','low'].includes(priority)||
      !Array.isArray(districts)||districts.length>8||!districts.every(code=>typeof code==='string'&&/^20060[1-8]$/.test(code))||
      !Number.isSafeInteger(start)||!Number.isSafeInteger(expires)||start<=0||start>now+h||
      expires<=start||expires>start+31*24*h)return null;
    byId.set(id,{id,category,priority,districts,start,expires});
  }
  return [...byId.values()];
}
export function classifyProvider(response,attempt=1,now=Date.now()){
  if(response?.ok)return {kind:'accepted',after:0};
  const code=response?.status;
  if(code===404||code===410)return {kind:'invalid',after:0};
  if(!response||code===429||code>=500){
    const header=response?.headers?.get('Retry-After');
    const wait=header?(Number.isFinite(Number(header))?Number(header):Math.ceil((Date.parse(header)-now)/1000)):0;
    return {kind:'temporary',after:Math.min(7200,Math.max(Number.isFinite(wait)?wait:0,300*2**Math.min(2,attempt-1)))};
  }
  return {kind:'rejected',after:0};
}

export function createHandler({config,rpc,getUser,send,now=Date.now}){
  const managed=Boolean(config.enabled);
  const push=Boolean(managed&&config.push&&validKey(config.vapidPublic,87)&&config.vapidPrivate&&config.subject);
  const publicModes={managed,push,publicKey:push?config.vapidPublic:null};
  async function delivery(row){
    const expires=Date.parse(row.expires_at);
    const device=subscription({endpoint:row.endpoint,keys:{p256dh:row.p256dh,auth:row.auth_key}},now());
    if(!device||!Number.isFinite(expires)||expires<=now()){
      await rpc('finish',{p_claim:row.claim,p_result:device?'rejected':'invalid',p_retry:0});return;
    }
    const tag=(await sha(config.jobSecret+'|'+row.event_id)).slice(0,32);
    const payload=JSON.stringify({v:1,tag,expires:Math.min(expires,now()+h)});
    let response;
    try {response=await send(device,payload,Math.max(1,Math.floor((Math.min(expires,now()+h)-now())/1000)),tag);}
    catch { /* An interrupted provider call may be retried using the same deduplication key. */ }
    const {kind,after}=classifyProvider(response,row.attempts,now());
    await rpc('finish',{p_claim:row.claim,p_result:kind,p_retry:after});
  }
  async function job(request,json){
    if(!managed||!await equalSecret(request.headers.get('x-chira-job'),config.jobSecret||''))return fail('forbidden');
    const events=trustedEvents(json.events,now());
    const scopes=json.scopes;
    if(!events||!Array.isArray(scopes)||!scopes.length||scopes.length>6||
      !scopes.every(key=>categorySet.has(key)&&key!=='report'))return fail('invalid');
    await rpc('ingest',{p_events:events,p_scopes:scopes});
    if(!push)return {ingested:events.length,processed:0};
    const queue=await rpc('claim',{p_scopes:scopes});
    let errors=0;
    for(let i=0;i<queue.length;i+=5){
      const outcomes=await Promise.allSettled(queue.slice(i,i+5).map(delivery));
      errors+=outcomes.filter(outcome=>outcome.status==='rejected').length;
    }
    return {ingested:events.length,processed:queue.length,errors};
  }
  async function account(request,json){
    if(json.action==='status')return publicModes;
    if(!managed)return fail('disabled');
    const token=request.headers.get('Authorization');
    if(!/^Bearer [a-zA-Z0-9._-]{40,3500}$/.test(token||''))return fail('session');
    const user=await getUser(token);
    if(!uuid.test(user?.id)||user.app_metadata?.chira_account!=='personal'||
      !String(user.email||'').endsWith('@cuentas.alertachira.invalid'))return fail('session');
    const actor={p_actor:user.id};
    if(!await rpc('quota',{...actor,p_action:json.action}))return fail('quota');
    if(json.action==='inbox')return rpc('inbox',actor);
    if(json.action==='preferences'){
      const checked=options(json.preferences);
      if(!checked)return fail('invalid');
      await rpc('options',{...actor,...checked});return {saved:true};
    }
    if(json.action==='subscribe'){
      if(!push)return fail('disabled');
      const device=subscription(json.subscription,now());
      if(!device)return fail('invalid');
      const ok=await rpc('device',{...actor,p_endpoint:device.endpoint,p_key:device.keys.p256dh,
        p_auth:device.keys.auth,p_expiry:new Date(device.expirationTime).toISOString(),p_remove:false});
      return ok?{saved:true}:fail('conflict');
    }
    if(json.action==='revoke'){
      const endpoint=endpointURL(json.endpoint);
      if(!endpoint)return fail('invalid');
      await rpc('device',{...actor,p_endpoint:endpoint,p_key:null,p_auth:null,p_expiry:null,p_remove:true});
      return {saved:true};
    }
    if(json.action==='watch'){
      const code=typeof json.code==='string'?json.code.trim().replaceAll('-','').toLowerCase():'';
      if(!/^[a-f0-9]{32}$/.test(code))return fail('invalid');
      const ok=await rpc('watch',{...actor,p_hash:await sha(code),p_remove:null});
      return ok?{saved:true}:fail('conflict');
    }
    if(json.action==='unwatch'){
      if(!uuid.test(json.id))return fail('invalid');
      await rpc('watch',{...actor,p_hash:null,p_remove:json.id});
      return {saved:true};
    }
    if(json.action==='read'){
      if(!Array.isArray(json.ids)||json.ids.length>60||!json.ids.every(id=>typeof id==='string'&&/^report:[0-9]{1,20}$/.test(id)))return fail('invalid');
      await rpc('read',{...actor,p_events:json.ids});
      return {saved:true};
    }
    return fail('invalid');
  }
  const actions=new Set(['status','inbox','preferences','subscribe','revoke','watch','unwatch','read']);
  return async request=>{
    const origin=request.headers.get('Origin');
    const allowed=config.origins.includes(origin);
    const internal=!origin&&request.headers.has('x-chira-job');
    const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Vary':'Origin'};
    if(allowed)Object.assign(headers,{'Access-Control-Allow-Origin':origin,
      'Access-Control-Allow-Headers':'apikey, authorization, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'});
    const reply=(data,code=status(data?.error))=>Response.json(data,{headers,status:code});
    if(request.method==='OPTIONS'&&allowed)return new Response(null,{status:204,headers});
    if(request.method!=='POST'||(!allowed&&!internal))return reply(fail('forbidden'));
    const body=await readJson(request,internal?70000:5000);
    if(!body||(!internal&&!actions.has(body.action)))return reply(fail('invalid'));
    if(allowed&&request.headers.get('apikey')!==config.publicKey)return reply(fail('forbidden'));
    try{return reply(internal?await job(request,body):await account(request,body));}
    catch{return reply(fail('unavailable'));}
  };
}
