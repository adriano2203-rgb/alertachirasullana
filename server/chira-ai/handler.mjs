import {assess,decision,locales,validQuestion,MAX_HISTORY} from '../../chira-ai-policy.mjs';
import {consult,toolPaths} from '../../chira-ai-knowledge.mjs';
import {districtNames} from '../../inteligencia-modelo.mjs';
import {readForecast} from '../../inteligencia-fuentes.mjs';
import {ageReservations,dayOf,hashedIdentity,reserve,settle} from './quota.mjs';
import {defaultModel,estimate,modelRates,prepareModel,runBoundModel,validateGeneration} from './model.mjs';

import {canSearchWeb,searchWeb,webReservation} from './web-search.mjs';

const PHASES=['private','pilot','public'];
const bodyLimit=8500;
const captchaAction='chira_ai_chat';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex','Referrer-Policy':'no-referrer'};
const response=(data,status=200)=>Response.json(data,{status,headers});
const fail=(requestId,status,code)=>response({requestId,code},status);

function configuration(env,url){
  const phase=PHASES.includes(env.CHIRA_AI_PHASE)?env.CHIRA_AI_PHASE:'private';
  const model=env.CHIRA_AI_MODEL||defaultModel;
  const configuredBudget=env.CHIRA_AI_DAILY_BUDGET??'1600';
  const budget=/^\d{2,4}$/.test(configuredBudget)?Number(configuredBudget):NaN;
  const pilotKey=env.CHIRA_AI_PILOT_USE_NEXT==='true'?env.CHIRA_AI_PILOT_KEY_NEXT:env.CHIRA_AI_PILOT_KEY;
  const approval=phase==='public'
    ? ['TECHNICAL','PRIVACY','HEALTH'].every(key=>env['CHIRA_AI_REVIEW_'+key]==='approved')
    : /^[A-Za-z0-9_-]{32,128}$/.test(pilotKey??'');
  const active=env.CHIRA_AI_ENABLED==='true'&&env.CHIRA_AI_PAUSE!=='true'&&approval&&url.hostname===env.CHIRA_AI_HOST&&
    typeof env.AI?.run==='function'&&typeof env.CHIRA_AI_QUOTA?.prepare==='function'&&
    /^[A-Za-z0-9_-]{32,128}$/.test(env.CHIRA_AI_HASH_KEY??'')&&
    /^[A-Za-z0-9_-]{10,120}$/.test(env.CHIRA_AI_SITE_KEY??'')&&typeof env.CHIRA_AI_TURNSTILE_SECRET==='string'&&
    env.CHIRA_AI_TURNSTILE_SECRET.length>=15&&Object.hasOwn(modelRates,model)&&budget>=50&&budget<=5000;
  const web=active&&phase==='private'&&env.CHIRA_AI_WEB_ENABLED==='true'&&
    typeof env.TAVILY_API_KEY==='string'&&env.TAVILY_API_KEY.length>=16;
  return {active,phase,model,budget,web,pilotKey};
}

async function checkedJSON(request){
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')??'')||!request.body)return null;
  const reader=request.body.getReader();
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let total=0,body='';
  try{
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      total+=value.byteLength;
      if(total>bodyLimit){void reader.cancel();return null;}
      body+=decoder.decode(value,{stream:true});
    }
    return JSON.parse(body+decoder.decode());
  }catch{return null;}
}

function inputOf(value){
  if(!value||Object.getPrototypeOf(value)!==Object.prototype||
    Object.keys(value).some(key=>!['message','history','district','language','turnstile','session','weather','web'].includes(key))||
    !validQuestion(value.message)||!Array.isArray(value.history)||value.history.length>MAX_HISTORY||
    !value.history.every(validQuestion)||!locales.includes(value.language)||
    value.district!==null&&!districtNames.has(value.district)||typeof value.weather!=='boolean'||(value.web!==undefined&&typeof value.web!=='boolean')||
    typeof value.turnstile!=='string'||!/^[A-Za-z0-9_.-]{4,2048}$/.test(value.turnstile)||
    typeof value.session!=='string'||!/^[0-9a-f-]{36}$/i.test(value.session))return null;
  return {...value,message:value.message.trim(),history:value.history.filter(q=>!assess(q)).map(q=>q.trim())};
}

async function hasPilotKey(request,secret){
  const supplied=request.headers.get('X-Chira-Pilot')??'';
  if(!/^[A-Za-z0-9_-]{32,128}$/.test(supplied))return false;
  const encoder=new TextEncoder();
  const [a,b]=await Promise.all([supplied,secret].map(value=>crypto.subtle.digest('SHA-256',encoder.encode(value))));
  const left=new Uint8Array(a),right=new Uint8Array(b);
  let different=0;
  for(let i=0;i<left.length;i++)different|=left[i]^right[i];
  return different===0;
}

const siteverifyErrors=new Set(['missing-input-secret','invalid-input-secret','missing-input-response',
  'invalid-input-response','bad-request','timeout-or-duplicate','internal-error']);

async function verifiedHuman(fetcher,env,token,host,signal){
  const body=new URLSearchParams({
    secret:env.CHIRA_AI_TURNSTILE_SECRET.trim(),response:token,idempotency_key:crypto.randomUUID(),
  });
  const attempts=[];
  const finished=code=>({code,attempts});
  for(let attempt=0;attempt<2&&!signal.aborted;attempt++){
    const timeout=AbortSignal.timeout(7000);
    let status=null;
    try{
      const result=await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
        method:'POST',body,redirect:'error',credentials:'omit',
        signal:AbortSignal.any([signal,timeout]),
      });
      status=result.status;
      const proof=await result.json();
      const codes=Array.isArray(proof?.['error-codes'])?proof['error-codes'].filter(code=>siteverifyErrors.has(code)):[];
      attempts.push({status,codes});
      if(codes.some(code=>code==='invalid-input-secret'||code==='missing-input-secret'))return finished('captcha-config');
      if(result.ok&&proof?.success===true)
        return finished(proof.hostname===host&&proof.action===captchaAction?null:'captcha-mismatch');
      if(codes.includes('timeout-or-duplicate'))return finished('captcha-expired');
      if(result.status<500&&result.status!==429&&!codes.includes('internal-error'))return finished('captcha');
    }catch{
      const outcome=signal.aborted?'aborted':timeout.aborted?'timeout':status===null?'transport':'invalid-json';
      attempts.push({status,outcome});
    }
  }
  return finished('captcha-unavailable');
}

export async function handleAI({request,env,waitUntil=()=>{}},
  {fetcher=(...args)=>globalThis.fetch(...args),now=Date.now,log=entry=>console.info(JSON.stringify(entry))}={}){
  const url=new URL(request.url);
  const route=url.pathname.replace(/\/$/,'').split('/').at(-1);
  const id=crypto.randomUUID();
  const config=configuration(env,url);
  // This trace runs only for the configured private preview with web access.
  const trace=(stage,outcome,details={})=>{
    if(config.web)log({event:'chira-ai-preview',requestId:id,stage,outcome,...details});
  };
  if(request.method==='GET'&&(route==='status'||route==='capabilities')){
    const common={generative:config.active,phase:config.phase,invite:config.active&&config.phase!=='public',
      siteKey:config.active?env.CHIRA_AI_SITE_KEY:null,web:config.web};
    return response(route==='status'?common:{...common,locales,tools:[
      'clima','pronostico-horario','avisos','perfil','directorio','estadisticas','documentos','academy','navegacion','estado-servicios',
    ],history:MAX_HISTORY});
  }
  if(route!=='chat'||request.method!=='POST')return fail(id,405,'method');
  if(request.headers.get('Origin')!==url.origin||request.headers.get('Sec-Fetch-Site')==='cross-site'||url.search)
    return fail(id,403,'origin');
  if(!config.active)return fail(id,503,'documental');
  if(config.phase!=='public'&&!await hasPilotKey(request,config.pilotKey))return fail(id,403,'invite');
  const input=inputOf(await checkedJSON(request));
  if(!input)return fail(id,400,'invalid');
  const guard=assess(input.message);
  if(guard)return response({requestId:id,answer:decision(guard,input.language)});
  const trustedIP=request.headers.get('CF-Connecting-IP')??'unknown';
  const {code:verification,attempts}=await verifiedHuman(fetcher,env,input.turnstile,url.hostname,request.signal);
  trace('turnstile',verification??'accepted',{attempts});
  if(verification){
    const serviceIssue=verification==='captcha-config'||verification==='captcha-unavailable';
    return fail(id,serviceIssue?503:403,verification);
  }

  const started=now();
  const db=env.CHIRA_AI_QUOTA;
  const day=dayOf(started);
  const read=async key=>{
    if(!Object.hasOwn(toolPaths,key))throw Error('Resource not allowed');
    const result=await env.ASSETS.fetch(new URL('/'+toolPaths[key],url));
    if(!result.ok)throw Error('Resource unavailable');
    return result.json();
  };
  const documental=await consult(input,{read,now:started,weather:district=>readForecast(district,{
    fetcher:(target,options)=>fetcher(target,{...options,redirect:'error',credentials:'omit'}),signal:request.signal,
  })});
  if(input.web&&(!config.web||!canSearchWeb(input.message)))
    return response({requestId:id,reason:config.web?'web-restricted':'web-unavailable',answer:documental});
  if((!input.web&&(!documental.evidence.length||documental.unavailable))||request.signal.aborted||env.CHIRA_AI_PAUSE==='true')
    return response({requestId:id,answer:documental});
  let parameters,answer=documental;
  const modelInput=input.web?{...input,history:[]}:input;
  if(!input.web){
    try{parameters=prepareModel(modelInput,documental.evidence);}catch{return response({requestId:id,answer:documental});}
  }
  const cost=input.web?webReservation:estimate(config.model,parameters.bytes);
  try{
    const [session,network]=await Promise.all([input.session,'ip:'+trustedIP].map(value=>hashedIdentity(env.CHIRA_AI_HASH_KEY,day,value)));
    if(!await reserve(db,{id,now:now(),session,network,estimate:cost,budget:input.web?Math.min(config.budget,1600):config.budget})){
      trace('quota','denied');
      return response({requestId:id,reason:'quota',answer:documental});
    }
  }catch{
    trace('quota','unavailable');
    return response({requestId:id,reason:'budget-unavailable',answer:documental});
  }

  if(input.web){
    try{
      const evidence=await searchWeb(input.message,{key:env.TAVILY_API_KEY,fetcher,signal:request.signal});
      trace('web',evidence.length?'sources':'empty');
      if(!evidence.length){
        waitUntil(settle(db,id,{outcome:'unavailable',elapsed:now()-started}));
        return response({requestId:id,reason:'web-empty',answer:documental});
      }
      answer={mode:'documental',kind:'web',lead:'Fuentes externas encontradas para esta consulta.',evidence,links:[]};
      parameters=prepareModel(modelInput,evidence,{web:true});
    }catch{
      trace('web','unavailable');
      waitUntil(settle(db,id,{outcome:'unavailable',elapsed:now()-started}));
      return response({requestId:id,reason:'web-unavailable',answer:documental});
    }
  }
  const meter=await runBoundModel(env.AI,config.model,parameters,request.signal);
  const paragraphs=meter.outcome==='pending'?validateGeneration(meter.result,answer.evidence.length,input.web?answer.evidence:null):null;
  const outcome=paragraphs?'accepted':meter.outcome==='pending'?'invalid':meter.outcome;
  trace('generation',outcome);
  waitUntil(Promise.allSettled([
    settle(db,id,{...meter,outcome,citations:paragraphs?new Set(paragraphs.flatMap(row=>row.sources)).size:0}),
    ageReservations(db,now()),
  ]));
  if(!paragraphs)return response({requestId:id,reason:outcome,answer});
  return response({requestId:id,answer:{...answer,mode:'generative',paragraphs}});
}
