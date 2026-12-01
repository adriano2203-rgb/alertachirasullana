export const roles={
  ciudadano:'Ciudadano',moderador:'Moderador',representante_municipal:'Representante municipal',
  representante_sanitario:'Representante sanitario',representante_educativo:'Representante educativo',
  investigador:'Investigador',administrador_institucional:'Administrador institucional',administrador_general:'Administrador general',
};
export const organizations={
  municipal:'Municipalidad',salud:'Establecimiento sanitario',educacion:'Institución educativa',
  investigacion:'Entidad investigadora',plataforma:'Equipo de Alerta Chira',
};
export const resources={
  intervencion:'Intervención',campana:'Campaña preventiva',informe:'Informe institucional',
  comunicado:'Comunicado interno',actividad:'Actividad educativa',
};
export const recordStates={borrador:'Borrador',programado:'Programado',completado:'Completado',archivado:'Archivado'};
export const recordOptions={
  new:['borrador','programado'],borrador:['borrador','programado','archivado'],
  programado:['programado','completado','archivado'],completado:['archivado'],archivado:[],
};
export function assignable(kind,general){
  const common=['ciudadano','investigador'];
  const role={municipal:'representante_municipal',salud:'representante_sanitario',educacion:'representante_educativo',
    plataforma:general?'moderador':null}[kind];
  if(role)common.push(role);
  if(general)common.push('administrador_institucional');
  return common;
}
export function incidentOptions(status,assigned,moderator){
  if(moderator)return {
    recibido:['pendiente'],pendiente:['validado','rechazado','archivado'],
    validado:['archivado'],solucionado:['archivado'],
  }[status]||[];
  if(!assigned&&status==='validado')return ['derivado'];
  if(assigned&&status==='derivado')return ['en_atencion'];
  if(assigned&&status==='en_atencion')return ['solucionado'];
  return [];
}

const eol='\r\n';
export function csv(rows){
  const safe=value=>{
    let valueText=String(value??'');
    if(/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(valueText))valueText="'"+valueText;
    return '"'+valueText.replaceAll('"','""')+'"';
  };
  return rows.map(row=>row.map(safe).join(',')).join(eol)+eol;
}
