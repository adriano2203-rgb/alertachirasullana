import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {districts} from '../inteligencia-modelo.mjs';
import {forecastRequest} from '../inteligencia-fuentes.mjs';
import {cleanHistory,compareWeekly,day,evaluate,hour,inspectCommunity,inspectWeather,mergeHistory,peruDay,
  shiftDay,snapshotData,validateRules} from '../sentinel-modelo.mjs';
import {collectSnapshot} from '../scripts/actualizar-sentinel.mjs';

validateRules(JSON.parse(await readFile(new URL('../sentinel-reglas.json',import.meta.url),'utf8')));
const rules=validateRules(JSON.parse(await readFile(new URL('./fixtures/sentinel-rules.json',import.meta.url),'utf8')));
const now=Date.parse('2026-11-30T15:05:00Z');
const district='200601';
const {searchParams}=forecastRequest(district,{pastDays:3});
assert.equal(searchParams.get('past_days'),'3');
assert.equal(searchParams.get('timezone'),'America/Lima');
assert.ok(!forecastRequest(district).searchParams.has('past_days'));

function makeWeather(rain){
  return {fetchedAt:now,data:{modelTime:peruDay(now)+'T10:00',temperature:27,humidity:70,
    days:rain.map((value,i)=>({date:shiftDay(peruDay(now),i-3),rain:value,minimum:20,maximum:32}))}};
}
function outcomes(weather,community){
  const issues=evaluate(rules,{...inspectWeather(weather,now),approvedRecent:inspectCommunity(community,district,now)});
  return issues.map(issue=>issue.status);
}
const normal=makeWeather([0,0,0,900,3,2]);
const extreme=makeWeather([110,150,120,0,100,95]);
assert.deepEqual(outcomes(normal),['inactive','inactive','insufficient']);
assert.equal(inspectWeather(normal,now).rainRecent.value,0);
assert.equal(inspectWeather(normal,now).rainAhead.value,5);
assert.deepEqual(outcomes(extreme),['active','active','insufficient']);
assert.equal(inspectWeather(extreme,now).wetRun.value,3);
assert.deepEqual(outcomes(makeWeather([1,null,50,0,70,null])),['insufficient','insufficient','insufficient']);
const contradictory=makeWeather([110,150,120,0,100,95]);
contradictory.data.days[0].minimum=36;
assert.deepEqual(outcomes(contradictory),['insufficient','active','insufficient']);
assert.equal(inspectWeather(contradictory,now).rainRecent.status,'conflict');
const duplicate=structuredClone(extreme);
duplicate.data.days.push(duplicate.data.days[2]);
assert.equal(inspectWeather(duplicate,now).rainAhead.status,'conflict');
assert.equal(inspectWeather(extreme,now+7*hour).rainRecent.status,'stale');
assert.equal(inspectWeather({...extreme,fetchedAt:now+10*60000},now).rainAhead.status,'conflict');
assert.equal(inspectWeather(extreme,Date.parse('2026-12-01T05:00Z')).rainRecent.status,'stale');
assert.equal(inspectWeather(extreme,Date.parse('2026-11-30T15:00Z')).rainRecent.status,'ready');
assert.equal(inspectWeather({...extreme,data:{...extreme.data,modelTime:'2026-11-30T14:00'}},now).humidity.status,'conflict');

const testsRows=count=>({fetchedAt:now,rows:Array.from({length:count},()=>({district,date:'2026-11-29'}))});
assert.equal(inspectCommunity(testsRows(4),district,now).value,null);
assert.equal(outcomes(extreme,testsRows(4))[2],'inactive');
assert.equal(outcomes(extreme,testsRows(5))[2],'active');
assert.equal(inspectCommunity(testsRows(8),district,now+3*hour).status,'stale');
assert.equal(inspectCommunity({fetchedAt:now,rows:[{district,date:'2026-11-30'}]},district,now).value,null);
console.log('PASS escenarios normales, extremos, incompletos, contradictorios, fechas en Perú y umbral de privacidad');

const active=evaluate(rules,inspectWeather(extreme,now));
const inactive=evaluate(rules,inspectWeather(normal,now));
const missing=evaluate(rules,inspectWeather(null,now));
let history=mergeHistory([],district,rules.revision,active,now);
assert.equal(history.length,2);
assert.equal(mergeHistory(history,district,rules.revision,active,now+day).length,2);
assert.ok(mergeHistory(history,district,rules.revision,missing,now+hour).every(item=>!item.closed));
history=mergeHistory(history,district,rules.revision,inactive,now+day);
assert.ok(history.every(item=>item.closed));
assert.equal(mergeHistory(history,district,rules.revision,active,now+day+1).length,4);
assert.equal(mergeHistory(history,district,rules.revision,[],now+31*day).length,0);
assert.equal(mergeHistory(history,'200602',rules.revision,active,now+hour).length,4);
assert.equal(mergeHistory([],district,rules.revision,missing,now).length,0);
assert.deepEqual(cleanHistory([{...history[0],trigger:[null]}]),[]);
const adjusted=structuredClone(rules);
adjusted.rules[0].conditions.rainRecent=-1;
assert.throws(()=>validateRules(adjusted),/umbrales/);
assert.throws(()=>validateRules({...rules,revison:'2026-11-31.1'}));
assert.throws(()=>validateRules({...rules,revision:'2026-11-31.1'}));
assert.throws(()=>validateRules({...rules,rules:[rules.rules[0],...rules.rules.slice(0,2)]}));
console.log('PASS validación de reglas, reactivación, expiración y deduplicación por distrito y revisión');

const dengue={mode:'weekly',disease:'dengue',year:2026,source:{name:'fuente de prueba',url:'https://sample.invalid',published:'2026-11-10'},
  rows:Array.from({length:8},(_,i)=>({district,week:39+i,count:i}))};
const compared=compareWeekly([dengue],district,now);
assert.equal(compared.previous,6);
assert.equal(compared.recent,22);
assert.equal(compareWeekly([{...dengue,rows:dengue.rows.filter(row=>row.week!==41)}],district,now).recent,null);
assert.equal(compareWeekly([{...dengue,mode:'cumulative'}],district,now),null);
assert.equal(compareWeekly([dengue],district,now+91*day).stale,true);

const forecast=async (_,{pastDays})=>{assert.equal(pastDays,3);return extreme.data;};
const next=await collectSnapshot({rules,forecast,clock:()=>now});
assert.equal(Object.keys(next.weather).length,districts.length);
assert.equal(next.history.length,16);
assert.equal(JSON.stringify(next).includes('probability'),false);
const onlyOne=await collectSnapshot({rules,previous:next,clock:()=>now+hour,forecast:async code=>{
  if(code!==district)throw new Error('red');return extreme.data;
}});
assert.equal(onlyOne.weather['200602'].fetchedAt,now);
assert.equal(onlyOne.weather[district].fetchedAt,now+hour);
assert.equal(onlyOne.history.length,16);
await assert.rejects(collectSnapshot({rules,previous:next,clock:()=>now,forecast:async()=>{throw new Error();}}),/conserva/);
const unsafe=structuredClone(next);
unsafe.weather[district].data.temperature={personal:'protected'};
assert.equal(snapshotData(unsafe,now).weather[district].data.temperature,null);
assert.throws(()=>snapshotData(next,now+49*hour),/no disponible/);

const originalFetch=globalThis.fetch;
const {onRequestGet}=await import('../functions/sentinel-snapshot.js');
try {
  globalThis.fetch=async (url,config)=>{
    assert.match(url,/^https:\/\/raw\.githubusercontent\.com\/.+\/sentinel-data\/sentinel-snapshot\.json$/);
    assert.equal(config.redirect,'manual');
    return Response.json({...next,fetchedAt:Date.now(),weather:{[district]:{...next.weather[district],fetchedAt:Date.now()}},internal:'not_public'});
  };
  const response=await onRequestGet();
  assert.equal(response.status,200);
  assert.equal(response.headers.get('x-content-type-options'),'nosniff');
  assert.equal(Object.hasOwn(await response.json(),'internal'),false);
  globalThis.fetch=async ()=>new Response('Corte no publicado',{status:404});
  assert.equal((await onRequestGet()).status,503);
} finally {globalThis.fetch=originalFetch;}
console.log('PASS comparación oficial, actualización programada parcial, respuesta 503 y esquema público minimizado');
