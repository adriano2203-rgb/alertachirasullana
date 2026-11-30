import {districts,categories,statuses,institutional,config,configured,api,captcha,byId,element,options,
  messageFor,displayDate} from './reporte-api.mjs';

const status=byId('staff-status');
const rows=byId('staff-items');
const more=byId('staff-more');
const filter=byId('staff-filter');
const evidenceURLs=new Set();
let client=null, factor=null, cursor=null, revision=0;
let generation=0;
const clearEvidence=()=>{for(const url of evidenceURLs)URL.revokeObjectURL(url);evidenceURLs.clear();};
options(filter,[['','Todos los estados'],...Object.entries(statuses)]);

function show(id,available){byId(id).hidden=!available;}
function reset(){
  generation++;
  revision++;
  factor=null;
  cursor=null;
  clearEvidence();
  rows.replaceChildren();
  byId('staff-password').value='';
  byId('staff-totp').value='';
  byId('staff-totp-secret').textContent='';
  for(const id of ['staff-mfa','staff-enrollment','staff-queue','staff-exit'])show(id,false);
  show('staff-login',true);
}
function requireResult({data,error}){
  if(error)throw error;
  return data;
}
async function call(payload){
  const session=requireResult(await client.auth.getSession()).session;
  if(!session)throw Object.assign(Error('session'),{code:'session'});
  return api(payload,session.access_token);
}

async function prepareMfa(){
  const {totp,all}=requireResult(await client.auth.mfa.listFactors());
  const verified=totp.find(item=>item.status==='verified');
  if(verified)factor=verified.id;
  else{
    const pending=all.find(row=>row.factor_type==='totp'&&row.status==='unverified'&&row.friendly_name==='Chira Report');
    if(pending)factor=pending.id;
    else{
      const entry=requireResult(await client.auth.mfa.enroll({factorType:'totp',friendlyName:'Chira Report'}));
      factor=entry.id;
      byId('staff-totp-secret').textContent=entry.totp.secret;
      show('staff-enrollment',true);
    }
  }
  show('staff-login',false);
  show('staff-mfa',true);
  show('staff-exit',true);
  status.textContent='Verifica tu identidad antes de abrir la bandeja.';
  byId('staff-totp').focus();
}

byId('staff-login').addEventListener('submit',async event=>{
  event.preventDefault();
  const button=byId('staff-sign-in');
  if(button.disabled||!client)return;
  const epoch=generation;
  const secretInput=byId('staff-password');
  button.disabled=true;
  status.textContent='Completa la verificación para iniciar sesión.';
  try{
    const token=await captcha(byId('staff-captcha'),'chira_report_login');
    if(epoch!==generation)return;
    requireResult(await client.auth.signInWithPassword({
      email:byId('staff-email').value.trim(),password:secretInput.value,options:{captchaToken:token},
    }));
    if(epoch!==generation)return;
    show('staff-exit',true);
    const assurance=requireResult(await client.auth.mfa.getAuthenticatorAssuranceLevel());
    if(assurance.currentLevel==='aal2'){show('staff-login',false);await loadQueue();}
    else await prepareMfa();
  }catch(error){
    if(epoch===generation)status.textContent=error?.code==='captcha'?messageFor(error):
      'No se pudo iniciar sesión. Comprueba tus datos y vuelve a intentarlo.';
  }finally{secretInput.value='';button.disabled=false;}
});

byId('staff-confirm').addEventListener('submit',async event=>{
  event.preventDefault();
  const button=byId('staff-mfa-button');
  const field=byId('staff-totp');
  const code=field.value.replaceAll(' ','');
  if(!factor||button.disabled||!/^\d{6}$/.test(code)){
    status.textContent='Ingresa los seis dígitos del autenticador.';
    return;
  }
  const epoch=generation;
  button.disabled=true;
  try{
    requireResult(await client.auth.mfa.challengeAndVerify({factorId:factor,code}));
    if(epoch!==generation)return;
    byId('staff-totp-secret').textContent='';
    show('staff-mfa',false);
    show('staff-enrollment',false);
    await loadQueue();
  }catch{if(epoch===generation)status.textContent='El código no pudo verificarse. Intenta con un código nuevo.';}
  finally{field.value='';button.disabled=false;}
});

const transitions={
  recibido:['pendiente'],pendiente:['validado','rechazado','archivado'],
  validado:['archivado'],solucionado:['archivado'],
};
function changes(incident,moderator){
  const choices=moderator?[...(transitions[incident.status]??[])]:[];
  if(incident.can_accept)choices.push('derivado');
  if(incident.assigned&&incident.status==='derivado')choices.push('en_atencion');
  if(incident.assigned&&incident.status==='en_atencion')choices.push('solucionado');
  return choices;
}

function addPhoto(incident,parent){
  const button=element('button','Ver fotografía privada',{type:'button',className:'button secondary'});
  const target=element('div');
  button.addEventListener('click',async ()=>{
    button.disabled=true;
    const epoch=revision;
    try{
      const {image}=await call({action:'photo',id:incident.id});
      if(epoch!==revision)return;
      const data=Uint8Array.from(atob(image),character=>character.charCodeAt(0));
      const url=URL.createObjectURL(new Blob([data],{type:'image/jpeg'}));
      evidenceURLs.add(url);
      target.replaceChildren(element('img',undefined,{src:url,className:'staff-photo',alt:'Fotografía privada de la incidencia'}));
      button.hidden=true;
    }catch(error){if(epoch===revision)status.textContent=messageFor(error);}
    finally{button.disabled=false;}
  });
  parent.append(button,target);
}
function drawAudit(incident){
  const details=element('details');
  details.append(element('summary','Historial interno'));
  const list=element('ol',undefined,{className:'report-list'});
  for(const update of incident.history){
    const label=statuses[update.status]||'Actualización';
    list.append(element('li',label+' · '+displayDate(update.at)+(update.reference?' · '+update.reference:'')));
  }
  details.append(list);
  return details;
}

function addActions(incident,allowed,card){
  const form=element('form',undefined,{className:'report-form'});
  const target=element('select',undefined,{required:true});
  options(target,[['','Selecciona un estado'],...allowed.map(state=>[state,statuses[state]])]);
  const choice=element('label','Nuevo estado');
  choice.append(target);
  const reference=element('textarea',undefined,{maxLength:320,rows:2});
  const note=element('label');
  const noteCaption=element('span','Nota interna (opcional)');
  note.append(noteCaption,reference);
  const consent=element('label');
  const confirmed=element('input',undefined,{type:'checkbox'});
  consent.append(confirmed,'Confirmo esta actuación en nombre de la entidad autorizada.');
  consent.hidden=true;
  const duplicate=element('select');
  const duplicateLabel=element('label','Posible duplicado que se confirma al archivar');
  options(duplicate,[['','Sin vincular'],...(incident.candidates??[]).map(candidate=>[
    candidate.id,candidate.id.slice(0,8)+' · '+statuses[candidate.status]+' · '+displayDate(candidate.at)
  ])]);
  duplicateLabel.append(duplicate);
  duplicateLabel.hidden=true;
  const save=element('button','Guardar estado',{type:'submit',className:'button'});
  const feedback=element('p');
  feedback.setAttribute('role','status');
  form.append(choice,note,consent,duplicateLabel,save,feedback);

  function syncForm(){
    const next=target.value;
    const institution=institutional.has(next);
    const closure=['archivado','rechazado'].includes(next);
    noteCaption.textContent=institution?'Referencia o folio de la entidad':closure?'Motivo del cierre':'Nota interna (opcional)';
    reference.required=institution||closure;
    reference.minLength=reference.required?8:0;
    consent.hidden=!institution;
    confirmed.required=institution;
    confirmed.checked=false;
    duplicateLabel.hidden=next!=='archivado'||!incident.candidates?.length;
    if(duplicateLabel.hidden)duplicate.value='';
  }
  target.addEventListener('change',syncForm);
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(save.disabled)return;
    save.disabled=true;
    const epoch=revision;
    try{
      await call({action:'transition',id:incident.id,current:incident.status,next:target.value,
        reference:reference.value,duplicate:duplicate.value||null,attested:confirmed.checked});
      if(epoch===revision)await loadQueue(false,'Estado actualizado.');
    }catch(error){if(epoch===revision)feedback.textContent=messageFor(error);}
    finally{save.disabled=false;}
  });
  card.append(form);
}
function drawItem(incident,moderator){
  const card=element('article',undefined,{className:'staff-incident'});
  card.append(element('h3',categories[incident.category]||'Incidencia'),
    element('p',(districts.get(incident.district)||'Distrito')+' · '+(statuses[incident.status]||'Estado')),
    element('p',displayDate(incident.created_at)+' · Ref. interna '+incident.id.slice(0,8)));
  if(incident.description)card.append(element('p',incident.description));
  if(incident.area?.length===2)card.append(element('p','Cuadrícula aproximada de 2 km · '+
    incident.area.map(cell=>(cell*.02).toFixed(2)).join(', ')));
  if(incident.history?.length)card.append(drawAudit(incident));
  if(incident.evidence)addPhoto(incident,card);
  if(incident.candidates?.length)card.append(element('p',
    incident.candidates.length+' posible(s) duplicado(s). Comprueba la coincidencia antes de archivar.'));
  if(incident.duplicate_of)card.append(element('p','Duplicado vinculado a '+incident.duplicate_of.slice(0,8)+'.'));
  const allowed=changes(incident,moderator);
  if(allowed.length)addActions(incident,allowed,card);
  return card;
}

async function loadQueue(append=false,freshMessage=''){
  const current=++revision;
  if(!append){cursor=null;clearEvidence();rows.replaceChildren();}
  more.disabled=true;
  status.textContent='Cargando incidencias…';
  try{
    const payload={action:'list',status:filter.value||null};
    if(append&&cursor)Object.assign(payload,cursor);
    const result=await call(payload);
    if(current!==revision)return;
    show('staff-queue',true);
    const items=result.incidents;
    if(items.length)rows.append(...items.map(item=>drawItem(item,result.moderator)));
    const last=items.at(-1);
    cursor=items.length===25?{before:last.created_at,id:last.id}:null;
    show('staff-more',Boolean(cursor));
    status.textContent=freshMessage||(rows.children.length?'Bandeja actualizada.':'No hay incidencias para este filtro.');
  }catch(error){
    if(current===revision){
      status.textContent=messageFor(error);
      if(['session','forbidden','mfa'].includes(error?.code)){
        reset();
        status.textContent=messageFor(error);
        await client.auth.signOut({scope:'local'}).catch(()=>{});
      }
    }
  }finally{if(current===revision)more.disabled=false;}
}

byId('staff-refresh').addEventListener('click',()=>void loadQueue());
filter.addEventListener('change',()=>void loadQueue());
more.addEventListener('click',()=>{if(cursor)void loadQueue(true);});
byId('staff-exit').addEventListener('click',async ()=>{
  reset();
  status.textContent='Sesión cerrada.';
  await client.auth.signOut({scope:'local'}).catch(()=>{});
  byId('staff-email').focus();
});

function loadAuth(){
  return new Promise((resolve,reject)=>{
    const script=element('script',undefined,{src:'./vendor/supabase/supabase.js'});
    script.addEventListener('load',resolve,{once:true});
    script.addEventListener('error',reject,{once:true});
    document.head.append(script);
  });
}
async function start(){
  if(!configured)return;
  try{
    const modes=await api({action:'status'});
    if(!modes.intake)return;
    if(!window.supabase)await loadAuth();
    client=window.supabase.createClient(config.url,config.publishableKey,{
      auth:{persistSession:false,autoRefreshToken:true,detectSessionInUrl:false,storageKey:'chira-report-staff'},
    });
    client.auth.onAuthStateChange(event=>{
      if(event==='SIGNED_OUT')queueMicrotask(()=>{reset();status.textContent='Sesión cerrada.';});
    });
    show('staff-login',true);
    status.textContent='Ingresa con una cuenta autorizada.';
  }catch(error){status.textContent=messageFor(error);}
}
window.addEventListener('pagehide',()=>{
  if(!client)return;
  reset();
  void client.auth.signOut({scope:'local'}).catch(()=>{});
});
void start();
