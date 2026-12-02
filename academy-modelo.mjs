import {courses} from './academy-cursos.mjs';

export const masteryScore=2;
export const allLessons=7;
export const key='alerta-chira-v2:academy-progress';
export const byCourse=id=>courses.find(course=>course.id===id);

export function cleanProgress(value){
  const output={};
  if(!value||typeof value!=='object'||Array.isArray(value))return output;
  for(const {id} of courses){
    const row=Object.hasOwn(value,id)&&value[id];
    if(!row||!Number.isInteger(row.mask)||row.mask<1||row.mask>7)continue;
    const best=row.mask===allLessons&&Number.isInteger(row.best)&&row.best>=0&&row.best<=3?row.best:0;
    output[id]={mask:row.mask,best};
  }
  return output;
}
export function mergeProgress(left,right){
  const a=cleanProgress(left),b=cleanProgress(right);
  const merged={...a};
  for(const [id,row] of Object.entries(b)){
    const prior=merged[id]||{mask:0,best:0};
    merged[id]={mask:prior.mask|row.mask,best:Math.max(prior.best,row.best)};
  }
  return merged;
}
export function status(value,id){
  const {mask,best}=value[id]||{mask:0,best:0};
  const count=[0,1,2].filter(i=>mask&(1<<i)).length;
  return {mask,best,count,complete:mask===allLessons&&best>=masteryScore};
}
export function setLesson(value,id,index){
  if(!byCourse(id)||!Number.isInteger(index)||index<0||index>2)return value;
  return mergeProgress(value,{[id]:{mask:1<<index,best:0}});
}
export function setScore(value,id,score){
  if(!byCourse(id)||status(value,id).mask!==allLessons)return value;
  return mergeProgress(value,{[id]:{mask:allLessons,best:score}});
}
export function nextStep(value,id){
  const {mask,complete}=status(value,id);
  if(complete)return '#curso/'+id;
  for(let i=0;i<3;i++)if(!(mask&(1<<i)))return '#leccion/'+id+'/'+(i+1);
  return '#evaluacion/'+id;
}
export function route(hash){
  const [name,id,number,...rest]=hash.replace(/^#/,'').split('/');
  if(rest.length===0&&id===undefined&&['inicio','cursos','progreso','brigadas'].includes(name))return {name};
  if(!rest.length&&byCourse(id)){
    if(number===undefined&&['curso','evaluacion'].includes(name))return {name,id};
    if(name==='leccion'&&/^[1-3]$/.test(number))return {name,id,index:Number(number)-1};
  }
  return {name:'inicio'};
}

export function checkCurriculum(){
  if(new Set(courses.map(row=>row.id)).size!==7)throw new Error('El catálogo Academy debe contener siete cursos distintos.');
  for(const course of courses){
    if(course.lessons.length!==3||course.assessment.length!==3||!course.sources.length)throw new Error('Curso incompleto: '+course.id);
    for(const [name,href] of course.sources){
      const url=new URL(href);
      if(!name||url.protocol!=='https:'||url.username||url.password||url.port||
        !['gob.pe','dge.gob.pe','paho.org'].some(domain=>url.hostname===domain||url.hostname.endsWith('.'+domain))){
        throw new Error('Fuente educativa sin verificar: '+course.id);
      }
    }
    for(const question of [...course.lessons.map(row=>row.activity),...course.assessment]){
      if(!Number.isInteger(question.answer)||!question.choices[question.answer]||question.choices.length!==3||!question.explanation){
        throw new Error('Pregunta incompleta: '+course.id);
      }
    }
  }
}

export function localDate(){
  return new Intl.DateTimeFormat('es-PE',{dateStyle:'long',timeZone:'America/Lima'}).format(new Date());
}

export function formatDay(day){
  return new Intl.DateTimeFormat('es-PE',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(day+'T12:00:00Z'));
}
