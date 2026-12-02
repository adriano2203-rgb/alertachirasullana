/* Only opted-in environmental drafts are stored. Photos, location and receipts stay out. */
import {districts,categories,api,captcha,byId,element,options,messageFor,displayDate} from './reporte-api.mjs';

const database='chira-report-drafts-v1';
const maxDrafts=25;
const leaseDuration=180000;
const key=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),byte=>byte.toString(16).padStart(2,'0')).join('');
let connection;
function open(){
  connection??=new Promise((resolve,reject)=>{
    const attempt=indexedDB.open(database,1);
    attempt.onupgradeneeded=()=>attempt.result.createObjectStore('drafts',{keyPath:'id'});
    attempt.onsuccess=()=>{
      const db=attempt.result;
      db.onversionchange=()=>{db.close();connection=null;};
      resolve(db);
    };
    attempt.onerror=()=>reject(attempt.error);
    attempt.onblocked=()=>reject(Error('Cierra las otras pestañas que usan borradores.'));
  }).catch(error=>{connection=null;throw error;});
  return connection;
}

async function change(mode,operation){
  const db=await open();
  return new Promise((resolve,reject)=>{
    let result,failure;
    const txn=db.transaction('drafts',mode);
    const store=txn.objectStore('drafts');
    txn.oncomplete=()=>resolve(result);
    txn.onabort=()=>reject(failure||txn.error||Error('No se guardó el cambio.'));
    const finish=value=>{result=value;};
    const fail=error=>{failure=error;txn.abort();};
    operation(store,finish,fail);
  });
}
function all(){
  return change('readonly',(store,finish)=>{
    const request=store.getAll();
    request.onsuccess=()=>finish(request.result);
  });
}
function insert(payload){
  return change('readwrite',(store,finish,fail)=>{
    const count=store.count();
    count.onsuccess=()=>{
      if(count.result>=maxDrafts){fail(Error('Hay 25 borradores. Quita uno para guardar otro.'));return;}
      const draft={...payload,id:key(),createdAt:new Date().toISOString()};
      store.add(draft);
      finish(draft);
    };
  });
}
function mutate(id,operation){
  return change('readwrite',(store,finish,fail)=>{
    const request=store.get(id);
    request.onsuccess=()=>{
      try {
        const draft=request.result;
        if(!draft){finish(null);return;}
        const next=operation(draft);
        if(next)store.put(next);
        else store.delete(id);
        finish(next);
      }catch(error){fail(error);}
    };
  });
}

export function clearReportDrafts(){
  return change('readwrite',store=>{store.clear();});
}

export function mountDrafts(canSubmit,onReceipt){
  const form=byId('report-draft-form');
  const district=byId('draft-district');
  const type=byId('draft-category');
  const description=byId('draft-description');
  const notice=byId('draft-status');
  const list=byId('draft-list');
  const channel=typeof BroadcastChannel==='function'?new BroadcastChannel(database):null;
  let active;
  options(district,districts);
  options(type,[['','Selecciona un tipo'],...Object.entries(categories)]);
  const selected=byId('report-district').value;
  if(districts.has(Number(selected)))district.value=selected;
  function button(text,callback){
    const control=element('button',text,{type:'button',className:'button secondary',disabled:Boolean(active)});
    control.addEventListener('click',callback);
    return control;
  }
  function handle(error){
    notice.textContent=error?.name==='QuotaExceededError'?'El dispositivo no tiene espacio para el borrador.':
      error?.message||'No se pudo acceder a los borradores.';
  }
  async function render(){
    try{
      const rows=(await all()).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
      list.replaceChildren(...rows.map(row=>{
        const item=element('li');
        const details=element('details');
        details.append(element('summary',categories[row.category]+' · '+districts.get(row.district)),
          element('p',row.description),element('p','Pendiente de envío · '+displayDate(row.createdAt)));
        const actions=element('div',undefined,{className:'draft-actions'});
        if(canSubmit())actions.append(button('Enviar con verificación',()=>void submit(row.id)));
        actions.append(button('Quitar borrador',async()=>{
          if(!confirm('¿Quitar este borrador de este dispositivo?'))return;
          try{
            await mutate(row.id,saved=>{
              if(saved.lease?.until>Date.now())throw Error('Este borrador se está enviando desde otra pestaña.');
              return null;
            });
            notice.textContent='Borrador retirado.';
            channel?.postMessage('changed');
            await render();
            description.focus();
          }catch(error){handle(error);}
        }));
        details.append(actions);item.append(details);return item;
      }));
      if(!rows.length)list.append(element('li','Aún no hay borradores guardados.'));
    }catch{notice.textContent='El navegador no permite guardar borradores en este dispositivo.';}
  }
  async function submit(id){
    if(active||!canSubmit())return;
    const lease=key();
    active=id;
    notice.textContent='Verificando si el borrador está disponible…';
    try{
      const row=await mutate(id,item=>{
        if(item.lease?.until>Date.now())throw Error('El envío ya está abierto en otra pestaña.');
        return {...item,lease:{id:lease,until:Date.now()+leaseDuration}};
      });
      if(!row){notice.textContent='El borrador ya no existe.';return;}
      notice.textContent='Completa la verificación antes de enviar.';
      const token=await captcha(byId('draft-captcha'),'chira_report_submit');
      if(!canSubmit())throw Error('Se perdió la conexión. El borrador sigue pendiente.');
      notice.textContent='Enviando la incidencia…';
      const result=await api({action:'submit',nonce:id,district:row.district,category:row.category,
        description:row.description,grid:null,photo:null,captcha:token});
      if(!/^[a-f0-9]{32}$/.test(result?.code))throw Error('El servidor aún no confirmó el envío.');
      onReceipt(result.code);
      try{
        await mutate(id,item=>item.lease?.id===lease?null:item);
        notice.textContent='Envío confirmado. Guarda el código de seguimiento.';
      }catch{
        notice.textContent='Envío confirmado. El navegador no pudo quitar el borrador.';
      }
    }catch(error){
      notice.textContent=(error?.code?messageFor(error):error.message)+' El borrador permanece en este dispositivo.';
    }finally{
      await mutate(id,item=>item.lease?.id===lease?{...item,lease:null}:item).catch(()=>{});
      active=null;
      channel?.postMessage('changed');
      void render();
    }
  }
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    const payload={district:Number(district.value),category:type.value,description:description.value.trim()};
    if(!districts.has(payload.district)||!Object.hasOwn(categories,payload.category)||payload.description.length<20||payload.description.length>1000)return;
    const submitButton=form.querySelector('button');
    if(submitButton.disabled)return;
    submitButton.disabled=true;
    try{
      await insert(payload);
      description.value='';
      notice.textContent='Borrador guardado. Envío pendiente.';
      channel?.postMessage('changed');
      await render();
    }catch(error){handle(error);}
    finally{submitButton.disabled=false;}
  });
  if(channel)channel.onmessage=()=>void render();
  for(const event of ['focus','online','offline','chira-mode-change'])addEventListener(event,()=>void render());
  void render();
  return render;
}
