(() => {
  'use strict';

  const storageKeys = {
    colegios:'chira-colegios-auth',
    reporte:'chira-report-staff',
    connect:'chira-connect-staff',
  };
  let sdk;

  function use(portal) {
    const config=window.ALERTA_CHIRA_SUPABASE||{};
    if (!Object.hasOwn(storageKeys,portal)||!window.supabase?.createClient) {
      throw new Error('Acceso institucional no disponible.');
    }
    return window.supabase.createClient(String(config.url||'').trim().replace(/\/+$/,''),String(config.publishableKey||'').trim(),{
      auth:{persistSession:false,autoRefreshToken:true,detectSessionInUrl:false,storageKey:storageKeys[portal]},
    });
  }

  async function open(portal) {
    if(!window.supabase?.createClient){
      sdk??=new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        script.src='./vendor/supabase/supabase.js';
        const finish=error=>{
          clearTimeout(timer);
          if(error){script.remove();reject(error);}
          else resolve();
        };
        const timer=setTimeout(()=>finish(new Error('No se pudo cargar el acceso institucional.')),8000);
        script.onload=()=>finish();
        script.onerror=()=>finish(new Error('No se pudo cargar el acceso institucional.'));
        document.head.append(script);
      }).catch(error=>{sdk=null;throw error;});
      await sdk;
    }
    return use(portal);
  }

  window.AlertaChiraInstitucion=Object.freeze({use,open});
})();
