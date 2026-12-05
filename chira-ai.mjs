import {assess,decision,districtOptions,MAX_HISTORY,validPilotCode,validQuestion} from './chira-ai-policy.mjs';
import {consult,safeLink,toolPaths} from './chira-ai-knowledge.mjs';
import {readForecast} from './inteligencia-fuentes.mjs';

const get=id=>document.getElementById('ai-'+id);
const form=get('form'),question=get('question'),thread=get('thread'),district=get('district');
const maxTurns=12;
const session=crypto.randomUUID();
const modeStatus=get('service');
let history=[],controller=null,settings=null,sequence=0;
const assetCache=new Map();
const route='./api/ai/';
const reasons={
  'web-unavailable':'El buscador web no respondió. No se usaron documentos locales en su lugar.',
  'web-off':'No se pudo activar la búsqueda web en esta sesión. Recarga la vista previa.',
  'captcha-unavailable':'El servidor no pudo contactar con Turnstile. No se realizó la búsqueda.',
  'captcha-config':'Cloudflare rechazó la clave privada de este widget de Turnstile.',
  'captcha-mismatch':'La verificación no corresponde a esta dirección o a esta acción.',
  'captcha-expired':'La verificación caducó o ya se usó. Vuelve a intentar una vez.',
  origin:'El servidor rechazó el origen de la consulta. Abre directamente la vista previa.',
  method:'La ruta de consulta no aceptó la solicitud. Recarga la vista previa.',
  'request-invalid':'El servidor rechazó el formato de la consulta.',
  'request-failed':'El servidor no pudo procesar la consulta.',
  'web-suggest':'Si quieres consultar información actual, activa Buscar en internet.',
  'web-restricted':'Para temas de salud o datos privados solo se consultan las fuentes locales.',
  'web-empty':'No se encontraron resultados web que respondan la pregunta.',
  quota:'Se alcanzó el límite temporal o diario. Se muestran las fuentes disponibles.',
  'budget-unavailable':'El presupuesto no se pudo verificar. Se muestran las fuentes disponibles.',
  timeout:'La generación tardó más de lo previsto. Puedes volver a intentar.',
  unavailable:'Workers AI no respondió. Se muestran las fuentes disponibles.',
  invalid:'La respuesta generada no superó la validación de formato y referencias.',
  invite:'Preview no aceptó ese código. Usa la invitación vigente y vuelve a intentar.',
  'invite-format':'Introduce la invitación completa del piloto en Opciones antes de verificar con Turnstile.',
  captcha:'Turnstile no aceptó la verificación enviada. Vuelve a intentar.',
  'captcha-widget':'El widget de Turnstile no completó la verificación. La consulta no llegó al servidor.',
  documental:'El servicio está en modo documental.',
  interrupted:'Consulta detenida. Puedes volver a intentar.',
};

function element(tag,content,className){
  const el=document.createElement(tag);
  if(content!==undefined)el.textContent=String(content);
  if(className)el.className=className;
  return el;
}

function link(title,url,className=''){
  const href=safeLink(url);
  if(!href)return element('span',title);
  const el=element('a',title,className);
  el.href=href;
  if(href.startsWith('https://')){el.target='_blank';el.rel='noopener noreferrer';}
  return el;
}

function button(text,fn,className='ai-text-button'){
  const el=element('button',text,className);el.type='button';el.addEventListener('click',fn);return el;
}

function updateMode(){
  const online=navigator.onLine&&!window.AlertaChiraMode?.local;
  const available=online&&settings?.generative;
  modeStatus.textContent=available?(settings.phase==='private'?'Desarrollo privado':settings.invite?'Piloto autorizado':'Generación disponible'):(online?'Modo documental':'Documental sin conexión');
  get('invite-row').hidden=!(available&&settings.invite);
  get('generate-row').hidden=!available;
  const web=Boolean(available&&settings.web);
  get('web-row').hidden=get('web-note').hidden=!web;
  get('web').disabled=!web||!get('generate').checked;
  if(get('web').disabled)get('web').checked=false;
}

get('generate').addEventListener('change',updateMode);

async function getService(){
  settings=null;
  updateMode();
  if(!navigator.onLine||window.AlertaChiraMode?.local)return;
  try{
    const result=await fetch(route+'status',{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(4500)});
    if(result.ok)settings=await result.json();
  }catch{}
  updateMode();
}

async function readAsset(key){
  if(!Object.hasOwn(toolPaths,key))throw Error('Recurso no permitido');
  if(!assetCache.has(key)){
    const work=fetch('./'+toolPaths[key],{credentials:'omit',signal:AbortSignal.timeout(6500)})
      .then(response=>{if(!response.ok)throw Error('Fuente no disponible');return response.json();})
      .catch(error=>{assetCache.delete(key);throw error;});
    assetCache.set(key,work);
  }
  return assetCache.get(key);
}

const localizedDate=value=>{
  if(!value)return 'Sin fecha declarada';
  if(/^\d{4}-\d{2}-\d{2}$/.test(value))return value.split('-').reverse().join('/');
  const date=new Date(value);
  return Number.isFinite(date.getTime())?new Intl.DateTimeFormat('es-PE',{timeZone:'America/Lima',dateStyle:'short',timeStyle:'short'}).format(date)+' (Perú)':value;
};

function facts(data){
  if(!data?.rows?.length)return null;
  const block=element('section',undefined,'ai-facts');
  block.append(element('h3',data.title));
  if(data.caption)block.append(element('p',data.caption));
  const wrap=element('div',undefined,'ai-table-wrap');
  const table=element('table');
  table.setAttribute('aria-label',data.title);
  if(data.headers){
    const head=table.createTHead().insertRow();
    for(const label of data.headers){
      const th=element('th',label);th.scope='col';head.append(th);
    }
  }
  const rows=table.createTBody();
  for(const row of data.rows){
    const tr=rows.insertRow();
    for(const [i,text] of row.entries()){
      if(!data.headers&&i===0){const th=element('th',text);th.scope='row';tr.append(th);}
      else tr.append(element('td',text));
    }
  }
  wrap.append(table);block.append(wrap);
  if(data.chart){
    const chart=element('details',undefined,'ai-chart');
    chart.append(element('summary','Ver gráfico de los registros'));
    chart.addEventListener('toggle',async()=>{
      if(!chart.open||chart.children.length>1)return;
      const loading=element('p','Preparando gráfico…');
      chart.append(loading);
      try{
        const {drawChart}=await import('./open-chart.mjs');
        const {field,rows,limit}=data.chart;
        loading.replaceWith(await drawChart({kind:'line',field,rows,limitation:limit}));
      }catch{loading.textContent='El gráfico no está disponible. Consulta la tabla.';}
    });
    block.append(chart);
  }
  return block;
}

function citations(rows){
  if(!rows.length)return null;
  const details=element('details',undefined,'ai-sources');
  details.append(element('summary','Fuentes ('+rows.length+')'));
  const list=element('ol');
  for(const row of rows){
    const item=element('li');
    item.tabIndex=-1;
    const parts=[row.institution,row.kind,row.coverage,row.published?'Publicación '+localizedDate(row.published):null,
      row.reviewed?'Revisión '+localizedDate(row.reviewed):null,row.validUntil?'Vigencia hasta '+localizedDate(row.validUntil):null,
      row.district?'Distrito '+(districtOptions.find(([id])=>id===row.district)?.[1]??row.district):null];
    item.append(element('strong',row.title),element('p',parts.filter(Boolean).join(' · '),'ai-source-meta'),
      element('p',row.fragment),link('Abrir fuente',row.url,'ai-source-link'));
    list.append(item);
  }
  details.append(list);
  return details;
}

function renderAnswer(turn,answer,reason,retry,requestId){
  const article=element('article',undefined,'ai-answer');
  if(answer.mode==='safety')article.classList.add('ai-safety');
  const sources=citations(answer.evidence??[]);
  article.append(element('h2',answer.kind==='web-failed'?'Chira AI · Búsqueda web no completada':answer.kind==='web'?(answer.mode==='generative'?'Chira AI · Respuesta con fuentes web':'Chira AI · Resultados web sin síntesis'):answer.mode==='generative'?'Chira AI · Respuesta asistida':
    answer.mode==='safety'?'Orientación de salud':'Chira AI Lite · Consulta documental'));
  if(reason){
    article.append(element('p',reasons[reason]??reasons['request-failed'],'ai-doc-note'));
    if(typeof requestId==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(requestId))
      article.append(element('p','Referencia de la solicitud: '+requestId,'ai-doc-note'));
  }
  const lead=element('p',answer.lead);
  if(sources&&answer.widget){
    const open=button('[1]',()=>{sources.open=true;sources.querySelector('li')?.focus();},'ai-cite');
    open.setAttribute('aria-label','Abrir fuente de los datos');
    lead.append(' ',open);
  }
  article.append(lead);
  for(const part of answer.paragraphs??[]){
    const p=element('p',part.text);
    for(const number of part.sources){
      const target=sources?.querySelectorAll('li')[number-1];
      if(!target)continue;
      const trigger=button('['+number+']',()=>{sources.open=true;target.focus();},'ai-cite');
      trigger.setAttribute('aria-label','Abrir fuente '+number);
      p.append(' ',trigger);
    }
    article.append(p);
  }
  const panel=facts(answer.widget);
  if(panel)article.append(panel);
  if(answer.links?.length){
    const links=element('div',undefined,'ai-links');
    for(const [label,url] of answer.links)links.append(link(label,url));
    article.append(links);
  }
  if(sources){
    if(answer.mode!=='generative'&&!answer.widget)sources.open=true;
    article.append(sources);
  }
  const actions=element('div',undefined,'ai-answer-actions');
  actions.append(button('Copiar respuesta',async ()=>{
    try{
      const content=[answer.lead,...(answer.paragraphs??[]).map(row=>row.text+' '+row.sources.map(n=>'['+n+']').join(' ')),
        ...(answer.widget?.rows??[]).map(row=>row.join(' | ')),
        ...(answer.evidence??[]).map((row,i)=>'['+(i+1)+'] '+row.title+' · '+row.url)].join('\n');
      await navigator.clipboard.writeText(content);
      get('notice').textContent='Respuesta copiada.';
    }catch{get('notice').textContent='El navegador no permitió copiar. Puedes seleccionar el texto.';}
  }));
  if(reason)actions.append(button('Volver a intentar',()=>void ask(retry,turn)));
  article.append(actions);
  turn.querySelector('.ai-answer')?.remove();
  turn.append(article);
}

function collectInput(message){
  return {message,district:district.value||null,language:get('language').value,history:[...history],
    weather:window.AlertaChiraPrivacy?.allows('weather')===true};
}

async function backend(input,signal,webRequested){
  if(!settings?.generative||!get('generate').checked||!navigator.onLine||window.AlertaChiraMode?.local)return null;
  const invite=get('invite').value.trim();
  if(settings.invite&&!validPilotCode(invite))return {reason:'invite-format'};
  let token;
  try{
    token=await window.AlertaChiraTurnstile.verify(get('captcha'),{siteKey:settings.siteKey,action:'chira_ai_chat',focus:true,signal});
  }catch{return {reason:'captcha-widget'};}
  if(signal.aborted)return null;
  try{
    const result=await fetch(route+'chat',{method:'POST',headers:{'Content-Type':'application/json',
      ...(settings.invite?{'X-Chira-Pilot':invite}:{})},body:JSON.stringify({...input,web:webRequested,turnstile:token,session}),
      signal:AbortSignal.any([signal,AbortSignal.timeout(46000)]),credentials:'omit',cache:'no-store'});
    const data=await result.json();
    return result.ok?data:{requestId:data.requestId,
      reason:data.code==='invalid'?'request-invalid':(data.code??'request-failed')};
  }catch{return {reason:'unavailable'};}
}

function setBusy(value){
  get('processing').hidden=!value;
  get('stop').hidden=!value;
  get('send').disabled=value;
  get('new').disabled=get('new-mobile').disabled=thread.hidden;
}

async function ask(raw,existing){
  const message=String(raw).trim();
  if(controller)return;
  if(!validQuestion(message)){get('notice').textContent='Escribe una pregunta de entre 3 y 480 caracteres.';return;}
  const id=++sequence;
  controller=new AbortController();
  const signal=controller.signal;
  const input=collectInput(message);
  const webRequested=get('web').checked;
  const guard=assess(message);
  let turn=existing;
  if(!turn){
    turn=element('div',undefined,'ai-turn');
    const query=element('p',guard?'Consulta de orientación':message,'ai-user-message');
    const from=element('span','Tu consulta','ai-sr');
    turn.append(from,query);thread.append(turn);
  }
  while(thread.querySelectorAll('.ai-turn').length>maxTurns)thread.querySelector('.ai-turn').remove();
  question.value='';
  get('welcome').hidden=true;thread.hidden=false;
  get('notice').textContent='';
  setBusy(true);
  const layout=get('scroll');
  layout.scrollTop=layout.scrollHeight;
  try{
    const preventative=decision(guard,input.language);
    let result=preventative?{answer:preventative}:await backend(input,signal,webRequested);
    if(signal.aborted)return;
    if(webRequested&&!preventative&&result?.answer?.kind!=='web'){
      result={requestId:result?.requestId,reason:result?.reason??'web-off',answer:{kind:'web-failed',mode:'documental',
        lead:'No se obtuvo una respuesta web para esta consulta.',evidence:[],links:[]}};
    }
    if(!result?.answer){
      const documental=await consult(input,{read:readAsset,weather:navigator.onLine&&!window.AlertaChiraMode?.local?
        code=>readForecast(code,{signal}):null});
      result={...result,answer:documental};
    }
    if(id!==sequence||signal.aborted)return;
    const reason=result.reason??(result.answer.kind==='web-topic'?'web-suggest':result.answer.unavailable?'unavailable':null);
    renderAnswer(turn,result.answer,reason,message,result.requestId);
    if(!guard&&!existing){
      history=[...history,message].slice(-MAX_HISTORY);
      const effective=result.answer.district;
      if(effective&&(district.value||null)===input.district)district.value=effective;
    }
    if(matchMedia('(min-width:760px)').matches)turn.scrollIntoView({behavior:'instant',block:'start'});
    else if(document.activeElement!==question)turn.scrollIntoView({behavior:'instant',block:'start'});
    if(reason==='invite'||reason==='invite-format'){
      const field=get('invite');
      get('options').open=true;
      field.setAttribute('aria-invalid','true');
      get('notice').textContent='Revisa el código del piloto. Puedes volver a intentar la misma pregunta.';
      field.focus();
      field.select();
    }else{
      get('notice').textContent=result.answer.kind==='web-failed'?'Búsqueda web no completada.':'Consulta atendida.';
    }
  }catch{
    if(!signal.aborted&&id===sequence)renderAnswer(turn,webRequested?{kind:'web-failed',mode:'documental',lead:'No se obtuvo una respuesta web para esta consulta.',evidence:[],links:[]}:decision('missing',input.language),webRequested?'web-unavailable':'unavailable',message);
  }finally{
    if(id===sequence){controller=null;setBusy(false);}
  }
}

function stop(){
  if(!controller)return;
  controller.abort();controller=null;sequence++;
  setBusy(false);
  get('notice').textContent=reasons.interrupted;
  question.focus({preventScroll:true});
}

function reset(){
  stop();
  history=[];
  thread.querySelectorAll('.ai-turn').forEach(turn=>turn.remove());
  get('notice').textContent='Conversación eliminada de esta visita.';
  thread.hidden=true;get('welcome').hidden=false;
  question.value='';get('scroll').scrollTop=0;
  setBusy(false);
  question.focus({preventScroll:true});
}

get('invite').addEventListener('input',event=>event.currentTarget.removeAttribute('aria-invalid'));
for(const [id,name] of districtOptions)district.add(new Option(name,id));
for(const el of document.querySelectorAll('[data-question]'))el.addEventListener('click',()=>{
  question.value=el.dataset.question;
  question.focus({preventScroll:true});
});
form.addEventListener('submit',event=>{event.preventDefault();void ask(question.value);});
question.addEventListener('keydown',event=>{
  if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();if(!controller)form.requestSubmit();}
});
get('stop').addEventListener('click',stop);
for(const id of ['new','new-mobile'])get(id).addEventListener('click',reset);
for(const event of ['online','offline','chira-mode-change'])addEventListener(event,()=>void getService());
void getService();
