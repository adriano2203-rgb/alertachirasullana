(() => {
  'use strict';

  const config = window.ALERTA_CHIRA_SUPABASE || {};
  if (config.personalAccountEnabled !== true ||
      !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(config.url || '') ||
      !/^sb_publishable_[a-z0-9_-]+$/i.test(config.publishableKey || '')) return;

  const byId = id => document.getElementById(id);
  const form = byId('account-form');
  const fields = byId('account-fields');
  const email = byId('account-email');
  const password = byId('account-password');
  const switches = [...document.querySelectorAll('[data-auth-mode]')];
  const submit = byId('account-submit');
  const status = byId('account-status');
  const logout = byId('account-logout');
  const clear = byId('account-clear');
  const sessionKey = 'chira-mi-cuenta-v1';
  const recoveryKey = sessionKey+'-recovery';
  const table = 'plan_prevencion';
  const callback = new URL('./mi-plan.html',location.href);
  const verbs = {
    signin:['Entrar con correo','Iniciar sesión'],
    signup:['Crear una cuenta personal','Crear cuenta personal'],
    recovery:['Recuperar tu cuenta','Enviar enlace de recuperación'],
    update:['Elige una nueva contraseña','Guardar nueva contraseña'],
  };
  let mode = 'signin', session = null, db = null, busy = false, recovering = false;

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
    const updating = mode === 'update';
    const hasEmail = !updating;
    const hasPassword = mode !== 'recovery';
    byId('account-form-title').textContent = verbs[mode][0];
    submit.textContent = verbs[mode][1];
    byId('account-email-label').hidden = !hasEmail;
    email.disabled = !hasEmail;
    byId('account-password-label').hidden = !hasPassword;
    password.disabled = !hasPassword;
    password.value = '';
    password.autocomplete = creating || updating ? 'new-password' : 'current-password';
    password.minLength = creating || updating ? 10 : 0;
    byId('account-password-hint').hidden = !(creating || updating);
    byId('account-consent').hidden = !creating;
    form.elements.terms.disabled = !creating;
    form.elements.terms.required = creating;
    if (!creating) form.elements.terms.checked = false;
    byId('account-reset-link').hidden = mode !== 'signin';
    for (const button of switches.filter(item => item.hasAttribute('aria-pressed'))) {
      button.hidden = updating;
      button.setAttribute('aria-pressed',String(button.dataset.authMode === mode));
    }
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

  function showSession(next, recovery=false) {
    session = next;
    recovering = Boolean(next && recovery);
    byId('account-guest').hidden = Boolean(next && !recovering);
    byId('account-member').hidden = !next;
    clear.hidden = !next || recovering;
    byId('account-owner').textContent = next?.user?.email || '';
    window.AlertaChiraPlan.setAccount(next && !recovering ? accountStore(next.user.id) : null);
    showMode(recovering ? 'update' : 'signin');
  }

  function explain(error) {
    const names = {
      invalid_credentials:'Revisa tu correo y contraseña.',
      email_not_confirmed:'Confirma tu correo antes de iniciar sesión.',
      email_address_not_authorized:'El envío a este correo todavía no está habilitado.',
      over_email_send_rate_limit:'Espera unos minutos antes de solicitar otro correo.',
      over_request_rate_limit:'Hubo demasiados intentos. Espera unos minutos y vuelve a intentarlo.',
      captcha_failed:'No se pudo validar la verificación antibots. Vuelve a intentarlo.',
      weak_password:'Elige una contraseña más larga y difícil de adivinar.',
      same_password:'Elige una contraseña distinta a la anterior.',
      signup_disabled:'El registro de cuentas personales todavía no está habilitado.',
    };
    return Object.hasOwn(names,error?.code) ? names[error.code] :
      'No se pudo completar la solicitud. Revisa la conexión y vuelve a intentarlo.';
  }

  async function start() {
    const {createClient} = window.supabase;
    const fallback = new Map();
    const storage = {
      getItem(key) { try { return (key.endsWith('-code-verifier') ? localStorage : sessionStorage).getItem(key); } catch { return fallback.get(key) || null; } },
      setItem(key,value) { try { (key.endsWith('-code-verifier') ? localStorage : sessionStorage).setItem(key,value); } catch { fallback.set(key,value); } },
      removeItem(key) { fallback.delete(key); try { (key.endsWith('-code-verifier') ? localStorage : sessionStorage).removeItem(key); } catch {} },
    };
    db = createClient(config.url,config.publishableKey,{
      auth:{storage,storageKey:sessionKey,flowType:'pkce',detectSessionInUrl:false,
        persistSession:true,autoRefreshToken:true},
      global:{fetch:(input,init={})=>fetch(input,{
        ...init, signal:init.signal || AbortSignal.timeout(15000),
      })},
    });

    db.auth.onAuthStateChange(event => {
      if (event !== 'SIGNED_OUT') return;
      setTimeout(async () => {
        if (session && !(await db.auth.getSession()).data.session) {
          storage.removeItem(recoveryKey);
          showSession(null);
          tell('Tu sesión terminó. Vuelve a entrar para consultar tu plan.');
        }
      },0);
    });

    const params = new URL(location.href).searchParams;
    const code = params.get('code');
    if (code || params.has('error') || params.has('error_code') || params.has('error_description')) {
      history.replaceState(null,'',callback.pathname+'#mi-cuenta');
      if (code) {
        const {data,error} = await db.auth.exchangeCodeForSession(code);
        if (!error && data.session) {
          const recovery = data.redirectType === 'PASSWORD_RECOVERY' || data.redirectType === 'recovery';
          if (recovery) storage.setItem(recoveryKey,data.session.user.id);
          else storage.removeItem(recoveryKey);
          showSession(data.session,recovery);
          tell(recovery ? 'Escribe una nueva contraseña.' : 'Tu cuenta está lista.');
          (recovery ? password : byId('account-title')).focus();
          return;
        }
      }
      tell('El enlace no se pudo abrir. Usa el mismo navegador donde lo solicitaste. Si ya confirmaste tu correo, intenta iniciar sesión.',true);
    }

    const {data,error} = await db.auth.getSession();
    if (error) throw error;
    const saved = data.session;
    showSession(saved,Boolean(saved && storage.getItem(recoveryKey) === saved.user.id));
  }

  for (const button of switches) button.addEventListener('click',() => {
    if (busy || recovering) return;
    showMode(button.dataset.authMode);
    tell('');
    email.focus();
  });

  form.addEventListener('submit',async event => {
    event.preventDefault();
    if (busy || !db) return;
    toggleBusy(true);
    const current = mode;
    const credentials = {email:email.value.trim(),password:password.value};
    try {
      if (current === 'update') {
        const {error} = await db.auth.updateUser({password:credentials.password});
        if (error) throw error;
        sessionStorage.removeItem(recoveryKey);
        showSession(session);
        tell('Guardaste tu nueva contraseña.');
        byId('account-title').focus();
        return;
      }
      tell('Completa la verificación para continuar.');
      const captchaToken = await window.AlertaChiraTurnstile.verify(byId('account-captcha'),{
        siteKey:config.turnstileSiteKey,action:'personal_'+current,focus:true,
      });
      tell('Comprobando tu solicitud…');
      if (current === 'recovery') {
        const {error} = await db.auth.resetPasswordForEmail(credentials.email,{redirectTo:callback.href,captchaToken});
        if (error) throw error;
        tell('Si existe una cuenta con ese correo, recibirás un enlace. Ábrelo en este navegador.');
      } else {
        const response = current === 'signup' ?
          await db.auth.signUp({...credentials,options:{emailRedirectTo:callback.href,captchaToken}}) :
          await db.auth.signInWithPassword({...credentials,options:{captchaToken}});
        if (response.error) throw response.error;
        if (response.data.session) {
          showSession(response.data.session);
          tell('Sesión iniciada.');
          byId('account-title').focus();
        } else {
          showMode('signin');
          tell('Revisa tu correo para confirmar tu cuenta. Abre el enlace en este navegador.');
          email.focus();
        }
      }
    } catch (error) {
      tell(explain(error),true);
    } finally {
      password.value = '';
      toggleBusy(false);
    }
  });

  logout.addEventListener('click',async () => {
    if (busy || !session) return;
    toggleBusy(true);
    try {
      const {error} = await db.auth.signOut({scope:'local'});
      if (error) throw error;
      sessionStorage.removeItem(recoveryKey);
      showSession(null);
      tell('Cerraste sesión.');
      email.focus();
    } catch (error) {
      tell(explain(error),true);
    } finally {
      toggleBusy(false);
    }
  });

  clear.addEventListener('click',async () => {
    if (busy || !session || recovering || !window.confirm('¿Borrar el avance guardado en tu cuenta?')) return;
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

  byId('mi-cuenta').hidden = byId('account-link').hidden = false;
  toggleBusy(true);
  Promise.all([include('./vendor/supabase/supabase.js'),include('./turnstile.js?v=4.6.1')])
    .then(start)
    .catch(error => { tell(explain(error),true); })
    .finally(() => toggleBusy(false));
})();
