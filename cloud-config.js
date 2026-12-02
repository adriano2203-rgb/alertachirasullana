/* Configuración para publicación educativa: comunidad desactivada por seguridad.
   Solo activar communityEnabled tras pasar el checklist de LANZAMIENTO.md.
   NUNCA escribir claves secretas ni service_role aquí. */
window.ALERTA_CHIRA_SUPABASE = Object.freeze({
  academySchoolEnabled: false, // Habilitar después de verificar CHIRA_ACADEMY.md.
  academySyncEnabled: false,
  chiraConnectEnabled: false, // Habilitar tras la validación institucional de CHIRA_CONNECT.md.
  chiraAlertsEnabled: false, // Activar después de verificar CHIRA_ALERTS.md.
  communityEnabled: false,
  chiraReportPilotEnabled: false, // Piloto privado, después de verificar CHIRA_REPORT.md.
  schoolPortalEnabled: true,
  personalAccountEnabled: true,
  personalAccountAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9saHVqZWhzZWJsYnhma3B1eXplIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU2MjgxNjcsImV4cCI6MjExMTIwNDE2N30.RL7o9WyFyEOjCk-OPBespWixcCsx9XVP0CoZSq9XdBQ',
  zonesEnabled: false, // Activar después de ejecutar 05-zonas-comunitarias.sql.
  url: 'https://olhujehseblbxfkpuyze.supabase.co',
  publishableKey: 'sb_publishable_o51BiAXIeVla8tCF4mmXyA_Z0Ybf-9X',
  turnstileSiteKey: '0x4AAAAAAGXuVoQvebAaIqDx'
});
