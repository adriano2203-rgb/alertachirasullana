(() => {
  'use strict';

  const config = window.ALERTA_CHIRA_SUPABASE || {};
  const enabled = config.personalAccountEnabled === true &&
    /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(config.url || '') &&
    /^sb_publishable_[a-z0-9_-]+$/i.test(config.publishableKey || '') &&
    /^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(config.personalAccountAnonKey || '');
  if (!enabled) return;

  const accountDomain = '@cuentas.alertachira.invalid';
  const storageKey = 'chira-mi-cuenta-v2';
  let clientPromise;

  function personal(session) {
    return session?.user?.app_metadata?.chira_account === 'personal' &&
      String(session.user.email || '').endsWith(accountDomain);
  }

  function loadScript(path) {
    return new Promise((resolve,reject) => {
      const script = document.createElement('script');
      script.src = path;
      script.addEventListener('load',resolve,{once:true});
      script.addEventListener('error',() => {
        script.remove();
        reject(new Error('No se pudo cargar el acceso.'));
      },{once:true});
      document.head.append(script);
    });
  }

  function getClient() {
    if (!clientPromise) {
      const library = window.supabase ? Promise.resolve() : loadScript('./vendor/supabase/supabase.js?v=2.119.2');
      clientPromise = library.then(() => window.supabase.createClient(config.url,config.publishableKey,{
        auth:{storage:sessionStorage,storageKey,detectSessionInUrl:false,
          persistSession:true,autoRefreshToken:true},
        global:{fetch:(input,init={})=>fetch(input,{
          ...init,signal:init.signal || AbortSignal.timeout(15000),
        })},
      })).catch(error => {
        clientPromise = null;
        throw error;
      });
    }
    return clientPromise;
  }

  window.AlertaChiraCuenta = Object.freeze({accountDomain,personal,loadScript,getClient});
  const links = [...document.querySelectorAll('[data-cuenta-visible]')];
  if (!links.length) return;

  let refreshId = 0;
  let observing = false;

  function showLinks(state) {
    for (const link of links) link.hidden = link.dataset.cuentaVisible !== state;
  }

  async function updateLinks() {
    const id = ++refreshId;
    let saved = false;
    try { saved = Boolean(sessionStorage.getItem(storageKey)); } catch {}
    if (!saved) {
      showLinks('visitante');
      return;
    }
    for (const link of links) {
      if (link.dataset.cuentaVisible === 'visitante') link.hidden = true;
    }

    try {
      const client = await getClient();
      if (!observing) {
        observing = true;
        client.auth.onAuthStateChange(event => {
          if (event === 'SIGNED_OUT') setTimeout(updateLinks,0);
        });
      }
      const {data} = await client.auth.getSession();
      if (id === refreshId) showLinks(personal(data.session) ? 'personal' : 'visitante');
    } catch {
      if (id === refreshId) showLinks('visitante');
    }
  }

  // Releer la sesión incluso si el navegador recupera Inicio de su historial.
  addEventListener('pageshow',event => { if (event.persisted) void updateLinks(); });
  void updateLinks();
})();
