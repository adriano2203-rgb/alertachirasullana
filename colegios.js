'use strict';

const byId = id => document.getElementById(id);
const configuration = window.ALERTA_CHIRA_SUPABASE || {};
const baseUrl = String(configuration.url || '').trim().replace(/\/+$/, '');
const publicKey = String(configuration.publishableKey || '').trim();
const siteKey = String(configuration.turnstileSiteKey || '').trim();
const bucketName = 'colegios-evidencias';
const batchSize = 24;
const maxSize = 50 * 1024 * 1024;
const mimeByExtension = {
  jpg:'image/jpeg', jpeg:'image/jpeg', png:'image/png', webp:'image/webp', gif:'image/gif',
  mp4:'video/mp4', webm:'video/webm', pdf:'application/pdf',
  csv:'text/csv', xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
};

let client = null;
let authSubscription = null;
let access = null;
let mfaFactor = null;
let mfaBusy = false;
let schools = [];
let schoolId = null;
let editing = null;
let files = [];
let pageIndex = 0;
let fileRequest = 0;
let sessionGeneration = 0;
let previewUrl = null;
let zoneReviewRequest = 0;

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes)) return '';
  const kilo = 1024;
  return bytes >= kilo*kilo ? `${(bytes/(kilo*kilo)).toFixed(1)} MB` : `${Math.ceil(bytes/kilo)} KB`;
}

function message(text, error = false) {
  byId('portal-status').textContent = text;
  byId('portal-status').classList.toggle('error', error);
}

function result(response) {
  if (response.error) throw new Error(response.error.message);
  return response.data;
}

function resetPreview() {
  byId('preview-content').replaceChildren();
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = null;
}

function clearSession() {
  sessionGeneration++;
  hideMfa();
  window.AlertaChiraAvisosAdmin?.close();
  fileRequest++;
  authSubscription?.unsubscribe();
  authSubscription = null;
  void client?.auth.stopAutoRefresh();
  client = null;
  access = null;
  schoolId = null;
  schools = [];
  files = [];
  pageIndex = 0;
  if (byId('preview').open) byId('preview').close();
  resetPreview();
  byId('file-list').replaceChildren();
  byId('school-select').replaceChildren();
  byId('upload-form').reset();
  byId('sign-in').reset();
  resetSchoolForm();
  byId('portal-title').textContent = 'Portal de colegios';
  byId('portal-intro').textContent = 'Comparte los trabajos de tu brigada escolar en un espacio privado.';
  for (const id of ['sign-out','admin-area','zones-admin','evidence-area','upload-form','load-more']) byId(id).hidden = true;
  zoneReviewRequest++;
  byId('zones-admin-refresh').disabled = false;
  byId('zones-admin-filter').value = 'pendiente';
  byId('zones-admin-status').textContent = '';
  byId('zones-admin-list').replaceChildren();
  byId('sign-in').hidden = false;
}

function createClient() {
  const database = window.supabase.createClient(baseUrl, publicKey, {
    auth: { persistSession:false, autoRefreshToken:true, detectSessionInUrl:false, storageKey:'chira-colegios-auth' },
  });
  ({data:{subscription:authSubscription}} = database.auth.onAuthStateChange(event => {
    if (event !== 'SIGNED_OUT') return;
    queueMicrotask(() => {
      if (client === database) {
        clearSession();
        message('Sesión cerrada. Vuelve a ingresar para acceder a las evidencias.');
      }
    });
  }));
  return database;
}

async function signIn(event) {
  event.preventDefault();
  const terms = byId('accept-portal-terms');
  if (!terms.reportValidity()) return;
  const submit = byId('login-submit');
  if (submit.disabled) return;
  const email = byId('login-email');
  const password = byId('login-password');
  const credentialsInput = {email:email.value.trim(), password:password.value};
  submit.disabled = true;
  email.readOnly = password.readOnly = true;
  try {
    if (siteKey) {
      if (!window.AlertaChiraTurnstile?.validKey(siteKey)) throw new Error('Falta configurar la verificación antibots del portal.');
      message('Completa la verificación antibots para continuar.');
      const captchaToken = await window.AlertaChiraTurnstile.verify(byId('login-captcha'), {
        siteKey, action:'school_login', focus:true
      });
      credentialsInput.options = {captchaToken};
    }
    message('Verificando la cuenta…');
    if (!client) client = createClient();
    const database = client;
    const credentials = await database.auth.signInWithPassword(credentialsInput);
    if (credentials.error) {
      if (credentials.error.code === 'invalid_credentials' || credentials.error.message === 'Invalid login credentials') throw new Error('Revisa tu correo y contraseña.');
      if (credentials.error.code === 'captcha_failed' || /captcha/i.test(credentials.error.message)) {
        throw new Error(siteKey ? 'Supabase rechazó la verificación antibots. Vuelve a intentarlo.' :
          'El inicio de sesión requiere verificación antibots. Contacta a la administración del portal.');
      }
      throw new Error(credentials.error.message);
    }
    byId('login-password').value = '';
    const [membership] = result(await database.rpc('colegio_contexto'));
    if (membership?.rol === 'admin') {
      const assurance = result(await database.auth.mfa.getAuthenticatorAssuranceLevel());
      if (assurance.currentLevel !== 'aal2') {
        await beginMfa(database);
        return;
      }
    } else if (!membership) {
      const pending = await database.rpc('colegio_mfa_pendiente');
      if (pending.error?.code !== 'PGRST202' && result(pending)) {
        await beginMfa(database);
        return;
      }
    }
    if (!membership) {
      await database.auth.signOut({scope:'local'});
      throw new Error('Esta cuenta todavía no está vinculada a un colegio activo.');
    }
    await openPortal(membership,database);
  } catch (error) {
    message(error.message || 'No se pudo iniciar sesión. Intenta nuevamente.', true);
  } finally {
    password.value = '';
    email.readOnly = password.readOnly = false;
    submit.disabled = false;
  }
}

function mfaMessage(text, error = false) {
  const status = byId('admin-mfa-status');
  status.textContent = text;
  status.classList.toggle('error', error);
}

function hideMfa() {
  mfaFactor = null;
  byId('admin-mfa-key').textContent = '';
  byId('admin-mfa-qr').removeAttribute('src');
  byId('admin-mfa-code').value = '';
  mfaMessage('');
  for (const id of ['admin-mfa','admin-mfa-setup','admin-mfa-enroll','admin-mfa-verify']) byId(id).hidden = true;
}

async function beginMfa(database) {
  const {totp, all} = result(await database.auth.mfa.listFactors());
  if (database !== client) return;
  const verified = totp[0];
  const pending = all.filter(factor => factor.factor_type === 'totp' && factor.status === 'unverified')
    .sort((a,b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0];
  const factor = verified || pending;
  mfaFactor = factor?.id || null;
  byId('sign-in').hidden = true;
  byId('sign-out').hidden = false;
  byId('admin-mfa').hidden = false;
  byId('admin-mfa-instructions').textContent = verified
    ? 'Introduce el código de Alerta Chira que ves en tu aplicación autenticadora.'
    : pending
      ? 'Si ya agregaste la cuenta a tu aplicación autenticadora, introduce su código. También puedes generar un QR nuevo.'
      : 'Configura una aplicación autenticadora en tu teléfono y usa su código para entrar a la administración.';
  const enroll = byId('admin-mfa-enroll');
  enroll.textContent = pending ? 'Generar un QR nuevo' : 'Configurar aplicación autenticadora';
  enroll.hidden = Boolean(verified);
  byId('admin-mfa-verify').hidden = !factor;
  message('');
  byId('admin-mfa-title').focus();
}

async function enrollMfa() {
  const database = client;
  if (!database) return;
  const {data:factor,error} = await database.auth.mfa.enroll({
    factorType:'totp', issuer:'Alerta Chira', friendlyName:`Alerta Chira ${crypto.randomUUID().slice(0,8)}`,
  });
  if (error) throw error;
  if (database !== client) return;
  mfaFactor = factor.id;
  byId('admin-mfa-code').value = '';
  byId('admin-mfa-key').textContent = factor.totp.secret;

  const qr = byId('admin-mfa-qr');
  const svg = factor.totp.qr_code?.replace(/^data:image\/svg\+xml;utf-8,/i,'').trim();
  qr.removeAttribute('src');
  if (/^(?:<\?xml[^>]*>\s*)?<svg[\s>]/i.test(svg || '')) {
    // Supabase's SDK may prefix the SVG without escaping its URL characters.
    qr.src = 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
  }
  const setup = byId('admin-mfa-setup');
  setup.hidden = false;
  byId('admin-mfa-enroll').textContent = 'Generar un QR nuevo';
  byId('admin-mfa-verify').hidden = false;
  byId('admin-mfa-instructions').textContent = 'Agrega esta cuenta con el QR o la clave y escribe el código de seis dígitos que genere la app.';
  if (!qr.hasAttribute('src')) mfaMessage('El QR no se pudo mostrar. Usa la clave para configurar tu aplicación.');
  setup.focus();
}

function mfaError(error) {
  switch (error.code) {
    case 'mfa_verification_failed':
      return 'Revisa el código de Alerta Chira. Si caducó, espera al siguiente y comprueba que la hora de tu teléfono sea automática.';
    case 'mfa_challenge_expired':
      return 'El intento caducó. Escribe el código que aparece ahora en tu aplicación.';
    case 'mfa_factor_not_found':
      return 'Esta configuración caducó. Genera un QR nuevo o vuelve a iniciar sesión.';
    case 'mfa_totp_enroll_disabled':
    case 'mfa_totp_verify_disabled':
      return 'La verificación con una aplicación autenticadora está deshabilitada en Supabase.';
    case 'too_many_enrolled_mfa_factors':
      return 'La cuenta alcanzó su límite de configuraciones. Usa el último código de tu app o consulta al responsable del portal.';
    default:
      return error.status === 429 ? 'Hubo demasiados intentos. Espera un momento antes de volver a verificar.' : null;
  }
}

async function operateMfa(action) {
  if (mfaBusy) return;
  const database = client;
  const controls = ['admin-mfa-enroll','admin-mfa-submit'].map(byId);
  mfaBusy = true;
  for (const control of controls) control.disabled = true;
  mfaMessage('');
  try {
    await action();
  } catch (error) {
    if (database === client) mfaMessage(mfaError(error) || error.message || 'No se pudo completar la verificación. Intenta nuevamente.', true);
  } finally {
    mfaBusy = false;
    for (const control of controls) control.disabled = false;
  }
}

async function copyMfaKey() {
  const key = byId('admin-mfa-key');
  if (!key.textContent) return;
  try {
    await navigator.clipboard.writeText(key.textContent);
    if (!byId('admin-mfa-setup').hidden) mfaMessage('Clave copiada. Pégala en la aplicación autenticadora.');
  } catch {
    if (byId('admin-mfa-setup').hidden) return;
    const selection = window.getSelection();
    selection?.selectAllChildren(key);
    mfaMessage('Copia la clave seleccionada y pégala en la aplicación autenticadora.');
  }
}

async function verifyMfa() {
  const database = client;
  const input = byId('admin-mfa-code');
  if (!database || !mfaFactor) return;
  mfaMessage('Verificando código…');
  try {
    const {error} = await database.auth.mfa.challengeAndVerify({factorId:mfaFactor,code:input.value});
    if (error) throw error;
    if (database !== client) return;
    const [membership] = result(await database.rpc('colegio_contexto'));
    if (membership?.rol !== 'admin') throw new Error('La cuenta ya no tiene acceso de administración.');
    await openPortal(membership,database);
    byId('portal-title').focus();
  } finally {
    input.value = '';
    if (database === client && !byId('admin-mfa-verify').hidden) input.focus();
  }
}

async function openPortal(membership,database) {
  if (database !== client) return;
  hideMfa();
  access = membership;
  sessionGeneration++;
  byId('sign-in').hidden = true;
  byId('sign-out').hidden = false;
  const admin = membership.rol === 'admin';
  byId('admin-area').hidden = !admin;
  if (admin) window.AlertaChiraAvisosAdmin?.open(database);
  byId('zones-admin').hidden = !admin || configuration.zonesEnabled !== true;
  byId('portal-title').textContent = admin ? 'Administración de colegios' : membership.nombre;
  byId('portal-intro').textContent = admin
    ? 'Vincula cuentas institucionales, administra accesos y revisa las evidencias de cada colegio.'
    : 'Sube, consulta y descarga las evidencias de tu colegio.';
  message('');
  if (admin) await loadSchools();
  else await showSchool(membership.colegio_id);
}

async function signOut() {
  const database = client;
  clearSession();
  message('Cerraste sesión.');
  byId('login-email').focus();
  if (database) await database.auth.signOut({scope:'local'}).catch(() => {});
}

async function loadSchools(preferred = schoolId) {
  const generation = sessionGeneration;
  const list = result(await client.rpc('colegio_padron'));
  if (generation !== sessionGeneration) return;
  schools = list;
  const select = byId('school-select');
  const fallbackLabel = schools.length ? 'Selecciona un colegio' : 'Todavía no hay colegios vinculados';
  select.replaceChildren(new Option(fallbackLabel, ''));
  for (const school of schools) select.add(new Option(school.nombre, school.id));
  select.value = schools.some(school => school.id === preferred) ? preferred : '';
  await showSchool(select.value || null);
}

async function showSchool(id) {
  schoolId = id;
  files = [];
  pageIndex = 0;
  const school = schools.find(item => item.id === id);
  byId('evidence-area').hidden = !id;
  byId('upload-form').hidden = access?.rol !== 'colegio';
  byId('edit-school').hidden = !school;
  byId('school-toggle').hidden = !school;
  byId('load-more').hidden = true;
  byId('school-access').textContent = school ? `${school.activo?'Acceso activo':'Acceso suspendido'} · ${school.correo || 'Sin cuenta vinculada'}` : '';
  if (school) byId('school-toggle').textContent = school.activo ? 'Suspender acceso' : 'Reactivar acceso';
  byId('evidence-title').textContent = school ? `Evidencias de ${school.nombre}` : 'Evidencias';
  if (id) await loadFiles(true);
  else fileRequest++;
}

function storage(database = client) {
  return database.storage.from(bucketName);
}

function publicFilename(storedName) {
  return storedName.replace(/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}-/i, '');
}

function fileMime(fileName) {
  if (!fileName.includes('.')) return null;
  const extension = fileName.split('.').at(-1).toLowerCase();
  return Object.hasOwn(mimeByExtension,extension) ? mimeByExtension[extension] : null;
}

function renderFiles() {
  const list = byId('file-list');
  list.replaceChildren();
  if (!files.length) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = 'Todavía no hay evidencias en este espacio.';
    list.append(empty);
    return;
  }
  for (const file of files) {
    const row = document.createElement('div');
    row.className = 'file-row';
    const info = document.createElement('div');
    info.className = 'file-name';
    const name = document.createElement('strong');
    name.textContent = publicFilename(file.name);
    const meta = document.createElement('p');
    meta.className = 'muted';
    const date = new Date(file.created_at);
    const dateLabel = Number.isFinite(date.getTime()) ? date.toLocaleDateString('es-PE',{timeZone:'America/Lima'}) : '';
    meta.textContent = [formatFileSize(file.metadata?.size),dateLabel].filter(Boolean).join(' · ');
    info.append(name, meta);
    const actions = document.createElement('div');
    actions.className = 'actions';
    const type = fileMime(file.name);
    if (type?.startsWith('image/') || type?.startsWith('video/')) actions.append(fileButton('Ver',file,'preview'));
    actions.append(fileButton('Descargar',file,'download'),fileButton('Eliminar',file,'delete'));
    row.append(info,actions);
    list.append(row);
  }
}

function fileButton(text, file, action) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'secondary';
  button.textContent = text;
  button.setAttribute('aria-label',`${text} ${publicFilename(file.name)}`);
  button.addEventListener('click',() => operate(button,() => handleFile(file,action)));
  return button;
}

async function loadFiles(reset) {
  const request = ++fileRequest;
  const id = schoolId;
  if (!id) return;
  if (reset) {
    pageIndex = 0;
    files = [];
    byId('file-list').textContent = 'Cargando evidencias…';
    byId('load-more').hidden = true;
  }
  try {
    const rows = result(await storage().list(id,{
      limit:batchSize, offset:pageIndex, sortBy:{column:'name',order:'asc'}
    }));
    if (request !== fileRequest || id !== schoolId) return;
    pageIndex += rows.length;
    files = [...files, ...rows.filter(row => row.metadata && fileMime(row.name))];
    renderFiles();
    byId('load-more').hidden = rows.length < batchSize;
  } catch (error) {
    if (request !== fileRequest) return;
    if (reset) byId('file-list').textContent = 'No se pudo cargar la lista de evidencias.';
    message(error.message,true);
  }
}

async function handleFile(file, action) {
  const generation = sessionGeneration;
  const id = schoolId;
  const path = `${id}/${file.name}`;
  const label = publicFilename(file.name);
  if (action === 'delete') {
    if (!window.confirm(`¿Eliminar «${label}» de la nube?`)) return;
    result(await storage().remove([path]));
    if (generation !== sessionGeneration || id !== schoolId) return;
    message('Evidencia eliminada.');
    await loadFiles(true);
    return;
  }
  message('Descargando evidencia de la nube…');
  const fileBlob = result(await storage().download(path));
  if (generation !== sessionGeneration || id !== schoolId) return;
  const mime = fileMime(file.name);
  message('');
  if (action === 'preview') {
    resetPreview();
    const video = mime.startsWith('video/');
    const element = document.createElement(video?'video':'img');
    if (video) element.controls = true;
    else element.alt = label;
    previewUrl = URL.createObjectURL(new Blob([fileBlob],{type:mime}));
    element.src = previewUrl;
    byId('preview-title').textContent = label;
    byId('preview-content').replaceChildren(element);
    byId('preview').showModal();
    return;
  }
  const link = document.createElement('a');
  const url = URL.createObjectURL(fileBlob);
  link.href = url;
  link.download = label;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url),30000);
}

function portableName(name) {
  const extension = name.split('.').at(-1).toLowerCase();
  const base = name.slice(0,-extension.length-1).normalize('NFD')
    .replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9._-]+/g,'-').replace(/^[.-]+/,'').slice(0,115);
  return `${base || 'evidencia'}.${extension}`;
}

async function uploadFiles() {
  if (access?.rol !== 'colegio') return;
  const database = client;
  const selection = Array.from(byId('upload-files').files);
  const generation = sessionGeneration;
  let count = 0;
  const errors = [];
  for (const file of selection) {
    if (generation !== sessionGeneration) return;
    const type = fileMime(file.name);
    if (!type || !file.size || file.size > maxSize) {
      errors.push(`${file.name}: formato no admitido, tamaño vacío o superior al límite.`);
      continue;
    }
    message(`Subiendo ${count+errors.length+1} de ${selection.length}…`);
    try {
      const session = result(await database.auth.getSession()).session;
      if (generation !== sessionGeneration) return;
      if (!session?.access_token) throw new Error('Vuelve a iniciar sesión.');
      const response = await fetch(`${baseUrl}/functions/v1/colegio-evidencia`,{
        method:'POST',body:file,signal:AbortSignal.timeout(90000),headers:{apikey:publicKey,Authorization:`Bearer ${session.access_token}`,
          'Content-Type':'application/octet-stream','X-Evidence-Name':portableName(file.name),
          'X-Evidence-Size':String(file.size)},
      });
      if (!response.ok) {
        const {code} = await response.json().catch(()=>({}));
        const reasons = {
          format:'El contenido no coincide con un formato admitido.',
          quota:'El colegio alcanzó su límite de 250 MB o 200 archivos.',
          forbidden:'Este colegio ya no tiene permiso para subir evidencias.',
          session:'Vuelve a iniciar sesión.',
          invalid:'Revisa el nombre, el tamaño y el formato del archivo.',
        };
        throw new Error(reasons[code] || 'No se pudo guardar en la nube. Inténtalo de nuevo.');
      }
      count++;
    } catch (error) {
      errors.push(`${file.name}: ${error.message}`);
    }
  }
  if (generation !== sessionGeneration) return;
  byId('upload-form').reset();
  message(`${count} de ${selection.length} archivos subidos. ${errors.join(' ')}`,errors.length>0);
  await loadFiles(true);
}

function resetSchoolForm(school = null) {
  editing = school?.id || null;
  byId('school-form-title').textContent = school ? 'Editar colegio' : 'Vincular un colegio';
  byId('school-save').textContent = school ? 'Guardar cambios' : 'Vincular colegio';
  byId('school-name').value = school?.nombre || '';
  byId('school-email').value = school?.correo || '';
  byId('cancel-school').hidden = !school;
}

async function saveSchool() {
  const id = result(await client.rpc('colegio_guardar',{
    p_id:editing, p_nombre:byId('school-name').value, p_correo:byId('school-email').value.trim()
  }));
  resetSchoolForm();
  await loadSchools(id);
  message('Cuenta institucional vinculada.');
}

async function toggleSchool() {
  const school = schools.find(item => item.id === schoolId);
  if (!school) return;
  if (school.activo && !window.confirm(`¿Suspender el acceso de ${school.nombre}?`)) return;
  result(await client.rpc('colegio_cambiar_estado',{p_id:school.id,p_activo:!school.activo}));
  await loadSchools(school.id);
  message(school.activo ? 'Acceso suspendido. Las evidencias siguen guardadas.' : 'Acceso reactivado.');
}

const zoneLabels = {dengue:'Dengue',leptospirosis:'Leptospirosis'};
const zoneReasons = {
  recipientes:'Recipientes con agua',agua_estancada:'Agua estancada',aniego:'Agua de inundación o desagüe',
  roedores:'Presencia de roedores',otro_indicio:'Otro indicio ambiental'
};

function renderZoneQueue(rows) {
  const list=byId('zones-admin-list');
  list.replaceChildren();
  for (const zone of rows) {
    const item=document.createElement('li');
    item.className='zone-review-row';
    const title=document.createElement('h3');
    const note=document.createElement('p');
    const actions=document.createElement('div');
    actions.className='actions';
    const district=window.ALERTA_CHIRA_ZONAS_DATOS.nombres[zone.ubigeo] || 'Sullana';
    title.textContent=`${zoneLabels[zone.categoria]} · ${district}`;
    note.className='muted';
    note.textContent=`${zoneReasons[zone.motivo]} · Propuesta del ${zone.fecha}`;
    const link=document.createElement('a');
    link.href=`./index.html#territorio?${new URLSearchParams({zona:`${zone.fila},${zone.columna}`})}`;
    link.target='_blank';
    link.rel='noopener';
    link.textContent='Ver zona en el mapa';
    actions.append(link);
    const choices=zone.estado==='pendiente' ?
      [['aprobada','Aprobar y publicar'],['rechazada','Rechazar']] : [['retirada','Retirar del mapa']];
    for (const [decision,label] of choices) {
      const button=document.createElement('button');
      button.type='button';
      button.textContent=label;
      if (decision!=='aprobada') button.className='secondary';
      button.addEventListener('click',()=>void moderateZone(zone.id,decision,actions));
      actions.append(button);
    }
    item.append(title,note,actions);
    list.append(item);
  }
}

async function loadZoneQueue() {
  if (access?.rol!=='admin' || configuration.zonesEnabled!==true) return;
  const current=++zoneReviewRequest;
  const state=byId('zones-admin-filter').value;
  const status=byId('zones-admin-status');
  const button=byId('zones-admin-refresh');
  button.disabled=true;
  status.textContent='Consultando zonas…';
  byId('zones-admin-list').replaceChildren();
  try {
    const rows=result(await client.rpc('zonas_cola',{p_estado:state}));
    if (current!==zoneReviewRequest) return;
    renderZoneQueue(rows);
    status.textContent=rows.length ? `${rows.length} ${rows.length===1?'propuesta':'propuestas'}.` :
      state==='pendiente' ? 'No hay propuestas pendientes.' : 'No hay propuestas aprobadas.';
  } catch {
    if (current===zoneReviewRequest) status.textContent='No se pudo cargar la cola. Comprueba la conexión y la migración de zonas en Supabase.';
  } finally {
    if (current===zoneReviewRequest) button.disabled=false;
  }
}

async function moderateZone(id,decision,actions) {
  if (access?.rol!=='admin') return;
  const prompts={aprobada:'¿Publicar esta zona en el mapa comunitario?',rechazada:'¿Rechazar esta propuesta?',
    retirada:'¿Retirar esta propuesta del mapa comunitario?'};
  if (!window.confirm(prompts[decision])) return;
  const controls=[...actions.querySelectorAll('button')];
  const generation=sessionGeneration;
  const status=byId('zones-admin-status');
  for (const control of controls) control.disabled=true;
  try {
    const changed=result(await client.rpc('zonas_moderar',{p_id:id,p_decision:decision}));
    if (generation!==sessionGeneration) return;
    if (!changed) throw new Error('La zona ya cambió de estado. Vuelve a consultar la cola.');
    await loadZoneQueue();
    if (generation!==sessionGeneration) return;
    const messages={aprobada:'Zona aprobada y publicada.',rechazada:'Propuesta rechazada.',retirada:'Propuesta retirada del mapa.'};
    status.textContent=messages[decision]+' '+status.textContent;
  } catch (error) {
    if (generation===sessionGeneration) status.textContent=error.message || 'No se pudo aplicar la decisión.';
  } finally {
    for (const control of controls) control.disabled=false;
  }
}

async function operate(button, action) {
  const generation = sessionGeneration;
  button.disabled = true;
  try {
    await action();
  } catch (error) {
    if (generation === sessionGeneration) message(error.message || 'No se pudo completar la operación.', true);
  } finally {
    button.disabled = false;
  }
}

function bindForm(id, action) {
  byId(id).addEventListener('submit', event => {
    event.preventDefault();
    operate(event.currentTarget.querySelector('button[type="submit"]'),action);
  });
}

if (!window.isSecureContext) {
  message('Abre el portal por HTTPS para iniciar sesión de forma segura.',true);
} else if (configuration.schoolPortalEnabled !== true ||
    !/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(baseUrl) ||
    !/^sb_publishable_[A-Za-z0-9_-]{12,}$/.test(publicKey) ||
    !window.supabase?.createClient) {
  message(navigator.onLine ? 'El portal privado aún no está conectado a Supabase.' : 'Sin conexión. Conéctate para entrar al portal.');
} else {
  byId('sign-in').hidden = false;
  byId('sign-in').addEventListener('submit',signIn);
  byId('sign-out').addEventListener('click',signOut);
  byId('admin-mfa-enroll').addEventListener('click',() => operateMfa(enrollMfa));
  byId('admin-mfa-copy').addEventListener('click',copyMfaKey);
  byId('admin-mfa-qr').addEventListener('error',() => {
    byId('admin-mfa-qr').removeAttribute('src');
    if (!byId('admin-mfa-setup').hidden) mfaMessage('El QR no se pudo mostrar. Usa la clave para configurar tu aplicación.');
  });
  byId('admin-mfa-code').addEventListener('input',event => {
    const input = event.currentTarget;
    input.value = input.value.replace(/[^0-9]/g,'').slice(0,6);
  });
  byId('admin-mfa-code').addEventListener('invalid',() => mfaMessage('Introduce los seis dígitos que ves en tu aplicación autenticadora.', true));
  byId('admin-mfa-verify').addEventListener('submit',event => {
    event.preventDefault();
    void operateMfa(verifyMfa);
  });
  byId('school-select').addEventListener('change',event => {
    resetSchoolForm();
    void showSchool(event.currentTarget.value || null);
  });
  byId('edit-school').addEventListener('click',() => {
    resetSchoolForm(schools.find(item => item.id === schoolId));
    byId('school-name').focus();
  });
  byId('cancel-school').addEventListener('click',() => resetSchoolForm());
  byId('school-toggle').addEventListener('click',event => {
    operate(event.currentTarget,toggleSchool);
  });
  byId('refresh-schools').addEventListener('click',event => operate(event.currentTarget,() => loadSchools()));
  byId('zones-admin-refresh').addEventListener('click',loadZoneQueue);
  byId('zones-admin-filter').addEventListener('change',loadZoneQueue);
  byId('refresh-files').addEventListener('click',event => operate(event.currentTarget,() => loadFiles(true)));
  byId('load-more').addEventListener('click',event => operate(event.currentTarget,() => loadFiles(false)));
  byId('preview').addEventListener('close',resetPreview);
  bindForm('upload-form',uploadFiles);
  bindForm('school-form',saveSchool);
}
