import {districtNames,isoDay} from './inteligencia-modelo.mjs';

export const SCALE=100000;
export const MIN_GROUP=5;
export const periods=/^\d{4}(?:-SE(?:0[1-9]|[1-4][0-9]|5[0-3])|-\d{2}-\d{2})?$/;
const numeric=Number.isFinite;
export const normal=text=>String(text).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();

function near(word,token){
  if(word.includes(token))return true;
  if(token.length<4||Math.abs(word.length-token.length)>1)return false;
  let a=0,b=0,errors=0;
  while(a<word.length&&b<token.length){
    if(word[a]===token[b]){a++;b++;continue;}
    if(++errors>1)return false;
    if(word.length>=token.length)a++;
    if(token.length>=word.length)b++;
  }
  return errors+(word.length-a)+(token.length-b)<=1;
}

export function matches(query,text){
  const words=normal(text).split(/[^a-z0-9]+/);
  const tokens=normal(query).split(/[^a-z0-9]+/).filter(Boolean).slice(0,12);
  return tokens.every(token=>words.some(word=>near(word,token)));
}

export function selection(dataset,{district='',from='',to='',sort='recent'}={}){
  const filters=new Set((Array.isArray(district)?district:[district]).filter(id=>districtNames.has(id)));
  const rows=dataset.rows.filter(row=>(!filters.size||filters.has(row.district))&&
    (!from||row.period&&row.period.slice(0,4)>=from)&&(!to||row.period&&row.period.slice(0,4)<=to));
  return rows.sort((a,b)=>sort==='oldest'?(a.period||'').localeCompare(b.period||''):(b.period||'').localeCompare(a.period||''));
}

export function protectCount(count){
  return count>0&&count<MIN_GROUP?{value:null,status:'suprimido'}:
    count===null?{value:null,status:'ausente'}:{value:count,status:'publicado'};
}

export function aggregateCommunity(rows){
  // Publicar solo celdas disjuntas de distrito y mes. Sin totales alternativos, fechas finas o categorías.
  const own=new Map();
  for(const row of rows){
    if(!districtNames.has(row.district)||!/^\d{4}-(?:0[1-9]|1[0-2])$/.test(row.month)||!Number.isInteger(row.count)||row.count<0)
      throw Error('Agregado comunitario inválido');
    const key=row.district+'/'+row.month;
    if(own.has(key))throw Error('Mes distrital duplicado');
    if(row.count>=MIN_GROUP)own.set(key,{district:row.district,month:row.month,count:row.count});
    else own.set(key,null);
  }
  return [...own.values()].filter(Boolean);
}

export function summarize(values){
  const sorted=values.filter(numeric).sort((a,b)=>a-b);
  const n=sorted.length;
  if(!n)return null;
  const mean=sorted.reduce((a,b)=>a+b,0)/n;
  const frequencies=new Map();
  for(const value of sorted)frequencies.set(value,(frequencies.get(value)||0)+1);
  const peak=Math.max(...frequencies.values());
  return {n,missing:values.length-n,mean,median:(sorted[(n-1)>>1]+sorted[n>>1])/2,
    modes:peak>1?[...frequencies].filter(([,f])=>f===peak).map(([x])=>x):[],
    min:sorted[0],max:sorted.at(-1),deviation:Math.sqrt(sorted.reduce((s,x)=>s+(x-mean)**2,0)/n),frequencies};
}

export const percentChange=(start,end)=>numeric(start)&&numeric(end)&&start!==0?(end-start)/Math.abs(start)*100:null;

export function pearson(pairs){
  const valid=pairs.filter(([x,y])=>numeric(x)&&numeric(y));
  if(valid.length<5)return null;
  const mx=summarize(valid.map(([x])=>x)).mean,my=summarize(valid.map(([,y])=>y)).mean;
  let sum=0,sx=0,sy=0;
  for(const [x,y] of valid){sum+=(x-mx)*(y-my);sx+=(x-mx)**2;sy+=(y-my)**2;}
  return sx>0&&sy>0?Math.max(-1,Math.min(1,sum/Math.sqrt(sx*sy))):null;
}

export function populationRate(count,period,district,denominators){
  const item=denominators.find(row=>row.district===district&&row.period===period?.slice(0,4));
  return numeric(count)&&count>=0&&item?.values.population>0 ? SCALE*count/item.values.population : null;
}

export function histogram(values){
  const data=values.filter(numeric), stats=summarize(data);
  if(!stats)return [];
  const bins=stats.min===stats.max?1:Math.min(10,Math.ceil(Math.sqrt(data.length)));
  const step=(stats.max-stats.min)/bins;
  const ranges=Array.from({length:bins},(_,i)=>({from:stats.min+i*step,to:i===bins-1?stats.max:stats.min+(i+1)*step,count:0}));
  for(const value of data)ranges[step?Math.min(bins-1,Math.floor((value-stats.min)/step)):0].count++;
  return ranges;
}

export function verifyDataset(dataset){
  const {id,variables,rows,source} = dataset;
  if(!/^[a-z][a-z0-9-]{2,64}$/.test(id)||!variables.length||!source?.url?.startsWith('https://')||rows.length>20000)
    throw Error('Metadatos incompletos '+id);
  const fields=new Map(variables.map(field=>[field.id,field]));
  if(fields.size!==variables.length||variables.some(field=>!['number','text'].includes(field.type)||typeof field.label!=='string'))
    throw Error('Variables duplicadas o incompatibles '+id);
  const keys=new Set();
  for(const row of rows){
    if(Object.keys(row).some(key=>!['district','period','label','values','status','source'].includes(key))||
       row.district!==null&&!districtNames.has(row.district)||row.period!==null&&(typeof row.period!=='string'||!periods.test(row.period)||row.period.length===10&&!isoDay(row.period))||
       typeof row.label!=='string'||row.label.length>220||row.source&&!row.source.url?.startsWith('https://')||
       Object.keys(row.values).length!==fields.size)throw Error('Registro no válido '+id);
    const key=JSON.stringify([row.district,row.period,row.label]);
    if(keys.has(key))throw Error('Registro repetido '+id);
    keys.add(key);
    for(const [name,value] of Object.entries(row.values)){
      const schema=fields.get(name);
      if(!schema||value!==null&&(schema.type==='number'&&(!numeric(value)||value<(schema.min??-Infinity)||value>(schema.max??Infinity))||
        schema.type==='text'&&(typeof value!=='string'||value.length>250)))throw Error('Valor incompatible '+id+'/'+name);
    }
  }
  return dataset;
}

export function quality(rows,variables){
  const outliers={};
  for(const field of variables.filter(field=>field.type==='number')){
    const values=rows.map(row=>row.values[field.id]).filter(numeric).sort((a,b)=>a-b);
    if(values.length<8)continue;
    const lower=values[Math.floor((values.length-1)*.25)],upper=values[Math.floor((values.length-1)*.75)];
    const spread=upper-lower;
    if(spread>0)outliers[field.id]=values.filter(value=>value<lower-1.5*spread||value>upper+1.5*spread).length;
  }
  return {records:rows.length,areas:[...new Set(rows.map(row=>row.district).filter(Boolean))].sort(),
    periods:[...new Set(rows.map(row=>row.period?.slice(0,4)).filter(Boolean))].sort(),
    missing:rows.filter(row=>Object.values(row.values).includes(null)&&row.status!=='suprimido').length,
    suppressed:rows.filter(row=>row.status==='suprimido').length,outliers};
}
