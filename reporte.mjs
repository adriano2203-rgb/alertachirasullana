import {mountDrafts} from './report-drafts.mjs';
import {districts,categories,statuses,configured,api,captcha,byId,element,options,messageFor,displayDate} from './reporte-api.mjs';

const form=byId('report-submit');
const kind=byId('report-category');
const district=byId('report-district');
const picker=byId('report-photo');
const submit=byId('report-submit-button');
const locationButton=byId('report-location');
const removeLocation=byId('report-location-remove');
const preview=byId('report-preview');
const photoStatus=byId('report-photo-status');
const positionStatus=byId('report-location-status');
let grid=null, camera=null, receipt='', lastPayload='', nonce='', photoRevision=0, geoRevision=0, geoBusy=false, photoBusy=false;

options(district,districts);
options(kind,[['','Selecciona un tipo'],...Object.entries(categories)]);
try {
  const selected=JSON.parse(localStorage.getItem('alerta-chira-v2:district'));
  const entry=[...districts].find(([,name])=>name===selected);
  if(entry)district.value=entry[0];
} catch { /* The form works without browser storage. */ }

function setControls(){
  submit.disabled=photoBusy||geoBusy||form.getAttribute('aria-busy')==='true';
  locationButton.disabled=geoBusy;
}
function setGrid(status){
  positionStatus.textContent=status;
  removeLocation.hidden=!grid;
  setControls();
}
locationButton.addEventListener('click',()=>{
  if(!navigator.geolocation){setGrid('El dispositivo no ofrece ubicación. Puedes enviar solo el distrito.');return;}
  const revision=++geoRevision;
  geoBusy=true;
  setGrid('Solicitando ubicación…');
  navigator.geolocation.getCurrentPosition(({coords})=>{
    if(revision!==geoRevision)return;
    geoBusy=false;
    const y=Math.round(coords.latitude/.02), x=Math.round(coords.longitude/.02);
    grid=y>=-275&&y<=-210&&x>=-4070&&x<=-4005?[y,x]:null;
    setGrid(grid?'Se incluirá una ubicación aproximada del área.':'Ubicación fuera del área de referencia. Puedes enviar solo el distrito.');
  },()=>{
    if(revision!==geoRevision)return;
    geoBusy=false;
    setGrid('No se obtuvo la ubicación. Puedes enviar solo el distrito.');
  },{enableHighAccuracy:false,timeout:10000,maximumAge:60000});
});
removeLocation.addEventListener('click',()=>{grid=null;setGrid('Ubicación retirada.');locationButton.focus();});

function clearImage(){
  preview.removeAttribute('src');
  preview.hidden=true;
  camera=null;
}

async function imagePreview(file){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12*1024*1024)throw Error('format');
  const pixels=await createImageBitmap(file);
  try {
    const scale=Math.min(1,960/Math.max(pixels.width,pixels.height));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(pixels.width*scale));
    canvas.height=Math.max(1,Math.round(pixels.height*scale));
    const context=canvas.getContext('2d',{alpha:false});
    context.fillStyle='#fff';
    context.fillRect(0,0,canvas.width,canvas.height);
    context.drawImage(pixels,0,0,canvas.width,canvas.height);
    const image=canvas.toDataURL('image/jpeg',.72);
    if(!image.startsWith('data:image/jpeg;base64,')||image.length>546100)throw Error('size');
    return image;
  } finally {pixels.close();}
}

picker.addEventListener('change',async ()=>{
  const current=++photoRevision;
  clearImage();
  const file=picker.files[0];
  photoBusy=Boolean(file);
  setControls();
  photoStatus.textContent=file?'Preparando la fotografía…':'';
  if(!file)return;
  try {
    const image=await imagePreview(file);
    if(current!==photoRevision)return;
    camera=image.split(',')[1];
    preview.src=image;
    preview.hidden=false;
    photoStatus.textContent='Fotografía preparada.';
  } catch {
    if(current!==photoRevision)return;
    picker.value='';
    photoStatus.textContent='Elige un JPEG, PNG o WebP de hasta 12 MB, o envía la incidencia sin foto.';
  } finally {
    if(current===photoRevision){photoBusy=false;setControls();}
  }
});

const randomId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),byte=>byte.toString(16).padStart(2,'0')).join('');
const formatCode=code=>code.match(/.{1,8}/g).join('-');

function showReceipt(code){
  receipt=formatCode(code);
  byId('report-code').textContent=receipt;
  byId('report-track-code').value=receipt;
  byId('report-receipt').hidden=false;
  byId('receipt-title').focus();
}
const canConnect=()=>navigator.onLine&&!window.AlertaChiraMode?.local;
let intake=false,generation=0;
const updateDrafts=mountDrafts(()=>intake&&canConnect(),showReceipt);

form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(submit.disabled||!canConnect())return;
  const status=byId('report-submit-status');
  const payload={district:Number(district.value),category:kind.value,description:byId('report-description').value.trim(),
    grid,photo:camera};
  if(payload.description.length<20){status.textContent='Describe la incidencia con al menos 20 caracteres.';return;}
  const key=JSON.stringify(payload);
  if(key!==lastPayload){lastPayload=key;nonce=randomId();}
  form.setAttribute('aria-busy','true');
  setControls();
  status.textContent='Completa la verificación para enviar la incidencia.';
  try {
    const token=await captcha(byId('report-submit-captcha'),'chira_report_submit');
    status.textContent='Enviando la incidencia…';
    const result=await api({action:'submit',nonce,...payload,captcha:token});
    if(!/^[a-f0-9]{32}$/.test(result?.code))throw Error('response');
    showReceipt(result.code);
    status.textContent='';
    lastPayload='';
    nonce='';
    form.reset();
    district.value=payload.district;
    grid=null;
    setGrid('');
    photoRevision++;
    clearImage();
    photoStatus.textContent='';
  } catch(error){status.textContent=messageFor(error);}
  finally{form.setAttribute('aria-busy','false');setControls();}
});

byId('report-copy').addEventListener('click',async ()=>{
  try{await navigator.clipboard.writeText(receipt);byId('report-copy-status').textContent='Código copiado.';}
  catch{byId('report-copy-status').textContent='Selecciona el código para copiarlo manualmente.';}
});
byId('report-to-track').addEventListener('click',()=>byId('report-track-code').focus());

function drawTimeline(data){
  const output=byId('report-timeline');
  const heading=element('h3',statuses[data.status]||'Estado no disponible',{tabIndex:-1});
  const context=element('p',(districts.get(data.district)||'Distrito')+' · '+(categories[data.category]||'Incidencia'));
  const history=element('ol',undefined,{className:'report-list'});
  for(const item of data.history??[]){
    const row=element('li');
    row.append(element('strong',statuses[item.status]||'Actualización'),' · '+displayDate(item.at));
    history.append(row);
  }
  output.replaceChildren(heading,context,history);
  heading.focus();
}

byId('report-track').addEventListener('submit',async event=>{
  event.preventDefault();
  const button=byId('report-track-button');
  if(button.disabled||!canConnect())return;
  const status=byId('report-track-status');
  const code=byId('report-track-code').value.trim().replaceAll('-','');
  byId('report-timeline').replaceChildren();
  if(!/^[a-f0-9]{32}$/i.test(code)){status.textContent='Ingresa el código privado completo.';return;}
  button.disabled=true;
  status.textContent='Completa la verificación para consultar el estado.';
  try {
    const token=await captcha(byId('report-track-captcha'),'chira_report_track');
    status.textContent='Consultando la incidencia…';
    drawTimeline(await api({action:'track',code,captcha:token}));
    status.textContent='';
  }catch(error){status.textContent=messageFor(error);}
  finally{button.disabled=false;}
});

function showStats(months){
  const output=byId('report-statistics-data');
  if(!months?.length){byId('report-statistics-status').textContent='Todavía no hay meses publicados.';return;}
  const select=element('select',undefined,{id:'report-month'});
  options(select,months.map(month=>[month.month,month.month.slice(0,7)]));
  const label=element('label','Mes publicado',{htmlFor:select.id});
  label.append(select);
  const entries=element('div');
  const draw=()=>{
    const cells=months.find(month=>month.month===select.value)?.cells??[];
    if(!cells.length){entries.replaceChildren(element('p','Este mes no tiene grupos con cinco o más incidencias.'));return;}
    const table=element('table',undefined,{className:'report-table'});
    table.createCaption().textContent='Incidencias validadas de '+select.value.slice(0,7);
    const header=table.createTHead().insertRow();
    for(const title of ['Distrito','Tipo','Total'])header.append(element('th',title,{scope:'col'}));
    const body=table.createTBody();
    for(const cell of cells){
      const row=body.insertRow();
      for(const value of [districts.get(cell.district),categories[cell.category],cell.count])row.insertCell().textContent=value??'—';
    }
    entries.replaceChildren(table);
  };
  select.addEventListener('change',draw);
  output.replaceChildren(label,entries);
  draw();
}

async function start(){
  const epoch=++generation;
  intake=false;
  if(!configured||!canConnect()){
    byId('report-active').hidden=true;
    byId('report-local').hidden=false;
    byId('report-availability').hidden=false;
    if(!canConnect())byId('report-availability').textContent='Sin conexión para el servicio. Los borradores siguen disponibles.';
    if(configured)void updateDrafts();
    return;
  }
  const availability=byId('report-availability');
  try {
    const modes=await api({action:'status'});
    if(epoch!==generation||!canConnect())return;
    if(!modes.intake)return;
    intake=true;
    void updateDrafts();
    availability.hidden=true;
    byId('report-local').hidden=true;
    byId('report-active').hidden=false;
    if(modes.statistics){
      byId('report-statistics').hidden=false;
      const status=byId('report-statistics-status');
      status.textContent='Cargando estadísticas…';
      try {const {months}=await api({action:'statistics'});status.textContent='';showStats(months);}
      catch(error){status.textContent=messageFor(error);}
    }
  }catch(error){availability.textContent=messageFor(error);}
}

window.addEventListener('pagehide',()=>{
  form.reset();
  byId('report-track').reset();
  byId('report-active').hidden=true;
  byId('report-receipt').hidden=true;
  byId('report-code').textContent='';
  byId('report-timeline').replaceChildren();
  byId('report-statistics').hidden=true;
  receipt='';nonce='';lastPayload='';grid=null;
  geoRevision++;geoBusy=false;
  photoRevision++;photoBusy=false;
  clearImage();
});
for(const event of ['online','offline','chira-mode-change'])window.addEventListener(event,()=>void start());
window.addEventListener('pageshow',event=>{if(event.persisted)void start();});
void start();
