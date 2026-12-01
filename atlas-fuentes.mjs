import {territoryData,mapSource} from './cartografia.mjs';
import {readEditorial} from './inteligencia-fuentes.mjs';
import {diseases,districtNames,measurements,defaultEpidemiology,floodLevels} from './inteligencia-modelo.mjs';
import {districtSeries,latestCut} from './chira-360-modelo.mjs';
import {coordinate,extractModerated,inDate,moderatedGroups,validateSnapshot} from './atlas-modelo.mjs';

const plan={name:'Municipalidad Provincial de Sullana · Plan 2025–2030 en SIGRID',
  url:'https://sigrid4.cenepred.gob.pe/sigridv4/documento/21359'};
const osm={name:'© OpenStreetMap y sus colaboradores · ODbL',url:'https://www.openstreetmap.org/copyright'};
const weather={name:'SENAMHI · IDESEP',url:'https://www.senamhi.gob.pe/?p=avisos-meteorologicos'};
export const weatherCredit='Información recopilada y trabajada por el Servicio Nacional de Meteorología e Hidrología del Perú. El uso que se le da a esta información es de nuestra entera responsabilidad';

const defaultSurveillance={
  name:'Chira Intelligence · Vigilancia y fuentes oficiales',url:'./inteligencia.html#vigilancia',
};
export const sources={
  limites:mapSource,salud:{name:'SUSALUD · RENIPRESS',url:window.ALERTA_CHIRA_SALUD.registry.source},
  incidencias:{name:'Alerta Chira · Información pública moderada',url:'./reporte.html'},
  inundacion:plan,agua:osm,infraestructura:{name:'Guía del barrio · Servicios públicos',url:'./barrio.html#servicios'},
  epidemiologia:defaultSurveillance,avisos:weather,
};
const snapshotTypes={
  agua:['rio','canal','quebrada','dren','cuerpo'],inundacion:['pluvial','fluvial'],avisos:['lluvias'],
};
const offset=(latLon)=>[latLon[1],latLon[0]];
const point=(latLon)=>Array.isArray(latLon)&&latLon.length===2&&coordinate(offset(latLon))?latLon:null;
const profile=code=>'./chira-360.html?distrito='+code;
const geometry=district=>({type:'Polygon',coordinates:district.rings});
const health=window.ALERTA_CHIRA_SALUD;
const barrio=window.ALERTA_CHIRA_BARRIO;

function identify(layer,records){
  return records.map((item,index)=>({...item,layer,id:layer+'-'+(item.key||index),source:item.source||sources[layer]}));
}
async function readSnapshot(layer){
  const response=await fetch('./assets/territorio/atlas-'+layer+'.json',{signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw new Error('Cartografía no disponible.');
  return validateSnapshot(await response.json(),snapshotTypes[layer]).map(item=>{
    if(item.geometry.type==='Point')return {...item,point:offset(item.geometry.coordinates),geometry:null};
    return item;
  });
}

export function createSources(){
  const result=new Map();
  const editorial=()=>load('editorial',readEditorial);
  function load(key,loader){
    if(!result.has(key))result.set(key,Promise.resolve().then(loader).catch(error=>{
      result.delete(key);
      throw error;
    }));
    return result.get(key);
  }

  async function catalogLayers(layer){
    switch(layer){
      case 'limites': {
        const data=await territoryData();
        return data.districts.map(item=>({name:districtNames.get(item.code),districts:[item.code],category:'distrito',
          date:data.consulted,geometry:geometry(item),link:profile(item.code),linkLabel:'Abrir perfil en Chira 360',
          description:'Capital distrital '+item.capital+'. Límite administrativo de referencia.'}));
      }
      case 'salud':
        return health.places.filter(item=>point(item.coordinates)).map(item=>({
          name:item.name,districts:[item.district],category:item.name.startsWith('Hospital')?'hospital':'centro',
          date:health.registry.date,point:item.coordinates,
          description:'IPRESS '+item.ipress+' · '+item.address+'. Horario publicado: '+item.hours+'.',
          link:'./salud.html?distrito='+item.district+'#lugares',linkLabel:'Ver directorio y contacto',
        }));
      case 'infraestructura':
        return barrio.services.filter(item=>item.category==='orientacion'&&item.district&&point(item.coordinates))
          .map(item=>({name:item.name,districts:[item.district],category:'municipalidad',date:barrio.reviewedOn,
            point:item.coordinates,description:item.address+'. '+item.note,
            source:{name:item.source[0],url:item.source[1]},link:item.coordinatesSource,linkLabel:'Fuente de ubicación'}));
      case 'inundacion': {
        const points=await readSnapshot(layer);
        try {
          const [data,{flood}]=await Promise.all([territoryData(),editorial()]);
          if(!flood)return points;
          return [...data.districts.flatMap(item=>{
            const rows=flood.rows.filter(row=>row.district===item.code);
            if(!rows.length)return [];
            return [{
              name:'Exposición del escenario · '+districtNames.get(item.code),districts:[item.code],category:'exposicion',
              date:flood.source.published,geometry:geometry(item),
              description:'Resumen del escenario municipal de '+flood.year+'. La forma corresponde al límite del distrito.',
              lines:rows.map(row=>floodLevels[row.level]+' · '+row.people.toLocaleString('es-PE')+' personas · '+row.homes.toLocaleString('es-PE')+' viviendas'),
              source:flood.source,link:'./inteligencia.html?distrito='+item.code+'#entorno',linkLabel:'Consultar metodología y cuadro',
            }];
          }),...points];
        } catch {return points;}
      }
      case 'agua':
        return readSnapshot(layer);
      case 'avisos':
        return (await readSnapshot(layer)).map(item=>({...item,
          description:'Fecha del producto de 24 horas. Consulta SENAMHI para confirmar vigencia. '+item.description,
          lines:[item.recommendation,weatherCredit]}));
      default:
        throw new Error('Capa no disponible.');
    }
  }

  return {
    map:()=>load('territory',territoryData),
    records:layer=>load(layer,async()=>identify(layer,await catalogLayers(layer))),
    async epi(){
      return load('epidemiologia',async()=>{
        const [data,catalogue]=await Promise.all([territoryData(),editorial().catch(()=>null)]);
        return {data,series:[...defaultEpidemiology(health,window.ALERTA_CHIRA_SEMANAS),...(catalogue?.epidemiology||[])]};
      });
    },
    async community(){
      if(window.AlertaChiraCloud?.configured!==true)return null;
      if(!navigator.onLine)throw new Error('Sin conexión.');
      return load('incidencias',async()=>{
        let timeout;
        try {
          return extractModerated(await Promise.race([window.AlertaChiraCloud.publicReports(),new Promise((_,reject)=>{
            timeout=setTimeout(()=>reject(new Error('Tiempo de consulta agotado.')),8000);
          })]));
        } finally {clearTimeout(timeout);}
      });
    },
  };
}

export function epiRecords(raw,state){
  const {data,series}=raw;
  return identify('epidemiologia',data.districts.flatMap(item=>{
    const matching=districtSeries(series,item.code).map(series=>({...series,
      rows:series.rows.filter(row=>inDate((row.source||series.source).published,state)),
    }));
    return Object.entries(diseases).flatMap(([key,label])=>{
      const cut=latestCut(matching,key,key==='dengue'?'weekly':'cumulative');
      if(!cut||cut.row.count===null)return [];
      const {row,series}=cut;
      const source=row.source||series.source;
      return [{
        name:label+' · '+districtNames.get(item.code),key:item.code+'-'+key,districts:[item.code],category:key,geometry:geometry(item),
        date:source.published,source,count:row.count,
        description:row.count.toLocaleString('es-PE')+' notificaciones · SE '+row.week+' de '+series.year+' · '+measurements[series.mode],
        link:'./inteligencia.html?distrito='+item.code+'#vigilancia',linkLabel:'Abrir serie en Chira Intelligence',
      }];
    });
  }));
}

export function communityRecords(raw,data,state){
  const counts=moderatedGroups(raw,state);
  return identify('incidencias',data.districts.filter(item=>counts.has(item.code)).map(item=>{
    const count=counts.get(item.code);
    return {name:'Observaciones moderadas · '+districtNames.get(item.code),key:item.code,districts:[item.code],category:'moderados',
      geometry:geometry(item),date:null,intervalAggregated:true,
      description:(count<5?'Menos de 5':count.toLocaleString('es-PE'))+' observaciones en la consulta. Se muestran agregadas por distrito.'};
  }));
}
