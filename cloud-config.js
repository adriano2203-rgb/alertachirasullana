/* Configuración para publicación educativa: comunidad desactivada por seguridad.
   Solo activar communityEnabled tras pasar el checklist de LANZAMIENTO.md.
   NUNCA escribir claves secretas ni service_role aquí. */
window.ALERTA_CHIRA_SUPABASE = Object.freeze({
  communityEnabled: false,
  schoolPortalEnabled: true,
  personalAccountEnabled: false,
  zonesEnabled: false, // Activar después de ejecutar 05-zonas-comunitarias.sql.
  url: 'https://olhujehseblbxfkpuyze.supabase.co',
  publishableKey: 'sb_publishable_o51BiAXIeVla8tCF4mmXyA_Z0Ybf-9X',
  turnstileSiteKey: '0x4AAAAAAGXuVoQvebAaIqDx'
});
