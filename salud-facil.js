(() => {
  'use strict';

  const health=window.ALERTA_CHIRA_SALUD;
  const names=new Map(window.ALERTA_CHIRA_BARRIO?.districts || []);
  const select=document.getElementById('easy-district');
  const quickSelect=document.getElementById('quick-district');
  const quickList=document.getElementById('quick-places');
  const quickStatus=document.getElementById('quick-status');
  const list=document.getElementById('easy-centers');
  const status=document.getElementById('easy-directory-status');
  const directoryLink=document.getElementById('easy-full-directory');
  const quickDirectoryLink=document.getElementById('quick-directory-link');
  const completeLink=document.getElementById('easy-full-health');
  const languageLinks=document.querySelectorAll('[data-easy-language]');
  const liveNotices=window.AlertaChiraAvisos?.mount(document.getElementById('avisos-vigentes'),() => select.value,{plain:true});
  const messages=JSON.parse(document.getElementById('easy-messages').textContent);

  const locale=document.documentElement.lang;
  const monthFormat=new Intl.DateTimeFormat(locale,{month:'long',year:'numeric',timeZone:'America/Lima'});
  const dayFormat=new Intl.DateTimeFormat(locale,{dateStyle:'long',timeZone:'America/Lima'});
  const dateValue=value=>new Date(`${value}T12:00:00-05:00`);

  const paragraph=(text,className='')=>{
    const p=document.createElement('p');
    p.textContent=text;
    if (className) p.className=className;
    return p;
  };

  const action=(label,href,secondary=false)=>{
    const link=document.createElement('a');
    link.className='easy-button'+(secondary?' easy-outline':'');
    link.textContent=label;
    link.href=href;
    return link;
  };

  function districtCode(value) {
    if (names.has(value)) return value;
    return [...names].find(([,name])=>name===value)?.[0] || '';
  }

  function initialDistrict() {
    const param=new URLSearchParams(location.search).get('distrito');
    if (param!==null) return districtCode(param);
    try { return districtCode(JSON.parse(localStorage.getItem('alerta-chira-v2:district'))); }
    catch { return ''; }
  }

  function updateLanguages(code) {
    for (const link of languageLinks) {
      const url=new URL(link.href);
      url.searchParams.set('distrito',code);
      url.hash=location.hash;
      link.href=url.href;
    }
  }

  function hoursLabel(hours) {
    if (!hours) return messages.ask_center;
    if (hours==='24 horas') return messages.open_all_day;
    return hours.replace(/^(\d{2}:\d{2}) a (\d{2}:\d{2})$/, '$1–$2');
  }

  function placeHeading(place, tag) {
    const heading=document.createElement(tag);
    heading.lang='es-PE';
    heading.textContent=place.name;
    return heading;
  }

  function placeAddress(place) {
    const address=paragraph(place.address);
    address.lang='es-PE';
    return address;
  }

  function placeActions(place) {
    const actions=document.createElement('div');
    actions.className='easy-actions';
    if (place.phone) {
      const digits=place.phone.replace(/\D/g,'').replace(/^0/,'');
      const call=action(`${messages.call} ${place.phone}`,`tel:+51${digits}`);
      call.setAttribute('aria-label',`${messages.call} ${place.phone} · ${place.name}`);
      actions.append(call);
    } else {
      actions.append(action(messages.advice,'tel:113'));
    }
    const query=new URLSearchParams({
      api:'1',destination:[place.name,place.address,names.get(place.district),'Piura','Perú'].filter(Boolean).join(', ')
    });
    const directions=action(messages.directions,`https://www.google.com/maps/dir/?${query}`,true);
    directions.setAttribute('aria-label',`${messages.directions} · ${place.name}`);
    actions.append(directions);
    return actions;
  }

  function renderQuickCare(centers, code) {
    const places=centers.filter(place=>place.quickCare);
    quickList.replaceChildren();
    quickStatus.textContent=places.length
      ? (code ? messages.quick_confirm : messages.quick_pilot)
      : messages.quick_other.replace('{district}',names.get(code) || messages.province);
    const review=dayFormat.format(dateValue(health.quickCareReviewedOn));
    const registry=dayFormat.format(dateValue(health.registry.date));
    for (const place of places) {
      const item=document.createElement('li');
      item.className='easy-panel';
      const care=place.quickCare;
      const details=paragraph(messages.quick_review.replace('{review}',review).replace('{registry}',registry),'easy-note');
      const sources=document.createElement('div');
      sources.className='easy-care-source';
      const registryLink=document.createElement('a');
      registryLink.href=health.registry.source;
      registryLink.textContent=`RENIPRESS · ${care.ipress}`;
      const serviceLink=document.createElement('a');
      serviceLink.href=care.source || place.servicesSource;
      serviceLink.textContent=messages.quick_service_source;
      sources.append(registryLink,serviceLink);
      item.append(paragraph(names.get(place.district),'easy-note'),placeHeading(place,'h4'),
        paragraph(messages.quick_services[care.service]),placeAddress(place),
        paragraph(`${messages.hours} · ${hoursLabel(place.hours)}`),placeActions(place),
        paragraph(messages.quick_access,'easy-note'),details,sources);
      quickList.append(item);
    }
  }

  function renderCenters() {
    const code=select.value;
    const healthPath=`./salud.html?${new URLSearchParams({distrito:code})}`;
    completeLink.href=healthPath;
    directoryLink.href=`${healthPath}#lugares`;
    const centers=health.places.filter(place=>!code || place.district===code);
    list.replaceChildren();
    const registryDate=monthFormat.format(dateValue(health.registry.date));
    status.textContent=centers.length ?
      `${centers.length} ${centers.length===1?messages.one:messages.many} · ${messages.date.replace('{date}',registryDate)}` :
      messages.empty;
    for (const place of centers) {
      const item=document.createElement('li');
      item.className='easy-panel';
      item.append(placeHeading(place,'h3'),paragraph(names.get(place.district)||messages.province,'easy-note'),
        placeAddress(place),paragraph(`${messages.hours} · ${hoursLabel(place.hours)}`),placeActions(place));
      list.append(item);
    }
    renderQuickCare(centers,code);
    liveNotices?.render();
  }

  if (health?.places && names.size) {
    quickDirectoryLink.href='#centros';
    const district=initialDistrict();
    for (const control of [select,quickSelect]) {
      control.append(new Option(messages.all,''));
      for (const [code,name] of names) control.append(new Option(name,code));
      control.value=district;
      control.parentElement.hidden=false;
      control.addEventListener('change',()=>{
        select.value=control.value;
        quickSelect.value=control.value;
        const url=new URL(location.href);
        url.searchParams.set('distrito',control.value);
        history.replaceState(null,'',url);
        renderCenters();
        updateLanguages(control.value);
      });
    }
    renderCenters();
  }
  updateLanguages(select.value);
  window.addEventListener('hashchange',()=>updateLanguages(select.value));

  const audios=[...document.querySelectorAll('audio')];
  for (const audio of audios) {
    audio.addEventListener('play',()=>{
      for (const other of audios) if (other!==audio && !other.paused) other.pause();
    });
  }

  if ('serviceWorker' in navigator && location.protocol!=='file:') {
    navigator.serviceWorker.register('./sw.js').catch(()=>{});
  }
})();
