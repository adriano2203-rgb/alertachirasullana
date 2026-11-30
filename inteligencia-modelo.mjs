export const districts = [
  ['200601','Sullana',-4.903,-80.685], ['200602','Bellavista',-4.896,-80.678],
  ['200603','Ignacio Escudero',-4.838,-80.878], ['200604','Lancones',-4.641,-80.549],
  ['200605','Marcavelica',-4.886,-80.704], ['200606','Miguel Checa',-4.901,-80.817],
  ['200607','Querecotillo',-4.838,-80.649], ['200608','Salitral',-4.858,-80.681],
];
export const districtNames = new Map(districts.map(([id,name])=>[id,name]));
export const diseases = {dengue:'Dengue',leptospirosis:'Leptospirosis'};
export const measurements = {
  weekly:'Recuento por semana',
  cumulative:'Acumulado al corte',
};
export const floodLevels={veryHigh:'Muy alta',high:'Alta',medium:'Media',low:'Baja'};
export const archiveUrl='https://www.datosabiertos.gob.pe/dataset/vigilancia-epidemiol%C3%B3gica-de-dengue';

const keyPattern=/^[a-z][a-z0-9-]{2,60}$/;
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const label=(s,max)=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=max&&!/[\u0000-\u001f\u007f]/u.test(s);
export function isoDay(day) {
  if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day))return false;
  const time=Date.parse(day);
  return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===day;
}

function officialUrl(input) {
  try {
    const url=new URL(input);
    return url.protocol==='https:' && !url.username && !url.password && !url.port &&
      ['gob.pe','dge.gob.pe','minsa.gob.pe'].some(domain=>url.hostname===domain||url.hostname.endsWith('.'+domain));
  } catch {return false;}
}

function checked(test,message) {
  if(!test)throw new Error(message);
}

function onlyKeys(object,keys) {
  return object && typeof object==='object' && !Array.isArray(object) &&
    Object.keys(object).every(key=>keys.includes(key));
}

function checkSource(source) {
  checked(onlyKeys(source,['name','url','published']) && label(source.name,120) &&
    officialUrl(source.url) && (source.published===null||isoDay(source.published)),
    'La fuente debe identificar una entidad y un enlace oficial HTTPS, con fecha ISO o null.');
}

function checkSeries(series) {
  checked(onlyKeys(series,['id','disease','year','mode','definition','source','rows']) &&
    keyPattern.test(series.id) && typeof series.id==='string' && Object.hasOwn(diseases,series.disease) &&
    integer(series.year,2000,2100) && Object.hasOwn(measurements,series.mode) && label(series.definition,350) &&
    Array.isArray(series.rows) && series.rows.length>0 && series.rows.length<=8*53,
    'Serie inválida. Revisa el identificador, evento, año, métrica, definición y filas agregadas.');
  checkSource(series.source);
  const entries=new Set();
  for(const row of series.rows){
    checked(onlyKeys(row,['district','week','count','source']) && districtNames.has(row.district) &&
      integer(row.week,1,53) && (row.count===null || integer(row.count,0,10000000)), 'Fila epidemiológica inválida.');
    const key=row.district+'/'+row.week;
    checked(!entries.has(key),'Fila epidemiológica duplicada.');
    entries.add(key);
    if(Object.hasOwn(row,'source'))checkSource(row.source);
  }
}

const stationMetrics={
  meanTemperature:{label:'Temperatura media observada',unit:'°C',min:-60,max:65},
  precipitation:{label:'Precipitación observada',unit:'mm',min:0,max:1500},
};
export {stationMetrics};

export function validateEditorial(data) {
  checked(onlyKeys(data,['version','epidemiology','stations','documents','flood'])&&data.version===1 &&
    Array.isArray(data.epidemiology)&&data.epidemiology.length<=60 &&
    Array.isArray(data.stations)&&data.stations.length<=20000 &&
    Array.isArray(data.documents)&&data.documents.length<=100, 'Formato de importación inválido. Usa el contrato versión 1.');
  const ids=new Set();
  for(const series of data.epidemiology){
    checkSeries(series);
    checked(!ids.has(series.id) && !series.id.startsWith('base-'),'Identificador repetido o reservado.');
    ids.add(series.id);
  }
  const stationKeys=new Set();
  for(const row of data.stations){
    const metric=Object.hasOwn(stationMetrics,row?.metric) && stationMetrics[row.metric];
    checked(onlyKeys(row,['district','station','day','metric','value','source','note']) &&
      districtNames.has(row.district) && label(row.station,100) && isoDay(row.day) &&
      metric && Number.isFinite(row.value) && row.value>=metric.min && row.value<=metric.max &&
      (row.note===undefined||label(row.note,170)),
      'Observación inválida. Comprueba el distrito, la estación, la fecha y la unidad.');
    checkSource(row.source);
    const key=JSON.stringify([row.district,row.station,row.day,row.metric]);
    checked(!stationKeys.has(key),'Observación de estación duplicada.');
    stationKeys.add(key);
  }
  for(const document of data.documents){
    checked(onlyKeys(document,['district','title','year','source']) &&
      (document.district===null || districtNames.has(document.district)) &&
      label(document.title,200) && integer(document.year,1900,2100),'Documento territorial inválido.');
    checkSource(document.source);
  }
  if(data.flood!==undefined){
    const flood=data.flood;
    checked(onlyKeys(flood,['year','reference','source','rows']) && integer(flood.year,1900,2100) &&
      label(flood.reference,130) && Array.isArray(flood.rows) && flood.rows.length<=32, 'Escenario de inundación inválido.');
    checkSource(flood.source);
    const keys=new Set();
    for(const row of flood.rows){
      checked(onlyKeys(row,['district','level','people','homes']) && districtNames.has(row.district) &&
        Object.hasOwn(floodLevels,row.level) && integer(row.people,0,10000000) && integer(row.homes,0,10000000),
        'Fila inválida del escenario de inundación.');
      const key=row.district+'/'+row.level;
      checked(!keys.has(key),'Nivel de inundación repetido para el distrito.');
      keys.add(key);
    }
  }
  return data;
}

export function defaultEpidemiology(health,archive) {
  const recent=health.surveillance2026;
  const source={name:'Subregión de Salud Luciano Castillo Colonna',url:recent.dengue.source,published:recent.dengue.date};
  const expand=counts=>Object.entries(counts).flatMap(([district,values])=>
    values.map((count,i)=>({district,week:i+1,count})));
  return [
    {id:'base-dengue-2026',disease:'dengue',year:2026,mode:'weekly',source,
      definition:'Casos de dengue por distrito y semana del boletín subregional. Serie hasta la SE 44.',
      rows:expand(recent.dengue.counts)},
    {id:'base-lepto-2026',disease:'leptospirosis',year:2026,mode:'cumulative',
      definition:'Casos probables y confirmados acumulados según cada boletín. Los cortes pueden incluir revisiones.',
      source:{name:source.name,url:'https://www.gob.pe/institucion/regionpiura-dsrslcc/colecciones/4765-salas-situacionales-dsrslcc',published:null},
      rows:recent.leptospirosis.weeks.flatMap(({week,date,source:url,totals})=>districts.map(([district],index)=>({
        district,week,count:totals[index],source:{name:source.name,url,published:date}
      })))},
    ...Object.entries(archive).reverse().map(([year,counts])=>({
      id:'base-dengue-'+year,disease:'dengue',year:Number(year),mode:'weekly',
      definition:'Notificaciones del archivo histórico CDC por distrito y semana de inicio de síntomas. Las semanas sin filas se muestran como sin dato.',
      source:{name:'CDC Perú · Ministerio de Salud',url:archiveUrl,published:null},
      rows:expand(counts),
    })),
  ];
}

export function summarize(series,from,to) {
  const range=series.rows.filter(row=>row.week>=from&&row.week<=to);
  const cutoff=series.mode==='cumulative' ? Math.max(0,...range.filter(row=>row.count!==null).map(row=>row.week)) : null;
  const rows=cutoff===null?range:range.filter(row=>row.week===cutoff);
  const comparison=districts.map(([district,name])=>{
    const reported=rows.filter(row=>row.district===district&&row.count!==null);
    return {district,name,count:reported.length?reported.reduce((sum,row)=>sum+row.count,0):null,coverage:reported.length};
  });
  return {range,cutoff,comparison};
}

export function csvCell(input) {
  const value=String(input??'');
  const text=/^\s*[=+@\-]|^[\t\r]/u.test(value)?"'"+value:value;
  return '"'+text.replaceAll('"','""')+'"';
}

export function epidemiologyCSV(series,range) {
  const data=[['evento','anio','ubigeo','distrito','semana_epidemiologica','metrica','recuento','estado','fuente','url','fecha_publicacion']];
  for(const row of range){
    const source=row.source||series.source;
    data.push([diseases[series.disease],series.year,row.district,districtNames.get(row.district),row.week,
      measurements[series.mode],row.count,row.count===null?'Sin dato':'Publicado',source.name,source.url,source.published]);
  }
  return encodeCSV(data);
}

export function floodCSV(flood) {
  const data=[['anio_del_plan','ubigeo','distrito','susceptibilidad','personas_expuestas','viviendas_expuestas','fuente','referencia','url']];
  for(const row of flood.rows)data.push([flood.year,row.district,districtNames.get(row.district),floodLevels[row.level],
    row.people,row.homes,flood.source.name,flood.reference,flood.source.url]);
  return encodeCSV(data);
}

function encodeCSV(data){
  return '\uFEFF'+data.map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
