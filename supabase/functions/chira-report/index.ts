import jpeg from 'npm:jpeg-js@0.4.4';
import { createReportHandler } from './handler.mjs';

const get=(name:string)=>Deno.env.get(name);
const origins=(get('CHIRA_REPORT_ALLOWED_ORIGINS')??'').split(',')
  .map(value=>value.trim()).filter(value=>{
    try {
      const url=new URL(value);
      return url.origin===value&&(url.protocol==='https:'||
        (url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname)));
    } catch {return false;}
  });

Deno.serve(createReportHandler({
  base:get('SUPABASE_URL'),
  service:get('SUPABASE_SERVICE_ROLE_KEY'),
  publicKey:get('CHIRA_REPORT_PUBLISHABLE_KEY'),
  captchaSecret:get('CHIRA_REPORT_TURNSTILE_SECRET'),
  secret:get('CHIRA_REPORT_HMAC_SECRET'),
  ipHeader:get('CHIRA_REPORT_TRUSTED_IP_HEADER'),
  pilot:get('CHIRA_REPORT_PILOT_ENABLED')==='true',
  statistics:get('CHIRA_REPORT_STATISTICS_ENABLED')==='true',
  origins,
},{jpeg}));
