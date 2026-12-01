import webpush from 'npm:web-push@3.6.7';
import {createHandler} from './handler.mjs';

const env=(name:string)=>Deno.env.get(name)||'';
const origin=env('SUPABASE_URL');
const publicKey=env('CHIRA_ALERTS_PUBLIC_KEY');
const service=env('SUPABASE_SERVICE_ROLE_KEY');
const config={
  origins:env('CHIRA_ALERTS_ORIGINS').split(',').map(value=>value.trim()).filter(Boolean),
  publicKey,
  enabled:env('CHIRA_ALERTS_ENABLED')==='true'&&Boolean(origin&&publicKey&&service),
  push:env('CHIRA_ALERTS_PUSH_ENABLED')==='true',
  vapidPublic:env('CHIRA_ALERTS_VAPID_PUBLIC'),
  vapidPrivate:env('CHIRA_ALERTS_VAPID_PRIVATE'),
  subject:env('CHIRA_ALERTS_VAPID_SUBJECT'),
  jobSecret:env('CHIRA_ALERTS_JOB_SECRET'),
};

const handler=createHandler({
  config,
  async getUser(authorization:string){
    const response=await fetch(origin+'/auth/v1/user',{
      headers:{apikey:publicKey,authorization},signal:AbortSignal.timeout(5000),
    });
    return response.ok?await response.json():null;
  },
  async rpc(action:string,params:Record<string,unknown>){
    const response=await fetch(origin+'/rest/v1/rpc/chira_alerts_'+action,{
      method:'POST',headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'},
      body:JSON.stringify(params),signal:AbortSignal.timeout(5000),
    });
    if(!response.ok)throw new Error('Alerts RPC unavailable');
    const body=await response.text();
    return body?JSON.parse(body):null;
  },
  async send(subscription:{endpoint:string;keys:{p256dh:string;auth:string}},payload:string,TTL:number,topic:string){
    const details=webpush.generateRequestDetails(subscription,payload,{
      TTL,topic,urgency:'normal',contentEncoding:'aes128gcm',
      vapidDetails:{subject:config.subject,publicKey:config.vapidPublic,privateKey:config.vapidPrivate},
    });
    return fetch(details.endpoint,{method:'POST',headers:details.headers as Record<string,string>,
      body:new Uint8Array(details.body),redirect:'error',signal:AbortSignal.timeout(6000)});
  },
});
Deno.serve(handler);
