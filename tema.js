(() => {
  'use strict';

  const root=document.documentElement;
  const key='alerta-chira-v2:tema';
  const modeKey='alerta-chira-v2:mode';
  const modes=['standard','lite','offline'];
  const override=new URLSearchParams(location.search).get('modo');
  function preferredMode(){
    try{return localStorage.getItem(modeKey);}catch{return null;}
  }
  function applyMode(value){
    root.dataset.chiraMode=modes.includes(value)?value:'standard';
    dispatchEvent(new Event('chira-mode-change'));
  }
  applyMode(preferredMode()==='offline'?'offline':override==='lite'?'lite':preferredMode());
  window.AlertaChiraMode=Object.freeze({
    get value(){return root.dataset.chiraMode;},
    get local(){return this.value==='offline'||!navigator.onLine;},
    set(value){
      if(!modes.includes(value))return false;
      try{localStorage.setItem(modeKey,value);}catch{return false;}
      if(override==='lite'){
        const url=new URL(location.href);url.searchParams.delete('modo');history.replaceState(null,'',url);
      }
      applyMode(value);
      return true;
    },
  });
  addEventListener('storage',event=>{if(event.key===modeKey||event.key===null)applyMode(preferredMode());});
  const system=matchMedia('(prefers-color-scheme: dark)');
  const themeColor=document.querySelector('meta[name="theme-color"]');
  const originalColor=themeColor?.content;
  const labels={
    es:['Tema','Sistema','Claro','Oscuro','Volver a','El tema se aplica durante esta visita.'],
    en:['Theme','System','Light','Dark','Back to','The theme is applied for this visit.'],
    pt:['Tema','Sistema','Claro','Escuro','Voltar para','O tema será aplicado durante esta visita.'],
  };
  const language=root.lang.split('-')[0];
  const [label,automatic,light,dark,back,message]=labels[language]||labels.es;
  const allowed=value=>value==='light'||value==='dark'?value:'system';
  const read=()=>{
    try {return allowed(localStorage.getItem(key));}
    catch {return 'system';}
  };
  let preference=read();
  let control;

  function apply(){
    const resolved=preference==='system'?(system.matches?'dark':'light'):preference;
    root.dataset.theme=resolved;
    if(themeColor)themeColor.content=resolved==='dark'?'#152720':originalColor;
    if(control)control.value=preference;
  }

  apply();
  system.addEventListener('change',apply);
  window.addEventListener('storage',event=>{
    if(event.key===key||event.key===null){preference=read();apply();}
  });

  document.addEventListener('DOMContentLoaded',()=>{
    let target=document.querySelector('[data-theme-control]');
    if(!target){
      const file=location.pathname.split('/').at(-1);
      const pages={
        alerts:['ciudadania','Ciudadanía'],
        'mi-plan':['ciudadania','Ciudadanía'],
        salud:['inteligencia-territorial','Inteligencia territorial'],
        open:['inteligencia-territorial','Territorio'],
        inteligencia:['inteligencia-territorial','Inteligencia territorial'],
        sentinel:['inteligencia-territorial','Inteligencia territorial'],
        'sentinel-admin':['inteligencia-territorial','Inteligencia territorial'],
        'chira-360':['inteligencia-territorial','Inteligencia territorial'],
        barrio:['participacion-comunitaria','Participación comunitaria'],
        reporte:['participacion-comunitaria','Participación comunitaria'],
        'reporte-admin':['instituciones','Instituciones'],
        academy:['educacion','Educación'],
        'academy-docente':['educacion','Educación'],
        connect:['instituciones','Instituciones'],
        colegios:['instituciones','Instituciones'],
        privacidad:['instituciones','Instituciones'],
        terminos:['instituciones','Instituciones'],
        'salud-facil':['educacion','Educación'],
        'salud-facil-en':['educacion','Education'],
        'salud-facil-pt':['educacion','Educação'],
      };
      const route=pages[file?.replace(/\.html$/,'')];
      const header=document.querySelector('body > header');
      if(!route||!header)return;
      const nav=document.createElement('div');
      nav.className='page-utility';
      const link=document.createElement('a');
      link.href='./index.html#'+route[0];
      link.textContent=back+' '+route[1];
      target=document.createElement('div');
      target.dataset.themeControl='';
      nav.append(link,target);
      header.after(nav);
    }
    const wrapper=document.createElement('label');
    wrapper.className='theme-switch';
    wrapper.textContent=label;
    control=document.createElement('select');
    for(const [value,caption] of [['system',automatic],['light',light],['dark',dark]]){
      const option=document.createElement('option');
      option.value=value;
      option.textContent=caption;
      control.append(option);
    }
    const status=document.createElement('span');
    status.className='theme-status';
    status.setAttribute('role','status');
    wrapper.append(control);
    target.append(wrapper,status);
    apply();
    control.addEventListener('change',()=>{
      preference=allowed(control.value);
      status.textContent='';
      try {localStorage.setItem(key,preference);}
      catch {status.textContent=message;}
      apply();
    });
  });
})();
