import assert from 'node:assert/strict';
import {normalizeForecast,weatherContext} from '../inteligencia-fuentes.mjs';
import {onRequestGet} from '../functions/sentinel-snapshot.js';
import {publicResource} from '../core-publico.mjs';

const time='2026-12-03T09:00', now=Date.parse(time+':00-05:00');
const fixture={current:{time,temperature_2m:26,precipitation:0},daily:{time:['2026-12-03']},
  hourly:{time:['2026-12-03T10:00'],precipitation:[2],precipitation_probability:[40]}};
const data=normalizeForecast(fixture);
assert.match(weatherContext(data,now),/10:00/);
assert.match(weatherContext({...data,current:{precipitation:1}},now),/intervalo actual/);
assert.match(weatherContext(data,now+7200000),/desactualizado/);
assert.match(weatherContext({...data,hours:[]},now),/0 mm/);
assert.equal(data.current.cloud_cover,null);
await assert.rejects(publicResource('cuentas'),/fuera/);
const original=globalThis.fetch;
try{
  for(const [reason,response] of [
    ['expired',Response.json({fetchedAt:Date.now()-50*3600000})],
    ['size',new Response(new Uint8Array(200001))],
    ['provider-http',new Response(null,{status:302,headers:{Location:'https://example.com/'}})],
    ['schema',Response.json({})]
  ]){
    globalThis.fetch=async()=>response;
    const actual=await onRequestGet();
    assert.equal(actual.status,503);
    assert.equal((await actual.json()).reason,reason);
  }
}finally{globalThis.fetch=original;}
console.log('PASS contexto horario, antigüedad, fronteras públicas y fallos del corte');
