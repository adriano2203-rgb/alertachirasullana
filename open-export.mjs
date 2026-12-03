import {csvCell,districtNames} from './inteligencia-modelo.mjs';

export function reportSheets(meta,rows,fields,analysis=[]){
  const header=['Distrito','UBIGEO','Periodo','Registro',...fields.map(field=>field.label+(field.unit?' ('+field.unit+')':'')),
    'Estado','Institución','Fuente original','Fecha de publicación','Fecha de consulta','Hora del modelo'];
  const data=rows.map(row=>{
    const source=row.source||meta.source;
    return [districtNames.get(row.district)||'Sin UBIGEO distrital',row.district,row.period,row.label,
      ...fields.map(field=>row.values[field.id]),row.status||'publicado',source.name,source.url,source.published,source.consulted||meta.consulted,source.modelTime||null];
  });
  const details=[['Conjunto',meta.title],['Identificador',meta.id],['Versión',meta.version],['Institución',meta.source.name],
    ['Fuente',meta.source.url],['Publicación',meta.source.published],['Consulta de fuente',meta.consulted],['Revisión editorial',meta.reviewed],
    ['Periodo',meta.periodLabel],['Frecuencia',meta.frequency],['Metodología',meta.description],['Limitaciones',meta.limits],
    ['Licencia o condiciones',meta.license],...fields.map(field=>['Variable: '+field.label,field.unit||'Texto']),
    ...analysis];
  return [{name:'Datos',rows:[header,...data]},{name:'Metadatos',rows:details}];
}

export function reportCSV(sheets){
  const [data,meta]=sheets;
  const width=data.rows[0].length;
  const details=meta.rows.map(([key,value])=>[
    ...Array(width-4).fill(null),'Metadato',key,value,null,
  ]);
  return '\uFEFF'+[...data.rows,...details].map(row=>row.map(value=>typeof value==='number'?String(value):csvCell(value)).join(',')).join('\r\n')+'\r\n';
}

const utf8=new TextEncoder();
const xml=value=>String(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/[&<>"']/g,
  character=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[character]);
const root='http://schemas.openxmlformats.org';
const sheetNs=root+'/spreadsheetml/2006/main';
const relation=root+'/officeDocument/2006/relationships';
const packageNs=root+'/package/2006/relationships';

function column(index){
  let result='';
  do{
    result=String.fromCharCode(65+index%26)+result;
    index=Math.floor(index/26)-1;
  }while(index>=0);
  return result;
}
function sheet(rows){
  return '<worksheet xmlns="'+sheetNs+'"><sheetData>'+rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((value,j)=>{
    if(value===null||value===undefined)return '';
    const cell='<c r="'+column(j)+(i+1)+'"';
    return typeof value==='number'?cell+'><v>'+value+'</v></c>':
      cell+' t="inlineStr"><is><t xml:space="preserve">'+xml(value)+'</t></is></c>';
  }).join('')+'</row>').join('')+'</sheetData></worksheet>';
}

const crcTable=Array.from({length:256},(_,index)=>{
  let crc=index;
  for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  return crc>>>0;
});
const crc32=bytes=>(bytes.reduce((crc,byte)=>(crc>>>8)^crcTable[(crc^byte)&255],0xffffffff)^0xffffffff)>>>0;
function record(signature,size,fields){
  const bytes=new Uint8Array(size);
  const writer=new DataView(bytes.buffer);
  writer.setUint32(0,signature,true);
  for(const [offset,bits,value] of fields)writer['setUint'+bits](offset,value,true);
  return bytes;
}

function zip(files){
  let cursor=0,directorySize=0;
  const parts=[],directory=[];
  for(const [name,text] of Object.entries(files)){
    const path=utf8.encode(name),data=utf8.encode(text),crc=crc32(data);
    const local=record(0x04034b50,30,[[4,16,20],[12,16,33],[14,32,crc],[18,32,data.length],[22,32,data.length],[26,16,path.length]]);
    const central=record(0x02014b50,46,[[4,16,20],[6,16,20],[14,16,33],[16,32,crc],[20,32,data.length],
      [24,32,data.length],[28,16,path.length],[42,32,cursor]]);
    parts.push(local,path,data);
    directory.push(central,path);
    cursor+=local.length+path.length+data.length;
    directorySize+=central.length+path.length;
  }
  const count=Object.keys(files).length;
  const end=record(0x06054b50,22,[[8,16,count],[10,16,count],[12,32,directorySize],[16,32,cursor]]);
  return new Blob([...parts,...directory,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}

export function reportXLSX(sheets){
  const files={
    '[Content_Types].xml':'<Types xmlns="'+root+'/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+
      sheets.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>',
    '_rels/.rels':'<Relationships xmlns="'+packageNs+'"><Relationship Id="rId1" Type="'+relation+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml':'<workbook xmlns="'+sheetNs+'" xmlns:r="'+relation+'"><sheets>'+
      sheets.map(({name},i)=>'<sheet name="'+xml(name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>',
    'xl/_rels/workbook.xml.rels':'<Relationships xmlns="'+packageNs+'">'+
      sheets.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+relation+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'</Relationships>',
  };
  sheets.forEach(({rows},i)=>{files['xl/worksheets/sheet'+(i+1)+'.xml']=sheet(rows);});
  return zip(files);
}

export function saveFile(name,contents,type){
  const anchor=document.createElement('a');
  const url=URL.createObjectURL(contents instanceof Blob?contents:new Blob([contents],{type}));
  anchor.href=url;anchor.download=name;
  document.body.append(anchor);anchor.click();anchor.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
