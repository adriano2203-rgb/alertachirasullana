import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {clusterPoints,extractModerated,invalidDates,matches,moderatedGroups,search,sharedURL,stateFrom,validateSnapshot} from '../atlas-modelo.mjs';
import {locateDistrict,validateTerritory} from '../chira-360-modelo.mjs';

const base='https://alertachirasullana.pages.dev/atlas';
const site=stateFrom(base+'?distrito=200602&capas=salud,agua,constructor&categoria=centro&desde=2026-10-01&hasta=2026-10-31&q=Domicilio&lat=-4.89295');
const share=sharedURL(base+'?lat=-4.89295#map',site);
assert.equal(share.searchParams.get('distrito'),'200602');
assert.equal(share.searchParams.get('capas'),'salud,agua');
assert.equal(share.searchParams.get('categoria'),'centro');
assert.equal(share.searchParams.has('q'),false);
assert.equal(share.searchParams.has('lat'),false);
assert.equal(share.hash,'');
assert.deepEqual(stateFrom(share),site);
assert.deepEqual([...stateFrom(base+'?capas=').visible],[]);
assert.equal(stateFrom(base+'?distrito=invalido','200602').district,'');
assert.equal(invalidDates({...site,to:'2026-09-01'}),true);

const item={name:'Centro de Salud Bellavista',districts:['200602'],category:'centro',layer:'salud',date:'2026-10-30'};
assert.equal(matches(item,site),true);
assert.equal(matches({...item,date:null},site),false);
assert.equal(matches({...item,districts:['200601']},site),false);
assert.equal(matches({...item,layer:'avisos'},site),false);
assert.deepEqual(search([item],'bEllavÍsta'),[item]);

const citizens=extractModerated([{district:'Bellavista',observed_on:'2026-10-30',approx_lat:-4.89,
  approx_lon:-80.67,description:'Dato privado descartado',id:'expediente'}, {district:'No válido',observed_on:'2026-10-30'}]);
assert.deepEqual(citizens,[{district:'200602',date:'2026-10-30'}]);
assert.deepEqual([...moderatedGroups(citizens,site)],[['200602',1]]);
assert.deepEqual([...moderatedGroups(citizens,{...site,from:'2026-11-01'})],[]);
assert.equal(clusterPoints([{point:[0,0]},{point:[1,1]},{point:[90,90]}],([x,y])=>({x,y})).length,2);
assert.equal(clusterPoints([{point:[47,47]},{point:[49,49]}],([x,y])=>({x,y})).length,1);

const data=name=>JSON.parse(readFileSync(new URL('../assets/territorio/'+name+'.json',import.meta.url)));
const territory=validateTerritory(data('sullana'));
for(const [key,allowed] of Object.entries({
  agua:['rio','canal','quebrada','dren','cuerpo'],inundacion:['pluvial','fluvial'],avisos:['lluvias'],
})){
  const records=validateSnapshot(data('atlas-'+key),allowed);
  assert.ok(records.length>0);
  if(key==='inundacion')for(const item of records){
    const [longitude,latitude]=item.geometry.coordinates;
    assert.equal(locateDistrict(territory.districts,{longitude,latitude,accuracy:1}),item.districts[0],item.name);
  }
}
const water=validateSnapshot(data('atlas-agua'),['rio','canal','quebrada','dren','cuerpo']);
assert.ok(water.some(item=>item.category==='canal'));
assert.ok(water.some(item=>item.category==='cuerpo'));
assert.ok(water.some(item=>item.name.includes('Chira')));
assert.ok(water.some(item=>item.districts.includes('200604')));
assert.throws(()=>validateSnapshot({version:1,records:[{...water[0],geometry:{type:'Point',coordinates:[-77,-12]}}]},['rio','canal','quebrada','dren','cuerpo']));
console.log('PASS coordenadas reales, CRS, capas, filtros, búsqueda, privacidad y agrupación por píxeles');
