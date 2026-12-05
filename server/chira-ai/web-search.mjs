import {assess} from '../../chira-ai-policy.mjs';

export const webReservation=160;
const healthOrPrivate=/\b(?:dengue|leptosp\w*|deng{1,2}e|vacun\w*|salud|s[ií]ntom\w*|enfermedad\w*|medic\w*|fiebre|embaraz\w*|hospital\w*|diagn[oó]stic\w*|do[cs]is|treat\w*|symptom\w*|disease\w*|health|sa[uú]de|doen[cç]a\w*|dni|pasaporte|telefono|tel[eé]fono|domicilio|contrase[nñ]a)\b/iu;
export const canSearchWeb=query=>!assess(query)&&!healthOrPrivate.test(query)&&!/(?:@|https?:|www\.|\b\d{5,}\b)/iu.test(query);

function compact(value,max){
  return typeof value==='string'?value.replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,max):'';
}

export async function searchWeb(query,{key,fetcher,signal}){
  // Send only the current opt-in question, never history, session, IP or invitation.
  const normalized=query.normalize('NFD').replace(/\p{M}/gu,'');
  const asksPeruOfficial=/\bperu\b/i.test(normalized)&&/\b(?:fuentes? oficial(?:es)?|president[ea]|gobierno|minedu)\b/iu.test(query);
  const result=await fetcher('https://api.tavily.com/search',{
    method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
    body:JSON.stringify({query,search_depth:'basic',auto_parameters:false,max_results:4,include_answer:false,include_raw_content:false,...(asksPeruOfficial?{include_domains:['gob.pe']}: {})}),
    signal:AbortSignal.any([signal,AbortSignal.timeout(6500)]),redirect:'error',credentials:'omit',
  });
  if(!result.ok)throw Error('Search unavailable');
  const data=await result.json();
  const found=[],seen=new Set();
  for(const row of Array.isArray(data.results)?data.results.slice(0,4):[]){
    let url;
    try{url=new URL(row?.url);}catch{continue;}
    if(url.protocol!=='https:'||url.username||url.password||url.port||url.hostname.endsWith('.local')||
      !/[a-z]/.test(url.hostname.split('.').at(-1))||!url.hostname.includes('.'))continue;
    if(asksPeruOfficial&&!/(^|\.)gob\.pe$/i.test(url.hostname))continue;
    url.hash='';
    if(seen.has(url.href))continue;
    const title=compact(row.title,160),fragment=compact(row.content,650);
    if(!title||!fragment)continue;
    seen.add(url.href);
    found.push({id:'web-'+found.length,title,institution:url.hostname,fragment,url:url.href,kind:'resultado web'});
  }
  return found;
}
