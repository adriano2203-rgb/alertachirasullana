import {districtNames} from './inteligencia-modelo.mjs';
import {histogram,pearson,summarize} from './open-model.mjs';
import {element as el} from './inteligencia-ui.mjs';

const NS='http://www.w3.org/2000/svg';
const nf=new Intl.NumberFormat('es-PE',{maximumFractionDigits:2});
export const fmt=value=>Number.isFinite(value)?nf.format(value):'Sin dato';
const colors=['var(--op-plot)','#247a9b','var(--op-contrast)','#935ba0','#527824','#9b631c','#436db7','#a14e73'];
const width=690,height=300,left=62,right=672,top=19,bottom=245;
function svg(tag,attrs={},content){
  const node=document.createElementNS(NS,tag);
  for(const [name,value] of Object.entries(attrs))node.setAttribute(name,String(value));
  if(content!==undefined)node.textContent=content;
  return node;
}
function frame(title){
  const image=svg('svg',{viewBox:'0 0 '+width+' '+height,role:'img','aria-label':title});
  image.append(svg('title',{},title));
  return image;
}
function scale(from,to,min,max){
  return value=>from===to?(max+min)/2:min+(value-from)/(to-from)*(max-min);
}
function axis(image,min,max){
  const y=scale(min,max,bottom,top);
  for(let i=0;i<=4;i++){
    const value=min+(max-min)/4*i,pos=y(value);
    image.append(svg('line',{x1:left,x2:right,y1:pos,y2:pos,stroke:'currentColor',opacity:.24}),
      svg('text',{x:left-8,y:pos+4,'text-anchor':'end',fill:'currentColor','font-size':13},fmt(value)));
  }
  return y;
}
function graphCaption(message){
  const caption=el('figcaption',message);
  caption.setAttribute('aria-live','polite');
  return caption;
}
function mark(shape,label,caption){
  shape.append(svg('title',{},label));
  shape.setAttribute('aria-label',label);
  shape.addEventListener('pointerenter',()=>{
    let detail=caption.querySelector('.open-point');
    if(!detail){
      detail=el('span',undefined,{className:'open-point'});
      caption.append(detail);
    }
    detail.textContent=' '+label;
  });
  return shape;
}
function graph(image,caption){
  const figure=el('figure',undefined,{className:'open-chart'});
  figure.append(image,caption);
  return figure;
}
function range(values,zero){
  const info=summarize(values);
  if(!info)return [0,1];
  const min=zero?Math.min(0,info.min):info.min,max=zero?Math.max(0,info.max):info.max;
  return min===max?[min, min+1]:[min,max];
}
const axisLabel=(x,y,text,anchor='middle')=>svg('text',{x,y,'text-anchor':anchor,fill:'currentColor','font-size':13},text);

function bars(items,title,caption){
  const image=frame(title);
  const [min,max]=range(items.map(item=>item.value),true);
  const y=axis(image,min,max),step=(right-left)/Math.max(items.length,1);
  items.forEach((item,i)=>{
    const x=left+step*(i+.5),base=y(0),height=y(item.value)-base;
    image.append(mark(svg('rect',{x:x-step*.31,y:Math.min(base,y(item.value)),width:step*.62,height:Math.max(1,Math.abs(height)),
      rx:2,fill:colors[0]}),item.label+' · '+fmt(item.value),caption),
      axisLabel(x,bottom+21,item.short));
  });
  return graph(image,caption);
}

function seriesChart(rows,field,title,caption){
  const valid=rows.filter(row=>row.period);
  const periods=[...new Set(valid.map(row=>row.period))].sort();
  const areas=[...new Set(valid.map(row=>row.district))];
  const image=frame(title);
  const [min,max]=range(valid.map(row=>row.values[field]),false);
  const y=axis(image,min,max),x=scale(0,Math.max(1,periods.length-1),left,right);
  areas.forEach((district,area)=>{
    const data=new Map(valid.filter(row=>row.district===district).map(row=>[row.period,row.values[field]]));
    let path='',line=false;
    periods.forEach((period,index)=>{
      const value=data.get(period);
      if(!Number.isFinite(value)){line=false;return;}
      path+=(line?' L':' M')+x(index)+','+y(value);
      line=true;
      const name=districtNames.get(district)||'Sin UBIGEO distrital';
      image.append(mark(svg('circle',{cx:x(index),cy:y(value),r:4,fill:colors[area%colors.length]}),name+' · '+period+' · '+fmt(value),caption));
    });
    image.append(svg('path',{d:path,stroke:colors[area%colors.length],'stroke-width':2,fill:'none','pointer-events':'none'}));
  });
  const singleYear=new Set(periods.map(period=>period.slice(0,4))).size===1;
  periods.filter((_,i)=>i===0||i===periods.length-1||i%Math.ceil(periods.length/4)===0).forEach(period=>{
    const tick=singleYear&&period.includes('-SE')?period.slice(5).replace('SE','SE '):period;
    image.append(axisLabel(x(periods.indexOf(period)),bottom+22,tick,period===periods.at(-1)&&periods.length>1?'end':'middle'));
  });
  const figure=graph(image,caption);
  if(areas.length>1){
    const legend=el('ul',undefined,{className:'open-legend'});
    areas.forEach((area,i)=>{
      const item=el('li',districtNames.get(area)||'Sin UBIGEO distrital');
      const icon=svg('svg',{viewBox:'0 0 10 10',width:10,height:10,'aria-hidden':'true'});
      icon.append(svg('circle',{cx:5,cy:5,r:4,fill:colors[i%colors.length]}));
      item.prepend(icon);legend.append(item);
    });
    figure.insertBefore(legend,caption);
  }
  return figure;
}

function scatter(pairs,title,caption,xLabel,yLabel){
  const image=frame(title);
  const [minY,maxY]=range(pairs.map(item=>item[1]),false),[minX,maxX]=range(pairs.map(item=>item[0]),false);
  const y=axis(image,minY,maxY),x=scale(minX,maxX,left,right);
  for(let i=0;i<=4;i++)image.append(axisLabel(left+(right-left)*i/4,bottom+18,fmt(minX+(maxX-minX)*i/4)));
  image.append(axisLabel((left+right)/2,height-10,xLabel));
  pairs.forEach(([a,b,label])=>image.append(mark(svg('circle',{cx:x(a),cy:y(b),r:5,fill:colors[0],opacity:.8}),
    label+' · '+xLabel+' '+fmt(a)+' · '+yLabel+' '+fmt(b),caption)));
  const r=pearson(pairs);
  caption.textContent=pairs.length+' pares completos. Pearson: '+(r===null?'no calculable con esta muestra':fmt(r))+'. Una correlación no demuestra causalidad.';
  return graph(image,caption);
}

export function pairedRows(xRows,xField,yRows,yField){
  const key=row=>row.district&&row.period?row.district+'/'+row.period:null;
  const multiplicity=rows=>{
    const seen=new Map();
    for(const row of rows){
      const id=key(row);
      if(id)seen.set(id,seen.has(id)?null:row);
    }
    return seen;
  };
  const right=multiplicity(yRows),result=[];
  for(const [id,row] of multiplicity(xRows)){
    const second=right.get(id),x=row?.values[xField],y=second?.values[yField];
    if(Number.isFinite(x)&&Number.isFinite(y))result.push([x,y,(districtNames.get(row.district)||'')+' · '+row.period]);
  }
  return result;
}

export async function drawChart({kind,rows,field,secondRows=rows,secondField,limitation}){
  const valid=rows.filter(row=>Number.isFinite(row.values[field.id]));
  if(!valid.length)return el('p','La selección carece de valores numéricos publicados.');
  const title=field.label+(field.unit?' · '+field.unit:'');
  const caption=graphCaption(title+'. '+limitation);
  if(kind==='histogram'){
    const bins=histogram(valid.map(row=>row.values[field.id]));
    return bars(bins.map(bin=>({label:fmt(bin.from)+' a '+fmt(bin.to),short:fmt(bin.from),value:bin.count})),
      'Histograma de '+title,graphCaption('Eje horizontal: inicio del intervalo ('+(field.unit||'valor')+'). Eje vertical: frecuencia. '+limitation));
  }
  if(kind==='scatter'){
    if(!secondField)return el('p','Selecciona otra variable numérica para comparar.');
    const pairs=pairedRows(rows,field.id,secondRows,secondField.id);
    if(!pairs.length)return el('p','Sin pares con distrito y periodo idénticos. No se cruzan semanas con días ni cortes incompatibles.');
    return scatter(pairs,'Dispersión · '+title+' y '+secondField.label,caption,title,secondField.label+(secondField.unit?' ('+secondField.unit+')':''));
  }
  if(kind==='line'){
    const data=rows.filter(row=>row.period);
    if(!data.length)return el('p','Esta selección no tiene una serie fechada.');
    if(new Set(data.map(row=>row.district+'/'+row.period)).size!==data.length)
      return el('p','Hay varias observaciones por distrito y periodo. Selecciona un solo tipo o usa la tabla.');
    return seriesChart(data,field.id,title,caption);
  }
  const areas=new Map();
  for(const row of valid)if(row.district)areas.set(row.district,areas.has(row.district)?null:row.values[field.id]);
  const points=[...areas].filter(([,value])=>value!==null);
  if(points.length!==areas.size)return el('p','La comparación requiere un valor por distrito. Selecciona un periodo o nivel común en «Afina la muestra».');
  if(!points.length)return el('p','No hay datos con alcance distrital para esta selección.');
  if(kind==='map'){
    try {
      const {territoryData,mapPaths,mapSource}=await import('./cartografia.mjs');
      const profiles=await territoryData(),image=svg('svg',{viewBox:'0 0 560 400',role:'img','aria-label':'Mapa por distrito de '+title});
      const [min,max]=range(points.map(([,value])=>value),true),shade=scale(min,max,.22,1);
      for(const [code,path] of mapPaths(profiles.districts)){
        const value=areas.get(code);
        image.append(mark(svg('path',{d:path,'fill-rule':'evenodd',fill:Number.isFinite(value)?colors[0]:'currentColor',
          'fill-opacity':Number.isFinite(value)?shade(value):.09,stroke:'currentColor','stroke-width':1}),
          districtNames.get(code)+' · '+fmt(value),caption));
      }
      caption.append(' Límites referenciales: ',el('a',mapSource.name,{href:mapSource.url}),'. Las áreas grises no tienen valor.');
      return graph(image,caption);
    }catch{return el('p','El mapa no está disponible. Consulta la tabla comparativa.');}
  }
  return bars(points.map(([code,value])=>({label:districtNames.get(code),short:districtNames.get(code).split(' ')[0].slice(0,9),value})),title,caption);
}
