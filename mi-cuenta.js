(() => {
  'use strict';

  const config = window.ALERTA_CHIRA_SUPABASE || {};
  if (config.personalAccountEnabled !== true ||
      !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(config.url || '') ||
      !/^sb_publishable_[a-z0-9_-]+$/i.test(config.publishableKey || '') ||
      !/^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(config.personalAccountAnonKey || '')) return;

  const byId = id => document.getElementById(id);
  const panel = byId('mi-cuenta');
  const form = byId('account-form');
  const fields = byId('account-fields');
  const username = byId('account-username');
  const password = byId('account-password');
  const repeated = byId('account-password-again');
  const switches = [...document.querySelectorAll('[data-auth-mode]')];
  const status = byId('account-status');
  const logout = byId('account-logout');
  const clear = byId('account-clear');
  const accountDomain = '@cuentas.alertachira.invalid';
  const sessionKey = 'chira-mi-cuenta-v2';
  const table = 'plan_prevencion';
  const route = new URL(location.href);
  const direct = route.hash === '#mi-cuenta';
  const startMode = route.searchParams.get('crear') === '1' ? 'signup' : 'signin';
  let mode = startMode, session = null, db = null, busy = false;

  function tell(message,error=false) {
    status.textContent = message;
    status.dataset.error = String(error);
  }

  function toggleBusy(value) {
    busy = value;
    fields.disabled = logout.disabled = clear.disabled = value;
    for (const button of switches) button.disabled = value;
  }

  function showMode(next) {
    mode = next;
    const creating = mode === 'signup';
    byId('account-form-title').textContent = creating ? 'Crea tu cuenta personal' : 'Entra con tu usuario';
    byId('account-submit').textContent = creating ? 'Crear cuenta personal' : 'Iniciar sesión';
    password.value = repeated.value = '';
    password.autocomplete = creating ? 'new-password' : 'current-password';
    password.minLength = creating ? 12 : 0;
    byId('account-password-hint').hidden = !creating;
    byId('account-password-again-label').hidden = !creating;
    repeated.disabled = !creating;
    repeated.required = creating;
    byId('account-consent').hidden = !creating;
    form.elements.terms.disabled = !creating;
    form.elements.terms.required = creating;
    if (!creating) form.elements.terms.checked = false;
    for (const button of switches) button.setAttribute('aria-pressed',String(button.dataset.authMode === mode));
  }

  function accountStore(user) {
    const write = values => db.from(table).upsert(values,{onConflict:'usuario_id,tarea'});
    return {
      async load(week) {
        const {data,error} = await db.from(table).select('tarea').eq('usuario_id',user).eq('semana',week);
        if (error) throw error;
        return data.map(row=>row.tarea);
      },
      async mark(week,task,marked) {
        const {error} = await (marked ? write({semana:week,tarea:task}) :
          db.from(table).delete().eq('usuario_id',user).eq('semana',week).eq('tarea',task));
        if (error) throw error;
      },
      async merge(week,tasks) {
        const {error} = await write(tasks.map(tarea=>({semana:week,tarea})));
        if (error) throw error;
      },
    };
  }

  function personal(session) {
    return session?.user?.app_metadata?.chira_account === 'personal' &&
      String(session.user.email || '').endsWith(accountDomain);
  }

  function showSession(next) {
    session = personal(next) ? next : null;
    byId('account-guest').hidden = Boolean(session);
    byId('account-member').hidden = clear.hidden = !session;
    byId('account-owner').textContent = session ? session.user.email.slice(0,-accountDomain.length) : '';
    window.AlertaChiraPlan.setAccount(session ? accountStore(session.user.id) : null);
    if (session) showMode('signin');
  }

  function explain(error) {
    const names = {
      invalid_credentials:'Revisa tu nombre de usuario y contraseña.',
      weak_password:'Elige una contraseña más difícil de adivinar.',
      over_request_rate_limit:'Hubo demasiados intentos. Espera unos minutos.',
      captcha_failed:'No se pudo validar la verificación antibots. Vuelve a intentarlo.',
      taken:'Ese nombre de usuario ya está en uso. Prueba otro.',
      quota:'Se alcanzó el límite de registros. Inténtalo más tarde.',
      invalid:'Revisa el nombre de usuario, la contraseña y la aceptación de los términos.',
    };
    return Object.hasOwn(names,error?.code) ? names[error.code] :
      'No se pudo completar la solicitud. Revisa la conexión y vuelve a intentarlo.';
  }

  async function start() {
    try { sessionStorage.removeItem('chira-mi-cuenta-v1'); } catch {}
    db = window.supabase.createClient(config.url,config.publishableKey,{
      auth:{storage:sessionStorage,storageKey:sessionKey,detectSessionInUrl:false,
        persistSession:true,autoRefreshToken:true},
      global:{fetch:(input,init={})=>fetch(input,{
        ...init,signal:init.signal || AbortSignal.timeout(15000),
      })},
    });

    db.auth.onAuthStateChange(event => {
      if (event !== 'SIGNED_OUT') return;
      setTimeout(async () => {
        if (session && !(await db.auth.getSession()).data.session) {
          showSession(null);
          tell('Tu sesión terminó. Vuelve a entrar para consultar tu plan.');
        }
      },0);
    });

    const {data,error} = await db.auth.getSession();
    if (error) throw error;
    showSession(data.session);
  }

  for (const button of switches) button.addEventListener('click',() => {
    if (busy) return;
    showMode(button.dataset.authMode);
    tell('');
    username.focus();
  });

  async function register(usuario,value) {
    const key = config.personalAccountAnonKey;
    const response = await fetch(new URL('/functions/v1/cuenta-personal',config.url),{
      method:'POST',
      headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
      body:JSON.stringify({usuario,password:value,accepted:form.elements.terms.checked}),
      signal:AbortSignal.timeout(15000),
    });
    if (!response.ok) throw {code:(await response.json()).code};
  }

  form.addEventListener('submit',async event => {
    event.preventDefault();
    if (busy || !db) return;
    const usuario = username.value.trim().toLowerCase();
    const value = password.value;
    const creating = mode === 'signup';
    if (creating && value !== repeated.value) {
      tell('Las contraseñas deben coincidir.',true);
      repeated.focus();
      return;
    }
    if (creating && ([...value].length < 12 || new TextEncoder().encode(value).byteLength > 72)) {
      tell('Usa de 12 a 72 letras o números, o una contraseña más corta si incluye caracteres especiales.',true);
      password.focus();
      return;
    }
    toggleBusy(true);
    try {
      if (creating) {
        tell('Creando tu cuenta…');
        await register(usuario,value);
        showMode('signin');
        username.value = usuario;
        tell('Tu cuenta está lista. Inicia sesión con tu nueva contraseña.');
        toggleBusy(false);
        password.focus();
        return;
      }
      tell('Completa la verificación para continuar.');
      const captchaToken = await window.AlertaChiraTurnstile.verify(byId('account-captcha'),{
        siteKey:config.turnstileSiteKey,action:'personal_signin',focus:true,
      });
      const response = await db.auth.signInWithPassword({
        email:usuario+accountDomain,password:value,options:{captchaToken},
      });
      if (response.error) throw response.error;
      if (!personal(response.data.session)) {
        await db.auth.signOut({scope:'local'});
        throw {code:'invalid_credentials'};
      }
      showSession(response.data.session);
      tell('Sesión iniciada.');
      byId('account-title').focus();
    } catch (error) {
      tell(error instanceof Error && /verificación|antibots/.test(error.message) ? error.message : explain(error),true);
    } finally {
      password.value = repeated.value = '';
      toggleBusy(false);
    }
  });

  logout.addEventListener('click',async () => {
    if (busy || !session) return;
    toggleBusy(true);
    try {
      const {error} = await db.auth.signOut({scope:'local'});
      if (error) throw error;
      showSession(null);
      tell('Cerraste sesión.');
      toggleBusy(false);
      username.focus();
    } catch (error) {
      tell(explain(error),true);
    } finally {
      toggleBusy(false);
    }
  });

  clear.addEventListener('click',async () => {
    if (busy || !session || !window.confirm('¿Borrar el avance guardado en tu cuenta?')) return;
    toggleBusy(true);
    try {
      const {error} = await db.from(table).delete().eq('usuario_id',session.user.id);
      if (error) throw error;
      await window.AlertaChiraPlan.reload();
      tell('Borraste el avance guardado en tu cuenta.');
    } catch (error) {
      tell(explain(error),true);
    } finally {
      toggleBusy(false);
    }
  });

  function include(path) {
    return new Promise((resolve,reject) => {
      const script = document.createElement('script');
      script.src = path;
      script.addEventListener('load',resolve,{once:true});
      script.addEventListener('error',reject,{once:true});
      document.head.append(script);
    });
  }

  panel.hidden = byId('account-link').hidden = false;
  showMode(startMode);
  if (direct) requestAnimationFrame(() => panel.scrollIntoView());
  toggleBusy(true);
  Promise.all([include('./vendor/supabase/supabase.js'),include('./turnstile.js?v=4.6.1')])
    .then(start)
    .catch(error => { tell(explain(error),true); })
    .finally(() => toggleBusy(false));
})();
