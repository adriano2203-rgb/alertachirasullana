import {courses,missions} from './academy-cursos.mjs';
import {allLessons,byCourse,cleanProgress,key,localDate,masteryScore,mergeProgress,nextStep,route,setLesson,setScore,status} from './academy-modelo.mjs';
import {button,heading,icon,iconBadge,link,progress,saveHTML} from './academy-ui.mjs';
import {element} from './inteligencia-ui.mjs';

const screen=document.getElementById('academy-screen');
const navigation=[...document.querySelectorAll('#academy-nav a')];
const configuration=window.ALERTA_CHIRA_SUPABASE||{};
const names=['Salud','Entorno','Datos'];
let stored=true;
function load(){
  try{return cleanProgress(JSON.parse(localStorage.getItem(key)));}
  catch{return {};}
}
let deviceProgress=load();
let accountProgress={};
let work=deviceProgress;
let quiz;
let filter='';
let selectedMission=missions[0].id;
let syncUser=null;
let syncing=false,pending=false;
let syncClient;
let syncMessage='';

function update(value,accountValue=value){
  deviceProgress=mergeProgress(load(),value);
  if(syncUser)accountProgress=mergeProgress(accountProgress,accountValue);
  work=mergeProgress(deviceProgress,accountProgress);
  try{localStorage.setItem(key,JSON.stringify(deviceProgress));stored=true;}
  catch{stored=false;}
  if(syncUser){pending=true;void synchronize();}
}
function stopSync(message){
  syncUser=null;pending=false;accountProgress={};work=deviceProgress;syncMessage=message;
  render();
}
function refreshSyncMessage(){
  const item=document.getElementById('academy-sync-status');
  if(item)item.textContent=syncMessage;
}
async function synchronize(){
  if(!syncUser||syncing||!pending)return;
  if(!navigator.onLine||window.AlertaChiraMode?.local){syncMessage='El avance permanece en el dispositivo. Se sincronizará al volver la conexión.';refreshSyncMessage();return;}
  const owner=syncUser;
  syncing=true;
  let completed=false;
  try{
    const provider=window.AlertaChiraCuenta;
    const {data:{session}}=await syncClient.auth.getSession();
    if(!provider?.personal(session)||session.user.id!==owner){
      stopSync('Vuelve a activar la sincronización con tu cuenta.');return;
    }
    pending=false;
    const {data,error}=await syncClient.rpc('academy_progress_merge',{p_owner:owner,p_progress:work}).abortSignal(AbortSignal.timeout(7000));
    if(owner!==syncUser)return;
    if(error)throw error;
    accountProgress=mergeProgress(accountProgress,data);
    work=mergeProgress(deviceProgress,accountProgress);
    completed=true;
    syncMessage='Progreso sincronizado para la cuenta de esta sesión.';
    if(route(location.hash).name==='progreso')renderProgressRows();
  }catch{
    if(owner===syncUser){pending=true;syncMessage='No se pudo sincronizar. El avance sigue guardado en el dispositivo.';}
  }finally{
    syncing=false;refreshSyncMessage();
    if(syncUser&&pending&&(completed||syncUser!==owner))void synchronize();
  }
}
async function requestSync(control){
  if(!navigator.onLine||window.AlertaChiraMode?.local){
    syncMessage='Conéctate y sal del modo sin conexión para activar la sincronización.';refreshSyncMessage();return;
  }
  const provider=window.AlertaChiraCuenta;
  if(!provider){
    syncMessage='Abre tu cuenta en Mi plan y vuelve a esta página.';
    refreshSyncMessage();return;
  }
  control.disabled=true;
  try{
    if(!syncClient){
      syncClient=await provider.getClient();
      syncClient.auth.onAuthStateChange(event=>{
        if(event==='SIGNED_OUT'&&syncUser)stopSync('La sincronización se detuvo al cerrar sesión.');
      });
    }
    const {data:{session}}=await syncClient.auth.getSession();
    if(!provider.personal(session)){
      syncMessage='Abre tu cuenta en Mi plan y vuelve a esta página.';
      refreshSyncMessage();return;
    }
    if(syncUser!==session.user.id)accountProgress={};
    syncUser=session.user.id;pending=true;
    syncMessage='Sincronizando…';refreshSyncMessage();
    await synchronize();
  }catch{syncMessage='La cuenta no está disponible por ahora.';refreshSyncMessage();}
  finally{control.disabled=false;}
}

const surface=(...children)=>{
  const node=element('section',undefined,{className:'ac-surface'});
  node.append(...children);return node;
};
function back(text,href){
  const node=link('‹ '+text,href);
  node.classList.add('ac-back');return node;
}
function sources(course){
  const detail=element('details',undefined,{className:'ac-sources'});
  const list=element('ul');
  for(const [name,href] of course.sources){
    const item=element('li');item.append(element('a',name,{href}));list.append(item);
  }
  detail.append(element('summary','Fuentes oficiales'),list);
  return detail;
}
function card(course){
  const row=status(work,course.id);
  const node=element('article',undefined,{className:'ac-course'});
  const meta=element('p',course.topic+' · '+course.minutes+' min',{className:'ac-meta'});
  node.dataset.study=row.complete?'complete':row.count?'started':'new';
  const title=element('h3');
  const target=element('a',course.title,{href:'#curso/'+course.id});
  title.append(target);
  node.append(iconBadge(course.art,course.tone),meta,title,element('p',course.intro,{className:'ac-course-copy'}),
    progress(row.count,3,'Lecciones de '+course.title),
    element('span',row.complete?'Completado':row.count+' de 3 lecciones',{className:'ac-course-state'}));
  return node;
}
function courseGrid(list){
  const grid=element('div',undefined,{className:'ac-courses-grid'});
  grid.append(...list.map(card));
  return grid;
}
function listHeading(title,action){
  const target=element('div',undefined,{className:'ac-inline-head'});
  target.append(element('h2',title));
  if(action)target.append(action);
  return target;
}
function downloadGuide(course){
  const article=element('article');
  article.append(element('h1',course.title),element('p','Guía de lectura de Chira Academy. '+course.intro));
  for(const lesson of course.lessons){
    const steps=element('ol');
    steps.append(...lesson.steps.map(text=>element('li',text)));
    article.append(element('h2',lesson.title),element('p',lesson.summary),steps);
  }
  const refs=element('ul');
  for(const [name,url] of course.sources){const row=element('li');row.append(element('a',name,{href:url}));refs.append(row);}
  article.append(element('h2','Fuentes oficiales'),refs);
  saveHTML('guia-'+course.id,course.title,article);
}
function certificate(course){
  const result=status(work,course.id);
  if(!result.complete)return;
  const body=element('article');
  body.append(element('p','Chira Academy · Alerta Chira Sullana'),
    element('h1','Constancia no oficial'),
    element('p','Curso de aprendizaje completado'),
    element('h2',course.title),
    element('p','Tres actividades completadas · Evaluación '+result.best+' de 3'),
    element('p','Fecha de descarga · '+localDate()),
    element('p','Documento de uso educativo sin valor de certificación oficial. El avance corresponde a los resultados guardados en el navegador o en la cuenta vinculada.'));
  saveHTML('constancia-no-oficial-'+course.id,'Constancia no oficial',body);
}
function home(){
  const active=courses.find(course=>status(work,course.id).count&&!status(work,course.id).complete)||
    courses.find(course=>!status(work,course.id).complete)||courses[0];
  const resumed=status(work,active.id);
  const hero=element('section',undefined,{className:'ac-hero'});
  const message=element('div',undefined,{className:'ac-hero-copy'});
  message.append(element('h1','Aprende a prevenir'),element('p','Lecciones breves para cuidar tu casa, tu colegio y tu comunidad en Sullana.'),
    link(resumed.complete?'Revisar curso':resumed.count?'Continuar curso':active.id==='dengue'?'Empezar por dengue':'Empezar curso',
      nextStep(work,active.id),true));
  hero.append(message);
  if(navigator.onLine&&(!window.AlertaChiraMode||window.AlertaChiraMode.value==='standard')){
    const photo=element('img',undefined,{alt:'Ilustración de un patio con un depósito de agua tapado.',width:900,height:600,loading:'lazy',decoding:'async'});
    hero.classList.add('ac-hero-with-art');
    photo.addEventListener('error',()=>{
      photo.remove();
      hero.classList.remove('ac-hero-with-art');
    },{once:true});
    photo.src='./assets/academy/patio-piura.webp';
    hero.append(photo);
  }
  const overview=element('div',undefined,{className:'ac-overview'});
  const featured=element('section',undefined,{className:'ac-featured'});
  featured.append(listHeading('Cursos',link('Ver los 7 cursos','#cursos')),courseGrid(courses.slice(0,3)));
  const total=courses.reduce((sum,course)=>sum+status(work,course.id).count,0);
  const done=courses.filter(course=>status(work,course.id).complete).length;
  const sidebar=element('aside',undefined,{className:'ac-advance'});
  sidebar.append(element('h2','Tu avance'),element('strong',done+' de '+courses.length+' cursos completados',{className:'ac-stat'}),
    progress(total,21,'Lecciones completadas'),element('p',total+' de 21 lecciones'),
    link('Ver mi progreso','#progreso'));
  overview.append(hero,sidebar);
  return [overview,featured];
}
function catalogue(){
  const title=heading('Cursos','Elige un tema y pon en práctica una medida de prevención.');
  const tabs=element('div',undefined,{className:'ac-filters'});
  tabs.setAttribute('role','group');
  tabs.setAttribute('aria-label','Filtrar cursos');
  const groups=['',...names];
  const active=element('div');
  const announce=element('p',undefined,{className:'ac-meta'});
  announce.setAttribute('role','status');
  function draw(){
    const list=courses.filter(course=>!filter||course.topic===filter);
    active.replaceChildren(courseGrid(list));
    announce.textContent=list.length+(list.length===1?' curso':' cursos');
    for(const [index,node] of [...tabs.children].entries())node.setAttribute('aria-pressed',String(groups[index]===filter));
  }
  for(const value of groups)tabs.append(button(value||'Todos',()=>{filter=value;draw();}));
  draw();
  return [title,tabs,announce,active];
}
function courseView(course){
  const row=status(work,course.id);
  const title=heading(course.title,course.intro);
  title.prepend(iconBadge(course.art,course.tone));
  const layout=element('div',undefined,{className:'ac-study-grid'});
  const lessons=surface(element('h2','Lecciones'));
  const list=element('ol',undefined,{className:'ac-lesson-list'});
  course.lessons.forEach((value,index)=>{
    const item=element('li');
    const label=element('span',String(index+1),{className:'ac-index'});
    const summary=element('div');
    const visit=element('a',value.title,{href:'#leccion/'+course.id+'/'+(index+1)});
    summary.append(visit,element('p',row.mask&(1<<index)?'Actividad completada':'Lectura y actividad'));
    item.append(label,summary);list.append(item);
  });
  lessons.append(list,sources(course));
  const side=surface(element('h2','Tu progreso'),progress(row.count,3,'Lecciones completadas'),
    element('p',row.count+' de 3 lecciones'));
  if(row.mask===allLessons)side.append(link(row.complete?'Repetir evaluación':'Ir a la evaluación','#evaluacion/'+course.id,true));
  else side.append(link(row.count?'Continuar curso':'Iniciar curso',nextStep(work,course.id),true));
  if(row.complete)side.append(button('Descargar constancia',()=>certificate(course)));
  side.append(button('Descargar guía de lectura',()=>downloadGuide(course)));
  layout.append(lessons,side);
  return [back('Todos los cursos','#cursos'),title,layout];
}
function questionForm(question,onGrade,{canRetry=false}={}){
  const form=element('form',undefined,{className:'ac-question'});
  const field=element('fieldset');
  field.append(element('legend',question.prompt));
  for(const [index,text] of question.choices.entries()){
    const label=element('label',undefined,{className:'ac-choice'});
    const input=element('input',undefined,{type:'radio',name:'answer',value:String(index),required:true});
    label.append(input,element('span',text));
    field.append(label);
  }
  const result=element('div',undefined,{className:'ac-feedback',tabIndex:-1});
  result.setAttribute('role','status');
  const submit=element('button','Comprobar respuesta',{type:'submit',className:'ac-primary'});
  form.append(field,submit,result);
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const response=new FormData(form).get('answer');
    if(response===null)return;
    const correct=Number(response)===question.answer;
    result.dataset.state=correct?'success':'retry';
    result.replaceChildren(element('strong',correct?'Respuesta correcta':canRetry?'Vuelve a intentarlo':'Respuesta por revisar'),
      element('p',question.explanation));
    if(correct||!canRetry){field.disabled=true;submit.hidden=true;}
    result.focus({preventScroll:true});
    onGrade(correct,result);
  });
  return form;
}
function lessonView(course,index){
  const lesson=course.lessons[index];
  const layout=element('div',undefined,{className:'ac-study-grid ac-lesson-grid'});
  const overview=surface(element('p',lesson.summary,{className:'ac-lesson-intro'}));
  const visual=element('ol',undefined,{className:'ac-steps'});
  for(const [index,step] of lesson.steps.entries()){
    const item=element('li');
    const order=element('span',String(index+1),{className:'ac-index'});
    order.setAttribute('aria-hidden','true');
    item.append(order,element('span',step));
    visual.append(item);
  }
  overview.append(element('h2','Ponlo en práctica',{className:'ac-steps-title'}),visual,sources(course));
  const activity=surface(element('h2','Actividad de la lección'));
  const row=status(work,course.id);
  const label=element('p',row.mask&(1<<index)?'Actividad completada':'Completa la actividad para guardar tu avance',{className:'ac-meta'});
  activity.append(label,questionForm(lesson.activity,correct=>{
    if(correct){
      update(setLesson(deviceProgress,course.id,index));
      label.textContent='Actividad completada'+(stored?'':' en esta visita');
      if(index===2&&status(work,course.id).mask===allLessons){next.href='#evaluacion/'+course.id;next.textContent='Ir a la evaluación';}
      next.hidden=false;
    }
  },{canRetry:true}));
  const next=link(index<2?'Siguiente lección':row.mask===allLessons?'Ir a la evaluación':'Volver al curso',
    index<2?'#leccion/'+course.id+'/'+(index+2):row.mask===allLessons?'#evaluacion/'+course.id:'#curso/'+course.id,true);
  next.hidden=!(row.mask&(1<<index));
  activity.append(next);
  layout.append(overview,activity);
  const title=heading(lesson.title,'Lección '+(index+1)+' de 3');
  title.prepend(iconBadge(course.art,course.tone));
  const steps=element('nav',undefined,{className:'ac-lesson-steps'});
  steps.setAttribute('aria-label','Lecciones de '+course.title);
  for(const [position,item] of course.lessons.entries()){
    const step=element('a','Lección '+(position+1),{href:'#leccion/'+course.id+'/'+(position+1)});
    step.setAttribute('aria-label','Lección '+(position+1)+': '+item.title+
      (row.mask&(1<<position)?' · Actividad completada':''));
    if(position===index)step.setAttribute('aria-current','step');
    steps.append(step);
  }
  return [back(course.title,'#curso/'+course.id),title,steps,layout];
}
function assessment(course){
  const row=status(work,course.id);
  const title=heading('Evaluación final',course.title);
  const backLink=back('Volver al curso','#curso/'+course.id);
  if(row.mask!==allLessons)return [backLink,title,surface(element('p','Completa las tres actividades del curso para abrir la evaluación.'),link('Continuar curso',nextStep(work,course.id),true))];
  quiz??={id:course.id,index:0,answers:[]};
  const {index,answers}=quiz;
  if(index>=course.assessment.length){
    const score=answers.filter(Boolean).length;
    const complete=score>=masteryScore;
    const box=surface(element('h2',complete?'Evaluación superada':'Sigue practicando'),
      element('p',score+' de 3 respuestas correctas. '+(complete?'Tu avance se ha registrado.':'Necesitas acertar al menos dos preguntas.')));
    if(status(work,course.id).complete)box.append(button('Descargar constancia',()=>certificate(course),true));
    box.append(button('Repetir evaluación',()=>{quiz=undefined;render(true);}),link('Ver mi progreso','#progreso'));
    return [backLink,title,box];
  }
  const box=surface(element('p','Pregunta '+(index+1)+' de 3',{className:'ac-meta'}));
  box.classList.add('ac-assessment');
  const next=button(index===2?'Ver resultado':'Siguiente pregunta',()=>{quiz.index++;render(true);},true);
  next.hidden=true;
  box.append(questionForm(course.assessment[index],correct=>{
    answers[index]=correct;
    if(index===2){
      const score=answers.filter(Boolean).length;
      update(setScore(deviceProgress,course.id,score),setScore(work,course.id,score));
    }
    next.hidden=false;
  }),next);
  return [backLink,title,box];
}
function renderProgressRows(){
  const target=document.getElementById('academy-progress-list');
  if(!target)return;
  target.replaceChildren(...courses.map(course=>{
    const state=status(work,course.id);
    const item=element('li');
    const name=element('div');
    name.append(element('a',course.title,{href:!state.count||state.complete?'#curso/'+course.id:nextStep(work,course.id)}),
      element('p',state.count+' de 3 actividades · '+
      (state.complete?'Completado':state.best?'Evaluación '+state.best+' de 3':'Evaluación pendiente')));
    item.append(iconBadge(course.art,course.tone),name,progress(state.count,3,'Lecciones de '+course.title));
    if(state.complete)item.append(button('Constancia',()=>certificate(course)));
    return item;
  }));
}
async function offlineReady(buttonNode,message){
  if(!('serviceWorker' in navigator)){message.textContent='Este navegador permite descargar guías de lectura desde cada curso.';return;}
  buttonNode.disabled=true;
  message.textContent='Comprobando recursos sin conexión…';
  try{
    const {packageAction}=await import('./lite-client.mjs');
    await packageAction('lite-load',{id:'academy'});
    message.textContent='Lecciones y actividades listas. Puedes volver a abrir Chira Academy sin conexión.';
  }catch{message.textContent='No se pudieron comprobar los recursos. Las guías de lectura se pueden descargar desde cada curso.';}
  finally{buttonNode.disabled=false;}
}
function progressPage(){
  const list=element('ul',undefined,{id:'academy-progress-list',className:'ac-progress-list'});
  const columns=element('div',undefined,{className:'ac-study-grid ac-progress-grid'});
  const device=surface(element('h2','En este dispositivo'),element('p',stored?'Tu progreso se guarda en este navegador.':'El navegador solo puede guardar avance para esta visita.'));
  const message=element('p',undefined,{className:'ac-meta'});
  message.setAttribute('role','status');
  const download=button('Preparar sin conexión',()=>void offlineReady(download,message));
  device.append(download,message);
  if(configuration.academySyncEnabled===true){
    const sync=element('p',syncMessage,{id:'academy-sync-status',className:'ac-meta'});
    sync.setAttribute('role','status');
    const activate=button('Sincronizar con mi cuenta',()=>void requestSync(activate));
    device.append(element('p','Esta acción combina el progreso de este dispositivo con la cuenta abierta en Mi plan.'),activate,sync,
      element('a','Abrir Mi plan',{href:'./mi-plan.html#mi-cuenta'}));
  }
  columns.append(surface(list),device);
  return [heading('Mi progreso','Consulta tus actividades y descarga las constancias educativas de los cursos completados.'),columns];
}
function brigade(){
  const layout=element('div',undefined,{className:'ac-study-grid'});
  const list=surface(element('h2','Misiones preventivas'));
  const group=element('div',undefined,{className:'ac-missions'});
  group.setAttribute('role','group');
  group.setAttribute('aria-label','Elegir misión');
  const detail=surface();
  function select(){
    const mission=missions.find(item=>item.id===selectedMission);
    for(const control of group.children)control.setAttribute('aria-pressed',String(control.dataset.mission===mission.id));
    const steps=element('ol');
    steps.append(...mission.plan.map(text=>element('li',text)));
    detail.replaceChildren(iconBadge(mission.art,mission.tone),element('h2',mission.title),element('p',mission.description),
      element('h3','Plan de la brigada'),steps,element('p','Meta sugerida en '+mission.unit+'. El equipo docente define la fecha y valida los resultados colectivos.'),
      link('Abrir panel docente','./academy-docente.html',true));
  }
  for(const mission of missions){
    const control=button(mission.title,()=>{selectedMission=mission.id;select();});
    control.dataset.mission=mission.id;
    group.append(control);
  }
  list.append(group);
  select();
  layout.append(list,detail);
  return [heading('Brigadas escolares','Lleva lo aprendido a una actividad de prevención con tu equipo.'),layout];
}
function render(focus=false){
  const current=route(location.hash);
  if(current.name!=='evaluacion'||quiz?.id!==current.id)quiz=undefined;
  const course=byCourse(current.id);
  const selected=['curso','leccion','evaluacion'].includes(current.name)?'cursos':current.name;
  const content=current.name==='inicio'?home():current.name==='cursos'?catalogue():current.name==='curso'?courseView(course):
    current.name==='leccion'?lessonView(course,current.index):current.name==='evaluacion'?assessment(course):
    current.name==='progreso'?progressPage():brigade();
  screen.replaceChildren(...content);
  for(const node of navigation){
    if(node.hash==='#'+selected)node.setAttribute('aria-current','page');
    else node.removeAttribute('aria-current');
  }
  document.title=(course?course.title+' · ':'')+'Chira Academy · Alerta Chira';
  if(current.name==='progreso')renderProgressRows();
  if(focus){
    const title=screen.querySelector('h1');
    title.tabIndex=-1;
    title.focus();
  }
}
document.querySelector('.skip-link').addEventListener('click',event=>{
  const main=document.getElementById('contenido');
  event.preventDefault();
  main.focus({preventScroll:true});
  main.scrollIntoView({block:'start'});
});
for(const node of navigation)node.prepend(icon(node.dataset.icon));
window.addEventListener('hashchange',()=>render(true));
window.addEventListener('storage',event=>{
  if(event.key!==key)return;
  deviceProgress=load();
  work=mergeProgress(deviceProgress,accountProgress);
  if(route(location.hash).name==='progreso')renderProgressRows();
});
window.addEventListener('online',()=>void synchronize());
render();
