import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {districtFrom,districtPreference,districtSeries,latestCut,locateDistrict,mapPaths,profileURL,
  validateTerritory} from '../chira-360-modelo.mjs';

const territory=validateTerritory(JSON.parse(readFileSync(new URL('../assets/territorio/sullana.json',import.meta.url))));
const points=[
  [-4.966325,-80.672707],[-4.892955,-80.680372],[-4.860163,-80.94347],[-4.465918,-80.678347],
  [-4.65856,-80.891432],[-5.22482,-80.832582],[-4.824645,-80.654172],[-4.875012,-80.693508],
];
for(const [index,{code,rings}] of territory.districts.entries()){
  const [latitude,longitude]=points[index];
  assert.equal(locateDistrict(territory.districts,{latitude,longitude,accuracy:25}),code);
  const [boundaryLongitude,boundaryLatitude]=rings[0][0];
  assert.equal(locateDistrict(territory.districts,{latitude:boundaryLatitude,longitude:boundaryLongitude,accuracy:25}),null);
}
assert.equal(locateDistrict(territory.districts,{latitude:-12,longitude:-77,accuracy:12}),null);
assert.equal(locateDistrict(territory.districts,{latitude:-4.892955,longitude:-80.680372,accuracy:2500}),null);
assert.equal(locateDistrict(territory.districts,{latitude:-4.892955,longitude:-80.680372,accuracy:NaN}),null);
const paths=mapPaths(territory.districts);
assert.equal(paths.length,8);
assert.ok(paths.every(([,shape])=>/^M[0-9 .LMZ]+Z$/.test(shape)));
assert.throws(()=>validateTerritory({...territory,districts:territory.districts.slice(1)}));
assert.throws(()=>validateTerritory({...territory,districts:Array(8).fill(territory.districts[0])}));
console.log('PASS ocho polígonos, puntos interiores, límites ambiguos y coordenadas externas');

const storage={getItem(key){assert.equal(key,districtPreference);return '"Lancones"';}};
const root='https://alertachirasullana.pages.dev/chira-360';
assert.equal(districtFrom(root,storage),'200604');
assert.equal(districtFrom(root+'?distrito=200602',storage),'200602');
assert.equal(districtFrom(root+'?distrito=999999',storage),'200604');
assert.equal(districtFrom(root,undefined),'200601');
assert.equal(profileURL(root+'?distrito=200602&extra=1#clima','200606').href,root+'?distrito=200606');
const data=[
  {id:'a',disease:'dengue',year:2026,mode:'weekly',source:{published:'2026-02-01'},rows:[
    {district:'200601',week:4,count:null},{district:'200601',week:2,count:0},{district:'200602',week:4,count:12}]},
  {id:'b',disease:'dengue',year:2025,mode:'weekly',source:{published:null},rows:[{district:'200601',week:52,count:4}]},
  {id:'c',disease:'dengue',year:2026,mode:'cumulative',source:{published:null},rows:[{district:'200601',week:4,count:8}]},
];
const filtered=districtSeries(data,'200601');
assert.deepEqual(filtered[0].rows.map(row=>row.count),[0,null]);
assert.equal(latestCut(filtered,'dengue','weekly').row.count,null);
assert.equal(latestCut(filtered,'dengue','cumulative').row.count,8);
assert.equal(latestCut(filtered,'leptospirosis','weekly'),null);
console.log('PASS resolución de enlaces, preferencia, ausencias y semanas acumuladas separadas');
