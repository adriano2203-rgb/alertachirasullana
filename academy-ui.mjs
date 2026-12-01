import {element} from './inteligencia-ui.mjs';

export const glyphs={
  home:'M3 11 12 4l9 7v9H3zm7 9v-6h4v6',
  book:'M3 5c4-1 7 0 9 2 2-2 5-3 9-2v14c-4-1-7 0-9 2-2-2-5-3-9-2zm9 2v14',
  chart:'M4 19h16M6 15v-3m6 3V7m6 8v-5',
  group:'M15 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M9 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8m7 0a4 4 0 0 1 0 8m1 2a4 4 0 0 1 4 4v2',
  shield:'M12 22s7-3 7-9V5l-7-3-7 3v8c0 6 7 9 7 9zm-3-10 2 2 4-4',
  boot:'M7 3h7v10l6 2 1 3v2H4v-5l3-1zm-3 14h16M9 7h5M9 10h5',
  drops:'M10 3c-3 4-6 7-6 11a6 6 0 0 0 12 0c0-4-3-7-6-11zm-2 10v2m9-7c2 3 4 5 4 8a4 4 0 0 1-3 4',
  recycle:'M8 17H5l-2-4 3-5m-3 3 3-3 3 1m1-4 2-3 4 2 2 4m-4-1 4 1 2-3m0 8 2 4-3 3h-6m3-3-3 3 3 3',
  hands:'M3 14l2-1 5 4h4l2-3-1-2 3-5 3 2-1 4-4 7H9l-6-3zm5-9v5m3-6v5m3-5v4',
  rain:'M5 14a4 4 0 0 1 0-8h2a5 5 0 0 1 9 2 3 3 0 0 1 2 6zm2 3-1 3m6-3-1 3m6-3-1 3',
  arrow:'M4 12h15m-6-6 6 6-6 6',
  check:'m5 12 4 4L19 6',
  download:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  medal:'M8 3h8l2 6-4 3h-4L6 9zm0 9-3 9 7-3 7 3-3-9',
  calendar:'M4 6h16v15H4zm0 5h16M8 3v6m8-6v6',
};
export function icon(id){
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');
  const path=document.createElementNS(ns,'path');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  svg.classList.add('ac-icon');
  path.setAttribute('d',glyphs[id]||glyphs.book);
  svg.append(path);
  return svg;
}
export function iconBadge(id,tone='mint'){
  const node=element('span',undefined,{className:'ac-art'});
  node.dataset.tone=tone;
  node.append(icon(id));
  return node;
}
export function link(text,href,primary=false){
  return element('a',text,{href,className:primary?'ac-primary':'ac-action'});
}
export function button(text,action,primary=false){
  const node=element('button',text,{type:'button',className:primary?'ac-primary':'ac-action'});
  node.addEventListener('click',action);
  return node;
}
export function heading(title,copy){
  const section=element('header',undefined,{className:'ac-section-header'});
  section.append(element('h1',title));
  if(copy)section.append(element('p',copy));
  return section;
}
export function progress(value,max,label){
  const node=element('progress',undefined,{value,max});
  node.setAttribute('aria-label',label);
  return node;
}
export function saveHTML(filename,title,body){
  const doc=document.implementation.createHTMLDocument(title);
  doc.documentElement.lang='es';
  const charset=doc.createElement('meta');
  charset.setAttribute('charset','utf-8');
  const viewport=doc.createElement('meta');
  viewport.name='viewport';viewport.content='width=device-width,initial-scale=1';
  const style=doc.createElement('style');
  style.textContent='body{font-family:system-ui,sans-serif;color:#1a3027;line-height:1.55;max-width:65ch;margin:2rem auto;padding:0 1rem}h1,h2{line-height:1.22}li{margin-bottom:.35rem}a{color:#1d5f46}';
  doc.head.prepend(charset,viewport,style);
  doc.body.append(body);
  const url=URL.createObjectURL(new Blob(['<!doctype html>\n',doc.documentElement.outerHTML],{type:'text/html;charset=utf-8'}));
  element('a',undefined,{href:url,download:filename+'.html'}).click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
