(() => {
  'use strict';

  const districts = new Map([['200601','Sullana'],['200602','Bellavista']]);
  const table = 'avisos_salud';
  const format = new Intl.DateTimeFormat('es-PE',{dateStyle:'long',timeZone:'America/Lima'});
  const limaDay = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Lima'});
  const today = () => limaDay.format(new Date());
  const dateText = value => format.format(new Date(`${value}T12:00:00-05:00`));
  const publicFields = 'distrito,titulo,resumen,texto_claro,accion,organismo,fuente_url,fecha_fuente,vigente_hasta';

  const labels = {
    'es-PE': {
      waiting:'Consultando avisos vigentes…',
      empty:'Por ahora no hay avisos vigentes para esta selección.',
      outside:'El piloto de avisos en línea cubre Sullana y Bellavista.',
      unavailable:'No se pudieron consultar los avisos vigentes. Inténtalo con conexión.',
    },
    en: {
      waiting:'Checking current notices…',
      empty:'There are no current notices for this selection.',
      outside:'Online notices currently cover Sullana and Bellavista.',
      unavailable:'Current notices could not be checked. Try again when connected.',
    },
    'pt-BR': {
      waiting:'Consultando avisos vigentes…',
      empty:'Não há avisos vigentes para esta seleção.',
      outside:'Os avisos on-line cobrem Sullana e Bellavista neste piloto.',
      unavailable:'Não foi possível consultar os avisos vigentes. Tente novamente com conexão.',
    },
  };

  function node(tag, text, className) {
    const element = document.createElement(tag);
    element.textContent = text;
    if (className) element.className = className;
    return element;
  }

  function sourceUrl(value) {
    try {
      const url = new URL(value);
      if (url.protocol === 'https:' && !url.username && !url.password && !url.port
          && (url.hostname === 'gob.pe' || url.hostname.endsWith('.gob.pe'))) return url.href;
    } catch {}
    return null;
  }

  function card(notice, {plain=false,level='h3'} = {}) {
    const article = document.createElement('article');
    article.className = 'notice-live-card';
    article.lang = 'es-PE';
    const action = node('p','');
    action.append(node('strong','Qué hacer'),document.createTextNode(` · ${notice.accion}`));
    const metadata = node('p',`${districts.get(notice.distrito)} · Fuente del ${dateText(notice.fecha_fuente)}`, 'notice-live-meta');
    const validity = node('p',`Visible en este listado hasta el ${dateText(notice.vigente_hasta)}`,'notice-live-meta');
    const url = sourceUrl(notice.fuente_url);
    article.append(metadata,node(level,notice.titulo),node('p',plain ? notice.texto_claro : notice.resumen),action,validity);
    if (url) {
      const link = node('a',`Fuente oficial · ${notice.organismo}`);
      link.href = url;
      link.rel = 'noreferrer';
      article.append(link);
    }
    return article;
  }

  async function fetchCurrent(signal) {
    const cfg = window.ALERTA_CHIRA_SUPABASE;
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(cfg?.url || '')
        || !/^sb_publishable_[a-z0-9_-]+$/i.test(cfg?.publishableKey || '')) {
      throw new Error('Servicio de avisos sin conexión');
    }
    const query = new URLSearchParams({
      select:publicFields, estado:'eq.publicado', order:'fecha_fuente.desc,publicado_en.desc', limit:'60',
    });
    const request = new URL(`/rest/v1/${table}?${query}`,cfg.url);
    const response = await fetch(request,{headers:{apikey:cfg.publishableKey},cache:'no-store',signal});
    if (!response.ok) throw new Error('No se pudo consultar el servicio de avisos');
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error('Respuesta de avisos inválida');
    return data;
  }

  function mount(section, currentDistrict, {plain=false}={}) {
    const text = labels[document.documentElement.lang] || labels['es-PE'];
    const status = section.querySelector('[role="status"]');
    const list = section.querySelector('[data-avisos-list]');
    const retry = section.querySelector('[data-avisos-retry]');
    let rows = null, request = null, failed = false;

    function render() {
      const selected = currentDistrict();
      list.replaceChildren();
      retry.hidden = !failed || Boolean(selected && !districts.has(selected));
      if (selected && !districts.has(selected)) {
        status.textContent = text.outside;
        return;
      }
      if (!rows) {
        status.textContent = failed ? text.unavailable : text.waiting;
        return;
      }
      const date = today();
      const current = rows.filter(row => districts.has(row.distrito) &&
        (!selected || row.distrito === selected) && row.vigente_hasta >= date);
      status.textContent = current.length ? '' : text.empty;
      for (const item of current) list.append(card(item,{plain}));
    }

    async function refresh() {
      request?.abort();
      const run = new AbortController();
      request = run;
      const timeout = setTimeout(() => run.abort(),8000);
      failed = false;
      render();
      try {
        const result = await fetchCurrent(run.signal);
        if (request === run) rows = result;
      } catch {
        if (request === run) { failed = true; rows = null; }
      } finally {
        clearTimeout(timeout);
        if (request === run) { request = null; render(); }
      }
    }

    retry.addEventListener('click',refresh);
    window.addEventListener('offline', () => {
      request?.abort();
      request = null;
      rows = null;
      failed = true;
      render();
    });
    window.addEventListener('online',refresh);
    window.addEventListener('pageshow',event=>{ if(event.persisted) refresh(); });
    document.addEventListener('visibilitychange',()=>{ if(!document.hidden) refresh(); });
    section.hidden = false;
    if (navigator.onLine) refresh();
    else { failed = true; render(); }
    return {render};
  }

  window.AlertaChiraAvisos = Object.freeze({districts,table,card,mount,sourceUrl,today});
})();
