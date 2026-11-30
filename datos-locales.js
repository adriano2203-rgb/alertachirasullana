(() => {
  'use strict';

  const prefix = 'alerta-chira-v2:';
  const privateKeys = ['tracker', 'care-plan'];
  const privateData = new Map();
  const limits = Object.freeze({reports:500, brigades:1000, tracker:365});

  function load(key, fallback) {
    try {
      const value = privateKeys.includes(key) ? privateData.get(key) : localStorage.getItem(prefix + key);
      return JSON.parse(value ?? 'null') ?? fallback;
    } catch {
      return fallback;
    }
  }

  function writeLocal(values) {
    const previous = new Map();
    try {
      for (const [key, value] of Object.entries(values)) {
        const name = prefix + key;
        previous.set(name, localStorage.getItem(name));
        localStorage.setItem(name, value);
        if (localStorage.getItem(name) !== value) throw new Error('Escritura no confirmada');
      }
    } catch {
      for (const [key, value] of previous) {
        try {
          if (value === null) localStorage.removeItem(key);
          else localStorage.setItem(key, value);
        } catch {
          // El navegador puede seguir bloqueando el almacenamiento.
        }
      }
      return false;
    }
    return true;
  }

  function saveBatch(changes) {
    const local = {};
    const sensitive = new Map();
    for (const [key, value] of Object.entries(changes)) {
      const serialized = JSON.stringify(value);
      if (privateKeys.includes(key)) sensitive.set(key, serialized);
      else local[key] = serialized;
    }
    if (!writeLocal(local)) return false;
    for (const [key, value] of sensitive) privateData.set(key, value);
    return true;
  }

  function exclusive(operation) {
    // Web Locks coordina las pestañas que comparten el origen. La operación vuelve
    // a leer los datos bajo el bloqueo antes de aplicar un cambio.
    return navigator.locks?.request
      ? navigator.locks.request(prefix + 'datos', operation)
      : Promise.resolve().then(operation);
  }

  function legacyRead(key, storage) {
    try { return storage.getItem(prefix + key); } catch { return null; }
  }

  function legacyExists() {
    return [localStorage, sessionStorage].some(storage =>
      privateKeys.some(key => legacyRead(key, storage) !== null)
    );
  }

  function removeLegacy() {
    let complete = true;
    for (const storage of [localStorage, sessionStorage]) {
      for (const key of [...privateKeys, 'health-persist']) {
        try { storage.removeItem(prefix + key); } catch { complete = false; }
      }
    }
    return complete;
  }

  function recoverLegacy() {
    const records = new Map();
    let plan = null;
    for (const storage of [localStorage, sessionStorage]) {
      try {
        const values = JSON.parse(legacyRead('tracker', storage) || '[]');
        if (Array.isArray(values)) {
          for (const item of values) if (item?.date) records.set(item.date, item);
        }
      } catch {}
      try { plan = JSON.parse(legacyRead('care-plan', storage) || 'null') || plan; } catch {}
    }
    return {tracker:[...records.values()], plan};
  }

  window.AlertaChiraDatos = Object.freeze({
    prefix, limits, load, saveBatch, exclusive, legacyExists, recoverLegacy, removeLegacy,
    clearPrivate:() => privateData.clear(),
  });
})();
