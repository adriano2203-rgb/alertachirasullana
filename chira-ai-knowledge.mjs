import {assess,decision,districtFor} from './chira-ai-policy.mjs';
import {districtNames} from './inteligencia-modelo.mjs';
import {retrievePublic} from './open-rag.mjs';
import {normal,matches,selection,summarize} from './open-model.mjs';
import {localDay,normalizeEvent} from './alerts-modelo.mjs';

export const toolPaths={
  documents:'open-data/documents.json',catalog:'open-data/catalog.json',
  alerts:'alerts-publico.json',territory:'assets/territorio/sullana.json',
  facilities:'open-data/establecimientos-renipress.json', courses:'open-data/recursos-academy.json',
  'base-dengue-2023':'open-data/base-dengue-2023.json','base-dengue-2024':'open-data/base-dengue-2024.json',
  'base-dengue-2025':'open-data/base-dengue-2025.json','base-dengue-2026':'open-data/base-dengue-2026.json',
  'base-lepto-2026':'open-data/base-lepto-2026.json','poblacion-2017':'open-data/poblacion-2017.json',
  'senamhi-lluvia':'open-data/senamhi-lluvia.json','exposicion-inundacion':'open-data/exposicion-inundacion.json',
};

const nav=[
  {match:/\b(?:reportar|reporto|reporte|incidencia|agua estancada)\b/,name:'Reportar una incidencia',url:'./reporte.html',
    note:'En Chira Report puedes preparar un borrador. El envío comunitario depende de la activación del servicio y de la moderación.'},
  {match:/\b(?:offline|descargar|descargo|sin conexion)\b/,name:'Datos y descargas',url:'./offline-centro.html',
    note:'Descarga guías para consultarlas sin conexión. Cada paquete muestra su tamaño y fecha.'},
  {match:/\b(?:mapa|mapas|atlas|radar)\b/,name:'Chira Atlas',url:'./atlas.html',
    note:'Atlas reúne límites distritales, establecimientos y capas públicas. La base cartográfica externa requiere permiso.'},
  {match:/\b(?:sentinel|vigilancia ambiental)\b/,name:'Chira Sentinel',url:'./sentinel.html',
    note:'Sentinel describe condiciones ambientales experimentales. Las alertas oficiales se consultan por separado.'},
  {match:/\b(?:estado del servicio|servicios disponibles|disponibilidad|sincronizacion)\b/,name:'Estado de servicios',url:'./privacidad.html#estado',
    note:'El panel de estado muestra las fuentes públicas y las herramientas pendientes de piloto.'},
  {match:/\b(?:chira open|laboratorio|exportar|descargar datos)\b/,name:'Chira Open',url:'./open.html#explorar',
    note:'Chira Open reúne datos descargables, series, metadatos y un laboratorio de estadísticas descriptivas.'},
];
const openMeteo='https://open-meteo.com/en/docs';
const senamhi='https://www.senamhi.gob.pe/?p=avisos-meteorologicos';
const portal='Alerta Chira · Sullana';
const stop=new Set('que como cual cuales cuando donde para del las los una uno sobre con por quiero puedes puede me mi hoy then how what which where the and about want can tell son vivo hay puedo puede hacer seria saber que como para uma onde qual'.split(' '));
const tokens=query=>[...new Set(normal(query).match(/[a-z0-9]{3,}/g)||[])].filter(term=>!stop.has(term)).slice(0,12);
const enough=text=>typeof text==='string'&&text.trim().length>0;
const officialHost=/(^|\.)(?:gob\.pe|senamhi\.gob\.pe|who\.int|paho\.org)$/;
const sectionSource=(title,url,fragment)=>({id:'ruta-'+title,title,institution:portal,url,fragment,kind:'material educativo'});
const docKind=id=>id.startsWith('academy-')?'material educativo':id.startsWith('aviso-')?'archivo oficial':'documento oficial';

export function safeLink(value){
  if(typeof value!=='string')return null;
  if(/^\.[/]([a-z0-9-]+\.html|index\.html)(?:[?#][a-z0-9_=?&#/.,-]*)?$/i.test(value)||/^tel:(?:106|113)$/.test(value))return value;
  try{
    const url=new URL(value);
    return url.protocol==='https:'&&!url.username&&!url.password&&!url.port?url.href:null;
  }catch{return null;}
}

function source(input){
  const row={...input,url:safeLink(input.url)};
  if(!row.url||!enough(row.title)||!enough(row.institution)||!enough(row.fragment))return null;
  return row;
}

const followUp=/^(?:y\b|entonces\b|tambien\b|all[ií]\b|sobre eso\b|explica\b|un ejemplo\b|and\b|e\b)/i;
const longTopic=/\b(?:dengue|leptospi|pronostic|clima|weather|mapa|atlas|lluvia|rain|alerta|aviso|estadistic|centros? de salud|poblacion|reportar)\w*/;
function contextualQuery(question,history){
  if(!history.length||!followUp.test(normal(question).replace(/^[^a-z]+/,'')))return question;
  const current=normal(question);
  // A named subject in the new question wins over the previous topic.
  if(longTopic.test(current))return question;
  const earlier=history.at(-1);
  return earlier?question+' '+earlier:question;
}

const termsIn=text=>new Set(normal(text).match(/[a-z0-9]{3,}/g)||[]);
function relevant(term,words){
  if(words.has(term))return true;
  if(term.length<5)return false;
  return [...words].some(word=>word.length>=5&&Math.abs(word.length-term.length)<=1&&matches(term,word));
}

function documents(bundle,query,{district,day}){
  const terms=tokens(query);
  const scores=new Map();
  const byId=new Map(bundle.documents.map(doc=>[doc.id,doc]));
  for(const term of terms){
    for(const doc of retrievePublic(bundle,term,{district,at:day,includeObsolete:true,limit:20})){
      const title=termsIn(doc.title);
      const body=termsIn(doc.fragments.map(fragment=>fragment.text).join(' '));
      if(relevant(term,title))scores.set(doc.id,(scores.get(doc.id)||0)+5);
      else if(relevant(term,body))scores.set(doc.id,(scores.get(doc.id)||0)+2);
    }
  }
  return [...scores].map(([id,score])=>{
    const doc=byId.get(id);
    const candidates=doc.fragments.filter(({text})=>assess(text)!=='scope').map(({text})=>({
      text,score:terms.filter(term=>relevant(term,termsIn(text))).length,
    }));
    if(!candidates.length)return null;
    candidates.sort((a,b)=>b.score-a.score);
    const host=new URL(doc.source.url,'https://alertachirasullana.pages.dev').hostname;
    const historical=doc.historical===true||(doc.validUntil&&doc.validUntil<day)||doc.id.startsWith('aviso-');
    const priority=score+(officialHost.test(host)?2:0)-(historical?3:0);
    const max=candidates[0]?.score ? 2 : 1;
    return {priority,entry:source({id:doc.id,version:doc.version,title:doc.title,institution:doc.source.name??doc.source.publisher??portal,url:doc.source.url,
      published:doc.source.published??doc.source.date??null,reviewed:doc.reviewed,validUntil:doc.validUntil,district:doc.district,coverage:doc.coverage,
      kind:historical?'archivo histórico':docKind(doc.id),fragment:candidates.slice(0,max).map(item=>item.text).join(' ').slice(0,620)})};
  }).filter(Boolean).sort((a,b)=>b.priority-a.priority).filter(item=>item.priority>=2&&item.entry).slice(0,4).map(item=>item.entry);
}

const measured=(value,unit)=>Number.isFinite(value)?String(value)+' '+unit:'Sin dato';
const formatTime=value=>value?.replace('T',' · ')??'Sin dato';
const simple=(lead,links=[],evidence=[],widget=null)=>({mode:'documental',lead,links,evidence,widget});
const fallback=(kind,input)=>decision(kind,input.language);
const districtUrl=id=>'./chira-360.html?distrito='+id;

function weatherAnswer(data,id,now,hourly){
  const name=districtNames.get(id);
  const age=now-Date.parse(data.modelTime+':00-05:00');
  const evidence=[source({id:'open-meteo',title:'Estimación meteorológica · '+name,institution:'Open-Meteo',url:openMeteo,
    published:data.modelTime+'-05:00',district:id,kind:'modelo meteorológico',
    fragment:'Datos del modelo para el centro de referencia de '+name+'. El intervalo actual es una estimación de temperatura, humedad y precipitación. No equivale a una observación de estación.'})];
  if(!Number.isFinite(age)||age>3600000||age< -900000){
    return simple('El último intervalo del modelo para '+name+' está desactualizado. No permite saber qué ocurre ahora.',
      [['Consultar clima','./index.html#clima']],evidence);
  }
  const label='Modelo · '+formatTime(data.modelTime)+' (Perú)';
  const rows=hourly ? data.hours.filter(row=>row.time>data.modelTime).slice(0,6).map(row=>[
    formatTime(row.time),measured(row.temperature_2m,'°C'),measured(row.precipitation,'mm'),measured(row.precipitation_probability,'%'),
  ]):[
    ['Temperatura',measured(data.current.temperature_2m,'°C')],
    ['Sensación térmica',measured(data.current.apparent_temperature,'°C')],
    ['Humedad',measured(data.current.relative_humidity_2m,'%')],
    ['Precipitación estimada',measured(data.current.precipitation,'mm')+(data.current.interval?' / '+data.current.interval/60+' min':'')],
  ];
  const lead=hourly?(rows.length?'Pronóstico horario disponible para '+name+'.':'El modelo no entregó horas futuras válidas.'):
    'Estas son las condiciones estimadas para '+name+'. La lluvia observada requiere un dato de estación actualizado.';
  return simple(lead,[['Pronóstico completo','./index.html#clima']],evidence,rows.length?{
    kind:'weather',title:name,caption:label,headers:hourly?['Hora','Temperatura','Lluvia','Probabilidad']:null,rows,
  }:null);
}

async function datasetAnswer(read,id,district,year,compare){
  const [catalog,data]=await Promise.all([read('catalog'),read(id)]);
  const meta=catalog.datasets.find(item=>item.id===id&&item.access==='public'&&item.version===data.version);
  if(!meta)return null;
  const visible=selection(data,{district:compare.length>1?compare:district,from:year,to:year});
  const variable=meta.variables[0];
  const title=meta.title;
  const table=compare.length>1?compare.flatMap(code=>visible.filter(row=>row.district===code).slice(0,2)):visible.slice(0,6);
  const rows=table.map(row=>[districtNames.get(row.district)??'Ámbito publicado',row.period??row.label,
    row.status==='suprimido'?'Suprimido':row.values[variable.id]===null?'Sin dato':measured(row.values[variable.id],variable.unit??'').trim()]);
  const values=visible.map(row=>row.values[variable.id]);
  const stats=id==='poblacion-2017'&&!district&&compare.length<2 ? summarize(values) : null;
  const evidence=[source({id:meta.id,title,institution:meta.source.name,published:meta.source.published??null,
    reviewed:meta.reviewed,district,url:meta.source.url,kind:'conjunto público',fragment:meta.description+' '+meta.limits})];
  const lead=rows.length ? 'Encontré registros en '+title+'. '+(stats?'La mediana de distritos con valor publicado es '+stats.median+' personas. ':'') :
    'La fuente no contiene registros para esa combinación de distrito y periodo.';
  return simple(lead,[['Abrir Chira Open','./open.html#explorar']],evidence,{
    kind:'data',title,caption:meta.periodLabel??meta.limits,headers:['Distrito','Periodo','Valor publicado'],rows,
    chart:variable.type==='number'&&table.filter(row=>Number.isFinite(row.values[variable.id])).length>=2?
      {field:variable,rows:table.map(({district,period,values})=>({district,period,values})),limit:meta.limits}:null,
  });
}

export async function consult(input,{read,weather,now=Date.now()}){
  const history=(input.history??[]).filter(question=>!assess(question));
  const guard=assess(input.message);
  if(guard)return fallback(guard,input);
  const query=contextualQuery(input.message,history);
  const district=districtFor(input.message,input.district)??districtFor(query,null);
  const name=districtNames.get(district);
  const q=normal(query);
  if(/\b(?:quien (?:es|gobierna)|nombre del|presidente actual|actual presidente)\b/.test(q)&&
    /\bpresident[ea]\b/.test(q)){
    return {mode:'documental',kind:'web-topic',
      lead:'El catálogo de Alerta Chira no registra autoridades nacionales en tiempo real.',evidence:[],links:[],district};
  }
  const day=localDay(now);
  const comparison=/\b(?:compara|comparacion|comparar|compare)\b/.test(q) ? [...districtNames].filter(([,label])=>
    new RegExp('\\b'+normal(label)+'\\b').test(normal(input.message))).map(([code])=>code) : [];
  const year=q.match(/\b20\d\d\b/)?.[0]??'';
  let answer;
  try{
    if(/\b(?:radar (?:en|meteorologico)|radar)\b/.test(q)){
      answer=simple('Alerta Chira enlaza el visor de SENAMHI para Piura. La cobertura y el permiso de integración siguen por verificar.',
        [['Visor oficial de Piura','https://www.senamhi.gob.pe/main.php?dp=piura&p=satelites-RADAR']]);
    }else if(/\b(?:avisos?|alertas?|comunicados?)\b/.test(q)){
      const {events}=await read('alerts');
      const items=events.map(row=>normalizeEvent(row)).filter(item=>item?.official&&!item.archive&&
        item.start<=now&&item.expires>now&&(!district||!item.districts.length||item.districts.includes(district))&&
        (!/meteor|lluvia|weather/.test(q)||item.category==='weather')).slice(0,4);
      answer=simple(items.length?'Avisos oficiales con vigencia registrada en el catálogo.':
        'El catálogo disponible no contiene avisos oficiales vigentes para esta consulta. Consulta también el canal de la autoridad.',
        [['Consultar SENAMHI',senamhi],['Abrir Chira Alerts','./alerts.html']],items.map(item=>source({
          id:item.id,title:item.title,institution:item.publisher,url:item.source,kind:'aviso oficial',district,
          published:localDay(item.start),validUntil:new Date(item.expires).toISOString(),fragment:item.summary,
        })));
    }else if(/\b(?:pronostic\w*|clima|temperatura|lluev\w*|llov\w*|lluvia|rain\w*|weather|humedad|chuva|previsao)\b/.test(q)&&
      !/\b(?:inundac\w*|preven\w*|estacion\w*|observad\w*|lluvia intensa)\b/.test(q)){
      if(!district)answer=simple('Elige un distrito para consultar el modelo.');
      else if(!input.weather||!weather)answer=simple('El pronóstico actual requiere conexión y permiso para consultar Open-Meteo. Los cortes guardados tienen fecha propia.',
        [['Preferencias de clima','./privacidad.html#preferencias'],['Abrir clima','./index.html#clima']]);
      else answer=weatherAnswer(await weather(district),district,now,/\b(?:horas?|horario|pronostic\w*|llover\w*|forecast|proxim\w*)\b/.test(q));
    }else if(/\b(?:hospital\w*|centros? de salud|establecimient\w*|renipress|posta\w*|health facilit\w*)\b/.test(q)){
      const [data,catalog]=await Promise.all([read('facilities'),read('catalog')]);
      const meta=catalog.datasets.find(item=>item.id==='establecimientos-renipress'&&data.version===item.version);
      if(!meta)throw Error('Registro incompleto');
      const rows=selection(data,{district}).slice(0,8).map(row=>[row.label,districtNames.get(row.district),row.values.ipress]);
      answer=simple(rows.length?'Establecimientos incluidos en la edición publicada de RENIPRESS. Confirma canales y atención en el directorio.':'Sin fichas en esta edición.',
        [['Directorio sanitario','./salud.html#lugares']], [source({id:'renipress',title:meta.title,institution:meta.source.name,url:meta.source.url,
          published:meta.source.published??null,reviewed:meta.reviewed,district,kind:'registro oficial',fragment:meta.limits})],
        {kind:'facilities',title:name??'Provincia de Sullana',headers:['Establecimiento','Distrito','IPRESS'],rows});
    }else if(/\b(?:casos|estadistic\w*|poblacion|censo|serie\w*|epidemiolog\w*|dataset|registro de lluvia|lluvia observada|medicion\w*|exposicion a inundaciones)\b/.test(q)){
      const id=/exposicion a inundaciones/.test(q)?'exposicion-inundacion':/poblacion|censo/.test(q)?'poblacion-2017':/observad|registro de lluvia|estacion|medicion/.test(q)?'senamhi-lluvia':
        /leptospirosis/.test(q)?'base-lepto-2026':/dengue/.test(q)?'base-dengue-'+(year||'2026'):null;
      if(id&&Object.hasOwn(toolPaths,id))answer=await datasetAnswer(read,id,district,year,comparison);
      else answer=simple('Indica un dato publicado, como casos de dengue por año, población censada o lluvia observada.',
        [['Consultar los conjuntos de Chira Open','./open.html#explorar']]);
    }else{
      const destination=nav.find(item=>item.match.test(q));
      const lesson=/\b(?:academ\w*|curso\w*|lecci\w*|repaso|aprender|actividad\w*|estudi\w*)\b/.test(q);
      const prevention=/\b(?:dengue|leptospirosis|criader\w*|zancud\w*|prevenc\w*|residuo\w*|higiene|inundac\w*)\b/.test(q);
      if(destination&&!lesson){
        const link=[destination.name,destination.url];
        answer=simple(destination.note,[link],[sectionSource(...link,destination.note)]);
      }else if(district&&/\b(?:distrito|territorio|perfil|capital|district)\b/.test(q)&&!prevention){
        const {districts}=await read('territory');
        const row=districts.find(item=>item.code===district);
        if(!row)throw Error('Distrito no disponible');
        const text='El perfil de '+name+' reúne datos del distrito. Capital registrada en la ficha territorial: '+row.capital+'.';
        const link=['Abrir perfil distrital',districtUrl(district)];
        answer=simple(text,[link,['Ver en Atlas','./atlas.html?distrito='+district]],
          [sectionSource(...link,text)]);
      }else{
        const hits=documents(await read('documents'),query,{district,day});
        const course=hits.find(row=>row.id.startsWith('academy-'));
        const links=course?[[course.title,'./academy.html#curso/'+course.id.slice(8)]]:lesson?[['Explorar Chira Academy','./academy.html']]:[];
        if(hits.length)answer=simple('Encontré '+hits.length+' referencias sobre tu pregunta. Los extractos conservan su fuente y fecha.',
          links,hits);
        else if(lesson)answer=simple('Elige una lección pública o pregunta por un tema de prevención.',links);
      }
    }
  }catch{
    return {...simple('La fuente necesaria no está disponible. Puedes volver a consultar o abrir los recursos públicos.',
      [['Estado de los servicios','./privacidad.html#estado']]),unavailable:true};
  }
  const response=answer??fallback('missing',input);
  return {...response,evidence:response.evidence.filter(Boolean),district:district??null};
}
