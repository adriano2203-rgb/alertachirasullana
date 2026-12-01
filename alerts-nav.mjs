import {element} from './inteligencia-ui.mjs';

const selector='.topbar-actions,.atlas-header-actions,body > header .header-inner,body > header .portal-inner,body > header .easy-bar,body > header.portal-bar';
const header=document.querySelector(selector);
if(header){
  if(window.ALERTA_CHIRA_SUPABASE?.chiraAlertsEnabled&&!window.AlertaChiraCuenta){
    const accountScript=document.createElement('script');
    accountScript.src='./cuenta-sesion.js';
    document.head.append(accountScript);
  }
  const slot=element('div',undefined,{className:'alerts-slot'});
  const button=element('button',undefined,{type:'button',className:'alerts-icon alerts-trigger'});
  button.setAttribute('aria-label','Notificaciones');
  button.setAttribute('aria-haspopup','dialog');
  button.setAttribute('aria-expanded','false');
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');
  const path=document.createElementNS(ns,'path');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  path.setAttribute('d','M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4');
  svg.append(path);
  button.append(svg);
  if(header.matches('.topbar-actions'))header.insertBefore(slot,header.querySelector('.status-dot'));
  else header.append(slot);
  slot.append(button);
  let panel;
  button.addEventListener('click',async event=>{
    const pointer=event.detail>0;
    try{
      if(!panel)panel=(await import('./alerts-panel.mjs')).mountPanel(button);
      panel(pointer);
    }catch{location.href='./alerts.html';}
  });
}
