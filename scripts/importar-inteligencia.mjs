import { readFile,rename,writeFile,unlink } from 'node:fs/promises';
import { validateEditorial } from '../inteligencia-modelo.mjs';

const [, , input, option]=process.argv;
if(!input || (option!==undefined && option!=='--check')){
  console.error('Uso: node scripts/importar-inteligencia.mjs ARCHIVO.json [--check]');
  process.exitCode=1;
} else {
  const destination=new URL('../inteligencia-publica.json',import.meta.url);
  const temp=new URL('../.inteligencia-publica-'+process.pid+'.tmp',import.meta.url);
  try {
    const data=validateEditorial(JSON.parse(await readFile(input,'utf8')));
    if(!option){
      await writeFile(temp,JSON.stringify(data,null,2)+'\n',{flag:'wx'});
      await rename(temp,destination);
    }
    console.log(`${option?'Validado':'Importado'}: ${data.epidemiology.length} series epidemiológicas, ${data.stations.length} observaciones y ${data.documents.length} documentos.`);
  } catch (error) {
    await unlink(temp).catch(()=>{});
    console.error(error.message);
    process.exitCode=1;
  }
}
