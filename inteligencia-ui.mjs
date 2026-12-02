export const number=new Intl.NumberFormat('es-PE',{maximumFractionDigits:1});
const date=new Intl.DateTimeFormat('es-PE',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
export const lima=new Intl.DateTimeFormat('es-PE',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Lima'});
export const dateLabel=day=>date.format(new Date(day+'T12:00:00Z'));
export const countLabel=count=>count===null?'Sin dato':number.format(count);
export const metric=(value,unit)=>value===null?'Sin dato':number.format(value)+' '+unit;

export function element(tag,content,props={}) {
  const node=document.createElement(tag);
  Object.assign(node,props);
  if(content!==undefined)node.textContent=content;
  return node;
}

export function addOptions(select,list) {
  select.replaceChildren(...list.map(([value,name])=>element('option',name,{value:String(value)})));
}

export function sourceLink(source) {
  return element('a',source.name,{href:source.url});
}

export function cellSource(row,series) {
  const source=row.source||series.source;
  const span=element('span');
  span.append(sourceLink(source));
  if(source.published)span.append(' · '+dateLabel(source.published));
  return span;
}

export function buildTable(caption,headings,rows) {
  const table=element('table',undefined,{className:'intel-table'});
  table.createCaption().textContent=caption;
  const head=table.createTHead().insertRow();
  for(const heading of headings)head.append(element('th',heading,{scope:'col'}));
  const body=table.createTBody();
  for(const row of rows){
    const tr=body.insertRow();
    for(const item of row)tr.insertCell().append(item);
  }
  return table;
}

// Pointer interaction has a native select counterpart for touch, keyboard and assistive technology.
export function drawPlot(target,{title,records,selectLabel,read}) {
  const light=window.AlertaChiraMode&&window.AlertaChiraMode.value!=='standard';
  const max=light?0:Math.max(0,...records.map(record=>record.value??0));
  const figure=element('figure',undefined,{className:'intel-chart'});
  const bars=element('div',undefined,{className:'intel-bars'});
  bars.setAttribute('aria-hidden','true');
  bars.style.setProperty('--columns',records.length);
  const axis=element('div',undefined,{className:'intel-chart-axis'});
  axis.setAttribute('aria-hidden','true');
  axis.append(element('span',records[0].label),element('span',records.at(-1).label));
  const controls=element('div',undefined,{className:'intel-plot-controls'});
  const label=element('label',selectLabel);
  const select=element('select');
  const result=element('div',undefined,{className:'intel-plot-reading'});
  result.setAttribute('role','status');
  addOptions(select,records.map((record,index)=>[index,record.label]));
  const columns=light?[]:records.map((record,index)=>{
    const column=element('span',undefined,{className:'intel-bar'});
    column.dataset.index=String(index);
    column.title=record.label+' · '+record.valueLabel;
    column.toggleAttribute('data-empty',record.value===null);
    column.style.setProperty('--amount',max?100*(record.value??0)/max+'%':'0%');
    return column;
  });
  let active;
  function show(index){
    columns[active]?.removeAttribute('data-selected');
    active=index;
    columns[active]?.toggleAttribute('data-selected',true);
    select.value=String(index);
    const record=records[index];
    result.replaceChildren(element('span',record.label+' · '+record.valueLabel));
    read?.(result,record);
  }
  bars.append(...columns);
  bars.addEventListener('click',event=>{
    const bar=event.target.closest('[data-index]');
    if(bar)show(Number(bar.dataset.index));
  });
  select.addEventListener('change',()=>show(Number(select.value)));
  label.append(select);
  controls.append(label,result);
  figure.append(element('figcaption',title+(max?' · escala de 0 a '+number.format(max):'')));
  if(!light)figure.append(bars,axis);
  figure.append(controls);
  target.replaceChildren(figure);
  const initial=records.findLastIndex(record=>record.value!==null);
  show(Math.max(0,initial));
}
