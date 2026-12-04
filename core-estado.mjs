import {publicResource} from './core-publico.mjs';
const check=document.querySelector('#core-check');
const list=document.querySelector('#core-services');
const date=value=>new Date(value).toLocaleString('es-PE',{timeZone:'America/Lima'});
check.addEventListener('click',async()=>{
  check.disabled=true;
  list.textContent='Comprobando las fuentes públicas…';
  const config=window.ALERTA_CHIRA_SUPABASE||{};
  const [weather,map,catalog,docs,ai]=await Promise.allSettled([
    publicResource('clima'),publicResource('territorio'),publicResource('catalogo'),publicResource('documentos',{query:'dengue'}),
    fetch('./api/ai/status',{cache:'no-store',signal:AbortSignal.timeout(4500)}).then(async response=>response.ok?response.json():null)
  ]);
  const snap=weather.value;
  const stamp=snap?.fetchedAt;
  const oldest=snap&&Math.min(...Object.values(snap.weather).map(entry=>Date.parse(entry.data.modelTime+':00-05:00')));
  const cutoff=Date.now()-6*3600000;
  const state=enabled=>enabled===true?'Configurado · requiere sesión y verificación individual':enabled===false?'Pendiente de piloto':'Sin configurar';
  const rows=[
    ['Actualización meteorológica',oldest?'Modelo más antiguo de los distritos disponibles · '+date(oldest)+(oldest<cutoff?' · desactualizado':' · reciente'):'Degradada · sin corte verificable'],
    ['Chira Sentinel',stamp?(snap.cached||stamp<cutoff||Object.keys(snap.weather).length!==8?'Degradado':'Operativo')+(snap.cached?' · copia guardada del ':' · corte del ')+date(stamp)+' · '+Object.keys(snap.weather).length+'/8 distritos':'Degradado · consulta el archivo fechado en Chira Open'],
    ['Cartografía',map.value?'Límites disponibles · consulta de la fuente '+map.value.consulted:'Degradada · límites indisponibles'],
    ['Chira Open',catalog.value?'API operativa · revisión '+catalog.value.reviewed:'Degradado · API sin verificar'],
    ['Fuentes documentales',docs.value?.length?'Índice disponible · '+docs.value.length+' resultados para «dengue»':'Degradado · búsqueda sin resultados verificables'],
    ['Chira AI',ai.value?.generative?(ai.value.invite?'Piloto con autorización':'Generación habilitada'):'Consulta documental'],
    ['Sincronización del plan',state(config.personalAccountEnabled)],
    ['Incidencias comunitarias',state(config.chiraReportPilotEnabled)],
    ['Coordinación institucional',state(config.chiraConnectEnabled)],
    ['Portal de colegios',state(config.schoolPortalEnabled)]
  ];
  list.replaceChildren();
  for(const [label,value] of rows){
    const dt=document.createElement('dt'),dd=document.createElement('dd');
    dt.textContent=label;dd.textContent=value;list.append(dt,dd);
  }
  document.querySelector('#core-checked').textContent=(navigator.onLine?'Comprobación':'Consulta sin conexión')+' · '+date(Date.now())+' (Perú).';
  check.disabled=false;
});
document.querySelector('#core-feedback').addEventListener('submit',event=>{
  event.preventDefault();
  const fields=new FormData(event.currentTarget);
  const file=new Blob([String(fields.get('area'))+'\n'+String(fields.get('message')).trim()+'\n'],{type:'text/plain;charset=utf-8'});
  const link=document.createElement('a');
  link.href=URL.createObjectURL(file);link.download='observacion-alerta-chira.txt';link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
});
