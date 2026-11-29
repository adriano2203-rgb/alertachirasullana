(() => {
  'use strict';

  const key = 'alerta-chira-v2:lectura';
  const languageKey = 'alerta-chira-v2:salud-idioma';
  const guidePages = new Map([
    ['es-PE','salud-facil.html'], ['en','salud-facil-en.html'], ['pt-BR','salud-facil-pt.html']
  ]);
  const sizes = ['normal','large','largest'];
  const defaults = Object.freeze({size:'normal',contrast:false,motion:false,targets:false});
  const root = document.documentElement;

  function read() {
    try {
      const value=JSON.parse(localStorage.getItem(key));
      return {
        size:sizes.includes(value?.size)?value.size:defaults.size,
        contrast:value?.contrast===true, motion:value?.motion===true, targets:value?.targets===true
      };
    } catch {
      return defaults;
    }
  }

  function apply(settings) {
    root.dataset.readingSize=settings.size;
    root.toggleAttribute('data-reading-contrast',settings.contrast);
    root.toggleAttribute('data-reading-motion',settings.motion);
    root.toggleAttribute('data-reading-targets',settings.targets);
    for (const panel of document.querySelectorAll('[data-reading-options]')) {
      panel.querySelector('[data-reading-size]').value=settings.size;
      panel.querySelector('[data-reading-contrast]').checked=settings.contrast;
      panel.querySelector('[data-reading-motion]').checked=settings.motion;
      const targets=panel.querySelector('[data-reading-targets]');
      if (targets) targets.checked=settings.targets;
    }
    window.dispatchEvent(new Event('chira-reading-change'));
  }

  function save(settings, status) {
    try {
      localStorage.setItem(key,JSON.stringify(settings));
      status.textContent='';
    } catch {
      status.textContent=status.dataset.unsaved
        || 'Los ajustes se aplicaron en esta página. El navegador no pudo guardarlos para la próxima visita.';
    }
    apply(settings);
  }

  function bind(panel) {
    const size=panel.querySelector('[data-reading-size]');
    const contrast=panel.querySelector('[data-reading-contrast]');
    const motion=panel.querySelector('[data-reading-motion]');
    const targets=panel.querySelector('[data-reading-targets]');
    const status=panel.querySelector('[data-reading-status]');
    panel.addEventListener('change',()=>save({
      size:size.value,contrast:contrast.checked,motion:motion.checked,
      targets:targets ? targets.checked : root.hasAttribute('data-reading-targets')
    },status));
    panel.querySelector('[data-reading-reset]').addEventListener('click',()=>{
      save(defaults,status);
      if (!status.textContent) status.textContent=status.dataset.reset || 'Se restablecieron los ajustes de lectura.';
    });
    panel.hidden=false;
  }

  function sync() { apply(read()); }
  function guideUrl(district, section='') {
    let language;
    try { language=localStorage.getItem(languageKey); }
    catch {}
    const page=guidePages.get(language) || guidePages.get('es-PE');
    return `./${page}?${new URLSearchParams({distrito:district})}${section ? '#'+section : ''}`;
  }

  if (document.querySelector('[data-easy-language]') && guidePages.has(root.lang)) {
    try { localStorage.setItem(languageKey,root.lang); }
    catch {}
  }
  for (const panel of document.querySelectorAll('[data-reading-options]')) bind(panel);
  sync();
  window.addEventListener('storage',event=>{
    if (event.key===key || event.key===null) sync();
    if (event.key===languageKey || event.key===null) window.dispatchEvent(new Event('chira-language-change'));
  });
  window.AlertaChiraReading=Object.freeze({sync,guideUrl});
})();
