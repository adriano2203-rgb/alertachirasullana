(() => {
  'use strict';

  const format = 'Alerta Chira cifrado';
  const version = 1;
  const iterations = 600000;
  const encoder = new TextEncoder();
  const aad = encoder.encode(format + ' v' + version);

  function encode(bytes) {
    let result = '';
    for (let offset = 0; offset < bytes.length; offset += 16384) {
      result += String.fromCharCode(...bytes.subarray(offset, offset + 16384));
    }
    return btoa(result);
  }

  function decode(value) {
    if (typeof value !== 'string') throw new Error('Copia inválida');
    return Uint8Array.from(atob(value), character => character.charCodeAt(0));
  }

  async function derive(password, salt, usage) {
    const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      {name:'PBKDF2', hash:'SHA-256', salt, iterations},
      material, {name:'AES-GCM', length:256}, false, [usage],
    );
  }

  async function seal(value, password) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await derive(password, salt, 'encrypt');
    const data = await crypto.subtle.encrypt(
      {name:'AES-GCM', iv, additionalData:aad}, key, encoder.encode(JSON.stringify(value)),
    );
    return {format, version, salt:encode(salt), iv:encode(iv), data:encode(new Uint8Array(data))};
  }

  async function open(envelope, password) {
    if (envelope.format !== format || envelope.version !== version) throw new Error('Versión de cifrado incompatible');
    const salt = decode(envelope.salt), iv = decode(envelope.iv), data = decode(envelope.data);
    if (salt.length !== 16 || iv.length !== 12 || data.length < 16 || data.length > 1500000) {
      throw new Error('Copia inválida');
    }
    const key = await derive(password, salt, 'decrypt');
    const plain = await crypto.subtle.decrypt({name:'AES-GCM', iv, additionalData:aad}, key, data);
    return JSON.parse(new TextDecoder().decode(plain));
  }

  window.AlertaChiraRespaldo = Object.freeze({format, seal, open});
})();
