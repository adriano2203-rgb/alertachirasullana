/* Alerta Chira 4.2 · Comunidad opcional, cerrada por defecto.
   Los usuarios anónimos de Auth tienen rol Postgres authenticated.
   Nunca poner service_role ni claves secretas en un sitio estático.
*/
(() => {
  'use strict';
  const cfg = window.ALERTA_CHIRA_SUPABASE || {};
  const url = String(cfg.url || '').trim().replace(/\/+$/,'');
  const key = String(cfg.publishableKey || '').trim();
  const siteKey = String(cfg.turnstileSiteKey || '').trim();
  const projectConfigured =
    /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url) &&
    (/^sb_publishable_[A-Za-z0-9_-]{12,}$/.test(key) || /^eyJ[A-Za-z0-9._-]{50,}$/.test(key));
  const captchaConfigured = window.AlertaChiraTurnstile?.validKey(siteKey) === true;
  const configured = cfg.communityEnabled === true && projectConfigured && captchaConfigured;
  const zonesConfigured = cfg.zonesEnabled === true && projectConfigured;
  const zoneSubmissionsEnabled = zonesConfigured && captchaConfigured;
  let client = null, sdkPromise = null, identityPromise = null, errorReason = '';
  const SDK = './vendor/supabase/supabase.js?v=2.119.2';

  function inject(src, keyName, check) {
    return new Promise((resolve,reject)=>{
      if(check()) {resolve();return;}
      const sc=document.createElement('script'); sc.src=src;sc.async=true;
      sc.onload=()=>check()?resolve():reject(new Error(keyName+' no disponible'));
      sc.onerror=()=>reject(new Error('No se descargó '+keyName));
      document.head.appendChild(sc);
    });
  }
  async function getClient(){
    if(!configured && !zonesConfigured)throw new Error('Comunidad desactivada: falta configuración y revisión de lanzamiento');
    if(!navigator.onLine||window.AlertaChiraMode?.local)throw new Error('Sin conexión a Internet');
    if(client)return client;
    if(!sdkPromise)sdkPromise=inject(SDK,'SDK Supabase',()=>!!window.supabase?.createClient).catch(e=>{sdkPromise=null;throw e;});
    await sdkPromise;
    client??=window.supabase.createClient(url,key,{
      auth:{autoRefreshToken:true,persistSession:true,detectSessionInUrl:false},
      realtime:{params:{eventsPerSecond:1}}
    });
    return client;
  }
  async function currentIdentity(){
    const db=await getClient();
    const {data,error}=await db.auth.getUser();
    if(error||!data?.user)return null;
    return {db,user:data.user};
  }
  async function verifyIdentity(targetId, action){
    const existing=await currentIdentity();
    if(existing)return true;
    const db=await getClient();
    const captchaToken=await window.AlertaChiraTurnstile.verify(document.getElementById(targetId),{
      siteKey,action,focus:targetId==='zone-captcha'
    });
    // Supabase Auth comprobará el token en su servidor: habilitar CAPTCHA en el Dashboard.
    const result=await db.auth.signInAnonymously({options:{captchaToken}});
    if(result.error || !result.data?.user)throw new Error(result.error?.message||'No se creó la sesión anónima');
    return true;
  }
  function beginIdentity(targetId='cloud-captcha',action='community_session'){
    if(!identityPromise)identityPromise=verifyIdentity(targetId,action).finally(()=>{identityPromise=null;});
    return identityPromise;
  }
  async function submit(r){
    if(!r?.cloudRequested)throw new Error('Envío no autorizado');
    const identity=await currentIdentity();
    if(!identity)throw new Error('Necesitas verificar el envío desde el botón «Sincronizar reportes»');
    const {db,user}=identity;
    const payload={
      owner_id:user.id,local_id:String(r.id).slice(0,70),district:r.district,category:r.type,
      description:String(r.description||'').slice(0,160),
      latitude:r.geoSource==='usuario' && Number.isFinite(Number(r.lat)) ? Number(r.lat):null,
      longitude:r.geoSource==='usuario' && Number.isFinite(Number(r.lon)) ? Number(r.lon):null
    };
    const existing=await db.from('observaciones_ambientales').select('id,estado').eq('owner_id',user.id).eq('local_id',payload.local_id).maybeSingle();
    if(existing.error)throw new Error(existing.error.message);
    if(existing.data)return {id:existing.data.id,state:existing.data.estado};
    const added=await db.from('observaciones_ambientales').insert(payload).select('id,estado').single();
    if(added.error){
      if(added.error.code==='23505'){
        const retry=await db.from('observaciones_ambientales').select('id,estado').eq('owner_id',user.id).eq('local_id',payload.local_id).maybeSingle();
        if(!retry.error&&retry.data)return {id:retry.data.id,state:retry.data.estado};
      }
      throw new Error(added.error.message||'No se pudo enviar');
    }
    return {id:added.data.id,state:added.data.estado};
  }
  async function deleteMine(cloudId){
    const identity=await currentIdentity();
    if(!identity)throw new Error('Se perdió la sesión original; no se puede confirmar el borrado remoto');
    const {db,user}=identity;
    const res=await db.from('observaciones_ambientales').delete().eq('id',cloudId).eq('owner_id',user.id).select('id');
    if(res.error || res.data?.length!==1)throw new Error(res.error?.message||'No se confirmó el borrado en Supabase');
    return true;
  }
  async function myStatuses(){
    const identity=await currentIdentity(); if(!identity)return [];
    const {db,user}=identity;
    const res=await db.from('observaciones_ambientales').select('id,local_id,estado').eq('owner_id',user.id).order('created_at',{ascending:false}).limit(500);
    if(res.error)throw new Error(res.error.message);return res.data||[];
  }
  async function deleteAllMine(){
    const identity=await currentIdentity();
    if(!identity)throw new Error('No hay sesión original para comprobar observaciones remotas');
    const {db,user}=identity;
    const deleted=await db.from('observaciones_ambientales').delete().eq('owner_id',user.id).select('id');
    if(deleted.error)throw new Error(deleted.error.message||'Error de eliminación remota');
    const remaining=await db.from('observaciones_ambientales').select('id',{count:'exact',head:true}).eq('owner_id',user.id);
    if(remaining.error || remaining.count!==0)throw new Error('La eliminación remota no se pudo verificar');
    return deleted.data?.length||0;
  }
  async function signOut(){
    if(!client)return;
    const result=await client.auth.signOut({scope:'local'});
    if(result.error)throw new Error(result.error.message);
    client=null;
  }
  async function publicReports(){
    const db=await getClient();
    const res=await db.rpc('listar_observaciones_aprobadas');
    if(res.error)throw new Error(res.error.message);
    return Array.isArray(res.data)?res.data.slice(0,200):[];
  }
  function unwrapZone(response){
    if(response.error){
      if(response.error.code==='PGRST202')throw new Error('El servidor todavía necesita la instalación de zonas.');
      throw new Error(response.error.message || 'No se pudo consultar el servicio de zonas.');
    }
    return response.data;
  }
  async function publicZones(){
    const db=await getClient();
    const zones=[];
    const pageSize=300;
    for(let offset=0;;offset+=pageSize){
      const next=unwrapZone(await db.rpc('zonas_publicadas').range(offset,offset+pageSize-1)) || [];
      zones.push(...next);
      if(next.length<pageSize)return zones;
    }
  }
  async function sendZone(proposal){
    if(!zoneSubmissionsEnabled)throw new Error('El envío de zonas requiere la verificación antibots.');
    await beginIdentity('zone-captcha','zone_proposal');
    const db=await getClient();
    return unwrapZone(await db.rpc('zonas_enviar',proposal));
  }
  async function myZones(){
    const identity=await currentIdentity();
    return identity ? unwrapZone(await identity.db.rpc('zonas_mis_propuestas')) : [];
  }
  async function deleteMyZones(){
    const db=await getClient();
    return unwrapZone(await db.rpc('zonas_borrar_mis_propuestas'));
  }
  window.AlertaChiraCloud=Object.freeze({
    configured,zonesConfigured,zoneSubmissionsEnabled,ready:()=>configured&&navigator.onLine&&!window.AlertaChiraMode?.local,reason:()=>errorReason,
    beginIdentity,currentIdentity,submit,deleteMine,deleteAllMine,signOut,myStatuses,publicReports,
    publicZones,sendZone,myZones,deleteMyZones
  });
})();
