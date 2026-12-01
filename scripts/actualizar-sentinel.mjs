import {readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {districts} from '../inteligencia-modelo.mjs';
import {readForecast} from '../inteligencia-fuentes.mjs';
import {cleanHistory,evaluate,hour,inspectWeather,mergeHistory,recentDays,snapshotData,validateRules} from '../sentinel-modelo.mjs';

export async function collectSnapshot({rules,previous,forecast=readForecast,clock=Date.now}){
  validateRules(rules);
  const results=await Promise.allSettled(districts.map(async ([district])=>[district,{
    data:await forecast(district,{pastDays:recentDays}),fetchedAt:clock(),
  }]));
  const now=clock();
  const responses=results.flatMap(result=>result.status==='fulfilled'?[result.value]:[]);
  // Isolate a district with unusable dates, rather than dropping the entire province.
  const fresh=responses.filter(([,entry])=>{
    const {rainRecent,rainAhead}=inspectWeather(entry,now);
    return ['ready','missing'].includes(rainRecent.status)&&rainAhead.status!=='conflict';
  });
  if(!fresh.length)throw new Error('Ningún distrito devolvió una consulta válida. Se conserva el corte anterior.');
  const weather=Object.fromEntries(Object.entries(previous?.weather||{}).filter(([,entry])=>entry.fetchedAt>=now-48*hour));
  let history=cleanHistory(previous?.history);
  for(const [district,entry] of fresh){
    weather[district]=entry;
    history=mergeHistory(history,district,rules.revision,evaluate(rules,inspectWeather(entry,now)),now);
  }
  return snapshotData({schema:1,fetchedAt:now,weather,history},now);
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [input,output]=process.argv.slice(2);
  if(!input||!output)throw new Error('Indica el archivo anterior y el archivo de salida.');
  const rules=JSON.parse(await readFile(new URL('../sentinel-reglas.json',import.meta.url),'utf8'));
  let previous;
  try {previous=JSON.parse(await readFile(input,'utf8'));}
  catch(error){if(error.code!=='ENOENT')throw error;}
  const next=await collectSnapshot({rules,previous});
  await writeFile(output,JSON.stringify(next)+'\n');
  console.log('Corte Sentinel: '+Object.keys(next.weather).length+' distritos, incluidas lecturas conservadas.');
}
