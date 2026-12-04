/* Alerta Chira v4.2 · Supabase opcional para observaciones ambientales, solo con permiso.
   Datos clínicos, seguimiento y evaluación: exclusivamente locales; sin persistir evaluación.
   Las estimaciones de coincidencia no representan probabilidades ni diagnóstico médico.
*/
'use strict';

const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = (selector, parent = document) => Array.from(parent.querySelectorAll(selector));
const icon = (name) => `<svg class="ico" aria-hidden="true"><use href="#ic-${name}"></use></svg>`;
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const fixed = (n, digits=0) => Number(n).toFixed(digits).replace('.', ',');
const localData = window.AlertaChiraDatos;
const STORE = localData.prefix;
const {limits,load} = localData;
const peruDay = new Intl.DateTimeFormat('en-US',{timeZone:'America/Lima',year:'numeric',month:'2-digit',day:'2-digit'});
const cities = {
  'Sullana': [-4.903, -80.685], 'Bellavista': [-4.896, -80.678],
  'Marcavelica': [-4.886, -80.704], 'Querecotillo': [-4.838, -80.649],
  'Salitral': [-4.858, -80.681], 'Lancones': [-4.641, -80.549],
  'Ignacio Escudero': [-4.838, -80.878], 'Miguel Checa': [-4.901, -80.817]
};
const ecosystems = window.AlertaChiraEcosistemas;
const ROUTES = {inicio:'Inicio',...ecosystems.titles,evaluacion:'Evaluación de síntomas',territorio:'Mapa del territorio',clima:'Clima y prevención',seguimiento:'Mi seguimiento',comunidad:'Acción comunitaria',aprender:'Aprende y previene',proyecto:'Acerca del proyecto'};
const symptoms = [
  {id:'fiebre',name:'Fiebre',d:2,l:2},
  {id:'ocular',name:'Dolor detrás de los ojos',d:3,l:0},
  {id:'articular',name:'Dolor muscular o articular general',d:2,l:1},
  {id:'sarpullido',name:'Sarpullido o manchas en la piel',d:2,l:0},
  {id:'nauseas',name:'Náuseas',d:1,l:1},
  {id:'pantorrillas',name:'Dolor intenso en las pantorrillas',d:0,l:3},
  {id:'ojosrojos',name:'Ojos enrojecidos',d:0,l:2},
  {id:'ictericia',name:'Ojos o piel amarillentos (ictericia)',d:0,l:3},
  {id:'cabeza',name:'Dolor de cabeza',d:2,l:2}
];
const exposures = [
  {id:'zancudos',name:'Posibles picaduras de zancudos',d:1,l:0},
  {id:'recipientes',name:'Agua acumulada en recipientes',d:1,l:0},
  {id:'inundacion',name:'Contacto con charcos, lodo o inundaciones',d:0,l:3},
  {id:'roedores',name:'Contacto con agua o superficies posiblemente contaminadas por roedores',d:0,l:2}
];
const alarms = [
  {id:'abdominal',name:'Dolor abdominal intenso y persistente'},
  {id:'vomitos',name:'Vómitos persistentes'},
  {id:'sangrado',name:'Sangrado de encías, nariz u otro sangrado'},
  {id:'respirar',name:'Dificultad para respirar'},
  {id:'somnolencia',name:'Somnolencia intensa, confusión o decaimiento extremo'}
];
const precautions = [
  {name:'Tapar todos los recipientes de agua',detail:'Mantén tanques, baldes y depósitos protegidos.'},
  {name:'Lavar y escobillar los recipientes',detail:'Limpia sus paredes para retirar posibles huevos de mosquito.'},
  {name:'Eliminar objetos que acumulen lluvia',detail:'Voltea o retira llantas, envases y desperdicios.'},
  {name:'Protegerse de los mosquitos',detail:'Usa mosquiteros, ropa apropiada o repelente según indicaciones.'},
  {name:'Evitar charcos o aguas posiblemente contaminadas',detail:'Utiliza protección y evita el contacto con heridas.'},
  {name:'Mantener basura cerrada y controlar roedores',detail:'Conserva limpios el hogar y sus alrededores.'}
];
const quiz = [
  {q:'¿Cómo se transmite principalmente el dengue?',a:['Por picadura de mosquito infectado','Por beber agua de lluvia','Al abrazar a alguien enfermo'],correct:0,explain:'El dengue se transmite principalmente por mosquitos Aedes infectados.'},
  {q:'¿Cuál situación aumenta la exposición a leptospirosis?',a:['Usar mosquitero','Contacto con agua contaminada por orina de animales','Estar cerca de un termómetro'],correct:1,explain:'El contacto con aguas o suelos contaminados es una vía importante de exposición.'},
  {q:'¿Qué debes hacer si tienes vómitos persistentes y dolor abdominal intenso?',a:['Esperar varios días','Tomar cualquier antiinflamatorio','Buscar atención médica inmediata'],correct:2,explain:'Son signos de alarma que requieren atención sin demora.'},
  {q:'¿Qué ayuda a prevenir criaderos de mosquitos?',a:['Tapar y limpiar los depósitos de agua','Dejar envases en el patio','Almacenar agua al aire libre'],correct:0,explain:'Eliminar y cubrir depósitos reduce lugares donde se reproduce el mosquito.'}
];

function save(key, value) {
  return saveBatch({[key]:value});
}
function saveBatch(changes) {
  if (localData.saveBatch(changes)) return true;
  toast('No se guardaron los cambios: almacenamiento no disponible o lleno.');
  return false;
}

function readRows(key, valid) {
  const rows = load(key,[]);
  return Array.isArray(rows) ? rows.filter(valid) : [];
}

function readTracker() {
  return readRows('tracker', entry => entry && isoDate(entry.date) &&
    (entry.temp === null || (Number.isFinite(entry.temp) && entry.temp >= 34 && entry.temp <= 43)));
}

function validBrigade(entry) {
  return entry && typeof entry.id==='string' && typeof entry.team==='string' &&
    entry.team.length>0 && entry.team.length<100 && isoDate(entry.date) && entry.date<=localISODate() &&
    [entry.homes,entry.containers].every(count=>Number.isInteger(count) && count>=0 && count<=100000);
}

async function changeCollection(key, valid, update) {
  try {
    return await localData.exclusive(() => {
      const current = readRows(key, valid);
      const next = update(current);
      if (!next) return false;
      if (!save(key,next)) return false;
      if (key==='reports') { reports=next; renderReports(); }
      if (key==='brigades') { brigades=next; renderBrigades(); }
      return true;
    });
  } catch {
    toast('No se pudo confirmar el cambio en este navegador.');
    return false;
  }
}

function appendWithinLimit(key, rows, record) {
  if (rows.length < limits[key]) return [...rows,record];
  toast('Se alcanzó el límite de esta lista. Exporta una copia y libera espacio antes de agregar otro registro.');
  return null;
}
function isUUID(s){return typeof s==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(s);}
const requestedDistrict = new URLSearchParams(location.search).get('distrito');
const savedDistrict = load('district','Sullana');
let district = Object.hasOwn(cities,requestedDistrict) ? requestedDistrict :
  Object.hasOwn(cities,savedDistrict) ? savedDistrict : 'Sullana';
let reports = readRows('reports',validReport);
let carePlan = normalizeCarePlan(load('care-plan',null));
let consultation = null;
let tracker = readTracker();
let brigades = readRows('brigades',validBrigade);
let prevention = Array.isArray(load('prevention',[])) ? load('prevention',[]).map(Boolean).slice(0,6) : [];
let weatherCache={};
let map = null, mapMarker=null, markers=[], districtMarker=null;
const cloud = window.AlertaChiraCloud || null;
let communityReports = [];
let communityUpdated = '';
let communityLoading = false, syncBusy = false;
const deletedDuringUpload = new Set();
let pickedPoint = null;
let locationQuery = 0;
let quizIndex=0, quizScore=0, quizLocked=false;
let toastTimer;

function inTerritory([lat,lon]){
  return Number.isFinite(lat) && Number.isFinite(lon) && lat>-5.5 && lat<-4.2 && lon>-81.4 && lon<-80.1;
}
function validReport(r){
 if(!r||typeof r.id!=='string'||r.id.length>70||!Object.hasOwn(cities,r.district)||typeof r.type!=='string'||r.type.length>100)return false;
 const hasPoint=r.lat!==null&&r.lat!==undefined&&r.lon!==null&&r.lon!==undefined&&r.lat!==''&&r.lon!=='';
 if(!hasPoint)return true;
 const lat=Number(r.lat),lon=Number(r.lon);
 return inTerritory([lat,lon]);
}
function hasPoint(r){return r.geoSource==='usuario'&&r.lat!==null&&r.lat!==undefined&&r.lat!==''&&r.lon!==null&&r.lon!==undefined&&r.lon!==''&&Number.isFinite(Number(r.lat))&&Number.isFinite(Number(r.lon))&&Number(r.lat)!==0&&Number(r.lon)!==0;}

function localISODate(date=new Date()) {const parts=peruDay.formatToParts(date);const d=Object.fromEntries(parts.map(x=>[x.type,x.value]));return `${d.year}-${d.month}-${d.day}`;}
function dateLabel(iso){try{return new Date(`${iso}T12:00:00`).toLocaleDateString('es-PE',{day:'numeric',month:'short'});}catch{return iso;}}
function toast(message){const n=$('#toast');n.textContent=message;n.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>n.classList.remove('show'),3400);}
function download(text,filename,mime='text/plain'){const blob=new Blob([text],{type:mime});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
function csvSafe(value){let v=String(value??'');if (/^[\s]*[=+@\-\t\r]/.test(v))v="'"+v;return `"${v.replaceAll('"','""')}"`;}
function csvData(headers,rows){return '\uFEFF'+headers.join(',')+'\r\n'+rows.map(r=>r.map(csvSafe).join(',')).join('\r\n');}
let navigationHasMounted=false;
let pointerRoute = null;
let routeAnimation = null;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const motionReduced = () => reducedMotion.matches || document.documentElement.hasAttribute('data-reading-motion') || ['lite','offline'].includes(window.AlertaChiraMode?.value);

function animateRoute(incoming, previous) {
  const name = incoming.dataset.view;
  const views = Object.keys(ROUTES);
  const direction = views.indexOf(name) < views.indexOf(previous) ? -1 : 1;
  // Keep the evaluation form and its urgent actions outside the animation.
  const target = name === 'evaluacion' ? $('.page-heading', incoming) : incoming;
  const tokens = getComputedStyle(target);
  routeAnimation = target.animate(
    [{transform:`translate3d(${direction*9}px, 3px, 0)`, opacity:.78}, {transform:'none', opacity:1}],
    {duration:parseFloat(tokens.getPropertyValue('--motion-route')), easing:tokens.getPropertyValue('--motion-ease').trim()}
  );
}

const compactNavigation = window.matchMedia('(max-width: 850px)');
function setMobileMenu(open, restoreFocus = false, pointer = false) {
  const sidebar = $('#sidebar');
  const toggle = $('#mobile-menu');
  sidebar.toggleAttribute('data-motion', pointer);
  $('#sidebar-mask').toggleAttribute('data-motion', pointer);
  sidebar.classList.toggle('open', open);
  sidebar.inert = !open;
  if (open) {
    sidebar.setAttribute('role','dialog');
    sidebar.setAttribute('aria-modal','true');
  } else {
    sidebar.setAttribute('role','complementary');
    sidebar.removeAttribute('aria-modal');
  }
  $('#sidebar-mask').classList.toggle('open', open);
  toggle.setAttribute('aria-expanded', String(open));
  $('.workspace').inert = open;
  $('.skip-link').inert = open;
  if (open) {
    const close=$('#close-menu');
    close.focus({preventScroll:true});
    if(document.activeElement!==close)requestAnimationFrame(()=>{
      if(sidebar.classList.contains('open'))close.focus({preventScroll:true});
    });
  }
  if (restoreFocus) toggle.focus({preventScroll:true});
}
function bindMobileMenu() {
  const sidebar = $('#sidebar');
  sidebar.inert = true;
  $('#mobile-menu').addEventListener('click', event => setMobileMenu(true, false, event.detail > 0));
  $('#close-menu').addEventListener('click', event => setMobileMenu(false, true, event.detail > 0));
  $('#sidebar-mask').addEventListener('click', event => setMobileMenu(false, true, event.detail > 0));
  window.addEventListener('keydown', event => {
    if (!sidebar.classList.contains('open')) return;
    if (event.key === 'Escape') setMobileMenu(false,true);
    if (event.key !== 'Tab') return;
    const items=$$('a[href],button,select',sidebar)
      .filter(element=>!element.disabled && element.tabIndex>=0 && element.getClientRects().length);
    const index=items.indexOf(document.activeElement);
    if(event.shiftKey && index<=0){event.preventDefault();items.at(-1)?.focus();}
    else if(!event.shiftKey && index===items.length-1){event.preventDefault();items[0]?.focus();}
  });
  compactNavigation.addEventListener('change', event => {
    if (!event.matches && sidebar.classList.contains('open')) setMobileMenu(false);
    sidebar.inert = !sidebar.classList.contains('open');
  });
  sidebar.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (link?.hash === (location.hash || '#inicio') && sidebar.classList.contains('open')) {
      setMobileMenu(false, true);
    }
  });
}
function linkNavigation(){
  const route = location.hash.replace(/^#/,'').split('?')[0] || 'inicio';
  if (route === 'content' && navigationHasMounted) return;
  const view = Object.hasOwn(ROUTES, route) ? route : 'inicio';
  const previous = $('.view.active')?.dataset.view;
  const incoming = $(`[data-view="${view}"]`);
  const openReport = view === 'territorio' && territoryAction() === 'reporte';
  const reportDialog = $('#report-dialog');
  if(previous==='territorio' && !openReport && reportDialog.open)reportDialog.close();
  if (navigationHasMounted && previous === view) {
    pointerRoute = null;
    if(openReport && !reportDialog.open)$('#open-report').click();
    if(view==='territorio')void initMap();
    return;
  }
  const pointer = navigationHasMounted && pointerRoute === view && previous !== view;
  pointerRoute = null;
  routeAnimation?.cancel();
  routeAnimation = null;
  $$('.view').forEach(element => element.classList.toggle('active', element.dataset.view === view));
  const parent=ecosystems.parents[view];
  $$('[data-nav]').forEach(link => {
    const active = link.dataset.nav === view;
    const containingView = link.dataset.nav === parent;
    link.classList.toggle('active', active || containingView);
    if (active || containingView) link.setAttribute('aria-current', active?'page':'location');
    else link.removeAttribute('aria-current');
  });
  $('#care-link').hidden = view==='inicio';
  $('#crumb-title').textContent = parent ? `${ROUTES[parent]} · ${ROUTES[view]}` : ROUTES[view];
  document.title = `${ROUTES[view]} · Alerta Chira`;
  if ($('#sidebar').classList.contains('open')) setMobileMenu(false, false, pointer);
  const heading = $('h1', incoming);
  if (navigationHasMounted && heading) {
    heading.tabIndex = -1;
    heading.focus({preventScroll:true});
  }
  window.scrollTo({top:0,behavior:'instant'});
  if (!motionReduced() && pointer && view !== 'inicio') animateRoute(incoming, previous);
  navigationHasMounted = true;
  window.dispatchEvent(new CustomEvent('chira-view-change',{
    detail:{view,pointer},
  }));
  if(view==='territorio'){
    if(openReport)$('#open-report').click();
    void initMap();
    if(cloud?.configured && !communityUpdated)loadCommunityReports();
  }
  if(view==='clima')getWeather();
}
function setDistrict(name){
  if(!Object.hasOwn(cities,name))return;
  if(!save('district',name)){$('#district-select').value=district;return;}
  district=name;
  $('#district-select').value=name;
  $('#report-district').value=name;
  $('#home-district').textContent=name;
  $('#territory-district').textContent=name;
  updateCareLinks();
  locationQuery++;
  $('#my-location').disabled=false;
  $('#location-status').textContent='';
  setMapPoint(null);
  if(map){
    map.setView(cities[district],district==='Lancones'?12:13,{animate:false});
    drawDistrictMarker();
  }
  renderReports();
  showWeather();
  getWeather();
  window.dispatchEvent(new Event('chira-district-change'));
}
function handleConnection(){const online=navigator.onLine&&!window.AlertaChiraMode?.local;$('#connection-label').textContent=online?'Con conexión':'Sin conexión';$('.status-dot').classList.toggle('offline',!online);}

function renderChecks(items,id,kind){$(id).innerHTML=items.map(item=>`<label class="choice"><input type="checkbox" data-kind="${kind}" value="${esc(item.id)}"><span>${esc(item.name)}</span></label>`).join('');}
function evalChoices(){const selected=new Set($$('input[data-kind]:checked').map(el=>el.value));return selected;}
function evalSummary(){
 const chosen=evalChoices(), symptomCount=symptoms.filter(s=>chosen.has(s.id)).length,exposureCount=exposures.filter(s=>chosen.has(s.id)).length;
 const danger=alarms.filter(a=>chosen.has(a.id));
 $('#eval-selection-summary').textContent=`${symptomCount} ${symptomCount===1?'síntoma':'síntomas'} · ${exposureCount} ${exposureCount===1?'exposición':'exposiciones'} · ${danger.length} ${danger.length===1?'alarma':'alarmas'} marcadas. Esta selección no se almacena.`;
 const hasUrgent=danger.length>0||chosen.has('ictericia');
 const n=$('#eval-live-warning');
 n.hidden=!hasUrgent;
 const alert=$('#eval-live-warning-text');
 const warning=hasUrgent?'Se ha marcado una posible señal de alarma. Busca atención médica inmediata.':'';
 if(alert.textContent!==warning)alert.textContent=warning;
}
function evaluate(event){
 const chosen=evalChoices(),daysText=$('#eval-days').value,days=daysText===''?null:Number(daysText),vulnerable=$('#eval-vulnerable').value;
 if(days!==null&&(!Number.isInteger(days)||days<0||days>60)){toast('Ingresa entre 0 y 60 días o deja el campo vacío.');$('#eval-days').focus();return;}
 const danger=alarms.filter(a=>chosen.has(a.id)),ictericia=chosen.has('ictericia');
 const markedSymptoms=symptoms.filter(s=>chosen.has(s.id));const markedExposures=exposures.filter(s=>chosen.has(s.id));
 const hasSymptom=markedSymptoms.length>0,needsCare=danger.length>0||ictericia;
 const all=[...symptoms,...exposures], total=key=>all.reduce((n,e)=>n+(e[key]||0),0), sum=key=>all.filter(e=>chosen.has(e.id)).reduce((n,e)=>n+(e[key]||0),0);
 const pointsD=sum('d'),pointsL=sum('l');
 const d=hasSymptom?Math.round(100*pointsD/total('d')):0,l=hasSymptom?Math.round(100*pointsL/total('l')):0;
 const sparse=markedSymptoms.length<2;let headline,summary,urgency;
 if(needsCare){headline='Atención inmediata: hay señales de alarma';summary='Alguna respuesta señala una situación potencialmente grave. Busca atención médica de inmediato aunque los índices sean bajos.';urgency='urgente';}
 else if(!hasSymptom){headline='Marca los síntomas que presenta la persona';summary='Sin síntomas seleccionados no se pueden calcular índices. La exposición por sí sola no confirma ninguna enfermedad.';urgency='pendiente';}
 else if(vulnerable!=='no'){headline='Solicita valoración médica pronta';summary='Se indicó una condición que necesita atención especial; no tomes decisiones basándote en los porcentajes.';urgency='especial';}
 else if(sparse){headline='Información limitada: requiere valoración';summary='Se ha marcado un solo síntoma. Los resultados son poco informativos y pueden corresponder a muchas causas distintas.';urgency='pendiente';}
 else{headline='Compara tus respuestas y consulta a un profesional';summary='Las manifestaciones se superponen entre enfermedades y no permiten saber la causa sin una evaluación sanitaria.';urgency='orientacion';}
 const redFlags=[...danger.map(a=>a.name),...(ictericia?['Ojos o piel amarillentos (ictericia)']:[])];
 const urgentBox=needsCare?`<div class="alarm-result" role="alert"><strong>${icon('alert')} Atención médica inmediata</strong><p>${esc(redFlags.join(' · '))}. Acude al establecimiento de salud más cercano. Puedes llamar al 106 para pedir ayuda de emergencia en Piura.</p><div class="care-actions"><a class="button care-urgent" data-care-link href="${healthDirectoryUrl()}">Buscar atención</a><a class="button outline" href="tel:106">Llamar al 106</a></div></div>`:'';
 const bar=(label,cls,value,score,max)=>`<div class="result-bar ${cls}"><div><span>Coincidencia educativa con ${label}</span><strong>${value}%</strong></div><div class="bar-base" aria-hidden="true"><div class="bar-fill" style="transform:scaleX(${value / 100})"></div></div><small>${score} de ${max} puntos de la lista educativa</small></div>`;
 const totals=hasSymptom?`${bar('dengue','dengue',d,pointsD,total('d'))}${bar('leptospirosis','lepto',l,pointsL,total('l'))}`:'<div class="result-disclaimer">No hay porcentajes porque no se han indicado síntomas. Una exposición por sí sola no demuestra infección.</div>';
 const evidence=(key)=>[...markedSymptoms,...markedExposures].filter(x=>x[key]>0).sort((a,b)=>b[key]-a[key]).map(x=>`<li><span>${esc(x.name)}</span><strong>+${x[key]} pt${x[key]===1?'':'s'}</strong></li>`).join('')||'<li><span>No se han marcado señales asociadas de esta lista</span></li>';
 const details=hasSymptom?`<details class="result-details"><summary>¿Por qué aparecen estos porcentajes?</summary><p>Los puntos se suman únicamente de las respuestas marcadas. Cada enfermedad usa una lista con un total distinto. Esta es una fórmula educativa propia, sin calibración clínica.</p><div class="evidence-columns"><div><h4>Dengue · ${pointsD} puntos</h4><ul>${evidence('d')}</ul></div><div><h4>Leptospirosis · ${pointsL} puntos</h4><ul>${evidence('l')}</ul></div></div></details>`:'';
 const context=markedExposures.length?`<p class="context-note"><strong>Exposiciones seleccionadas:</strong> ${esc(markedExposures.map(x=>x.name).join(' · '))}. Son antecedentes, no pruebas de infección.</p>`:'';
 const timeNote=days!==null?`<p class="context-note"><strong>Evolución:</strong> ${days} ${days===1?'día':'días'} desde el inicio. Si la fiebre baja y la persona empeora, busca atención inmediata.</p>`:'';
 const summaryCare=vulnerable!=='no'?'<p class="context-note"><strong>Atención especial:</strong> indica esta condición al personal sanitario.</p>':'';
 const action=needsCare?'Acude ahora a un servicio de urgencias. No esperes por la evaluación.':!hasSymptom?'Marca los síntomas reales y vuelve a evaluar.': 'Busca evaluación profesional si tienes fiebre u otros síntomas, especialmente tras exposición a zancudos o aguas contaminadas. Evita automedicarte con ibuprofeno o aspirina si se sospecha dengue.';
 const panel=$('#result-panel');
 const keyboard = event.detail === 0;
 const animateBars = !keyboard && !motionReduced() && !needsCare && hasSymptom;
 const previousBars = animateBars ? $$('.bar-fill', panel).map(fill => getComputedStyle(fill).transform) : [];
 panel.innerHTML=`<div class="result-head"><span class="tiny-tag">RESULTADO EDUCATIVO · NO DIAGNÓSTICO</span><h3>${esc(headline)}</h3><p>${esc(summary)}</p></div>${urgentBox}${totals}${hasSymptom?'<div class="result-disclaimer"><strong>Cómo interpretarlos:</strong> porcentaje de puntos obtenidos respecto de cada lista, NO probabilidad de infección. Un 0 % no descarta enfermedades y ambos índices pueden estar elevados a la vez.</div>':''}${details}${context}${timeNote}${summaryCare}<div class="result-next ${urgency==='urgente'?'urgent':''}"><span class="tiny-tag">QUÉ HACER AHORA</span><p>${esc(action)}</p><a data-care-link href="${healthDirectoryUrl()}">Buscar atención en Sullana ${icon('arrow')}</a></div><div class="result-actions"><button class="button outline" id="print-eval" type="button" data-consult="evaluacion">${icon('download')} Preparar ficha para consulta</button><button class="button subtle" type="button" id="repeat-eval">${icon('refresh')} Repetir</button></div>`;
 $('#repeat-eval').addEventListener('click',clearEval);

 const heading = $('.result-head h3', panel);
 if (keyboard) {
   heading.tabIndex = -1;
   heading.focus({preventScroll:true});
 }
 const top = panel.getBoundingClientRect().top;
 if (top < 95 || top > window.innerHeight / 2 || compactNavigation.matches) {
   panel.scrollIntoView({behavior:'instant', block:'start'});
 }
 if (animateBars) {
   $$('.bar-fill', panel).forEach((fill, index) => {
     const from = previousBars[index] ?? 'scaleX(0)';
     const to = fill.style.transform;
     const oldScale = new DOMMatrixReadOnly(from).a;
     const newScale = new DOMMatrixReadOnly(to).a;
     if (Math.abs(oldScale - newScale) < .001) return;
     const motion = getComputedStyle(fill);
     fill.animate([{transform:from}, {transform:to}], {
       duration: Number.parseFloat(motion.getPropertyValue('--motion-result')),
       easing: motion.getPropertyValue('--motion-ease').trim(),
     });
   });
 }
}

function clearEval(){$$('input[data-kind]').forEach(input=>input.checked=false);$('#eval-days').value='';$('#eval-vulnerable').value='no';$('#result-panel').innerHTML=`<div class="result-empty"><span class="result-empty-icon">${icon('heart')}</span><h3>Tu orientación aparecerá aquí</h3><p>Completa las preguntas y revisa los indicadores comparativos de síntomas.</p><div class="tiny-line"></div><small>Los datos de esta evaluación no se guardan automáticamente.</small></div>`;evalSummary();}
function healthDirectoryUrl(){
  return './salud.html?'+new URLSearchParams({distrito:district})+'#lugares';
}
function updateCareLinks(){
  for(const link of $$('[data-care-link]'))link.href=healthDirectoryUrl();
  const query=new URLSearchParams({distrito:district});
  for(const link of $$('[data-easy-link]')){
    const section=link.dataset.easyLink;
    link.href=window.AlertaChiraReading?.guideUrl(district,section)
      ?? `./salud-facil.html?${query}${section?`#${section}`:''}`;
  }
}
function isoDate(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  const test=new Date(`${value}T12:00:00Z`);
  return Number.isFinite(test.getTime())&&test.toISOString().slice(0,10)===value;
}
function readableCareDate(value){
  return new Intl.DateTimeFormat('es-PE',{
    day:'numeric',month:'long',year:'numeric',timeZone:'America/Lima'
  }).format(new Date(`${value}T12:00:00-05:00`));
}
function normalizeCarePlan(value){
  if(!value||typeof value!=='object')return null;
  const instructions=typeof value.instructions==='string'?value.instructions.trim().slice(0,600):'';
  const nextDate=isoDate(value.nextDate)?value.nextDate:'';
  const visitDate=isoDate(value.visitDate)&&value.visitDate<=localISODate()?value.visitDate:'';
  return instructions||nextDate||visitDate?{instructions,nextDate,visitDate}:null;
}
function renderCarePlan(status=''){
  $('#care-instructions').value=carePlan?.instructions||'';
  $('#care-next-date').value=carePlan?.nextDate||'';
  $('#care-visit-date').value=carePlan?.visitDate||'';
  $('#care-visit-date').max=localISODate();
  $('#clear-care-plan').hidden=!carePlan;
  $('#care-calendar').hidden=!carePlan?.nextDate;
  $('#care-calendar-hint').hidden=!carePlan?.nextDate;
  $('#care-plan-status').textContent=[
    status,
    carePlan?.nextDate?`Próximo control anotado: ${readableCareDate(carePlan.nextDate)}.`:''
  ].filter(Boolean).join(' ');
}
function saveCarePlan(event){
  event.preventDefault();
  const next=normalizeCarePlan({
    instructions:$('#care-instructions').value,nextDate:$('#care-next-date').value,
    visitDate:$('#care-visit-date').value
  });
  if(!next){$('#care-plan-status').textContent='Agrega una indicación o una fecha para guardar el seguimiento.';return;}
  if(!save('care-plan',next))return;
  carePlan=next;
  renderCarePlan('Seguimiento guardado en esta página.');
  renderHealthTimeline();
}
function clearCarePlan(){
  if(!confirm('¿Eliminar las indicaciones y la fecha del control de este navegador?'))return;
  if(!save('care-plan',null))return;
  carePlan=null;
  renderCarePlan('Seguimiento eliminado.');
  renderHealthTimeline();
}
function downloadCareCalendar(){
  if(!carePlan?.nextDate)return;
  const day=carePlan.nextDate.replaceAll('-','');
  const timestamp=new Date().toISOString().replace(/[-:]|\.\d{3}/g,'');
  const lines=[
    'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Alerta Chira//Calendario de salud//ES',
    'BEGIN:VEVENT',`UID:recordatorio-${day}@alertachira.local`,`DTSTAMP:${timestamp}`,
    `DTSTART;VALUE=DATE:${day}`,'SUMMARY:Recordatorio',
    'END:VEVENT','END:VCALENDAR',''
  ];
  download(lines.join('\r\n'),'alerta-chira-control.ics','text/calendar;charset=utf-8');
}
function openConsultation(source, pointer){
  const chosen=source==='evaluacion'?evalChoices():new Set();
  const names=items=>items.filter(item=>chosen.has(item.id)).map(item=>item.name);
  consultation={
    symptoms:names(symptoms),exposures:names(exposures),alerts:names(alarms)
  };
  $('#consult-onset').value='';
  const daysValue=$('#eval-days').value;
  if(source==='evaluacion'&&/^\d{1,2}$/.test(daysValue)&&Number(daysValue)<=60){
    const assumed=new Date(`${localISODate()}T12:00:00Z`);
    assumed.setUTCDate(assumed.getUTCDate()-Number(daysValue));
    $('#consult-onset').value=assumed.toISOString().slice(0,10);
  }
  $('#consult-onset').max=localISODate();
  $('#consult-note').value='';
  $('#consult-temperatures').disabled=!tracker.some(entry=>Number.isFinite(entry.temp));
  $('#consult-temperatures').checked=!$('#consult-temperatures').disabled;
  $('.consult-fields').hidden=false;
  renderConsultation();
  const dialog=$('#consult-dialog');
  dialog.toggleAttribute('data-motion',pointer);
  dialog.showModal();
}
function consultationText(){
  if(!consultation)return '';
  if(typeof consultation.restored==='string')return consultation.restored;
  const lines=['Ficha para la consulta · Alerta Chira','Datos anotados por la persona',''];
  const onset=$('#consult-onset').value;
  const note=$('#consult-note').value.trim();
  if(isoDate(onset)&&onset<=localISODate())lines.push(`Inicio de los síntomas: ${readableCareDate(onset)}`);
  if(consultation.symptoms.length)lines.push(`Síntomas marcados: ${consultation.symptoms.join(', ')}`);
  if(consultation.alerts.length)lines.push(`Señales marcadas: ${consultation.alerts.join(', ')}`);
  if(consultation.exposures.length)lines.push(`Posibles exposiciones: ${consultation.exposures.join(', ')}`);
  if(note)lines.push(`Notas para la consulta: ${note}`);
  if($('#consult-temperatures').checked){
    const readings=tracker.filter(entry=>Number.isFinite(entry.temp)).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,14);
    if(readings.length)lines.push('','Temperaturas anotadas:',...readings.map(entry=>`• ${entry.date}: ${fixed(entry.temp,1)} °C`));
  }
  if(lines.length===3)lines.push('Aún no hay datos seleccionados para la ficha.');
  return lines.join('\n');
}
function renderConsultation(){
  $('#consult-preview').textContent=consultationText();
}
function printConsultation(){
  if(!$('#consult-onset').reportValidity())return;
  const sheet=$('#consult-print-sheet');
  sheet.textContent=consultationText();
  sheet.removeAttribute('aria-hidden');
  document.body.dataset.consultPrint='true';
  window.print();
}
function clearConsultPrint(){
  delete document.body.dataset.consultPrint;
  $('#consult-print-sheet').textContent='';
  $('#consult-print-sheet').setAttribute('aria-hidden','true');
}
function bindHealth(){
  $('#care-plan-form').addEventListener('submit',saveCarePlan);
  $('#clear-care-plan').addEventListener('click',clearCarePlan);
  $('#care-calendar').addEventListener('click',downloadCareCalendar);
  $('#content').addEventListener('click',event=>{
    const button=event.target.closest('[data-consult]');
    if(button)openConsultation(button.dataset.consult,event.detail>0);
  });
  const dialog=$('#consult-dialog');
  dialog.addEventListener('input',renderConsultation);
  dialog.querySelector('button[type="submit"]').addEventListener('click',event=>{
    dialog.toggleAttribute('data-motion',event.detail>0);
  });
  dialog.addEventListener('cancel',()=>dialog.removeAttribute('data-motion'));
  dialog.addEventListener('close',()=>{
    consultation=null;
    $('#consult-preview').textContent='';
    $('#consult-note').value='';
    clearConsultPrint();
  });
  $('#consult-print-button').addEventListener('click',printConsultation);
  window.addEventListener('afterprint',clearConsultPrint);
  $('#consult-download').addEventListener('click',()=>{
    if($('#consult-onset').reportValidity())void downloadPrivateBackup({
      project:'Alerta Chira',version:5,scope:'consultation',text:consultationText(),
    });
  });
  if(navigator.share){
    $('#consult-share').hidden=false;
    $('#consult-share').addEventListener('click',async()=>{
      if(!$('#consult-onset').reportValidity())return;
      try{await navigator.share({title:'Ficha para la consulta',text:consultationText()});}
      catch(error){if(error.name!=='AbortError')toast('No se pudo compartir. Puedes descargar una copia cifrada de la ficha.');}
    });
  }
}

function updateGoogleMapsLink(point = pickedPoint || cities[district]){
  const query = new URLSearchParams({api:'1', query:point.join(',')});
  $('#google-map-link').href = `https://www.google.com/maps/search/?${query}`;
}

function setMapPoint(point, showPopup = false){
  pickedPoint = point;
  updateGoogleMapsLink();
  updateReportCoordinateLabel();
  if(!map)return;
  if(mapMarker)mapMarker.remove();
  mapMarker = point ? L.circleMarker(point,{
    radius:10,color:'#147d75',weight:3,fillColor:'#83e9c1',fillOpacity:.8
  }).addTo(map).bindPopup('Punto aproximado para tu reporte') : null;
  if(showPopup && mapMarker)mapMarker.openPopup();
}

let leafletRequest;
async function initMap(force=false){
  const launch=$('#lite-load-territory');
  if(!force&&['lite','offline'].includes(window.AlertaChiraMode?.value)&&!map&&!leafletRequest){
    if(launch)launch.hidden=window.AlertaChiraMode.local;
    $('#map-status').textContent='Consulta los distritos en el listado de Chira Atlas o carga el mapa cuando lo necesites.';
    return;
  }
  if(launch)launch.hidden=true;
  const el = $('#territory-map');
  if(!el.clientWidth)return;
  if(map){
    map.invalidateSize({debounceMoveend:true});
    focusTerritoryAction();
    return;
  }
  const status = $('#map-status');
  if(!window.L){
    status.textContent='Preparando el mapa interactivo…';
    el.setAttribute('aria-busy','true');
    try {
      leafletRequest ??= new Promise((resolve,reject)=>{
        const style=document.createElement('link');
        style.rel='stylesheet';style.href='./vendor/leaflet/leaflet.css';
        document.head.append(style);
        const script=document.createElement('script');
        script.src='./vendor/leaflet/leaflet.js';
        script.onload=resolve;
        script.onerror=()=>{script.remove();style.remove();reject(new Error('Leaflet no disponible'));};
        document.head.append(script);
      });
      await leafletRequest;
    } catch {
      leafletRequest=null;
      status.textContent='No se pudo cargar el mapa integrado. Puedes abrir Google Maps o registrar por distrito.';
      return;
    } finally {
      el.setAttribute('aria-busy','false');
    }
    if(map||!el.clientWidth)return;
  }
  map = L.map(el,{
    zoomControl:true,scrollWheelZoom:false,
    zoomAnimation:!motionReduced(),markerZoomAnimation:!motionReduced()
  }).setView(pickedPoint || cities[district],pickedPoint?15:13);
  window.AlertaChiraZones?.mount(map,updateGoogleMapsLink);
  if($('#territory-boundaries')){
    import('./cartografia.mjs').then(({addTerritorialLayer})=>addTerritorialLayer(map,L,{
      checkbox:$('#territory-boundaries'),status:$('#territory-boundaries-status'),
      selected:()=>district,
    })).catch(()=>{$('#territory-boundaries-status').textContent='Límites distritales no disponibles.';});
  }
  const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
    attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    maxZoom:19
  });
  let tileFailed = false;
  const loading = $('#map-loading');
  const showMapLoading = pending => {
    el.setAttribute('aria-busy',String(pending));
    loading.hidden = !pending;
  };
  tiles.on('loading', () => {
    tileFailed=false;
    showMapLoading(true);
    status.textContent='Cargando mapa base…';
  });
  tiles.on('tileerror', () => {
    tileFailed=true;
    showMapLoading(false);
    status.textContent='No cargó parte del mapa base. Puedes abrir Google Maps o volver a intentarlo con conexión.';
  });
  tiles.on('load', () => {
    showMapLoading(false);
    if(!tileFailed)status.textContent='';
  });
  const updateTiles = () => {
    if(window.AlertaChiraPrivacy?.allows('map')){
      if(!map.hasLayer(tiles))tiles.addTo(map);
    } else {
      tiles.remove();
      tileFailed=false;
      showMapLoading(false);
      status.textContent='Mapa base en pausa. Puedes buscar, marcar puntos y consultar zonas.';
    }
  };
  window.addEventListener('online', () => { if(tileFailed && map.hasLayer(tiles))tiles.redraw(); });
  window.addEventListener('chira-privacy-change',updateTiles);
  updateTiles();
  const resize = new ResizeObserver(() => {
    if(el.clientWidth)map.invalidateSize({debounceMoveend:true});
  });
  resize.observe(el);
  map.on('click', event => {
    if(window.AlertaChiraZones?.handleMapClick(event.latlng))return;
    const point = [Number(event.latlng.lat.toFixed(3)), Number(event.latlng.lng.toFixed(3))];
    if(!inTerritory(point)){
      $('#location-status').textContent='Selecciona un punto dentro del área de reportes.';
      return;
    }
    locationQuery++;
    $('#my-location').disabled=false;
    setMapPoint(point,true);
    $('#location-status').textContent='Punto aproximado seleccionado. Usa «Crear reporte» para guardarlo.';
  });
  drawDistrictMarker();
  drawReports();
  if(pickedPoint)setMapPoint(pickedPoint);
  focusTerritoryAction();
  void window.AlertaChiraZones?.refresh();
}
function territoryAction(){
  return new URLSearchParams(location.hash.split('?')[1]).get('accion');
}
function focusTerritoryAction() {
  if(territoryAction()==='zona'){
    $('#zone-pick').focus({preventScroll:true});
    $('#zone-pick').scrollIntoView({behavior:'instant',block:'center'});
  }else{
    window.AlertaChiraZones?.focusFromLink();
  }
}
function drawDistrictMarker(){
  if(!map)return;
  if(districtMarker)districtMarker.remove();
  districtMarker=L.circleMarker(cities[district],{
    radius:8,color:'#0f625d',weight:3,fillColor:'#fff',fillOpacity:1
  }).addTo(map).bindPopup(`<b>${esc(district)}</b><br>Centro referencial del distrito.`);
}
function drawReports(){
 if(!map || typeof L==='undefined')return;
 markers.forEach(m=>map.removeLayer(m)); markers=[];
 for(const r of reports){
  if(!hasPoint(r))continue;
  const marker=L.circleMarker([Number(r.lat),Number(r.lon)],{radius:7,color:'#ce8854',fillColor:'#efae77',fillOpacity:.85,weight:2}).addTo(map)
   .bindPopup(`<b>Tu registro privado · no verificado</b><br>${esc(r.type)}<br>${esc(r.district)}<br>${esc(r.description||'Sin descripción')}`);
  markers.push(marker);
 }
 for(const r of communityReports){
  if(!Number.isFinite(r.approx_lat)||!Number.isFinite(r.approx_lon))continue;
  const marker=L.circleMarker([r.approx_lat,r.approx_lon],{radius:9,color:'#117d75',fillColor:'#30b5a1',fillOpacity:.68,weight:2}).addTo(map)
   .bindPopup(`<b>Observación ciudadana revisada</b><br>${esc(r.category)}<br>${esc(r.district)}<br>Punto generalizado · no es un caso médico ni una alerta oficial`);
  markers.push(marker);
 }
}
function updateReportCoordinateLabel(){if(!$('#report-coords'))return;$('#report-coords').textContent=pickedPoint?`Ubicación aproximada seleccionada: ${pickedPoint[0]}, ${pickedPoint[1]} (redondeada).`:'Sin punto elegido: el reporte se guardará por distrito y NO aparecerá como marcador. Puedes seleccionar una ubicación aproximada en el mapa.';}
function reportStateLabel(r){
 if(r.status==='envio-solicitado-no-verificado'&&!r.cloudRequested)return 'Copia solicitada antes a Netlify Forms';
 if(r.importedPending)return 'Restaurado sin enviar · requiere autorización';
 if(!r.cloudRequested)return 'Solo local';
 if(r.cloudId){
  if(r.cloudState==='referencia-importada-sin-verificar')return 'Copia remota importada · estado sin verificar';
  if(r.cloudState==='aprobado')return communityUpdated?'Publicado · estado consultado esta sesión':'Última aprobación conocida · sin verificar ahora';
  if(r.cloudState==='rechazado')return communityUpdated?'No aprobado para difusión':'Último rechazo conocido · sin verificar ahora';
  return 'Recibido · en revisión';
 }
 return cloud?.configured ? 'En cola de envío' : 'En cola · falta configurar Supabase';
}
function renderReports(){
 const list=$('#report-list');$('#home-reports').textContent=String(reports.length);$('#territory-count').textContent=`${reports.length} ${reports.length===1?'reporte':'reportes'}`;
 const needle=($('#report-search')?.value||'').trim().toLowerCase(),filter=$('#report-filter')?.value||'todos';
 const visible=[...reports].reverse().filter(r=>(filter==='todos'||r.type===filter)&&(!needle||`${r.type} ${r.description||''} ${r.district}`.toLowerCase().includes(needle)));
 if(!visible.length){list.innerHTML=`<div class="empty-state">${icon('map')}<strong>${reports.length?'No hay resultados con esos filtros':'Aún no hay observaciones'}</strong><p>${reports.length?'Modifica la búsqueda o el filtro.':'Crea un reporte ambiental privado para comenzar tu registro.'}</p></div>`;drawReports();return;}
 list.innerHTML=visible.map(r=>`<div class="report-item"><div><div><strong>${esc(r.type)}</strong><small>${esc(r.district)} · ${esc(dateLabel(r.date))} · ${esc(reportStateLabel(r))} · observación ciudadana</small></div><button type="button" data-delete-report="${esc(r.id)}" title="Eliminar reporte" aria-label="Eliminar reporte">${icon('trash')}</button></div><p>${esc(r.description||'Sin referencia adicional')}</p><small class="report-geostatus">${hasPoint(r)?'Punto aproximado seleccionado · marcador local':'Solo distrito · sin marcador geográfico'}</small></div>`).join('');drawReports();
}

async function saveReport(event){
 event.preventDefault();
 const type=$('#report-type').value,description=$('#report-description').value.trim().slice(0,160),where=$('#report-district').value;
 if(!Object.hasOwn(cities,where)){toast('Distrito no válido');return;}
 const sendCopy=cloud?.configured===true && $('#report-send').checked;
 if($('#report-send').checked&&!cloud?.configured){toast('El envío comunitario está desactivado. Solo se guardará de forma local.');return;}
 const point=pickedPoint&&where===district?pickedPoint:null;
 const r={id:`r-${typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():`${Date.now()}-${Math.floor(Math.random()*99999)}`}`,date:localISODate(),district:where,type,description,lat:point?Number(point[0].toFixed(3)):null,lon:point?Number(point[1].toFixed(3)):null,status:'local-no-verificado',geoSource:point?'usuario':'distrito',cloudRequested:sendCopy,cloudId:null,cloudState:sendCopy?'pendiente-local':null};
 if(!Array.from($('#report-type').options).some(option=>option.value===type)||!validReport(r)){toast('El reporte tiene datos inválidos; revisa la ubicación.');return;}
 if(!await changeCollection('reports',validReport,rows=>appendWithinLimit('reports',rows,r)))return;
 $('#report-dialog').removeAttribute('data-motion');$('#report-dialog').close();$('#report-description').value='';$('#report-send').checked=false;setMapPoint(null);$('#location-status').textContent='';
 if(mapMarker&&map){map.removeLayer(mapMarker);mapMarker=null;}
 if(!sendCopy){toast('Observación guardada en este dispositivo; no se compartió.');return;}
 toast('Guardada localmente y pendiente de enviar. Usa «Sincronizar reportes».');
 // Con una sesión existente se puede enviar, pero nunca se crea una identidad automáticamente.
 if(navigator.onLine)syncPendingReports();
}

async function syncPendingReports(interactive=false){
 if(syncBusy||!cloud?.configured||!navigator.onLine)return;
 const queue=readRows('reports',validReport).filter(r=>r.cloudRequested&&!r.cloudId&&!r.importedPending);
 if(!queue.length){if(interactive)toast('No hay reportes nuevos esperando envío.');return;}
 if(interactive){
  try{await cloud.beginIdentity();}catch(e){toast('No se pudo verificar el envío: '+String(e?.message||'').slice(0,100));return;}
 }
 const identity=await cloud.currentIdentity().catch(()=>null);
 if(!identity){if(interactive)toast('Necesitas completar la verificación para enviar reportes.');return;}
 syncBusy=true;let successes=0,failures=0,persistFailures=0;
 for(const r of queue){
  if(!readRows('reports',validReport).some(x=>x.id===r.id&&!x.cloudId))continue;
  try {
   const response=await cloud.submit(r);
   let missing=false;
   const saved=await changeCollection('reports',validReport,rows=>{
    if(!rows.some(x=>x.id===r.id)){missing=true;return null;}
    return rows.map(x=>x.id===r.id?{...x,cloudId:response.id,cloudState:response.state||'pendiente',status:'en-revision'}:x);
   });
   if(missing){
    try{await cloud.deleteMine(response.id);}catch{toast('Revisa un envío eliminado que quedó en el servidor.');}
    continue;
   }
   if(saved)successes++;else persistFailures++;
  }catch(e){failures++;console.warn('Alerta Chira: envío:',e?.message||e);}
 }
 syncBusy=false;renderReports();
 if(persistFailures)toast('Recibido en servidor, pero no se guardó la confirmación local. Exporta tu copia y libera espacio.');
 else if(successes)toast(`${successes} observación(es) recibida(s) para moderación. No son casos confirmados.`);
 else if(failures)toast('No se pudo confirmar el envío; los reportes siguen en este dispositivo.');
}

function communityStatus(message){const box=$('#community-status');if(box)box.textContent=message;}
function renderCommunityReports(){
 const list=$('#community-report-list');if(!list)return;
 $('#community-count').textContent=String(communityReports.length);
 if(!communityReports.length){list.innerHTML='<p class="community-empty">Aún no hay observaciones comunitarias aprobadas para mostrar.</p>';drawReports();return;}
 list.innerHTML=communityReports.slice(0,25).map(r=>`<div class="community-entry"><span class="community-entry-icon">${icon('check')}</span><div><strong>${esc(r.category)}</strong><small>${esc(r.district)} · ${esc(r.observed_on||'Fecha no disponible')} · revisado para publicación</small></div></div>`).join('');
 drawReports();
}
async function loadCommunityReports(){
 if(communityLoading)return;
 if(!cloud?.configured){communityStatus('Modo local. Para mostrar reportes aprobados, configura Supabase.');return;}
 if(!navigator.onLine){communityStatus(communityUpdated?'Sin conexión · se muestra la última consulta de esta sesión':'Sin conexión. Solo se muestran tus reportes locales.');return;}
 communityLoading=true;communityStatus('Consultando observaciones revisadas...');
 try{
  const data=await cloud.publicReports();
  communityReports=data.filter(r=>r&&Object.hasOwn(cities,r.district)&&typeof r.category==='string'&&r.category.length<=100).map(r=>({
   ...r,approx_lat:r.approx_lat===null?null:Number(r.approx_lat),approx_lon:r.approx_lon===null?null:Number(r.approx_lon)
  }));
  communityUpdated=new Date().toISOString();
  communityStatus(`Consulta realizada: ${new Date(communityUpdated).toLocaleString('es-PE',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}. No son casos clínicos.`);
  renderCommunityReports();
  const statuses=await cloud.myStatuses();
  if(statuses.length){
   const ids=new Map(statuses.map(r=>[r.local_id,r]));
   await changeCollection('reports',validReport,rows=>rows.map(r=>{
    const own=ids.get(r.id);
    return own?{...r,cloudRequested:true,cloudId:own.id,cloudState:own.estado,importedPending:false}:r;
   }));
  }
 }catch(e){communityStatus(`No fue posible consultar Supabase. ${e?.message||'Verifica la configuración.'}`);}
 finally{communityLoading=false;}
}

async function deleteReportById(id){
 const r=readRows('reports',validReport).find(x=>x.id===id);if(!r)return;
 if(syncBusy){toast('Hay una sincronización activa. Inténtalo después para evitar envíos simultáneos.');return;}
 if(r.status==='envio-solicitado-no-verificado'&&!r.cloudId){
  if(!confirm('Este reporte antiguo pudo llegar a Netlify Forms. El borrado aquí no elimina esa copia remota. ¿Continuar?'))return;
 }
 if(r.cloudId){
  if(!confirm('¿Borrar del servidor y del dispositivo? Necesitas la sesión original para confirmar el borrado remoto.'))return;
  try {await cloud.deleteMine(r.cloudId);}catch(e){toast('Borrado remoto no confirmado: '+String(e?.message||'').slice(0,95));return;}
 }
 if(!await changeCollection('reports',validReport,rows=>rows.filter(x=>x.id!==id)))return;
 toast('Observación eliminada de este dispositivo'+(r.cloudId?' y del servidor.':'.'));
}

function exportReports(){reports=readRows('reports',validReport);if(!reports.length){toast('Todavía no hay reportes para exportar.');return;}download(csvData(['Fecha','Distrito','Tipo','Referencia','Latitud aproximada','Longitud aproximada','Estado'],reports.map(r=>[r.date,r.district,r.type,r.description,hasPoint(r)?r.lat:'',hasPoint(r)?r.lon:'','Local / no verificado'])),`alerta-chira-reportes-${localISODate()}.csv`,'text/csv;charset=utf-8');}
function getMyLocation(){
  const status = $('#location-status');
  const button = $('#my-location');
  if(!window.isSecureContext || !navigator.geolocation){
    status.textContent='La ubicación requiere un sitio HTTPS o localhost. Puedes elegir un punto en el mapa.';
    return;
  }
  const query = ++locationQuery;
  button.disabled = true;
  status.textContent='Solicitando ubicación…';
  navigator.geolocation.getCurrentPosition(position => {
    if(query!==locationQuery)return;
    button.disabled=false;
    const {latitude, longitude, accuracy} = position.coords;
    if(!Number.isFinite(latitude) || !Number.isFinite(longitude)){
      status.textContent='El dispositivo no devolvió una ubicación válida.';
      return;
    }
    const point = [Number(latitude.toFixed(3)),Number(longitude.toFixed(3))];
    if(!inTerritory(point)){
      setMapPoint(null);
      updateGoogleMapsLink(point);
      status.textContent='Tu ubicación está fuera del área de reportes. Puedes verla en Google Maps.';
      return;
    }
    setMapPoint(point);
    initMap();
    if(map)map.setView(point,Number.isFinite(accuracy) && accuracy>800?13:15,{animate:false});
    status.textContent=map
      ? 'Ubicación aproximada centrada. Solo se guarda si creas un reporte.'
      : 'Ubicación aproximada disponible. Pulsa «Abrir en Google Maps» para verla.';
  }, error => {
    if(query!==locationQuery)return;
    button.disabled=false;
    status.textContent = error.code===1
      ? 'No se concedió permiso de ubicación. Puedes habilitarlo en el navegador o elegir un punto.'
      : 'No se obtuvo la ubicación. Vuelve a intentarlo o selecciona un punto en el mapa.';
  },{enableHighAccuracy:true,timeout:12000,maximumAge:30000});
}

const WEATHER_MAX_AGE=20*60*1000;
let weatherService,weatherState,weatherMessage='',weatherData=null;
function weatherCondition(code){
  if(code===0)return ['Despejado','sun'];
  if([1,2].includes(code))return ['Parcialmente nublado','overcast'];
  if(code===3)return ['Nublado','overcast'];
  if([45,48].includes(code))return ['Neblina','overcast'];
  if([51,53,55,56,57].includes(code))return ['Llovizna','droplet'];
  if([61,63,65,66,67,80,81,82].includes(code))return ['Lluvia','droplet'];
  if([71,73,75,77,85,86].includes(code))return ['Nieve','cloud'];
  if([95,96,99].includes(code))return ['Tormenta','alert'];
  return ['Condición sin datos','overcast'];
}
function weatherValue(value, unit, digits=0){
  return Number.isFinite(value) ? `${fixed(value,digits)}${unit}` : '—';
}
function weatherAge(entry){
  const age = Date.now()-Date.parse(entry?.fetchedAt);
  return Number.isFinite(age) && age>=0 ? age : Infinity;
}
function forecastRows(daily,today){
  const dates = Array.isArray(daily?.time) ? daily.time : [];
  return dates.map((date,index)=>({
    date,
    high:daily.temperature_2m_max?.[index],
    low:daily.temperature_2m_min?.[index],
    rain:daily.precipitation_sum?.[index],
    chance:daily.precipitation_probability_max?.[index],
    code:daily.weather_code?.[index],
  })).filter(day=>typeof day.date==='string' && /^\d{4}-\d{2}-\d{2}$/.test(day.date) && day.date>=today).slice(0,7);
}
function showWeather(){
  const allowed = window.AlertaChiraPrivacy?.allows('weather');
  const entry = allowed ? weatherCache[district] : null;
  const age = weatherAge(entry);
  const current = age < 24*3600*1000 ? entry?.current : null;
  const today = localISODate();
  const forecast = age < 24*3600*1000 ? forecastRows(entry?.daily,today) : [];
  const rainToday = forecast.find(day=>day.date===today)?.rain;
  const updating = weatherState?.busy===true;
  const forecastList = $('#forecast-list');
  forecastList.setAttribute('aria-busy',String(updating));
  $('#weather-hero').toggleAttribute('data-loading',updating&&!current);
  const [description,symbol] = weatherCondition(current?.weather_code);
  const sample = typeof current?.time==='string' ? /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(current.time) : null;
  const sampleAge = sample ? Date.now()-Date.parse(`${sample[0]}:00-05:00`) : NaN;
  const cached = !navigator.onLine || weatherState?.status.includes('No se pudo') || age>=WEATHER_MAX_AGE ||
    !Number.isFinite(sampleAge) || sampleAge>60*60*1000 || sampleAge<0;
  const sampleLabel = sample ? `${dateLabel(sample[1])} · ${sample[2]} (Perú)` : 'Hora del modelo no disponible';
  const status = updating ? 'Actualizando…' : current
    ? `${cached?'Datos guardados · ':''}${sampleLabel}`
    : !allowed ? 'Clima externo desactivado' : navigator.onLine ? 'Sin datos disponibles' : 'Sin conexión';
  $('#refresh-weather').disabled=!allowed;
  $('#weather-district').textContent=district;
  $('#home-temp').textContent=weatherValue(current?.temperature_2m,' °C',1);
  $('#home-rain').textContent=weatherValue(rainToday,' mm',1);
  $('#home-temp-sub').textContent=current ? (cached?'Última estimación guardada':'Estimación del modelo') : '';
  $('#home-weather-source').textContent=updating?'Actualizando…':current?(cached?'Datos guardados':'Open-Meteo'):status;
  $('#weather-temp').textContent=weatherValue(current?.temperature_2m,'',1);
  $('#weather-condition').textContent=current?description:updating?'Consultando el clima del distrito…':'Condiciones no disponibles';
  $('#weather-symbol').setAttribute('href',`#ic-${symbol}`);
  $('#weather-updated').textContent=status;
  $('#core-weather-summary').textContent=current?district+' · '+weatherValue(current.temperature_2m,' °C',1)+' · '+status:status;
  $('#weather-humidity').textContent=weatherValue(current?.relative_humidity_2m,'%');
  $('#weather-wind').textContent=weatherValue(current?.wind_speed_10m,' km/h',1);
  $('#weather-feels').textContent=weatherValue(current?.apparent_temperature,' °C',1);
  const interval = current?.interval;
  $('#weather-precip').textContent=weatherValue(current?.precipitation,Number.isFinite(interval)&&interval>0?` mm / ${Math.round(interval/60)} min`:' mm',1);
  $('#climate-advice').textContent=weatherMessage||'Consulta el pronóstico para recibir orientación según el intervalo del modelo.';
  $('#weather-cloud').textContent=weatherValue(current?.cloud_cover,'%');
  const recent=(weatherData?.hours||[]).filter(row=>row.time<=weatherData.modelTime);
  const last24=recent.slice(-24);
  const continuous=last24.length===24&&last24.every((row,index)=>Number.isFinite(row.precipitation)&&
    (index===0||Date.parse(row.time+':00-05:00')-Date.parse(last24[index-1].time+':00-05:00')===3600000))&&
    last24.at(-1).time.slice(0,13)===weatherData.modelTime.slice(0,13);
  $('#weather-recent').textContent=continuous?
    weatherValue(last24.reduce((total,row)=>total+row.precipitation,0),' mm',1)+' estimados en 24 h':'Sin 24 horas completas';
  $('#weather-query-time').textContent=entry?'Consulta del '+new Date(entry.fetchedAt).toLocaleString('es-PE',{timeZone:'America/Lima'})+' (Perú).':'';
  renderHourly();
  forecastList.innerHTML=forecast.length?forecast.map(day=>{
    const [text, glyph] = weatherCondition(day.code);
    const label = day.date===today?'Hoy':new Date(`${day.date}T12:00:00-05:00`).toLocaleDateString('es-PE',{
      weekday:'short',day:'numeric',month:'short',timeZone:'America/Lima'
    });
    return `<div class="forecast-day" aria-label="${esc(label)}">
      <strong>${esc(label)}</strong>${icon(glyph)}<small>${text}</small>
      <span class="temp-forecast">${weatherValue(day.high,'°')} <span>/ ${weatherValue(day.low,'°')}</span></span>
      <small>Lluvia ${weatherValue(day.rain,' mm',1)}</small>
      <small>Prob. máx. ${weatherValue(day.chance,'%')}</small>
    </div>`;
  }).join(''):updating?'<div class="forecast-day forecast-placeholder" aria-hidden="true"><span class="loading-shape"></span><span class="loading-shape"></span><span class="loading-shape"></span></div>'.repeat(7)
    :`<p class="empty-text">${allowed?'No hay pronóstico vigente. Actualiza con conexión.':'Puedes permitir el clima para consultar el pronóstico.'}</p>`;
}
function renderHourly(){
  const limit=Number($('#weather-range').value);
  const tbody=$('#weather-hours');
  const hours=(weatherData?.hours||[]).filter(row=>row.time>weatherData.modelTime).slice(0,limit);
  const fragment=document.createDocumentFragment();
  for(const row of hours){
    const tr=document.createElement('tr');
    for(const value of [row.time.replace('T',' · '),weatherValue(row.temperature_2m,' °C',1),
      weatherValue(row.precipitation,' mm',1),weatherValue(row.precipitation_probability,'%'),
      weatherValue(row.wind_speed_10m,' km/h',1)]){
      const td=document.createElement('td');td.textContent=value;tr.append(td);
    }
    fragment.append(tr);
  }
  tbody.replaceChildren(fragment);
  $('#weather-hour-status').textContent=hours.length?hours.length+' intervalos previstos · hora de Perú.':'Sin intervalos horarios disponibles.';
}
function weatherRender(state,context){
  weatherState=state;
  const data=state.entry?.data;
  weatherData=data??null;
  weatherMessage=context(data);
  weatherCache={};
  if(data){
    const daily={time:data.days.map(day=>day.date)};
    for(const [key,field] of Object.entries({temperature_2m_max:'maximum',temperature_2m_min:'minimum',precipitation_sum:'rain',precipitation_probability_max:'probability',weather_code:'code'})){
      daily[key]=data.days.map(day=>day[field]);
    }
    weatherCache[district]={current:data.current,daily,fetchedAt:new Date(state.entry.fetchedAt).toISOString()};
  }
  showWeather();
  $('#weather-service-status').textContent=state.status;
}
async function getWeather(force=false){
  if(!window.AlertaChiraPrivacy?.allows('weather')){showWeather();return;}
  try{
    weatherService??=import('./inteligencia-fuentes.mjs').then(async service=>{
      const {districts}=await import('./inteligencia-modelo.mjs');
      let storage;
      try{storage=window.localStorage;}catch{}
      return service.createDistrictWeather({storage,currentDistrict:()=>districts.find(row=>row[1]===district)?.[0],
        render:state=>weatherRender(state,service.weatherContext)});
    }).catch(error=>{weatherService=null;throw error;});
    await (await weatherService).update({force});
  }catch{$('#weather-service-status').textContent='No se pudo cargar la consulta meteorológica.';}
}
function updateWeatherPrivacy(){
  if(!window.AlertaChiraPrivacy?.allows('weather')){
    weatherData=null;weatherMessage='';weatherState=null;weatherCache={};showWeather();
  }else if(!weatherService)getWeather();
}

function renderHealthTimeline(){
  const target=$('#tracker-entries');
  const items=tracker.map(entry=>({
    date:entry.date,
    label:entry.temp===null?'Temperatura sin registrar':`${fixed(entry.temp,1)} °C`,
    detail:entry.feeling,
    note:entry.notes,
    removable:true
  }));
  if(carePlan?.instructions||carePlan?.visitDate){
    items.push({
      date:carePlan.visitDate,label:'Indicaciones de la consulta',
      note:carePlan.instructions,kind:'consultation'
    });
  }
  if(carePlan?.nextDate){
    const date=carePlan.nextDate;
    items.unshift({date,label:date>=localISODate()?'Próximo control':'Control anotado',kind:'control'});
  }
  items.sort((a,b)=>b.date.localeCompare(a.date));
  if(!items.length){
    target.innerHTML=`<div class="empty-state">${icon('trend')}<strong>Tu línea de tiempo está vacía</strong><p>Los registros y las indicaciones que guardes aparecerán aquí.</p></div>`;
    return;
  }
  target.innerHTML=`<ol class="health-timeline" aria-label="Línea de tiempo de salud">${items.map(item=>`
    <li class="entry-row timeline-entry${item.kind?' timeline-'+item.kind:''}">
      <div class="entry-description">
        ${isoDate(item.date)?`<time datetime="${item.date}">${esc(readableCareDate(item.date))}</time>`:'<span>Fecha sin registrar</span>'}
        <strong>${esc(item.label)}${item.detail?` · ${esc(item.detail)}`:''}</strong>
        ${item.note?`<p>${esc(item.note)}</p>`:''}
      </div>
      ${item.removable?`<button type="button" data-delete-tracker="${esc(item.date)}" aria-label="Eliminar registro ${esc(item.date)}">${icon('trash')}</button>`:''}
    </li>`).join('')}</ol>`;
}
function renderTracker(){
  tracker.sort((a,b)=>a.date.localeCompare(b.date));
  renderHealthTimeline();
  drawTrackerChart();
}
function drawTrackerChart(){const records=tracker.filter(r=>Number.isFinite(r.temp)).slice(-14),el=$('#tracker-chart');if(!records.length){el.innerHTML=`<div class="empty-state">${icon('trend')}<strong>Aún no hay temperaturas</strong><p>Introduce una temperatura entre 34 y 43 °C para visualizar la evolución.</p></div>`;return;}
 const w=580,h=260,left=44,right=18,top=25,bottom=39,tw=w-left-right,th=h-top-bottom,min=clamp(Math.floor(Math.min(...records.map(r=>r.temp))-1),33,42),max=clamp(Math.ceil(Math.max(...records.map(r=>r.temp))+1),35,44),span=Math.max(1,max-min);const xx=i=>left+(records.length===1?tw/2:i*tw/(records.length-1)),yy=t=>top+th-(t-min)/span*th;
 let inner='';for(let i=0;i<=4;i++){const t=min+span*i/4,y=yy(t);inner+=`<line x1="${left}" y1="${y}" x2="${w-right}" y2="${y}" stroke="#e9f1ed" stroke-dasharray="4 5"/><text x="${left-9}" y="${y+4}" text-anchor="end" font-size="11" fill="#49625a">${fixed(t,1)}</text>`;}
 const points=records.map((r,i)=>`${xx(i)},${yy(r.temp)}`).join(' ');inner+=`<polyline points="${points}" fill="none" stroke="#1c9b87" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`;records.forEach((r,i)=>{inner+=`<circle cx="${xx(i)}" cy="${yy(r.temp)}" r="4.5" fill="#1d9d86" stroke="#fff" stroke-width="2"/><text x="${xx(i)}" y="${h-15}" text-anchor="middle" font-size="10" fill="#49625a">${esc(r.date.slice(5))}</text>`;});el.innerHTML=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Gráfico de temperatura en grados Celsius">${inner}</svg>`;
}
function saveTracker(e){e.preventDefault();const date=$('#tracker-date').value,tempText=$('#tracker-temp').value.trim(),temp=tempText===''?null:Number(tempText),notes=$('#tracker-notes').value.trim().slice(0,300),feeling=$('#tracker-feeling').value;if(!isoDate(date)||date>localISODate()){toast('Selecciona una fecha válida que no sea futura.');return;}if(temp!==null&&(!Number.isFinite(temp)||temp<34||temp>43)){toast('Ingresa una temperatura válida entre 34 y 43 °C.');return;}if(temp===null&&!notes){toast('Ingresa una temperatura o una observación.');return;}const value={date,temp,notes,feeling};const others=tracker.filter(x=>x.date!==date);const updated=appendWithinLimit('tracker',others,value);if(!updated)return;const next=updated.sort((a,b)=>a.date.localeCompare(b.date));if(!save('tracker',next))return;tracker=next;renderTracker();$('#tracker-notes').value='';$('#tracker-temp').value='';toast('Registro guardado en esta página.');}
function exportTracker(){
 if(!tracker.length&&!carePlan){toast('No hay seguimiento para exportar.');return;}
 return downloadPrivateBackup({project:'Alerta Chira',version:5,scope:'health',tracker,carePlan});
}

function renderPrevention(){const el=$('#prevention-options');el.innerHTML=precautions.map((p,i)=>`<label class="prevention-item"><input type="checkbox" data-prevent-index="${i}" ${prevention[i]?'checked':''}><span><strong>${esc(p.name)}</strong><small>${esc(p.detail)}</small></span></label>`).join('');const count=prevention.filter(Boolean).length;const percent=Math.round(100*count/6);$('#prevention-percent').textContent=`${percent}%`;$('#prevention-progress').style.width=`${percent}%`;$('#prevention-counter').textContent=`${count} de 6 acciones completadas`;$('#home-prevention-meter').value=count;$('#home-prevention-count').textContent=`${count} de 6 acciones marcadas en este equipo`;}
function renderBrigades(){const el=$('#brigade-list');if(!brigades.length){el.innerHTML='<div class="empty-state"><strong>Sin actividades registradas</strong><p>Agrega una actividad de brigada para iniciar la bitácora.</p></div>';return;}el.innerHTML=[...brigades].reverse().map(b=>`<div class="brigade-entry"><div><strong>${esc(b.team)}</strong><small>${esc(b.date)} · ${Number(b.homes)} viviendas orientadas · ${Number(b.containers)} recipientes protegidos</small></div><button type="button" data-delete-brigade="${esc(b.id)}" aria-label="Eliminar actividad">${icon('trash')}</button></div>`).join('');}
async function saveBrigade(event) {
  event.preventDefault();
  const values = ['brigade-homes','brigade-containers'].map(id=>document.getElementById(id).value);
  const record = {
    id:`b-${globalThis.crypto?.randomUUID?.() || Date.now()+'-'+Math.random()}`,
    team:$('#brigade-team').value.trim(),
    date:$('#brigade-date').value,
    homes:Number(values[0]),
    containers:Number(values[1]),
  };
  if (values.some(value=>value==='') || record.team.length>70 || !validBrigade(record)) {
    toast('Revisa la fecha, el nombre del equipo y los valores registrados.');
    return;
  }
  if (!await changeCollection('brigades',validBrigade,rows=>appendWithinLimit('brigades',rows,record))) return;
  event.target.reset();
  $('#brigade-date').value=localISODate();
  toast('Actividad guardada en este dispositivo.');
}
function exportBrigades(){brigades=readRows('brigades',validBrigade);if(!brigades.length){toast('Aún no hay brigadas registradas.');return;}download(csvData(['Fecha','Equipo','Viviendas orientadas','Recipientes protegidos'],brigades.map(b=>[b.date,b.team,b.homes,b.containers])),`alerta-chira-brigadas-${localISODate()}.csv`,'text/csv;charset=utf-8');}

function renderQuiz(){const root=$('#quiz-container');if(quizIndex>=quiz.length){root.innerHTML=`<h4 class="quiz-q">Terminaste el cuestionario.</h4><p>Respondiste correctamente ${quizScore} de ${quiz.length} preguntas.</p><button type="button" class="button primary" id="quiz-again">Volver a intentar ${icon('refresh')}</button>`;return;}const q=quiz[quizIndex];root.innerHTML=`<div class="quiz-progress">PREGUNTA ${quizIndex+1} DE ${quiz.length}</div><div class="quiz-q">${esc(q.q)}</div><div class="quiz-choices">${q.a.map((a,i)=>`<button type="button" data-quiz-answer="${i}">${esc(a)}</button>`).join('')}</div><div id="quiz-feedback"></div>`;quizLocked=false;}
function answerQuiz(index){if(quizLocked)return;quizLocked=true;const q=quiz[quizIndex],correct=index===q.correct;if(correct)quizScore++;$$('[data-quiz-answer]').forEach(b=>{b.disabled=true;b.style.opacity=b.dataset.quizAnswer==q.correct?'1':'.65';if(b.dataset.quizAnswer==q.correct)b.style.borderColor='#75bd99';});$('#quiz-feedback').innerHTML=`<div class="quiz-feedback ${correct?'':'bad'}">${correct?'¡Correcto!':'Respuesta por revisar.'} ${esc(q.explain)}</div><button type="button" class="button primary" id="quiz-next" style="margin-top:12px">${quizIndex===quiz.length-1?'Ver resultado':'Siguiente pregunta'} ${icon('arrow')}</button>`;}

function printFamilyPlan(){
 const w=window.open('','_blank');if(!w){toast('Permite ventanas emergentes para imprimir tu plan.');return;}w.opener=null;
 const items=['Tapar los recipientes de agua y escobillarlos con frecuencia','Eliminar llantas, envases y objetos que acumulen lluvia','Evitar caminar por charcos o agua de inundación, especialmente con heridas','Mantener basura y alimentos protegidos para alejar roedores','Usar mosquiteros, ropa protectora o repelente siguiendo las indicaciones','Reconocer signos de alarma y acudir al establecimiento de salud sin demora','Preparar una mochila con agua segura, linterna y suministros básicos','Conversar con la familia sobre las rutas de salida y puntos de reunión'];
 const content=`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Plan familiar de prevención - Alerta Chira</title><style>body{font:15px/1.65 Arial,sans-serif;color:#1e3b38;max-width:800px;margin:25px auto;padding:15px}h1{color:#126d61}p{margin:0 0 13px}li{padding:9px 0;border-bottom:1px solid #e2eee7;list-style:none}ul{padding:0}.box{border:2px solid #257a6d;padding:14px;margin:24px 0}.foot{color:#627e76;font-size:12px}</style></head><body><h1>Alerta Chira · Plan familiar de prevención</h1><p>Provincia de Sullana · Preparación educativa para lluvias, dengue y leptospirosis</p><h2>Lista familiar de verificación</h2><ul>${items.map(x=>`<li>☐ ${esc(x)}</li>`).join('')}</ul><div class="box"><strong>SEÑALES DE ALARMA</strong><p>Dolor abdominal intenso, vómitos persistentes, sangrado, dificultad para respirar, confusión o empeoramiento. Acude inmediatamente a un establecimiento de salud.</p><strong>Teléfonos útiles:</strong> 113 (información del MINSA) · 106 (emergencias SAMU, según disponibilidad).</div><p>Acción principal de esta semana: _________________________________________</p><p>Fecha de revisión familiar: ______________________________________________</p><p class="foot">Fuente: recomendaciones educativas basadas en MINSA y CDC. Este plan no sustituye indicaciones de Defensa Civil o profesionales sanitarios.</p></body></html>`;
 w.document.open();w.document.write(content);w.document.close();w.focus();setTimeout(()=>{try{w.print();}catch{}},400);
}

function requestBackupPassword(exporting) {
 const dialog=$('#backup-dialog');
 const form=$('#backup-form');
 form.reset();
 $('#backup-repeat-label').hidden=!exporting;
 $('#backup-repeat').required=exporting;
 $('#backup-password').minLength=exporting?12:0;
 $('#backup-title').textContent=exporting?'Cifrar copia privada':'Abrir copia cifrada';
 $('#backup-hint').textContent=exporting
   ? 'Elige una contraseña de al menos 12 caracteres. Guárdala por separado para poder abrir la copia.'
   : 'Escribe la contraseña usada al crear la copia.';
 $('#backup-status').textContent='';
 $('#backup-submit').textContent=exporting?'Cifrar y descargar':'Abrir copia';
 let password=null;
 return new Promise(resolve=>{
   form.onsubmit=event=>{
     event.preventDefault();
     const entered=$('#backup-password').value;
     if(exporting && entered!==$('#backup-repeat').value){
       $('#backup-status').textContent='Las contraseñas deben coincidir.';
       return;
     }
     password=entered;
     dialog.close();
   };
   dialog.addEventListener('close',()=>{
     form.onsubmit=null;
     form.reset();
     resolve(password);
   },{once:true});
   dialog.showModal();
 });
}
async function downloadPrivateBackup(backup) {
 if(!globalThis.crypto?.subtle){toast('Necesitas abrir el sitio por HTTPS para cifrar la copia.');return;}
 try {
   const password=await requestBackupPassword(true);
   if(!password)return;
   const sealed=await window.AlertaChiraRespaldo.seal(backup,password);
   download(JSON.stringify(sealed),`alerta-chira-copia-cifrada-${localISODate()}.json`,'application/json');
 } catch {
   toast('No se pudo cifrar la copia. El seguimiento sigue disponible en esta página.');
 }
}

async function exportAll() {
 const privateIncluded=$('#export-private').checked;
 const saved=readRows('reports',validReport);
 const exportedReports=privateIncluded ? saved : saved.map(report => ({
   ...report,description:'',lat:null,lon:null,geoSource:'distrito',
 }));
 const backup={project:'Alerta Chira',version:5,exportDate:new Date().toISOString(),district,
   reports:exportedReports,tracker:privateIncluded?tracker:[],brigades:readRows('brigades',validBrigade),
   prevention,privateIncluded};
 if(privateIncluded){
   backup.carePlan=carePlan;
   return downloadPrivateBackup(backup);
 }
 download(JSON.stringify(backup,null,2),`alerta-chira-respaldo-${localISODate()}.json`,'application/json');
}

function updateLegacyHealth() {
 let exists=false;
 try {exists=localData.legacyExists();} catch {}
 $('#health-recover').hidden=!exists;
 $('#health-storage-status').textContent=exists
   ? 'Hay datos de una versión anterior en este navegador. Puedes pasarlos a esta página y descargar una copia cifrada.'
   : 'Seguimiento temporal. Los registros se cierran con esta página.';
}
function recoverHealth() {
 if(!confirm('¿Pasar el historial anterior a esta página y retirarlo del almacenamiento del navegador? Descarga una copia cifrada antes de cerrar o recargar.'))return;
 const legacy=localData.recoverLegacy();
 const merged=new Map(legacy.tracker.concat(tracker).map(row=>[row.date,row]));
 saveBatch({tracker:[...merged.values()], 'care-plan':carePlan || normalizeCarePlan(legacy.plan)});
 if(!localData.removeLegacy())toast('El navegador no permitió retirar todos los datos anteriores.');
 else toast('Historial recuperado. Descarga una copia cifrada antes de salir.');
 syncHealthStorage();
}
function syncHealthStorage() {
 updateLegacyHealth();
 tracker=readTracker();
 carePlan=normalizeCarePlan(load('care-plan',null));
 consultation=null;
 const sheet=$('#consult-dialog');
 if(sheet.open)sheet.close();
 $('#consult-preview').textContent='';
 $('#consult-note').value='';
 clearConsultPrint();
 $('#tracker-notes').value='';
 $('#tracker-temp').value='';
 renderTracker();
 renderCarePlan();
}
async function importAll(event){
 const f=event.target.files?.[0];event.target.value='';if(!f)return;
 if(f.size>2100000){toast('Archivo demasiado grande. Máximo 2,1 MB.');return;}
 try{
  let v=JSON.parse(await f.text());
  const encrypted=v?.format===window.AlertaChiraRespaldo.format;
  if(encrypted){
   if(!globalThis.crypto?.subtle){toast('Necesitas HTTPS para abrir una copia cifrada.');return;}
   const password=await requestBackupPassword(false);
   if(!password)return;
   try {v=await window.AlertaChiraRespaldo.open(v,password);}
   catch {toast('No se pudo abrir la copia. Revisa la contraseña y el archivo.');return;}
  }
  if(encrypted && v?.project==='Alerta Chira' && v.version===5 && v.scope==='consultation'){
   if(typeof v.text!=='string' || v.text.length>6000){toast('Ficha de consulta no válida.');return;}
   consultation={restored:v.text};
   $('.consult-fields').hidden=true;
   $('#consult-onset').value='';
   renderConsultation();
   $('#consult-dialog').showModal();
   return;
  }
  if(encrypted && v?.project==='Alerta Chira' && v.version===5 && v.scope==='health'){
   if(!Array.isArray(v.tracker) || v.tracker.length>limits.tracker){toast('Seguimiento de respaldo no válido.');return;}
   if(!confirm('¿Recuperar el seguimiento en esta página?'))return;
   saveBatch({tracker:v.tracker,'care-plan':normalizeCarePlan(v.carePlan)});
   syncHealthStorage();
   toast('Seguimiento recuperado en esta página.');
   return;
  }
  if(!v||v.project!=='Alerta Chira'||!Array.isArray(v.reports)||!Array.isArray(v.tracker)||!Array.isArray(v.brigades)||!Array.isArray(v.prevention)){toast('El archivo no corresponde a una copia compatible de Alerta Chira.');return;}
  if(v.reports.length>limits.reports||v.tracker.length>limits.tracker||v.brigades.length>limits.brigades||v.prevention.length>6){toast('La copia excede los límites permitidos.');return;}
  const nextReports=v.reports.filter(validReport).map(r=>({id:String(r.id).slice(0,70),date:String(r.date||localISODate()).slice(0,10),district:r.district,type:String(r.type).slice(0,100),description:String(r.description||'').slice(0,160),lat:hasPoint(r)?Number(r.lat):null,lon:hasPoint(r)?Number(r.lon):null,geoSource:hasPoint(r)?'usuario':'distrito',status:r.status==='envio-solicitado-no-verificado'?'envio-solicitado-no-verificado':'local-no-verificado',cloudRequested:isUUID(r.cloudId),cloudId:isUUID(r.cloudId)?r.cloudId:null,cloudState:isUUID(r.cloudId)?'referencia-importada-sin-verificar':null,importedPending:!!(r.cloudRequested&&!isUUID(r.cloudId))}));
  const nextTracker=v.tracker.filter(r=>r&&isoDate(r.date)&&r.date<=localISODate()&&(r.temp==null||(Number.isFinite(Number(r.temp))&&Number(r.temp)>=34&&Number(r.temp)<=43))).map(r=>({date:r.date,temp:r.temp==null?null:Number(r.temp),notes:String(r.notes||'').slice(0,300),feeling:['Mejorando','Empeorando','Sin cambios'].includes(r.feeling)?r.feeling:'Sin cambios'}));
  const nextBrigades=v.brigades.filter(validBrigade).map(r=>({id:r.id.slice(0,70),team:r.team,date:r.date,homes:r.homes,containers:r.containers}));
  if(nextReports.length!==v.reports.length||nextTracker.length!==v.tracker.length||nextBrigades.length!==v.brigades.length||
     new Set(nextReports.map(row=>row.id)).size!==nextReports.length||new Set(nextBrigades.map(row=>row.id)).size!==nextBrigades.length){toast('La copia contiene registros no válidos. No se ha importado.');return;}
  if(!confirm(`¿Reemplazar los datos locales de este navegador con ${nextReports.length} reportes, ${nextTracker.length} registros y ${nextBrigades.length} actividades del archivo? Esta acción no se puede deshacer.`))return;
  const nextPrevention=v.prevention.map(Boolean).slice(0,6),nextDistrict=Object.hasOwn(cities,v.district)?v.district:'Sullana';
  const nextCarePlan=Object.hasOwn(v,'carePlan')?normalizeCarePlan(v.carePlan):carePlan;
  const replacement={reports:nextReports,brigades:nextBrigades,prevention:nextPrevention,district:nextDistrict};
  if(v.privateIncluded!==false)Object.assign(replacement,{tracker:nextTracker,'care-plan':nextCarePlan});
  if(!await localData.exclusive(()=>saveBatch(replacement)))return;
  if(v.privateIncluded!==false){tracker=nextTracker;carePlan=nextCarePlan;}
  reports=nextReports;brigades=nextBrigades;prevention=nextPrevention;district=nextDistrict;
  setDistrict(district);renderReports();renderTracker();renderCarePlan();renderPrevention();renderBrigades();toast('Copia restaurada. Referencias remotas conservadas; verificar sesión antes de borrar. Los reportes pendientes importados NO se enviarán automáticamente.');
 }catch{toast('No fue posible leer la copia JSON. No se ha cambiado ningún dato.');}
}

async function deleteAll(){
 if(syncBusy||window.AlertaChiraZones?.isSubmitting()){toast('Espera a que termine el envío.');return;}
 const remoteHints=readRows('reports',validReport).some(r=>r.cloudId||r.cloudRequested||r.status==='envio-solicitado-no-verificado');
 const legacySessions=Object.keys(localStorage).filter(k=>/^sb-[a-z0-9-]+-auth-token$/i.test(k));
 const reportsConfigured=cloud?.configured===true;
 const zonesConfigured=cloud?.zonesConfigured===true;
 const remoteConfigured=reportsConfigured||zonesConfigured;
 const msg=remoteConfigured
  ? 'Se borrarán tus observaciones y propuestas del servidor cuando estén vinculadas a esta sesión. Después se cerrará la sesión y se eliminarán los datos del dispositivo. ¿Continuar?'
  : 'Se eliminarán solo los datos de este navegador. No podemos confirmar ni borrar copias anteriores de Supabase o Netlify Forms. ¿Continuar?';
 if(!confirm(msg))return;
 if((remoteHints&&!reportsConfigured)||(legacySessions.length&&!remoteConfigured)){toast('No puedo confirmar el borrado remoto o cerrar una sesión anterior: vuelve a conectar el proyecto original o consulta al responsable.');return;}
 if(remoteConfigured){
  try {
   const identity=await cloud.currentIdentity();
   if(!identity&&(remoteHints||(zonesConfigured&&legacySessions.length)))throw new Error('No hay sesión original para borrar las copias remotas');
   if(identity&&reportsConfigured)await cloud.deleteAllMine();
   if(identity&&zonesConfigured)await cloud.deleteMyZones();
   await cloud.signOut();
  }catch(e){toast('Borrado remoto no confirmado. Nada local se ha eliminado: '+String(e?.message||'').slice(0,65));return;}
 }
 try {
  await localData.exclusive(()=>{
   for(const key of Object.keys(localStorage).filter(k=>k.startsWith(STORE)))localStorage.removeItem(key);
   localStorage.removeItem('chira-plan-prevencion');
   if(!localData.removeLegacy() || Object.keys(localStorage).some(k=>k.startsWith(STORE)) ||
      localStorage.getItem('chira-plan-prevencion')!==null)throw new Error('Persisten claves locales');
   localData.clearPrivate();
  });
  syncHealthStorage();
 }catch{toast('No se pudo comprobar la eliminación local; revisa los ajustes del navegador.');return;}
 window.AlertaChiraReading?.sync();
 window.AlertaChiraPrivacy?.sync();
 reports=[];tracker=[];carePlan=null;brigades=[];prevention=[];weatherCache={};district='Sullana';communityReports=[];communityUpdated='';
 $('#district-select').value=district;$('#report-district').value=district;$('#home-district').textContent=district;$('#territory-district').textContent=district;
 setMapPoint(null);
 updateCareLinks();
 if(map){map.setView(cities[district],13,{animate:false});drawDistrictMarker();}
 window.AlertaChiraZones?.reset();
 renderReports();renderTracker();renderCarePlan();renderPrevention();renderBrigades();renderCommunityReports();clearEval();showWeather();
 window.dispatchEvent(new Event('chira-district-change'));
 toast(remoteConfigured?'Datos locales borrados, sesión cerrada y eliminación remota verificada.':'Datos locales borrados; las copias remotas no son verificables en modo local.');
}

function bind(){bindHealth();$('#lite-load-territory')?.addEventListener('click',()=>void initMap(true));window.addEventListener('hashchange',linkNavigation);bindMobileMenu();
 document.addEventListener('click',event=>{
   const link=event.target.closest?.('a[href^="#"]');
   const name=link?.hash.slice(1).split('?')[0];
   if(event.detail>0 && name && Object.hasOwn(ROUTES,name) && location.hash!==link.hash &&
      !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey)pointerRoute=name;
 });
 const stopMotion = () => {
   if (!motionReduced()) return;
   routeAnimation?.cancel();
   $$('.bar-fill').forEach(fill => fill.getAnimations().forEach(animation => animation.cancel()));
 };
 reducedMotion.addEventListener('change',stopMotion);
 window.addEventListener('chira-reading-change',stopMotion);
 window.addEventListener('chira-mode-change',()=>{stopMotion();handleConnection();});
 window.addEventListener('chira-language-change',updateCareLinks);
 window.addEventListener('chira-privacy-change',updateWeatherPrivacy);
 window.addEventListener('pageshow',updateCareLinks);
 window.addEventListener('online',()=>{handleConnection();if(!weatherService)getWeather();syncPendingReports();loadCommunityReports();});window.addEventListener('offline',()=>{handleConnection();showWeather();});$$('[data-goto]').forEach(control => control.addEventListener('click', event => {
   const route = control.dataset.goto;
   if (event.detail > 0 && location.hash !== `#${route}`) pointerRoute = route;
   location.hash = route;
 }));
 $('#district-select').addEventListener('change',e=>setDistrict(e.target.value));renderChecks(symptoms,'#symptom-options','symptom');renderChecks(exposures,'#exposure-options','exposure');renderChecks(alarms,'#alarm-options','alarm');$('#evaluate-button').addEventListener('click',evaluate);$('#clear-eval').addEventListener('click',clearEval);$$('input[data-kind]').forEach(el=>el.addEventListener('change',evalSummary));evalSummary();
 $('#open-report').addEventListener('click',event=>{$('#report-dialog').toggleAttribute('data-motion', event.detail > 0);$('#report-district').value=district;$('#report-send').checked=false;updateReportCoordinateLabel();$('#report-dialog').showModal();});$('#close-report').addEventListener('click', event => {
   const dialog = $('#report-dialog');
   dialog.toggleAttribute('data-motion', event.detail > 0);
   dialog.close();
 });
 $('#report-dialog').addEventListener('cancel', event => event.currentTarget.removeAttribute('data-motion'));$('#report-dialog').addEventListener('close',()=>{if($('#open-report').isConnected)$('#open-report').focus({preventScroll:true});});$('#report-form').addEventListener('submit',saveReport);$('#my-location').addEventListener('click',getMyLocation);$('#report-list').addEventListener('click',e=>{const b=e.target.closest('[data-delete-report]');if(!b)return;deleteReportById(b.dataset.deleteReport);});$('#export-reports').addEventListener('click',exportReports);$('#refresh-community').addEventListener('click',loadCommunityReports);$('#sync-reports').addEventListener('click',()=>syncPendingReports(true));$('#report-search').addEventListener('input',renderReports);$('#report-filter').addEventListener('change',renderReports);$('#report-district').addEventListener('change',()=>{if($('#report-district').value!==district){pickedPoint=null;if(mapMarker&&map){map.removeLayer(mapMarker);mapMarker=null;}}updateReportCoordinateLabel();});
 $('#health-recover').addEventListener('click',recoverHealth);
 $('#backup-cancel').addEventListener('click',()=>$('#backup-dialog').close());
 window.addEventListener('pagehide',()=>localData.clearPrivate());
 window.addEventListener('pageshow',event=>{if(event.persisted)syncHealthStorage();});
 window.addEventListener('storage',event=>{
   if(event.key===null || event.key===STORE+'reports'){
     reports=readRows('reports',validReport);
     renderReports();
   }
   if(event.key===null || event.key===STORE+'brigades'){
     brigades=readRows('brigades',validBrigade);
     renderBrigades();
   }
 });
 syncHealthStorage();
 $('#weather-range').addEventListener('change',renderHourly);$('#refresh-weather').addEventListener('click',()=>getWeather(true));$('#tracker-date').value=localISODate();$('#tracker-form').addEventListener('submit',saveTracker);$('#export-tracker').addEventListener('click',exportTracker);$('#tracker-entries').addEventListener('click',e=>{const b=e.target.closest('[data-delete-tracker]');if(!b)return;const next=tracker.filter(x=>x.date!==b.dataset.deleteTracker);if(save('tracker',next)){tracker=next;renderTracker();}});$('#clear-tracker').addEventListener('click',()=>{if(tracker.length&&confirm('¿Eliminar todos los registros diarios de este navegador?')){if(save('tracker',[])){tracker=[];renderTracker();}}});
 $('#prevention-options').addEventListener('change',e=>{const idx=Number(e.target.dataset.preventIndex);if(Number.isInteger(idx)&&idx>=0&&idx<6){const next=[...prevention];next[idx]=e.target.checked;if(save('prevention',next))prevention=next;renderPrevention();}});$('#reset-prevention').addEventListener('click',()=>{if(save('prevention',[])){prevention=[];renderPrevention();}});$('#brigade-date').value=localISODate();$('#brigade-form').addEventListener('submit',saveBrigade);$('#brigade-list').addEventListener('click',e=>{const b=e.target.closest('[data-delete-brigade]');if(!b)return;void changeCollection('brigades',validBrigade,rows=>rows.filter(x=>x.id!==b.dataset.deleteBrigade));});$('#export-brigades').addEventListener('click',exportBrigades);$('#print-family-plan').addEventListener('click',printFamilyPlan);
 $('#quiz-container').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-quiz-answer'))answerQuiz(Number(b.dataset.quizAnswer));if(b.id==='quiz-next'){quizIndex++;renderQuiz();}if(b.id==='quiz-again'){quizIndex=0;quizScore=0;renderQuiz();}});$('#export-all').addEventListener('click',exportAll);$('#import-all').addEventListener('change',importAll);$('#delete-all').addEventListener('click',deleteAll);
}
function init(){
 ecosystems.render();
 const enabled=cloud?.configured===true;
 $('#report-send').disabled=!enabled;
 $('#report-send-hint').textContent=enabled?'Compartir es opcional y exige verificación antibots antes del primer envío.':'Publicación comunitaria desactivada: tus observaciones solo se guardan en este navegador.';
 $('#sync-reports').hidden=!enabled;
 $('#community-gate').textContent=enabled?'Beta comunitaria habilitada: solo observaciones moderadas, no casos oficiales.':'Modo educativo: no hay sincronización entre dispositivos ni mapa de reportes públicos.';
 bind();$('#district-select').value=district;$('#report-district').value=district;$('#home-district').textContent=district;$('#territory-district').textContent=district;updateGoogleMapsLink();updateCareLinks();$('#today-label').dateTime=localISODate();$('#today-label').textContent=new Date().toLocaleDateString('es-PE',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'America/Lima'});handleConnection();renderReports();renderTracker();renderCarePlan();renderPrevention();renderBrigades();renderQuiz();showWeather();linkNavigation();getWeather();renderCommunityReports();communityStatus(cloud?.configured?'Servicio comunitario habilitado; solo se publican observaciones moderadas.':'Modo educativo local: sin envío ni consulta comunitaria');if(cloud?.configured){loadCommunityReports();syncPendingReports();}}
document.addEventListener('DOMContentLoaded',init);
