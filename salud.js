'use strict';

const health = window.ALERTA_CHIRA_SALUD;
const series = window.ALERTA_CHIRA_SEMANAS;
const districtNames = new Map(window.ALERTA_CHIRA_BARRIO.districts);
const byId = id => document.getElementById(id);
const districtSelect = byId('health-district');
const liveNotices = window.AlertaChiraAvisos?.mount(byId('avisos-vigentes'),() => districtSelect.value);
const districtSelects = [...document.querySelectorAll('.health-field select[id$="-district"]')];
const search = byId('place-search');
const serviceSelect = byId('place-service');
const diseaseSelect = byId('series-disease');
const yearSelect = byId('series-year');
const followKey = 'alerta-chira-v2:follow-health';
const dateFormatter = new Intl.DateTimeFormat('es-PE', {
  day:'numeric', month:'long', year:'numeric', timeZone:'America/Lima'
});
const dateText = iso => dateFormatter.format(new Date(`${iso}T12:00:00-05:00`));
const normalize = value => value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const escape = value => String(value ?? '').replace(/[&<>"']/g,
  char => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[char]);

function districtCode(value) {
  return districtNames.has(value) ? value :
    [...districtNames].find(([,name]) => name === value)?.[0] || '';
}

function readLocal(key) {
  try { return JSON.parse(localStorage.getItem(key)); }
  catch { return null; }
}

function initialDistrict() {
  const parameter = new URLSearchParams(location.search).get('distrito');
  if (parameter !== null) return districtCode(parameter);
  const followed = readLocal(followKey);
  if (followed === '') return '';
  return districtCode(followed) || districtCode(readLocal('alerta-chira-v2:district'));
}

function districtLabel(code = districtSelect.value) {
  return districtNames.get(code) || 'Provincia de Sullana';
}

function sourceLink(url, label) {
  return `<a href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(label)}</a>`;
}

function placesIn(district) {
  return health.places.filter(place => !district || place.district === district);
}

function phoneLink(phone, label = phone) {
  const digits = phone.replace(/\D/g,'');
  const number = digits.startsWith('0') ? `+51${digits.slice(1)}` : `+51${digits}`;
  return `<a href="tel:${number}">${escape(label)}</a>`;
}

function directory() {
  const query = normalize(search.value);
  const service = serviceSelect.value;
  const matches = placesIn(districtSelect.value).filter(place =>
    normalize([place.name, place.address, districtLabel(place.district)].join(' ')).includes(query) &&
    (!service || (service === 'full-day' ? place.hours === '24 horas' : place.services?.includes(service))));
  byId('place-count').textContent = `${matches.length} ${matches.length === 1 ? 'establecimiento' : 'establecimientos'} en este directorio.`;
  byId('health-places').innerHTML = matches.length ? matches.map(place => {
    const district = districtLabel(place.district);
    const destination = [place.name, place.address, district, 'Piura', 'Perú'].join(', ');
    const directions = `https://www.google.com/maps/dir/?${new URLSearchParams({api:'1', destination})}`;
    const services = (place.services || []).map(code => health.serviceLabels[code]).join(' · ');
    return `<article class="panel health-card">
      <p class="service-type">${escape(district)}</p>
      <h3>${escape(place.name)}</h3>
      <p class="info-body">${escape(place.address)}</p>
      <dl>
        <div><dt>Horario publicado por RENIPRESS</dt><dd>${escape(place.hours || 'Por confirmar')}</dd></div>
        <div><dt>Servicios documentados</dt><dd>${escape(services || 'Consulta al establecimiento')}</dd></div>
      </dl>
      <p class="note">Registro del ${dateText(health.registry.date)}. Revisado el ${dateText(health.reviewedOn)}.</p>
      <div class="links">
        <a class="button secondary" href="${escape(directions)}" target="_blank" rel="noopener noreferrer">Cómo llegar en Google Maps</a>
        ${place.phone ? phoneLink(place.phone, `Llamar al ${place.phone}`) : '<a href="tel:113">Consultar al 113</a>'}
        ${sourceLink(health.registry.source,'Fuente del horario')}
        ${place.servicesSource ? sourceLink(place.servicesSource,'Fuente de servicios') : ''}
      </div>
    </article>`;
  }).join('') : '<p class="panel">No hay coincidencias en el directorio. Prueba con otro filtro o amplía la búsqueda a toda la provincia.</p>';
}

function noticeMarkup(notice, heading) {
  return `<${heading}>${escape(notice.title)}</${heading}>
    <p class="notice-meta">${escape(notice.type)} · ${escape(notice.scope)} · <time datetime="${notice.date}">${dateText(notice.date)}</time></p>
    <p class="notice-summary">${escape(notice.summary)}</p>
    <p class="notice-summary"><strong>Qué hacer</strong> · ${escape(notice.action)}</p>
    ${sourceLink(notice.source, notice.agency)}`;
}

function showNotices() {
  const district = districtSelect.value;
  const notices = health.notices.filter(notice => !district || !notice.districts.length || notice.districts.includes(district));
  byId('latest-notice').innerHTML = notices.length ?
    noticeMarkup(notices[0], 'h3') : '<p>Por ahora no hay publicaciones verificadas en esta selección.</p>';
  byId('notice-list').innerHTML = notices.map(notice =>
    `<li class="panel">${noticeMarkup(notice,'h3')}</li>`).join('');
  showFollowStatus();
}

function showFollowStatus(message = '') {
  const district = districtSelect.value;
  const followed = readLocal(followKey);
  byId('follow-district').textContent = district === followed ? 'Dejar de seguir' : 'Seguir en este navegador';
  byId('follow-status').textContent = message ||
    (followed === null ? 'Guarda tu distrito para consultar sus avisos al volver.' :
      `Estás siguiendo avisos de ${districtLabel(followed)} en este navegador.`);
  byId('feed-url').value = new URL(`./avisos/${district || 'sullana'}.xml`, location.href).href;
  byId('feed-status').textContent = '';
}

function toggleFollow() {
  const district = districtSelect.value;
  try {
    if (readLocal(followKey) === district) localStorage.removeItem(followKey);
    else localStorage.setItem(followKey, JSON.stringify(district));
    showFollowStatus();
  } catch {
    showFollowStatus('El navegador no pudo guardar esta preferencia. Puedes usar el enlace RSS.');
  }
}

async function copyFeed() {
  const field = byId('feed-url');
  try {
    await navigator.clipboard.writeText(field.value);
    byId('feed-status').textContent = 'Enlace copiado.';
  } catch {
    field.focus();
    field.select();
    byId('feed-status').textContent = 'El enlace está seleccionado para copiar.';
  }
}

function groupCounts(data) {
  const district = districtSelect.value;
  if (district) return data[district];
  const districts = Object.values(data);
  return districts[0].map((_, index) => {
    const observed = districts.map(values => values[index]).filter(value => value !== null);
    return observed.length ? observed.reduce((total, value) => total + value, 0) : null;
  });
}

function weeklyChart(counts, firstWeek = 1) {
  const max = Math.max(0, ...counts);
  if (!max) return '';
  return `<div class="weekly-bars" style="--weeks:${counts.length}" aria-hidden="true">
    ${counts.map(count => `<i style="--bar:${100 * count / max}%"></i>`).join('')}
    </div><div class="weekly-axis" aria-hidden="true"><span>SE ${firstWeek}</span><span>SE ${firstWeek + counts.length - 1}</span></div>`;
}

function weeklyRows(counts) {
  return counts.map((count, index) =>
    `<tr><th scope="row">SE ${index+1}</th><td>${count ?? '—'}</td></tr>`).join('');
}

function showLeptospirosis(target) {
  const {weeks} = health.surveillance2026.leptospirosis;
  const district = districtSelect.value;
  const codeIndex = [...districtNames.keys()].indexOf(district);
  const byWeek = new Map(weeks.map(entry => [entry.week, entry]));
  const first = weeks[0].week;
  const last = weeks.at(-1).week;
  const numberOfWeeks = last - first + 1;
  const values = Array.from({length:numberOfWeeks}, (_, index) => {
    const entry = byWeek.get(first + index);
    if (!entry) return null;
    return district ? entry.totals[codeIndex] : entry.totals.reduce((sum, count) => sum + count, 0);
  });
  target.innerHTML = `<p><strong>${values.at(-1).toLocaleString('es-PE')}</strong> casos acumulados hasta la SE ${last} · ${escape(districtLabel())}</p>
    <p class="note">Probables y confirmados al cierre de cada boletín. Las semanas sin corte incluido aparecen con un guion. Una revisión de los registros puede cambiar el acumulado.</p>
    ${weeklyChart(values, first)}
    <table class="health-table lepto-table" aria-label="Cortes semanales de leptospirosis">
      <thead><tr><th scope="col">Semana</th><th scope="col">Casos</th><th scope="col">Boletín</th></tr></thead>
      <tbody>${values.map((value,index) => {
        const week = first + index;
        const entry = byWeek.get(week);
        return `<tr><th scope="row">SE ${week}</th><td>${value ?? '—'}</td>
          <td>${entry ? sourceLink(entry.source,dateText(entry.date)) : '—'}</td></tr>`;
      }).join('')}</tbody>
    </table>`;
}

function showWeekly() {
  const year = yearSelect.value;
  const target = byId('weekly-series');
  if (diseaseSelect.value === 'leptospirosis') {
    showLeptospirosis(target);
    return;
  }
  const latest = health.surveillance2026.dengue;
  const recent = year === '2026';
  const data = recent ? latest.counts : series?.[year];
  if (!data) {
    target.textContent = 'La serie no está disponible. Consulta las publicaciones oficiales más abajo.';
    return;
  }
  const counts = groupCounts(data);
  const total = counts.reduce((sum, count) => sum + (count || 0), 0);
  const max = Math.max(...counts);
  const description = recent ?
    `Casos por semana epidemiológica. Corte hasta la SE ${latest.week}. Boletín del ${dateText(latest.date)}.` :
    'Registros por semana de inicio de síntomas. El guion señala semanas sin registros en el archivo.';
  target.innerHTML = `<p><strong>${total.toLocaleString('es-PE')}</strong> ${recent?'casos':'registros'} · ${escape(districtLabel())} · ${year}</p>
    <p class="note">${description}</p>
    ${total ? `<p class="note">Mayor recuento semanal: ${max} (SE ${counts.indexOf(max)+1}).</p>${weeklyChart(counts)}` :
      '<p>Esta selección está vacía en el archivo histórico.</p>'}
    <details class="weekly-details"><summary>Ver datos semanales en tabla</summary>
      <div class="weekly-table-wrap" tabindex="0" aria-label="Registros por semana epidemiológica">
        <table class="health-table" aria-label="Evolución semanal del dengue">
          <thead><tr><th scope="col">Semana</th><th scope="col">${recent?'Casos':'Registros'}</th></tr></thead>
          <tbody>${weeklyRows(counts)}</tbody>
        </table>
      </div>
    </details>
    <p class="note">${recent ? sourceLink(latest.source,'Boletín original · Subregión Luciano Castillo Colonna') :
      sourceLink(health.dengueArchiveSource,'Archivo original · CDC Perú')}</p>`;
}

function showYears() {
  const current = yearSelect.value;
  const years = diseaseSelect.value === 'leptospirosis' ? ['2026'] :
    ['2026', ...Object.keys(series || {}).reverse()];
  yearSelect.replaceChildren(...years.map(year => new Option(year, year)));
  if (years.includes(current)) yearSelect.value = current;
  showWeekly();
}

function showSnapshot() {
  const district = districtSelect.value;
  byId('situation-district').textContent = districtLabel();
  const {week, year, published, source, cases} = health.snapshot;
  const rows = cases.filter(([code]) => !district || district === code);
  byId('health-snapshot').innerHTML = `<p class="info-body"><strong>Datos históricos · SE ${week} de ${year}.</strong>
    Casos acumulados hasta esa semana. El boletín de DIRESA Piura se actualizó el ${dateText(published)}.</p>
    <table class="health-table" aria-label="Casos históricos por distrito">
      <thead><tr><th scope="col">Distrito</th><th scope="col">Dengue</th><th scope="col">Leptospirosis</th></tr></thead>
      <tbody>${rows.map(([code,dengue,lepto]) => `<tr><th scope="row">${escape(districtLabel(code))}</th><td>${dengue ?? '—'}</td><td>${lepto ?? '—'}</td></tr>`).join('')}</tbody>
    </table>
    <p class="note">El guion indica que el dato no se pudo verificar para ese distrito. Los datos del boletín pueden estar sujetos a revisión.</p>
    ${sourceLink(source,'Ver boletín original · DIRESA Piura')}`;
}

function cardMarkup(district) {
  return `<h3>${escape(districtLabel(district))}</h3>
    <p><a href="tel:106"><strong>106 · SAMU</strong></a> · <a href="tel:113"><strong>113 · Orientación MINSA</strong></a></p>
    <h4>Señales de alarma</h4>
    <p>Busca atención médica de inmediato si aparece una señal de alarma.</p>
    <ul>${health.signs.map(sign => `<li>${escape(sign)}</li>`).join('')}</ul>
    <h4>Establecimientos de salud</h4>
    <ul>${placesIn(district).map(place => `<li><strong>${escape(place.name)}</strong><br>
      ${escape(place.address)} · ${escape(place.hours || 'Horario por confirmar')}${place.phone ? ` · ${phoneLink(place.phone)}` : ''}</li>`).join('')}</ul>
    <p class="note">Horarios publicados por RENIPRESS el ${dateText(health.registry.date)}. Confirma disponibilidad con el centro.</p>
    <p class="note">Referencias: ${sourceLink(health.registry.source,'RENIPRESS')} · ${sourceLink(health.signsSource,'MINSA')}</p>`;
}

function downloadCard() {
  const district = districtSelect.value;
  const body = cardMarkup(district);
  const documentText = `<!doctype html><html lang="es-PE"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Tarjeta de salud · Alerta Chira</title>
    <style>body{font:1rem/1.55 system-ui,sans-serif;color:#193b32;margin:24px auto;max-width:640px;padding:0 16px;overflow-wrap:anywhere}a{color:#175e50}h1,h3,h4{line-height:1.25}li+li{margin-top:.45em}.note{font-size:.875rem}</style>
    <main><h1>Tarjeta de salud · Alerta Chira</h1>${body}</main></html>`;
  const url = URL.createObjectURL(new Blob([documentText], {type:'text/html;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = `alerta-chira-tarjeta-${district || 'sullana'}.html`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function updateGuideLink(code) {
  const guide=window.AlertaChiraReading?.guideUrl(code)
    ?? `./salud-facil.html?${new URLSearchParams({distrito:code})}`;
  byId('health-easy-link').href=guide;
  byId('health-quick-link').href=`${guide}#atencion-ahora`;
}

function renderDistrict(code) {
  updateGuideLink(code);
  for (const select of districtSelects) select.value = code;
  directory();
  showNotices();
  liveNotices?.render();
  showWeekly();
  showSnapshot();
  byId('health-card-content').innerHTML = cardMarkup(code);
}

function changeDistrict(event) {
  const code = event.target.value;
  const url = new URL(location.href);
  url.searchParams.set('distrito', code);
  history.replaceState(null, '', url);
  renderDistrict(code);
}

function updateNetwork() {
  byId('health-offline').hidden = navigator.onLine;
}

for (const select of districtSelects) {
  select.add(new Option('Toda la provincia', ''));
  for (const [code, name] of districtNames) select.add(new Option(name, code));
  select.addEventListener('change', changeDistrict);
}
showYears();
search.addEventListener('input', directory);
serviceSelect.addEventListener('change', directory);
diseaseSelect.addEventListener('change', showYears);
yearSelect.addEventListener('change', showWeekly);
byId('follow-district').addEventListener('click', toggleFollow);
byId('copy-feed').addEventListener('click', copyFeed);
byId('show-feed').addEventListener('click', event => {
  const panel = byId('feed-panel');
  panel.hidden = !panel.hidden;
  event.currentTarget.setAttribute('aria-expanded', String(!panel.hidden));
});
byId('download-health-card').addEventListener('click', downloadCard);
window.addEventListener('online', updateNetwork);
window.addEventListener('offline', updateNetwork);
window.addEventListener('chira-language-change', () => updateGuideLink(districtSelect.value));
window.addEventListener('pageshow', () => updateGuideLink(districtSelect.value));
renderDistrict(initialDistrict());
updateNetwork();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./sw.js').catch(() => {});
