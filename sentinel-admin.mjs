import {element,sourceLink} from './inteligencia-ui.mjs';
import {metrics,peruDay,ruleDefinitions,validateRules} from './sentinel-modelo.mjs';

const get=id=>document.getElementById(id);
const status=get('sentinel-admin-status');
const controls=new Map();
let baseline;

function render(rules){
  const fields=rules.rules.map(rule=>{
    const definition=ruleDefinitions[rule.id];
    const field=element('fieldset');
    const legend=element('legend',definition.title);
    const enabled=element('input',undefined,{type:'checkbox',checked:rule.enabled});
    const toggle=element('label',undefined,{className:'sentinel-check'});
    toggle.append(enabled,'Regla habilitada');
    const thresholds=element('div',undefined,{className:'sentinel-fields'});
    const inputs=new Map();
    for(const variable of definition.variables){
      const {label,unit,min,max}=metrics[variable];
      const input=element('input',undefined,{type:'number',min:String(min),max:String(max),step:'1',required:true,
        value:String(rule.conditions[variable])});
      const named=element('label',label+' ('+unit+', de '+min+' a '+max+')');
      named.append(input);
      thresholds.append(named);
      inputs.set(variable,input);
    }
    const source=element('p',undefined,{className:'intel-source'});
    source.append(sourceLink(definition.guideline));
    field.append(legend,toggle,thresholds,source,element('p',definition.limitations,{className:'sentinel-muted'}));
    controls.set(rule.id,{enabled,inputs});
    return field;
  });
  get('sentinel-edit-rules').replaceChildren(...fields);
  const today=peruDay(Date.now());
  const [current,n]=rules.revision.split('.');
  get('sentinel-revision').value=today+'.'+(current===today&&Number(n)<999?Number(n)+1:1);
  get('sentinel-admin-base').textContent='Revisión en uso '+rules.revision+'.';
  get('sentinel-export').disabled=false;
}

get('sentinel-admin-form').addEventListener('submit',event=>{
  event.preventDefault();
  if(!baseline)return;
  const revision=get('sentinel-revision').value;
  if(revision===baseline.revision){status.textContent='Indica una revisión distinta de la vigente.';return;}
  const rules=[...controls].map(([id,{enabled,inputs}])=>({id,enabled:enabled.checked,
    conditions:Object.fromEntries([...inputs].map(([key,input])=>[key,input.valueAsNumber]))}));
  try {
    const config=validateRules({schema:1,revision,rules});
    const url=URL.createObjectURL(new Blob([JSON.stringify(config,null,2)+'\n'],{type:'application/json'}));
    element('a',undefined,{href:url,download:'sentinel-reglas.json'}).click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    status.textContent='Borrador descargado. Presenta el archivo en un Pull Request para revisión.';
  } catch(error){status.textContent=error.message;}
});

try {
  const response=await fetch('./sentinel-reglas.json',{cache:'no-cache',signal:AbortSignal.timeout(6500)});
  if(!response.ok)throw new Error();
  baseline=validateRules(await response.json());
  render(baseline);
} catch {get('sentinel-admin-base').textContent='No se pudo leer la revisión pública. Recarga la página para reintentar.';}
