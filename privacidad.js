(() => {
  'use strict';

  const key = 'alerta-chira-v2:privacidad';
  const version = 2;

  function read() {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (saved?.version === version || saved?.version === 1) {
        // A prior weather choice remains valid. OpenFreeMap requires its own consent.
        return {weather:saved.weather === true,map:saved.version === version && saved.map === true};
      }
    } catch {}
    return null;
  }

  let selection = read();
  const allows = feature => selection?.[feature] === true;

  function update() {
    document.querySelectorAll('[data-privacy-notice]').forEach(notice => {
      notice.hidden = selection !== null;
    });
    document.querySelectorAll('[data-privacy-form]').forEach(form => {
      form.elements.weather.checked = allows('weather');
      form.elements.map.checked = allows('map');
    });
    document.querySelectorAll('[data-privacy-enable]').forEach(prompt => {
      const allowed = allows(prompt.dataset.privacyEnable);
      prompt.hidden = allowed && !prompt.contains(document.activeElement);
      const button = prompt.querySelector('button');
      button.disabled = allowed;
      button.textContent = allowed ? button.dataset.enabled : button.dataset.enable;
    });
    window.dispatchEvent(new Event('chira-privacy-change'));
  }

  function save(next, focusTarget) {
    selection = next;
    let persisted = false;
    try {
      localStorage.setItem(key, JSON.stringify({version,...next}));
      if (!next.weather) {
        localStorage.removeItem('alerta-chira-v2:weather');
        localStorage.removeItem('alerta-chira-v2:inteligencia-meteo');
      }
      persisted = true;
    } catch {}
    focusTarget?.focus({preventScroll:true});
    update();
    document.querySelectorAll('[data-privacy-feedback]').forEach(status => {
      status.textContent = persisted
        ? 'Preferencias guardadas en este navegador.'
        : 'Preferencias aplicadas durante esta visita. El navegador no pudo guardarlas.';
    });
  }

  function sync() {
    selection = read();
    update();
  }

  window.AlertaChiraPrivacy = Object.freeze({allows,sync});
  document.querySelectorAll('[data-privacy-choice]').forEach(button => {
    button.addEventListener('click', () => {
      const allow = button.dataset.privacyChoice === 'external';
      save({weather:allow,map:allow}, document.querySelector('[data-privacy-return]'));
    });
  });
  document.querySelectorAll('[data-privacy-enable]').forEach(prompt => {
    const button = prompt.querySelector('button');
    button.addEventListener('click', () => {
      const feature = prompt.dataset.privacyEnable;
      const focus = document.getElementById(prompt.dataset.privacyFocus);
      save({...selection,[feature]:true},focus);
    });
  });
  document.querySelectorAll('[data-privacy-form]').forEach(form => {
    form.hidden = false;
    form.addEventListener('submit', event => {
      event.preventDefault();
      save({weather:form.elements.weather.checked,map:form.elements.map.checked});
    });
  });
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) sync();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) sync();
  });
  update();
})();
