import {missions} from './academy-cursos.mjs';
import {formatDay} from './academy-modelo.mjs';
import {button,iconBadge,progress} from './academy-ui.mjs';
import {addOptions,element} from './inteligencia-ui.mjs';

const by=id=>document.getElementById(id);
const config=window.ALERTA_CHIRA_SUPABASE||{};
const login=by('academy-teacher-login');
const status=by('academy-teacher-status');
const mfa=by('academy-teacher-mfa');
const editor=by('academy-mission-dialog');
const save=by('academy-mission-save');
const list=by('academy-mission-list');
const evidence=by('academy-mission-evidence');
const calendarRetry=by('academy-calendar-retry');
const permit=config.academySchoolEnabled===true&&config.schoolPortalEnabled===true;
const evidenceName=/^[A-Za-z0-9_][A-Za-z0-9._-]{0,170}\.(jpeg|jpg|png|webp|gif|mp4|webm|pdf|csv|xlsx)$/;
const missionBy=id=>missions.find(item=>item.id===id);
let client,school,factor,editing,trigger;
let epoch=0;
let sync={missions:[],recognized:0};
let evidenceLoading=0;
function result(response){if(response.error)throw response.error;return response.data;}
function message(error){
  return {
    '42501':'La sesión, el colegio o la evidencia carecen de acceso.',
    '40001':'La misión cambió. Cierra el formulario y vuelve a abrirla.',
    '23505':'Ya hay una misión de este tipo en esa fecha.',
    '22023':'Revisa la fecha, la meta y el total realizado.',
    PGRST202:'La base de datos del piloto docente aún no está configurada.',
  }[error?.code]||'No se pudo completar la solicitud.';
}
async function rpc(name,params={}){
  return result(await client.rpc('academy_'+name,params).abortSignal(AbortSignal.timeout(10000)));
}
function clear(text=''){
  epoch++;
  evidenceLoading++;
  school=null;factor=null;editing=null;
  sync={missions:[],recognized:0};
  if(editor.open)editor.close();
  by('academy-school-name').textContent='';
  by('academy-recognitions').replaceChildren();
  list.replaceChildren();
  evidence.replaceChildren();
  by('academy-teacher-secret').textContent='';
  by('academy-teacher-setup').hidden=true;
  by('academy-teacher-area').hidden=true;
  by('academy-logout').hidden=true;
  calendarRetry.hidden=true;
  by('academy-login-area').hidden=false;
  by('academy-mission-form').reset();login.reset();mfa.reset();
  mfa.hidden=true;
  login.hidden=!permit;
  status.textContent=text;
}

function calendar(){
  const month=by('academy-month').value;
  const data=sync.missions.filter(item=>!month||item.day.startsWith(month)).sort((a,b)=>a.day.localeCompare(b.day));
  list.replaceChildren(...data.map(item=>{
    const mission=missionBy(item.mission);
    const row=element('li');
    const copy=element('div');
    copy.append(element('time',formatDay(item.day),{dateTime:item.day}),
      element('strong',mission.title),element('p',item.done+' de '+item.goal+' '+mission.unit),
      progress(Math.min(item.done,item.goal),item.goal,'Meta colectiva de '+mission.title));
    if(item.reviewed)copy.append(element('p','Meta validada',{className:'ac-meta'}));
    const actions=element('div',undefined,{className:'ac-mission-actions'});
    actions.append(button('Editar',event=>open(item,event.currentTarget)));
    if(item.evidence)actions.append(button('Descargar evidencia',event=>void download(item.evidence,event.currentTarget)));
    row.append(iconBadge(mission.art,mission.tone),copy,actions);
    return row;
  }));
  if(!data.length)list.append(element('li',month?'Sin misiones en este mes.':'Programa una misión para iniciar el calendario.'));
  const recognized=by('academy-recognitions');
  const total=sync.recognized;
  const caption=total===0?'Los reconocimientos se habilitan cuando el equipo alcanza y valida una meta.':
    total===1?'El equipo validó una meta.':'El equipo validó '+total+' metas.';
  recognized.replaceChildren(element('p',caption));
  if(total>=1)recognized.append(badge('Primera meta colectiva'));
  if(total>=3)recognized.append(badge('Brigada constante'));
}
function badge(name){
  const line=element('p',undefined,{className:'ac-badge'});
  line.append(iconBadge('medal','amber'),element('strong',name));
  return line;
}
async function load(){
  const current=epoch;
  const view=await rpc('school_missions');
  if(current!==epoch||!school)return;
  sync=view;
  calendarRetry.hidden=true;
  calendar();
}
async function ready(){
  const current=epoch;
  const profile=await rpc('teacher_context');
  if(current!==epoch)return;
  if(profile.access==='school'){
    school=profile.id;
    await load();
    if(current!==epoch)return;
    by('academy-school-name').textContent=profile.name;
    by('academy-login-area').hidden=true;
    by('academy-teacher-area').hidden=false;
    status.textContent='Sesión docente verificada.';
    return;
  }
  if(profile.access!=='mfa'){
    clear(profile.access==='disabled'?'El piloto docente aún no está habilitado.':'Esta cuenta no tiene un colegio activo asignado.');
    await client.auth.signOut({scope:'local'});
    return;
  }
  const {totp,all}=result(await client.auth.mfa.listFactors());
  if(epoch!==current)return;
  factor=totp.find(item=>item.status==='verified')?.id;
  if(!factor){
    const pending=all.find(item=>item.friendly_name==='Chira Academy'&&item.status==='unverified');
    if(pending)result(await client.auth.mfa.unenroll({factorId:pending.id}));
    const entry=result(await client.auth.mfa.enroll({factorType:'totp',friendlyName:'Chira Academy'}));
    if(epoch!==current)return;
    factor=entry.id;
    by('academy-teacher-secret').textContent=entry.totp.secret;
    by('academy-teacher-setup').hidden=false;
  }
  login.hidden=true;mfa.hidden=false;
  by('academy-teacher-code').focus();
  status.textContent='Introduce el código de tu aplicación de autenticación.';
}
login.addEventListener('submit',async event=>{
  event.preventDefault();
  if(!permit)return;
  const submit=login.querySelector('button');
  if(submit.disabled)return;
  submit.disabled=true;
  status.textContent='Comprobando el acceso del colegio…';
  const current=epoch;
  try{
    if(!client){
      client=await window.AlertaChiraInstitucion.open('colegios');
      client.auth.onAuthStateChange(event=>{
        if(event==='SIGNED_OUT'&&!by('academy-logout').hidden)queueMicrotask(()=>clear('Sesión cerrada.'));
      });
    }
    const captcha=await window.AlertaChiraTurnstile.verify(by('academy-teacher-captcha'),{
      siteKey:config.turnstileSiteKey,action:'academy_teacher_login',focus:true,
    });
    if(current!==epoch)return;
    result(await client.auth.signInWithPassword({email:by('academy-teacher-email').value.trim(),
      password:by('academy-teacher-password').value,options:{captchaToken:captcha}}));
    if(current!==epoch){await client.auth.signOut({scope:'local'});return;}
    by('academy-logout').hidden=false;
    await ready();
  }catch(error){if(current===epoch)status.textContent=message(error);}
  finally{submit.disabled=false;by('academy-teacher-password').value='';}
});
mfa.addEventListener('submit',async event=>{
  event.preventDefault();
  if(!factor)return;
  const current=epoch;
  const submit=mfa.querySelector('button');
  submit.disabled=true;
  status.textContent='Verificando identidad…';
  try{
    result(await client.auth.mfa.challengeAndVerify({factorId:factor,code:by('academy-teacher-code').value}));
    if(current!==epoch)return;
    by('academy-teacher-secret').textContent='';by('academy-teacher-setup').hidden=true;
    await ready();
  }catch(error){if(current===epoch)status.textContent=message(error);}
  finally{submit.disabled=false;by('academy-teacher-code').value='';}
});
async function logout(){
  clear('Sesión cerrada.');
  await client?.auth.signOut({scope:'local'}).catch(()=>{});
}
const files=()=>client.storage.from('colegios-evidencias');
async function download(name,control){
  if(!school||!evidenceName.test(name))return;
  const current=epoch;
  control.disabled=true;
  try{
    const blob=result(await files().download(school+'/'+name));
    if(current!==epoch||!school)return;
    const url=URL.createObjectURL(blob);
    element('a',undefined,{href:url,download:name}).click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch(error){if(current===epoch)status.textContent=message(error);}
  finally{control.disabled=false;}
}
async function loadEvidence(){
  const current=++evidenceLoading;
  const target=by('academy-evidence-status');
  const reload=by('academy-evidence-reload');
  const old=evidence.value;
  reload.disabled=true;
  target.textContent='Consultando evidencias del colegio…';
  try{
    const rows=result(await files().list(school,{limit:150,sortBy:{column:'created_at',order:'desc'}}));
    if(current!==evidenceLoading||!editor.open)return;
    const choices=rows.filter(row=>evidenceName.test(row.name)&&row.metadata)
      .map(row=>[row.name,row.name.replace(/^[0-9a-f-]{36}-/i,'')]);
    if(old&&evidenceName.test(old)&&!choices.some(([name])=>name===old))choices.unshift([old,'Evidencia vinculada (confirmación al guardar)']);
    addOptions(evidence,[['','Sin evidencia vinculada'],...choices]);
    evidence.value=old;
    target.textContent=choices.length?'':'Sin archivos disponibles en el portal.';
  }catch(error){if(current===evidenceLoading)target.textContent=message(error);}
  finally{if(current===evidenceLoading)reload.disabled=false;}
}
function goalLabel(){
  by('academy-goal-label').textContent='Meta en '+missionBy(by('academy-mission-kind').value).unit;
}
function open(item,control){
  editing=item;trigger=control;
  by('academy-mission-title').textContent=item?'Editar misión':'Programar misión';
  by('academy-mission-kind').value=item?.mission||missions[0].id;
  by('academy-mission-day').value=item?.day||new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Lima'}).format(Date.now());
  by('academy-mission-goal').value=item?.goal||'';
  by('academy-mission-done').value=item?.done??0;
  by('academy-mission-reviewed').checked=item?.reviewed===true;
  by('academy-editor-status').textContent='';
  addOptions(evidence,[['','Sin evidencia vinculada'],...(item?.evidence?[[item.evidence,'Evidencia vinculada']]:[])]);
  evidence.value=item?.evidence||'';
  goalLabel();
  editor.showModal();
  void loadEvidence();
}
by('academy-mission-form').addEventListener('submit',async event=>{
  event.preventDefault();
  if(!school||save.disabled)return;
  save.disabled=true;
  const editorStatus=by('academy-editor-status');
  editorStatus.textContent='Guardando misión…';
  const current=epoch;
  try{
    await rpc('mission_save',{p_id:editing?.id||null,p_revision:editing?.revision||null,
      p_mission:by('academy-mission-kind').value,p_day:by('academy-mission-day').value,
      p_goal:by('academy-mission-goal').valueAsNumber,p_done:by('academy-mission-done').valueAsNumber,
      p_reviewed:by('academy-mission-reviewed').checked,p_evidence:evidence.value||null});
    if(current!==epoch)return;
    editor.close();
    status.textContent='Misión guardada en el calendario.';
    await load();
    if(current===epoch&&!document.activeElement?.closest('#academy-teacher-area'))by('academy-new-mission').focus();
  }catch(error){
    if(current!==epoch)return;
    if(editor.open)editorStatus.textContent=message(error);
    else{
      status.textContent='La misión se guardó, pero no se pudo volver a cargar el calendario.';
      calendarRetry.hidden=false;
    }
  }
  finally{save.disabled=false;}
});
editor.addEventListener('close',()=>{evidenceLoading++;evidence.replaceChildren();if(trigger?.isConnected)trigger.focus();});
by('academy-mission-close').addEventListener('click',()=>editor.close());
by('academy-evidence-reload').addEventListener('click',()=>void loadEvidence());
by('academy-new-mission').addEventListener('click',event=>open(null,event.currentTarget));
by('academy-mission-kind').addEventListener('change',goalLabel);
by('academy-month').addEventListener('change',calendar);
calendarRetry.addEventListener('click',async()=>{
  const current=epoch;
  calendarRetry.disabled=true;
  status.textContent='Consultando calendario…';
  try{await load();if(current===epoch)status.textContent='Calendario actualizado.';}
  catch(error){if(current===epoch)status.textContent=message(error);}
  finally{calendarRetry.disabled=false;}
});
by('academy-logout').addEventListener('click',()=>void logout());
window.addEventListener('pagehide',()=>{if(client)void logout();});
addOptions(by('academy-mission-kind'),missions.map(item=>[item.id,item.title]));
if(permit){
  login.hidden=false;
  by('academy-login-help').textContent='Usa la cuenta autorizada de tu colegio y verifica tu identidad.';
}
