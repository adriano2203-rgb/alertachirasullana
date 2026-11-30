const categories=new Set(['agua_estancada','residuos','desague','inundacion','vectores','otro']);
const states=new Set(['recibido','pendiente','validado','derivado','en_atencion','solucionado','archivado','rechazado']);
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const tokenFormat=/^[a-zA-Z0-9_.=-]{10,2048}$/;
const nonceFormat=/^[0-9a-f]{32}$/;
const codeFormat=/^[0-9a-f]{32}$/;
const localIP=/^(?:[0-9]{1,3}(?:\.[0-9]{1,3}){3}|[0-9a-f:]{2,45})$/i;
const maxPhoto=400*1024;
const maxBody=560*1024;
const encoder=new TextEncoder();
const bytesHex=bytes=>Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('');
const digest=async data=>bytesHex(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof data==='string'?encoder.encode(data):data)));

function fields(value,allowed) {
  return value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).every(key=>allowed.includes(key));
}
function inRange(number,min,max) {
  return Number.isInteger(number)&&number>=min&&number<=max;
}
function text(value,min,max) {
  return typeof value==='string'&&value.trim().length>=min&&value.trim().length<=max&&
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(value);
}
function unixCursor(value) {
  return typeof value==='string'&&value.length<=40&&/^\d{4}-\d{2}-\d{2}T/.test(value)&&Number.isFinite(Date.parse(value));
}

async function jsonBody(request) {
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json'||!request.body)return null;
  if(Number(request.headers.get('content-length'))>maxBody)return null;
  const reader=request.body.getReader();
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let size=0, raw='';
  try {
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      size+=value.byteLength;
      if(size>maxBody){await reader.cancel();return null;}
      raw+=decoder.decode(value,{stream:true});
    }
    return JSON.parse(raw+decoder.decode());
  } catch { return null; }
  finally { reader.releaseLock(); }
}

function photoBytes(value) {
  if(typeof value!=='string'||value.length>Math.ceil(maxPhoto/3)*4||!(/^[A-Za-z0-9+/]+={0,2}$/).test(value))return null;
  try {
    const bytes=Uint8Array.from(atob(value),character=>character.charCodeAt(0));
    return bytes.length>=64&&bytes.length<=maxPhoto&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255 ? bytes : null;
  } catch {return null;}
}

export function cleanPhoto(value,jpeg) {
  const raw=photoBytes(value);
  if(!raw)return null;
  try {
    const pixels=jpeg.decode(raw,{useTArray:true,formatAsRGBA:true,tolerantDecoding:false,
      maxResolutionInMP:1,maxMemoryUsageInMB:32});
    if(!inRange(pixels.width,1,960)||!inRange(pixels.height,1,960))return null;
    const encoded=jpeg.encode({data:pixels.data,width:pixels.width,height:pixels.height},73).data;
    return encoded.length<=maxPhoto ? new Uint8Array(encoded) : null;
  } catch {return null;}
}

const errorStatus={
  disabled:503,unavailable:503,forbidden:403,session:401,mfa:403,not_found:404,quota:429,
  captcha:403,invalid:400,invalid_photo:415,conflict:409,retry_conflict:409,
  confirmation_required:422,transition:422,reason_required:422,invalid_duplicate:422,
};
const fail=error=>({error});
const credentials=token=>typeof token==='string'&&token.length<=8192&&/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token);

/** @param {{fetcher?: typeof fetch, jpeg?: typeof import('npm:jpeg-js@0.4.4').default}} [dependencies] */
export function createReportHandler(config,dependencies={}) {
  const {fetcher=fetch,jpeg}=dependencies;
  const configured=Boolean(config.base&&config.service&&config.publicKey&&config.secret?.length>=32&&config.captchaSecret);
  const secret=configured ? crypto.subtle.importKey('raw',encoder.encode(config.secret),{name:'HMAC',hash:'SHA-256'},false,['sign']) : null;
  const hmac=async input=>bytesHex(new Uint8Array(await crypto.subtle.sign('HMAC',await secret,encoder.encode(input))));

  async function rpc(name,parameters) {
    const response=await fetcher(config.base+'/rest/v1/rpc/chira_report_'+name,{
      method:'POST',headers:{apikey:config.service,Authorization:'Bearer '+config.service,'Content-Type':'application/json'},
      signal:AbortSignal.timeout(9000),body:JSON.stringify(parameters),
    });
    if(!response.ok)throw Error('database');
    return response.json();
  }

  async function staff(request) {
    const authorization=request.headers.get('authorization');
    if(!credentials(authorization))return fail('session');
    const userResponse=await fetcher(config.base+'/auth/v1/user',{
      headers:{apikey:config.publicKey,Authorization:authorization},signal:AbortSignal.timeout(9000),
    });
    if(!userResponse.ok)return fail(userResponse.status>=500?'unavailable':'session');
    const user=await userResponse.json();
    if(!uuid.test(user?.id)||user.is_anonymous===true)return fail('session');
    try {
      const claims=JSON.parse(atob(authorization.split('.')[1].replaceAll('-','+').replaceAll('_','/')));
      if(claims.sub!==user.id||claims.role!=='authenticated'||claims.is_anonymous===true)return fail('session');
      return claims.aal==='aal2'?{id:user.id}:fail('mfa');
    } catch {return fail('session');}
  }

  async function verifyCaptcha(token,action,origin) {
    if(typeof token!=='string'||!tokenFormat.test(token))return false;
    const response=await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
      method:'POST',signal:AbortSignal.timeout(8000),body:new URLSearchParams({secret:config.captchaSecret,response:token}),
    });
    if(!response.ok)throw Error('captcha service');
    const result=await response.json();
    return result.success===true&&result.action==='chira_report_'+action&&result.hostname===new URL(origin).hostname;
  }

  async function quota(request,action) {
    const value=config.ipHeader ? request.headers.get(config.ipHeader)?.trim() : null;
    const identity=value&&localIP.test(value)?value:'shared';
    const fingerprint=await hmac('quota:'+new Date().toISOString().slice(0,10)+':'+identity);
    return rpc('rate',{p_action:action,p_fingerprint:fingerprint});
  }

  async function submit(request,body,origin) {
    if(!fields(body,['action','nonce','district','category','description','grid','photo','captcha'])||
      typeof body.nonce!=='string'||!nonceFormat.test(body.nonce)||!inRange(body.district,200601,200608)||
      !categories.has(body.category)||!text(body.description,20,1000)||
      (body.grid!=null&&(!Array.isArray(body.grid)||body.grid.length!==2||
        !inRange(body.grid[0],-275,-210)||!inRange(body.grid[1],-4070,-4005))))return fail('invalid');
    if(typeof body.captcha!=='string'||!tokenFormat.test(body.captcha))return fail('captcha');
    if(!(await quota(request,'verify')))return fail('quota');
    if(!(await verifyCaptcha(body.captcha,'submit',origin)))return fail('captcha');
    if(!(await quota(request,'submit')))return fail('quota');
    const image=body.photo==null?null:cleanPhoto(body.photo,jpeg);
    if(body.photo!=null&&!image)return fail('invalid_photo');
    const code=(await hmac('tracking:'+body.nonce)).slice(0,32);
    const description=body.description.trim();
    const fingerprint=await digest(JSON.stringify([body.district,body.category,description,body.grid??null,
      image?await digest(image):null]));
    const result=await rpc('submit',{
      p_code_hash:await digest(code),p_request_hash:fingerprint,p_district:body.district,p_category:body.category,
      p_description:description,p_grid_y:body.grid?.[0]??null,p_grid_x:body.grid?.[1]??null,
      p_photo:image?'\\x'+bytesHex(image):null,
    });
    return result?.error?result:result?{...result,code}:fail('unavailable');
  }

  async function track(request,body,origin) {
    if(!fields(body,['action','code','captcha'])||typeof body.code!=='string')return fail('invalid');
    const code=body.code.trim().replaceAll('-','').toLowerCase();
    if(!codeFormat.test(code))return fail('invalid');
    if(typeof body.captcha!=='string'||!tokenFormat.test(body.captcha))return fail('captcha');
    if(!(await quota(request,'verify')))return fail('quota');
    if(!(await verifyCaptcha(body.captcha,'track',origin)))return fail('captcha');
    if(!(await quota(request,'track')))return fail('quota');
    return await rpc('track',{p_hash:await digest(code)})??fail('not_found');
  }

  async function staffAction(request,body) {
    const actor=await staff(request);
    if(actor.error)return actor;
    if(body.action==='list'){
      if(!fields(body,['action','before','id','status'])||
        ((body.before!=null||body.id!=null)&&(!unixCursor(body.before)||!uuid.test(body.id)))||
        (body.status!=null&&!states.has(body.status)))return fail('invalid');
      return rpc('queue',{p_actor:actor.id,p_before:body.before??null,p_before_id:body.id??null,p_status:body.status??null});
    }
    if(body.action==='photo'){
      if(!fields(body,['action','id'])||!uuid.test(body.id))return fail('invalid');
      const image=await rpc('photo',{p_actor:actor.id,p_incident:body.id});
      return typeof image==='string'?{image:image.replace(/\s/g,'')}:fail('not_found');
    }
    if(!fields(body,['action','id','current','next','reference','duplicate','attested'])||!uuid.test(body.id)||
      !states.has(body.current)||!states.has(body.next)||!text(body.reference??'',0,320)||
      (body.duplicate!=null&&!uuid.test(body.duplicate)))return fail('invalid');
    if(['derivado','en_atencion','solucionado'].includes(body.next)&&body.attested!==true)return fail('confirmation_required');
    return rpc('transition',{p_actor:actor.id,p_incident:body.id,p_expected:body.current,p_next:body.next,
      p_reference:body.reference??null,p_duplicate:body.duplicate??null});
  }

  return async function handler(request) {
    const origin=request.headers.get('origin');
    const allowed=config.origins.includes(origin);
    const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Vary':'Origin',
      'X-Content-Type-Options':'nosniff'};
    if(allowed)Object.assign(headers,{'Access-Control-Allow-Origin':origin,
      'Access-Control-Allow-Headers':'apikey, authorization, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'});
    const reply=(result,status)=>new Response(JSON.stringify(result),{status:status??errorStatus[result?.error]??200,headers});
    if(!allowed)return reply(fail('forbidden'));
    if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
    if(request.method!=='POST')return reply(fail('invalid'),405);
    if(!configured||request.headers.get('apikey')!==config.publicKey)return reply(fail('unavailable'));
    const body=await jsonBody(request);
    if(!body||typeof body.action!=='string')return reply(fail('invalid'));
    if(!config.pilot)return reply(body.action==='status'?{intake:false,statistics:false}:fail('disabled'));
    try {
      const modes=await rpc('modes',{});
      const intake=modes?.intake===true;
      const statistics=intake&&config.statistics===true&&modes?.statistics===true;
      if(body.action==='status')return reply({intake,statistics});
      if(!intake)return reply(fail('disabled'));
      if(body.action==='statistics')return reply(statistics ? {months:await rpc('statistics',{})} : fail('disabled'));
      if(body.action==='submit')return reply(await submit(request,body,origin));
      if(body.action==='track')return reply(await track(request,body,origin));
      if(['list','photo','transition'].includes(body.action))return reply(await staffAction(request,body));
      return reply(fail('invalid'));
    } catch {return reply(fail('unavailable'));}
  };
}
