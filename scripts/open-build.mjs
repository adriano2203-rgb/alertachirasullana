import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import {defaultEpidemiology,diseases,floodLevels,stationMetrics} from '../inteligencia-modelo.mjs';
import {courses} from '../academy-cursos.mjs';
import {snapshotData} from '../sentinel-modelo.mjs';
import {indexDocuments} from '../open-rag.mjs';
import {publicReferences} from './chira-ai-sources.mjs';
import {protectCount,quality,verifyDataset} from '../open-model.mjs';

const reviewed='2026-12-02';
const source=(name,url,published=null)=>({name,url,published});
const odcb='ODC-BY 1.0';
const attribution='Extracto factual de una publicación pública. Cita la fuente y consulta las condiciones del original.';
const floodSource=source('Municipalidad Provincial de Sullana · SIGRID','https://sigrid.cenepred.gob.pe/sigridv3/documento/21359');
const academySource=source('Alerta Chira · Chira Academy','./academy.html');
const weatherSource=source('Open-Meteo · modelo reutilizado por Chira Sentinel','https://open-meteo.com/en/docs');
const waterSource=source('OpenStreetMap y sus colaboradores','https://www.openstreetmap.org/copyright');
const measure=(id,label,unit,min,max)=>({id,label,unit,type:'number',min,max});
const text=(id,label)=>({id,label,unit:null,type:'text'});
const row=(district,period,label,values,extra={})=>({district,period,label,values,...extra});
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0,16);
const notes=(description,frequency,limits,license=attribution)=>({description,frequency,limits,license});
const revised=(id,category,title,origin,details,variables,rows,options={})=>
  ({id,category,title,source:origin,reviewed,consulted:options.consulted??null,variables,rows,...details,
    access:options.access||'public',geo:options.geo||null,periodLabel:options.periodLabel||null});

export function buildOpen(catalog,health,barrio){
  const json=path=>JSON.parse(catalog.get(path));
  const editorial=json('inteligencia-publica.json');
  const territories=json('assets/territorio/sullana.json');
  const climateArchive=json('open-data/sentinel-archivo.json');
  if(!/^https:\/\/raw\.githubusercontent\.com\/adriano2203-rgb\/alertachirasullana\/[0-9a-f]{40}\/sentinel-snapshot\.json$/.test(climateArchive.origin)||
    !Number.isFinite(climateArchive.fetchedAt)||climateArchive.fetchedAt>Date.now()||
    Object.keys(snapshotData(climateArchive,climateArchive.fetchedAt).weather).length!==8)throw Error('Corte climático de referencia inválido.');
  const archive={window:{}};
  runInNewContext(catalog.get('salud-semanas.js').toString(),archive,{timeout:1000});
  const epi=[...defaultEpidemiology(health,archive.window.ALERTA_CHIRA_SEMANAS),...editorial.epidemiology].map(series=>
    revised(series.id,'Salud',diseases[series.disease]+' · '+series.year,series.source,
      notes(series.definition,'Según publicación o revisión editorial',
        (series.mode==='cumulative'?'Cortes acumulados. No sumar ni restar cortes para estimar casos nuevos. ':'Recortes semanales con cobertura variable. ')+
        'Recuentos de 1 a 4 suprimidos en Chira Open. No calcula prevalencia ni riesgo individual.',
        series.source.url.includes('datosabiertos.gob.pe')?odcb:attribution),
      [measure('cases','Casos notificados','casos',0,10000000)],series.rows.map(item=>{
        const entry=protectCount(item.count);
        return row(item.district,series.year+'-SE'+String(item.week).padStart(2,'0'),'Semana '+item.week,{cases:entry.value},
          {status:entry.status,...(item.source?{source:item.source}:{})});
      }),{periodLabel:series.mode==='cumulative'?'Semana epidemiológica · acumulado':'Semana epidemiológica · recuento semanal'}));
  const registry=source('SUSALUD · RENIPRESS',health.registry.source,health.registry.date);
  const flood=editorial.flood;
  const datasets=[
    ...epi,
    ...Object.entries(stationMetrics).map(([metric,field])=>{
      const records=editorial.stations.filter(item=>item.metric===metric);
      return revised('senamhi-'+(metric==='precipitation'?'lluvia':'temperatura'),'Clima',field.label+' · SENAMHI',
        records[0]?.source||source('SENAMHI · IDESEP','https://idesep.senamhi.gob.pe/portalidesep/'),
        notes('Observaciones publicadas de estaciones del norte.','Incorporación manual con cita al boletín',
          'Selección de registros publicados. Las estaciones pueden representar a sectores dentro del distrito. Este extracto no es una serie diaria continua.'),
        [measure('observation',field.label,field.unit,field.min,field.max)],records.map(item=>
          row(item.district,item.day,item.station,{observation:item.value},{source:item.source})),
        {access:records.length?'public':'pending'});
    }),
    revised('modelo-sentinel','Clima','Temperatura, humedad y lluvia · Sentinel',weatherSource,
      notes('Corte de estimaciones ambientales del modelo.','Automática, según el flujo existente de Sentinel',
        'Usa la marca del modelo y la de consulta. Las condiciones estimadas no son mediciones de estación ni predicciones sanitarias.',
        'Datos Open-Meteo CC BY 4.0. Consulta los términos del acceso no comercial.'),[
        measure('temperature','Temperatura','°C',-60,65),measure('humidity','Humedad relativa','%',0,100),
        measure('rain','Precipitación diaria estimada','mm',0,1500),measure('wet','Días recientes consecutivos con lluvia','días',0,3),
      ],[],{access:'live',consulted:new Date(climateArchive.fetchedAt).toISOString().slice(0,10)}),
    revised('poblacion-2017','Territorio','Población distrital · Censo 2017',floodSource,
      notes('Población censada por distrito. Cuadro 2, página impresa 17 del plan provincial.','Por censo y revisión documental',
        'Este denominador solo se aplica al año 2017. Carece de proyección anual en esta edición.'),
      [measure('population','Población censada','personas',0)],territories.districts.map(item=>
        row(item.code,'2017',item.capital,{population:item.population})),{consulted:territories.consulted}),
    ...(flood?[revised('exposicion-inundacion','Territorio','Exposición a inundaciones · plan 2025–2030',flood.source,
      notes('Población y viviendas expuestas en los escenarios publicados. '+flood.reference+'.','Según edición del plan provincial',
        'Exposición del escenario del plan. Las filas son niveles de susceptibilidad; requiere seleccionar un mismo nivel para un coroplético. No equivale a daños ocurridos.'),
      [measure('people','Personas expuestas','personas',0),measure('homes','Viviendas expuestas','viviendas',0)],
      flood.rows.map(item=>row(item.district,String(flood.year),floodLevels[item.level],{people:item.people,homes:item.homes})) )]:[]),
    revised('establecimientos-renipress','Salud','Establecimientos sanitarios · RENIPRESS',registry,
      notes('Selección de establecimientos públicos verificados en los ocho distritos.','Según publicación de SUSALUD y revisión editorial',
        'Selección del directorio de Chira Atlas. El corte del registro no confirma atención en tiempo real.',odcb),
      [text('ipress','Código IPRESS')],health.places.map(item=>row(item.district,null,item.name,{ipress:item.ipress})),{geo:'ipress'}),
    revised('infraestructura-publica','Territorio','Sedes municipales en el Atlas',source('Municipalidad Provincial de Sullana','https://www.gob.pe/institucion/munisullana/sedes'),
      notes('Sedes que figuran en la Guía del barrio.','Revisión manual', 'Cobertura parcial de la infraestructura de la provincia.'),
      [text('type','Tipo de servicio')],barrio.services.filter(item=>item.category==='orientacion'&&item.district)
        .map(item=>row(item.district,null,item.name,{type:'Sede municipal'},{source:source(...item.source)})),{consulted:barrio.reviewedOn}),
    revised('hidrografia-osm','Territorio','Ríos, canales y cuerpos de agua',waterSource,
      notes('Extracto recortado y simplificado del Atlas.','Según edición del extracto revisado',
        'Cartografía colaborativa independiente. Cobertura y fecha según extracto. Atribución obligatoria y compartir la base derivada con ODbL.', 'ODbL 1.0'),
      [text('type','Clase cartográfica')],json('assets/territorio/atlas-agua.json').records.map((item,i)=>
        row(item.districts.length===1?item.districts[0]:null,item.date,item.name+' · '+(i+1),{type:item.category})),{geo:'osm'}),
    revised('avisos-meteorologicos','Clima','Archivo de avisos meteorológicos · SENAMHI',source('SENAMHI · IDESEP','https://idesep.senamhi.gob.pe/portalidesep/wms.do'),
      notes('Archivo de productos de lluvia integrado en Chira Alerts y Chira Atlas.','Según nueva revisión editorial',
        'Información recopilada y trabajada por SENAMHI. El uso que se le da a esta información es de nuestra entera responsabilidad. Consulta la vigencia en la fuente.'),
      [text('type','Categoría')],json('assets/territorio/atlas-avisos.json').records.map((item,i)=>
        row(item.districts.length===1?item.districts[0]:null,item.date,item.name+' · '+(i+1),{type:'Aviso de lluvia'}))),
    revised('campanas-publicadas','Educación y gestión','Campañas preventivas y jornadas documentadas',source('Municipalidad y Subregión de Salud','https://www.gob.pe/institucion/munisullana/campa%C3%B1as'),
      notes('Anuncios y balances oficiales reutilizados de la Guía del barrio y el archivo de avisos.','Cuando la institución publica evidencia',
        'Incluye actividades históricas. Un aviso de campaña no confirma que todas las acciones se hayan realizado. El alcance provincial queda sin UBIGEO distrital.'),
      [text('type','Tipo de actividad')],[
        ...barrio.history.map(item=>row(item.district,item.date||String(item.year),item.name,{type:item.type},{source:source(...item.source,item.date||null)})),
        ...health.notices.filter(item=>item.type.endsWith('campaña')).map(item=>
          row(item.districts.length===1?item.districts[0]:null,item.date,item.title,{type:'Anuncio de campaña'},{source:source(item.agency,item.source,item.date)})),
      ]),
    revised('recursos-academy','Educación y gestión','Lecciones públicas de Chira Academy',academySource,
      notes('Inventario de recursos de investigación y prevención.','Cada revisión editorial de Academy',
        'Material educativo de Alerta Chira. El inventario solo indica disponibilidad de las lecciones públicas.','Catálogo de referencia · enlaces y metadatos'),
      [measure('lessons','Lecciones','lecciones',0),text('topic','Tema')],courses.map(course=>
        row(null,null,course.title,{lessons:course.lessons.length,topic:course.topic},{source:source(course.sources[0][0],course.sources[0][1])})),
      {access:'reference'}),
    revised('report-agregado','Educación y gestión','Incidencias ambientales moderadas',source('Chira Report','./reporte.html'),
      notes('Serie distrital mensual de incidencias que autorice publicar el piloto.','Pendiente de publicación autorizada',
        'Solo celdas no solapadas de al menos cinco registros. Carece de datos publicados en esta edición.'),
      [measure('count','Incidencias moderadas','incidencias',5)],[],{access:'pending'}),
    revised('connect-documentos','Educación y gestión','Referencias institucionales públicas',floodSource,
      notes('Documentos públicos del catálogo territorial, disponibles para consulta desde Transparencia.','Según revisión de publicaciones oficiales',
        'Los documentos privados de Chira Connect quedan fuera. Revisa la vigencia y condiciones de cada original.','Referencias y metadatos públicos'),
      [text('type','Clase')],editorial.documents.map(item=>row(item.district,String(item.year),item.title,{type:'Documento público'},{source:item.source})),
      {access:'reference'}),
  ];
  const prior=json('open-data/history.json');
  const catalogRows=[],files=new Map();
  for(const item of datasets){
    if(item.source.url.startsWith('./'))verifyDataset({...item,source:{...item.source,url:'https://alertachirasullana.pages.dev/'+item.source.url.slice(2)}});
    else verifyDataset(item);
    const {rows,...metadata}=item;
    const version=digest({rows,metadata});
    const old=prior[item.id]||[];
    const history=old.some(entry=>entry.version===version)?old:[...old,{version,reviewed}];
    const entry={...metadata,version,history,quality:quality(rows,item.variables),
      formats:item.access==='public'?['CSV','JSON','XLSX','PDF',...(item.geo?['GeoJSON']:[])]:[]};
    catalogRows.push(entry);
    if(item.access==='public'||item.access==='reference')files.set('open-data/'+item.id+'.json',{version,rows});
  }
  const documents=editorial.documents.map(item=>{
    const end=item.title.match(/2025–(\d{4})/)?.[1];
    const id='sigrid-'+item.source.url.split('/').at(-1);
    const summary='Edición de '+item.year+'. Consulta el documento y los anexos en SIGRID.';
    return {id,title:item.title,topic:'Prevención de desastres',district:item.district,source:item.source,
      version:digest(item),reviewed,validFrom:null,validUntil:end?end+'-12-31':null,fragments:[{id:id+'-resumen',text:summary}]};
  });
  for(const {id,title,topic,institution,published,url,coverage,historical,text} of publicReferences){
    documents.push({id,title,topic,coverage,district:null,source:source(institution,url,published),
      version:digest({title,text,url,published}),reviewed:'2026-12-04',validFrom:null,validUntil:null,
      historical:historical===true,fragments:[{id:id+'-resumen',text}]});
  }
  for(const item of health.notices){
    const id='aviso-'+item.id;
    documents.push({id,title:item.title,topic:'Vigilancia y prevención',district:item.districts.length===1?item.districts[0]:null,
      source:source(item.agency,item.source,item.date),version:digest(item),reviewed,validFrom:item.date,
      validUntil:item.type.startsWith('Archivo')?item.date:null,fragments:[{id:id+'-resumen',text:item.summary}]});
  }
  for(const course of courses){
    const id='academy-'+course.id;
    documents.push({id,title:course.title,topic:course.topic,district:null,source:source(...course.sources[0]),
      version:digest(course.lessons.map(item=>item.summary)),reviewed,validFrom:null,validUntil:null,
      fragments:course.lessons.map((item,i)=>({id:id+'-'+(i+1),text:item.summary}))});
  }
  files.set('open-data/catalog.json',{schema:1,reviewed,datasets:catalogRows});
  files.set('open-data/documents.json',{schema:1,documents,index:indexDocuments(documents)});
  files.set('open-data/ipress.geo.json',{type:'FeatureCollection',features:health.places.map(item=>({type:'Feature',
    geometry:{type:'Point',coordinates:[...item.coordinates].reverse()},properties:{district:item.district,ipress:item.ipress,name:item.name}})),
    attribution:registry,license:odcb});
  return files;
}
