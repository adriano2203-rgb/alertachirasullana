(() => {
  'use strict';
  if (!('serviceWorker' in navigator) || location.protocol==='file:') return;

  const audioSources=[...new Set([...document.querySelectorAll('audio[src], audio source[src]')].map(node=>{
    const url=new URL(node.src,location.href);
    return url.origin===location.origin ? url.pathname.replace(/^\//,'') : '';
  }).filter(path=>path.startsWith('assets/') && path.endsWith('.mp3')))];
  let button, status;
  if(audioSources.length){
    const labels = {
      en:['Save audio for offline use','Preparing audio…','Audio is available offline.','Audio could not be saved. Try with a connection.'],
      pt:['Salvar áudios para ouvir offline','Preparando áudios…','Áudios disponíveis offline.','Não foi possível salvar os áudios. Tente com conexão.'],
      es:['Guardar audios para usar sin conexión','Preparando audios…','Audios disponibles sin conexión.','No se pudieron guardar los audios. Vuelve a intentar con conexión.'],
    };
    const [text,busy,ready,failed]=labels[document.documentElement.lang.slice(0,2)]||labels.es;
    button=document.createElement('button');
    button.type='button';
    button.className=document.querySelector('.easy-button')?'easy-button easy-outline':'button outline';
    button.textContent=text;
    status=document.createElement('p');
    status.setAttribute('role','status');
    const audioPanel=document.querySelector('#audio');
    if(audioPanel)audioPanel.before(button,status);
    else document.querySelector('main')?.prepend(button,status);
    async function prepare(){
      if(button.disabled)return;
      button.disabled=true;
      status.textContent=busy;
      let timeout;
      const worker=await Promise.race([
        navigator.serviceWorker.ready.then(registration=>registration.active),
        new Promise(resolve=>{timeout=setTimeout(()=>resolve(null),12000);}),
      ]);
      clearTimeout(timeout);
      if(!worker){status.textContent=failed;button.disabled=false;return;}
      const channel=new MessageChannel();
      const finish=success=>{
        clearTimeout(timeout);
        channel.port1.close();
        status.textContent=success?ready:failed;
        button.disabled=false;
      };
      timeout=setTimeout(()=>finish(false),18000);
      channel.port1.onmessage=event=>finish(event.data.ready===true);
      worker.postMessage({type:'prepare-audio',files:audioSources},[channel.port2]);
    }
    button.addEventListener('click',prepare);
    navigator.serviceWorker.register('./sw.js').then(()=>{
      if(navigator.onLine && !navigator.connection?.saveData) void prepare();
    }).catch(()=>{status.textContent=failed;button.disabled=true;});
    return;
  }
  navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();
