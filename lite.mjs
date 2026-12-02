import {packageAction,cancelDownload} from './lite-client.mjs';

const get=id=>document.getElementById(id);
const filter=get('lite-filter');
const list=get('lite-packs');
const status=get('lite-status');
const connection=get('lite-connection');
const form=get('lite-mode-form');
const sizes=new Intl.NumberFormat('es-PE',{maximumFractionDigits:1});
const dates=new Intl.DateTimeFormat('es-PE',{dateStyle:'medium',timeZone:'America/Lima'});
let saved={packages:[],bytes:0},selectedDistrict='',operation,loaded=false;

function el(tag,text,props={}){
  const element=Object.assign(document.createElement(tag),props);
  if(text!==undefined)element.textContent=text;
  return element;
}
function bytes(number){
  return number>=1048576?sizes.format(number/1048576)+' MB':sizes.format(number/1024)+' KB';
}
function day(value){
  return dates.format(new Date(typeof value==='string'?value+'T12:00:00Z':value));
}
function control(text,handler){
  const button=el('button',text,{type:'button'});
  button.addEventListener('click',handler);
  return button;
}
function renderNetwork(){
  const mode=window.AlertaChiraMode.value;
  form.elements.mode.value=mode;
  connection.textContent=!navigator.onLine?'Sin conexión':mode==='offline'?'Modo sin conexión':
    mode==='lite'?'Con conexión · Lite':'Con conexión · Estándar';
}

async function refresh(){
  try{
    saved=await packageAction('lite-list');
    loaded=true;
    if(!operation)status.textContent='';
    render();
  }catch(error){status.textContent=error.message;}
}
function render(){
  get('lite-usage').textContent=bytes(saved.bytes)+' guardados en paquetes.';
  const rows=saved.packages.filter(item=>!filter.value||item.group===filter.value);
  const districts=rows.filter(item=>item.id.startsWith('perfil-'));
  if(districts.length&&!districts.some(item=>item.id===selectedDistrict))selectedDistrict=districts[0].id;
  const active=document.activeElement;
  const focusId=active?.closest('.lite-pack')?.dataset.id;
  const focusAction=active?.dataset.action;
  const nodes=[];
  for(const item of rows){
    if(item.id.startsWith('perfil-')&&item.id!==selectedDistrict)continue;
    const row=el('li',undefined,{className:'lite-pack'});
    row.dataset.id=item.id;
    if(item.id===selectedDistrict&&districts.length){
      const picker=el('select',undefined,{id:'lite-district'});
      for(const option of districts)picker.append(new Option(option.title.replace(/^Perfil de /,'')+(option.savedAt?' · guardado':''),option.id));
      picker.value=selectedDistrict;
      picker.addEventListener('change',()=>{selectedDistrict=picker.value;render();get('lite-district').focus();});
      const label=el('label','Perfil por distrito',{className:'lite-profile-label',htmlFor:'lite-district'});
      label.append(picker);
      row.append(label);
    }
    const info=el('div');
    const label=operation?.id===item.id?operation.label:item.update?'Actualización disponible':
      item.savedAt?'Disponible sin conexión':'Sin guardar';
    info.append(el('h3',item.title),el('p',bytes(item.bytes)+' aprox. · Edición '+day(item.edition)),
      el('p',label+(item.savedAt?' · guardado '+day(item.savedAt):'')));
    if(item.update)info.append(el('p','Edición guardada '+day(item.savedEdition)));
    const actions=el('div',undefined,{className:'lite-pack-actions'});
    if(item.savedAt)actions.append(el('a','Abrir',{href:'./'+item.href}));
    if(operation?.id===item.id&&operation.type==='lite-load'){
      const cancel=control('Cancelar descarga',()=>void cancelDownload(item.id));
      cancel.dataset.action='cancel';actions.append(cancel);
    }else{
      if(!item.savedAt||item.update){
        const load=control(item.update?'Actualizar':'Guardar',()=>void mutate('lite-load',item));
        load.disabled=Boolean(operation)||window.AlertaChiraMode.local;
        load.dataset.action='load';actions.append(load);
      }
      if(item.savedAt){
        const remove=control('Quitar descarga',()=>void mutate('lite-remove',item));
        remove.disabled=Boolean(operation);remove.dataset.action='remove';actions.append(remove);
      }
    }
    row.append(info,actions);
    if(operation?.id===item.id&&operation.type==='lite-load'){
      const bar=el('progress');
      bar.setAttribute('aria-label','Descarga de '+item.title);
      if(operation.total){bar.max=operation.total;bar.value=operation.progress;}
      row.append(bar);
    }
    nodes.push(row);
  }
  list.replaceChildren(...nodes);
  if(focusId&&focusAction)list.querySelector('[data-id="'+focusId+'"] [data-action="'+focusAction+'"]')?.focus();
}
async function mutate(type,item){
  if(operation||type==='lite-load'&&window.AlertaChiraMode.local)return;
  operation={id:item.id,type,label:type==='lite-load'?'Guardando…':'Quitando descarga…'};
  status.textContent='';
  render();
  try{
    saved=await packageAction(type,{id:item.id},({progress,total})=>{
      Object.assign(operation,{progress,total});
      const bar=list.querySelector('[data-id="'+item.id+'"] progress');
      if(bar){bar.max=total;bar.value=progress;}
    });
    status.textContent=type==='lite-load'?'Descarga lista para consultar.':'Descarga retirada.';
  }catch(error){status.textContent=error.message;}
  finally{
    operation=null;
    render();
    list.querySelector('[data-id="'+item.id+'"] :is(a,button:not(:disabled))')?.focus({preventScroll:true});
    void estimate();
  }
}
async function estimate(){
  try{
    const value=await navigator.storage?.estimate();
    if(Number.isFinite(value?.usage))get('lite-browser-usage').textContent='Total aproximado del sitio en el navegador: '+bytes(value.usage)+'.';
  }catch{/* El detalle del navegador es opcional. */}
}
form.addEventListener('submit',async event=>{
  event.preventDefault();
  const choice=new FormData(form).get('mode');
  const result=get('lite-mode-result');
  const previous=window.AlertaChiraMode.value;
  const button=form.querySelector('button');
  button.disabled=true;
  try{
    if(choice==='offline'&&!loaded)throw Error('Prepara el centro con conexión antes de activar este modo.');
    if((choice==='offline'||previous==='offline')&&navigator.serviceWorker)await packageAction('lite-mode',{mode:choice});
    if(!window.AlertaChiraMode.set(choice)){
      if(choice==='offline'||previous==='offline')await packageAction('lite-mode',{mode:previous});
      throw Error('El navegador no pudo guardar esta preferencia.');
    }
    result.textContent='Modo guardado en este navegador.';
  }catch(error){result.textContent=error.message;renderNetwork();}
  finally{button.disabled=false;}
});
filter.addEventListener('change',render);
addEventListener('storage',renderNetwork);
addEventListener('chira-mode-change',()=>{renderNetwork();render();});
for(const event of ['online','offline'])addEventListener(event,()=>{renderNetwork();render();});
navigator.serviceWorker?.addEventListener('message',event=>{
  if(event.data?.type==='chira-lite-changed'&&!operation)void refresh();
});
renderNetwork();
void refresh();
void estimate();
