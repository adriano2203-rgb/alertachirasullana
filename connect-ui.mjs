import {districts} from './inteligencia-modelo.mjs';
import {addOptions,element} from './inteligencia-ui.mjs';

const ns='http://www.w3.org/2000/svg';
const glyphs={
  overview:'M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z',
  shield:'M12 22s7-3 7-9V5l-7-3-7 3v8c0 6 7 9 7 9zm-3-10 2 2 4-4',
  operations:'M5 4h14v16H5zm3 4h8m-8 4h8m-8 4h5',
  calendar:'M4 6h16v14H4zm0 4h16M8 3v5m8-5v5',
  chart:'M4 3v17h16M8 15v-4m4 4V7m4 8v-3',
  people:'M20 20v-2a4 4 0 0 0-4-4h-4a4 4 0 0 0-4 4v2m10-12a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM6 4a4 4 0 0 0 0 8m0 2c-2 0-4 2-4 4v2',
};

export function navIcons(){
  for(const link of document.querySelectorAll('[data-glyph]')){
    const svg=document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    const path=document.createElementNS(ns,'path');
    path.setAttribute('d',glyphs[link.dataset.glyph]);
    svg.append(path);
    link.prepend(svg);
  }
}

export function field(label,name,{type='text',value='',choices,disabled=false,required=true,maxLength,minLength}={}){
  const node=element('label',label);
  let input;
  if(choices){
    input=element('select');
    addOptions(input,choices);
  }else if(type==='textarea')input=element('textarea',undefined,{rows:3});
  else input=element('input',undefined,{type});
  Object.assign(input,{name,disabled,required,value:String(value??'')});
  if(maxLength)input.maxLength=maxLength;
  if(minLength)input.minLength=minLength;
  node.append(input);
  return node;
}
export function territoryFields(allowed,selected=[]){
  const section=element('fieldset',undefined,{className:'connect-territory-fields'});
  section.append(element('legend','Distritos autorizados'));
  const list=element('div');
  for(const [code,label] of districts.filter(([code])=>allowed.includes(Number(code)))){
    const box=element('label',undefined,{className:'connect-check'});
    box.append(element('input',undefined,{type:'checkbox',name:'districts',value:code,checked:selected.includes(Number(code))}),label);
    list.append(box);
  }
  section.append(list);
  return section;
}
export function action(text,run,primary=false){
  const button=element('button',text,{type:'button',className:primary?'connect-primary':'connect-button'});
  button.addEventListener('click',run);
  return button;
}
export function pill(text,state=''){
  const label=element('span',text,{className:'connect-pill'});
  label.dataset.state=state;
  return label;
}
export function grid(target,caption,headings,rows,empty='Todavía no hay registros en este espacio.'){
  if(!rows.length){target.replaceChildren(element('p',empty,{className:'connect-empty'}));return;}
  const table=element('table',undefined,{className:'connect-table'});
  table.setAttribute('role','table');
  table.createCaption().textContent=caption;
  const header=table.createTHead().insertRow();
  for(const name of headings)header.append(element('th',name,{scope:'col'}));
  const body=table.createTBody();
  for(const values of rows){
    const row=body.insertRow();
    for(let i=0;i<values.length;i++){
      const item=i===0?element('th',undefined,{scope:'row'}):element('td');
      const label=element('span',headings[i],{className:'connect-mobile-label'});
      label.setAttribute('aria-hidden','true');
      item.append(label,values[i]);
      row.append(item);
    }
  }
  target.replaceChildren(table);
}
