import {active,categories,priorities,routes} from './alerts-modelo.mjs';
import {wasRead} from './alerts-client.mjs';
import {destination} from './alerts-fuentes.mjs';
import {districtNames} from './inteligencia-modelo.mjs';
import {element,lima} from './inteligencia-ui.mjs';

const dateOnly=new Intl.DateTimeFormat('es-PE',{day:'numeric',month:'short',year:'numeric',timeZone:'America/Lima'});
const ns='http://www.w3.org/2000/svg';
const shapes={
  bell:'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4',
  weather:'M4 14a4 4 0 1 1 1-7.9A6 6 0 0 1 17 8a3 3 0 1 1 1 6H4m4 3-1 3m6-3-1 3m6-3-1 3',
  health:'M9 4h6v5h5v6h-5v5H9v-5H4V9h5z',
  campaign:'M4 11v4h4l11 4V5L8 9H4zm4 4 2 5',
  environment:'M5 18c0-7 4-12 14-13 0 8-2 14-11 14m-4 2 9-9',
  education:'M3 6c5-1 7 0 9 2 2-2 4-3 9-2v12c-5-1-7 0-9 2-2-2-4-3-9-2zm9 2v12',
  report:'M5 3h10l4 4v14H5zm9 0v5h5m-11 5h8m-8 4h5',
  reminder:'M12 8v5l3 2m6-3a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  check:'m5 12 4 4L19 6', close:'m6 6 12 12M6 18 18 6', arrow:'M4 12h15m-6-6 6 6-6 6',
  settings:'M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4m-6 2v4',
};
export function icon(name){
  const svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  svg.setAttribute('fill','none');
  svg.setAttribute('stroke','currentColor');
  svg.setAttribute('stroke-width','1.7');
  svg.setAttribute('stroke-linecap','round');
  svg.setAttribute('stroke-linejoin','round');
  const path=document.createElementNS(ns,'path');
  path.setAttribute('d',shapes[name]||shapes.bell);
  svg.append(path);
  return svg;
}
export function iconButton(name,label){
  const button=element('button',undefined,{type:'button',className:'alerts-icon'});
  button.setAttribute('aria-label',label);
  button.title=label;
  button.append(icon(name));
  return button;
}
export function row(event,{compact=false,onRead,privateOK=true}={}){
  if(event.category==='report'&&!privateOK)return null;
  const read=wasRead(event);
  const item=element('li',undefined,{className:'alerts-row'});
  item.dataset.eventId=event.id;
  const glyph=element('span',undefined,{className:'alerts-category-icon'});
  glyph.dataset.category=event.category;
  glyph.append(icon(event.category));
  const info=element('div',undefined,{className:'alerts-row-info'});
  const tag=event.category==='environment'?'Experimental':event.official?'Fuente oficial':categories[event.category];
  const current=active(event);
  const state=current?'Vigente':event.archive?'Archivo':'Venció';
  const meta=element('p',categories[event.category]+' · '+state,{className:'alerts-row-meta'});
  const time=element('time',event.category==='report'?lima.format(event.start):dateOnly.format(event.start),
    {dateTime:new Date(event.start).toISOString()});
  if(compact)meta.append(' · ',time);
  const href=destination(event)||routes[event.category];
  const link=element('a',event.title,{href,className:'alerts-title'});
  if(event.category!=='report')link.addEventListener('click',()=>onRead([event],{quiet:true}));
  info.append(meta,link);
  if(!compact){
    info.append(element('p',event.summary,{className:'alerts-row-summary'}));
    const territory=event.districts.length===1?' · '+districtNames.get(event.districts[0]):'';
    const expiry=current?' · Vigente hasta '+dateOnly.format(event.expires-1):'';
    info.append(element('p',tag+' · '+event.publisher+territory+
      (current&&event.priority==='high'?' · '+priorities.high:'')+expiry,{className:'alerts-row-meta'}));
  }
  const controls=element('div',undefined,{className:'alerts-row-end'});
  if(!compact)controls.append(time);
  if(!read){
    const complete=iconButton('check','Marcar como leído: '+event.title);
    complete.classList.add('alerts-read');
    complete.addEventListener('click',()=>onRead([event],{from:complete}));
    controls.append(complete);
  }
  item.toggleAttribute('data-unread',!read);
  item.toggleAttribute('data-current',current);
  item.append(glyph,info,controls);
  return item;
}
