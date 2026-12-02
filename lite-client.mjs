let task;
export function worker(){
  if(!navigator.serviceWorker)return Promise.reject(Error('El navegador no admite descargas sin conexión.'));
  task??=new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('El servicio de descargas no está listo. Recarga con conexión.')),15000);
    navigator.serviceWorker.ready.then(registration=>{
      clearTimeout(timer);
      if(registration.active)resolve(registration.active);
      else reject(Error('El servicio de descargas aún se está preparando.'));
    },error=>{clearTimeout(timer);reject(error);});
  }).catch(error=>{task=null;throw error;});
  return task;
}

navigator.serviceWorker?.addEventListener('controllerchange',()=>{task=null;});

export async function packageAction(type,options={},onProgress){
  const target=await worker();
  const port=new MessageChannel();
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>finish(Error('La operación tardó demasiado. Comprueba la conexión.')),260000);
    const finish=(error,result)=>{
      clearTimeout(timer);
      port.port1.close();
      if(error)reject(error);else resolve(result);
    };
    port.port1.onmessage=event=>{
      if(Number.isInteger(event.data.progress))onProgress?.(event.data);
      else if(event.data.error)finish(Error(event.data.error));
      else finish(null,event.data.data);
    };
    target.postMessage({type,...options},[port.port2]);
  });
}

export async function cancelDownload(id){
  (await worker()).postMessage({type:'lite-cancel',id});
}
