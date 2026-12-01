import assert from 'node:assert/strict';
import {courses,missions} from '../academy-cursos.mjs';
import {checkCurriculum,cleanProgress,mergeProgress,nextStep,route,setLesson,setScore,status} from '../academy-modelo.mjs';

checkCurriculum();
assert.equal(missions.length,4);
for(const {id} of courses){
  assert.equal(nextStep({},id),'#leccion/'+id+'/1');
  assert.deepEqual(setScore({},id,3),{});
  const first=setLesson({},id,0);
  const second=setLesson({},id,1);
  const third=setLesson({},id,2);
  const merged=mergeProgress(first,mergeProgress(third,second));
  assert.deepEqual(mergeProgress(merged,merged),merged);
  assert.equal(nextStep(merged,id),'#evaluacion/'+id);
  assert.equal(status(setScore(merged,id,1),id).complete,false);
  const passed=setScore(merged,id,2);
  assert.equal(status(passed,id).complete,true);
  assert.deepEqual(setScore(passed,id,1),passed);
  assert.deepEqual(mergeProgress(first,passed),passed);
  assert.deepEqual(mergeProgress(passed,first),passed);
  assert.deepEqual(route('#leccion/'+id+'/3'),{name:'leccion',id,index:2});
}
assert.deepEqual(cleanProgress({dengue:{mask:3,best:3,name:'x'},higiene:{mask:12,best:3},personal:{mask:7,best:3}}),
  {dengue:{mask:3,best:0}});
assert.deepEqual(route('#leccion/dengue/4'),{name:'inicio'});
assert.deepEqual(route('#curso/desconocido'),{name:'inicio'});
console.log('PASS catálogo, rutas, desbloqueo, validación y fusión de progreso');
