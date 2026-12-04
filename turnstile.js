(() => {
  'use strict';

  const apiUrl = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  const validKey = key => /^[A-Za-z0-9_-]{10,120}$/.test(key);
  let loading;

  function loadProvider() {
    if (window.turnstile?.render) return Promise.resolve(window.turnstile);
    if (!loading) {
      loading = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = apiUrl;
        script.async = true;
        const timeout = setTimeout(fail, 12000);

        function fail() {
          clearTimeout(timeout);
          script.remove();
          reject(new Error('No se pudo cargar la verificación antibots. Revisa la conexión e inténtalo de nuevo.'));
        }

        script.addEventListener('error', fail, {once:true});
        script.addEventListener('load', () => {
          if (!window.turnstile?.render) {
            fail();
            return;
          }
          clearTimeout(timeout);
          resolve(window.turnstile);
        }, {once:true});
        document.head.append(script);
      }).catch(error => {
        loading = null;
        throw error;
      });
    }
    return loading;
  }

  async function verify(target, {siteKey, action, focus = false, signal}) {
    if (!target || !validKey(siteKey)) throw new Error('Falta configurar la verificación antibots.');
    const provider = await loadProvider();
    if(signal?.aborted)throw new Error('Consulta cancelada.');
    target.hidden = false;
    const style = getComputedStyle(target);
    const innerWidth = target.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    let timeout, widget, abort;
    try {
      return await new Promise((resolve, reject) => {
        const expired = () => reject(new Error('La verificación caducó. Vuelve a intentarlo.'));
        const failed = () => reject(new Error('No se pudo completar la verificación antibots. Vuelve a intentarlo.'));
        abort=()=>reject(new Error('Consulta cancelada.'));
        signal?.addEventListener('abort',abort,{once:true});
        timeout = setTimeout(expired, 120000);
        widget = provider.render(target, {
          sitekey: siteKey,
          action,
          size: innerWidth < 300 ? 'compact' : 'normal',
          theme: 'light',
          retry: 'never',
          'refresh-expired': 'never',
          'refresh-timeout': 'never',
          'response-field': false,
          callback: token => token ? resolve(token) : failed(),
          'expired-callback': expired,
          'timeout-callback': expired,
          'error-callback': failed,
          'unsupported-callback': failed
        });
        if (focus) target.focus();
      });
    } finally {
      clearTimeout(timeout);
      if(abort)signal?.removeEventListener('abort',abort);
      try {
        if (widget != null) provider.remove(widget);
      } finally {
        target.replaceChildren();
        target.hidden = true;
      }
    }
  }

  window.AlertaChiraTurnstile = Object.freeze({validKey, verify});
})();
