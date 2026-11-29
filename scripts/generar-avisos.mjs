import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createContext, runInContext } from 'node:vm';

const context = createContext({ window: {} });
for (const file of ['barrio-datos.js', 'salud-datos.js']) {
  runInContext(await readFile(new URL(`../${file}`, import.meta.url), 'utf8'), context, { filename: file });
}

const { notices, reviewedOn } = context.window.ALERTA_CHIRA_SALUD;
const districts = context.window.ALERTA_CHIRA_BARRIO.districts;
const xml = value => String(value).replace(/[<>&"']/g, character =>
  ({'<':'&lt;', '>':'&gt;', '&':'&amp;', '"':'&quot;', "'":'&apos;'})[character]);
const date = iso => new Date(`${iso}T12:00:00-05:00`).toUTCString();

await mkdir(new URL('../avisos/', import.meta.url), { recursive:true });
for (const [code, district] of [['sullana','Provincia de Sullana'], ...districts]) {
  const entries = notices.filter(notice =>
    code === 'sullana' || !notice.districts.length || notice.districts.includes(code));
  const items = entries.map(notice => `
    <item>
      <title>${xml(notice.title)}</title>
      <link>${xml(notice.source)}</link>
      <guid isPermaLink="false">urn:alerta-chira:aviso:${xml(notice.id)}</guid>
      <pubDate>${date(notice.date)}</pubDate>
      <category>${xml(notice.type)}</category>
      <description>${xml(`${notice.scope}. ${notice.summary} ${notice.action} Fuente: ${notice.agency}.`)}</description>
    </item>`);
  const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Alerta Chira · ${xml(district)}</title>
    <link>https://www.gob.pe/institucion/regionpiura-dsrslcc/colecciones/4765-salas-situacionales-dsrslcc</link>
    <description>Publicaciones sanitarias verificadas que Alerta Chira incorpora a su canal de ${xml(district)}.</description>
    <language>es-PE</language>
    <lastBuildDate>${date(reviewedOn)}</lastBuildDate>${items.join('')}
  </channel>
</rss>
`;
  await writeFile(new URL(`../avisos/${code}.xml`, import.meta.url), feed, 'utf8');
}
