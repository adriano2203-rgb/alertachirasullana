import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {aggregateCommunity,histogram,matches,pearson,populationRate,percentChange,protectCount,quality,selection,summarize,verifyDataset} from '../open-model.mjs';
import {indexDocuments,retrievePublic} from '../open-rag.mjs';
import {reportCSV,reportSheets,reportXLSX} from '../open-export.mjs';
import {allowRequest,onRequest} from '../functions/api/open/v1/[[resource]].js';

const data=async name=>JSON.parse(await readFile(new URL('../dist/open-data/'+name+'.json',import.meta.url),'utf8'));
const manifest=await data('catalog');
assert.ok(matches('leptospriosis','Vigilancia de leptospirosis')===false);
assert.ok(matches('leptospirosi','Vigilancia de leptospirosis'));
assert.ok(matches('precipitacion','Precipitación observada'));
assert.ok(matches('dengue','Dengue · 2026'));
const numbers=summarize([0,2,2,4,null]);
assert.equal(numbers.mean,2);
assert.equal(numbers.median,2);
assert.equal(numbers.deviation,Math.sqrt(2));
assert.deepEqual(numbers.modes,[2]);
assert.equal(numbers.missing,1);
assert.equal(numbers.frequencies.get(2),2);
assert.deepEqual(histogram([0,1,2,3]).map(item=>item.count),[2,2]);
assert.equal(pearson([[0,2],[1,3],[2,4],[3,5],[4,6]]),1);
assert.equal(pearson([[0,2],[1,3]]),null);
assert.equal(percentChange(2,5),150);
assert.equal(percentChange(0,5),null);
const population=await data('poblacion-2017');
assert.equal(population.rows.length,8);
assert.equal(populationRate(10,'2026-SE02','200601',population.rows),null);
const denom=population.rows.find(row=>row.district==='200601').values.population;
assert.equal(populationRate(10,'2017-SE02','200601',population.rows),1000000/denom);
assert.deepEqual(protectCount(4),{value:null,status:'suprimido'});
assert.deepEqual(protectCount(0),{value:0,status:'publicado'});
assert.deepEqual(protectCount(null),{value:null,status:'ausente'});
assert.deepEqual(aggregateCommunity([
  {district:'200601',month:'2026-01',count:4},
  {district:'200601',month:'2026-02',count:5,doctor:'dato reservado'},
]),[{district:'200601',month:'2026-02',count:5}]);
assert.throws(()=>aggregateCommunity([{district:'200601',month:'2026-13',count:4}]));
assert.throws(()=>aggregateCommunity([{district:'200601',month:'2026-01',count:4},{district:'200601',month:'2026-01',count:12}]));

const entry=manifest.datasets.find(item=>item.id==='base-dengue-2026');
const dengue=await data(entry.id);
assert.ok(dengue.rows.length>=300);
assert.ok(dengue.rows.every(row=>row.values.cases===null||row.values.cases===0||row.values.cases>=5));
assert.ok(selection(dengue,{district:'200601',from:'2026',to:'2026'}).every(row=>row.district==='200601'));
assert.equal(selection(dengue,{district:'200601',to:'2025'}).length,0);
assert.equal(quality(dengue.rows,entry.variables).suppressed,entry.quality.suppressed);
assert.throws(()=>verifyDataset({...entry,rows:[dengue.rows[0],dengue.rows[0]]}),/repetido/);
assert.throws(()=>verifyDataset({...entry,rows:[{...dengue.rows[0],dni:'identificador'}]}),/no válido/);
assert.throws(()=>verifyDataset({...entry,rows:[{...dengue.rows[0],values:{cases:'3'}}]}),/incompatible/);
const sheets=reportSheets(entry,[{...dengue.rows[0],label:'=2+7'}],entry.variables);
assert.match(reportCSV(sheets),/"'=2\+7"/);
const xlsx=await reportXLSX(sheets).arrayBuffer();
assert.equal(new Uint8Array(xlsx)[0],80);
const docs=await data('documents');
assert.deepEqual(docs.index,indexDocuments(docs.documents));
assert.ok(retrievePublic(docs,'leptospirosis',{at:'2026-12-02'}).length>0);
const library={documents:[{id:'archivado',title:'Guía inundación',topic:'Riesgo',validUntil:'2024-06-06',fragments:[{text:'Prevención'}]}],
  index:{guia:['archivado']}};
assert.deepEqual(retrievePublic(library,'guia',{at:'2026-12-02'}),[]);
assert.equal(retrievePublic(library,'guia',{at:'2026-12-02',includeObsolete:true})[0].obsolete,true);

const assets=[];
const env={ASSETS:{async fetch(url){
  assets.push(url.pathname);
  try{return Response.json(await data(url.pathname.split('/').at(-1).replace(/\.json$/,'')));}
  catch{return new Response(null,{status:404});}
}}};
const get=(query,method='GET')=>onRequest({request:new Request('https://open.example.test/api/open/v1/'+query,{method}),env});
const cat=await get('catalog');
assert.equal(cat.status,200);
assert.equal(cat.headers.get('Access-Control-Allow-Origin'),'*');
assert.ok((await cat.json()).datasets.every(item=>item.access==='public'));
const valid=await get('rows?dataset=base-dengue-2026&district=200601&limit=2');
assert.equal(valid.status,200);
assert.equal((await valid.json()).rows.length,2);
for(const query of [
  'rows?dataset=base-dengue-2026&token=1','rows?dataset=base-dengue-2026&limit=999',
  'rows?dataset=base-dengue-2026&page=0','rows?dataset=base-dengue-2026&district=200600',
  'rows?dataset=base-dengue-2026&from=2027&to=2025','rows?dataset=base-dengue-2026&page=1&page=3',
])assert.equal((await get(query)).status,400);
for(const id of ['report-agregado','connect-documentos','modelo-sentinel','colegios','documents'])
  assert.equal((await get('rows?dataset='+id)).status,404);
assert.equal((await get('rows','POST')).status,405);
assert.equal((await get('catalog','OPTIONS')).status,204);
assert.ok(assets.every(path=>path==='/open-data/catalog.json'||path==='/open-data/base-dengue-2026.json'));
for(let i=0;i<60;i++)assert.equal(allowRequest('test',120000),true);
assert.equal(allowRequest('test',120000),false);
assert.equal(allowRequest('test',180000),true);
console.log('PASS exactitud estadística, valores ausentes, exportación, RAG, trazabilidad, supresión, filtros y API pública');
