// Only fixed, published resources. Private accounts, drafts and institutions are outside this interface.
import {snapshotData} from './sentinel-modelo.mjs';
import {validateTerritory} from './chira-360-modelo.mjs';
import {retrievePublic} from './open-rag.mjs';

const resources={clima:'sentinel-snapshot',territorio:'assets/territorio/sullana.json',
  educacion:'open-data/recursos-academy.json',catalogo:'api/open/v1/catalog',documentos:'open-data/documents.json'};
export async function publicResource(kind,{signal=AbortSignal.timeout(7000),query='',district}={}){
  if(!Object.hasOwn(resources,kind))throw Error('Recurso fuera del catálogo público');
  const response=await fetch('./'+resources[kind],{credentials:'omit',signal,cache:'no-cache'});
  if(!response.ok)throw Error('Fuente no disponible');
  const data=await response.json();
  switch(kind){
    case 'clima':return {...snapshotData(data),cached:response.headers.get('X-Chira-Offline')==='1'};
    case 'territorio':return validateTerritory(data);
    case 'documentos':
      if(!Array.isArray(data.documents)||!data.index)throw Error('Índice no disponible');
      return retrievePublic(data,query,{district});
    case 'catalogo':
      if(!Array.isArray(data.datasets)||!data.datasets.every(row=>row.access==='public'))throw Error('Catálogo no disponible');
      return data;
    case 'educacion':
      if(!Array.isArray(data.rows))throw Error('Cursos no disponibles');
      return data;
  }
}
