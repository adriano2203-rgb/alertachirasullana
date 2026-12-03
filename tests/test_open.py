"""Chira Open in a real Chromium session, including exports and offline navigation."""
import json
import os
from pathlib import Path
import sys
from zipfile import ZipFile
from xml.etree import ElementTree

from playwright.sync_api import expect, sync_playwright
from browser import CHROMIUM, download_pack, go_offline

BASE = sys.argv[1].rstrip('/') if len(sys.argv)>1 else 'http://127.0.0.1:8897'
ROOT = Path(__file__).resolve().parents[1]
SHOTS = os.environ.get('OPEN_SCREENSHOTS')
AXE = ROOT/'node_modules'/'axe-core'/'axe.min.js'


def screenshot(page, name):
    if SHOTS:
        page.screenshot(path=Path(SHOTS)/name, animations='disabled', full_page=True)


def axe(page):
    errors = page.evaluate("""async () => (await axe.run({runOnly:{type:'tag',
      values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}})).violations.map(v=>[v.id,v.nodes.map(x=>x.target)])""")
    assert not errors, errors


def route(page, text, title):
    page.get_by_role('navigation', name='Secciones de Chira Open').get_by_role('link', name=text, exact=True).click()
    expect(page.get_by_role('heading',name=title,exact=True)).to_be_visible()


def export_as(page, kind):
    panel = page.locator('details', has=page.get_by_text('Exportar datos e informe',exact=True))
    panel.locator('summary').click()
    panel.get_by_label('Formato').select_option(kind)
    with page.expect_download() as download:
        panel.get_by_role('button',name='Exportar selección').click()
    return download.value


with sync_playwright() as engine:
    browser=engine.chromium.launch(executable_path=CHROMIUM)
    context=browser.new_context(viewport={'width':1366,'height':920},reduced_motion='reduce',accept_downloads=True)
    page=context.new_page()
    page.add_init_script(path=AXE)
    requests=[]
    errors=[]
    page.on('request',lambda request:requests.append(request.url))
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.goto(BASE+'/open.html')
    expect(page.get_by_role('heading',name='Investiga qué ocurre en tu distrito')).to_be_visible()
    axe(page)
    paths=[url.split('?')[0] for url in requests]
    assert not any(path.endswith(('/open-chart.mjs','/open-export.mjs','/open-rag.mjs')) for path in paths)
    initial=page.evaluate("""() => performance.getEntriesByType('resource').reduce((sum,entry)=>sum+entry.decodedBodySize,0)""")
    assert initial<330000,initial
    print('Recursos iniciales decodificados de Explorar', initial)
    screenshot(page,'01-explorar-escritorio.png')
    query=page.get_by_label('Buscar conjuntos de datos')
    query.fill('denguee')
    expect(page.get_by_role('link',name='Dengue · 2023',exact=True)).to_be_visible()
    page.get_by_role('button',name='Buscar en el catálogo').click()
    expect(page.get_by_role('heading',name='Catálogo de datos')).to_be_visible()
    expect(page.get_by_label('Conjunto de datos').locator('option')).to_have_count(4)
    page.get_by_label('Distrito',exact=True).select_option('200601')
    expect(page.get_by_role('table')).to_be_visible()
    expect(page.get_by_role('table').get_by_text('Lancones')).to_have_count(0)
    page.get_by_role('button',name='Siguiente',exact=True).click()
    expect(page.get_by_text('Página 2 de 4')).to_be_visible()
    axe(page)
    screenshot(page,'02-catalogo-escritorio.png')
    csv=export_as(page,'CSV')
    assert csv.suggested_filename.endswith('.csv')
    assert 'Casos notificados' in Path(csv.path()).read_text(encoding='utf-8-sig')
    page.get_by_text('Exportar datos e informe',exact=True).click()
    xlsx=export_as(page,'XLSX')
    with ZipFile(xlsx.path()) as workbook:
        assert workbook.testzip() is None
        sheet=ElementTree.fromstring(workbook.read('xl/worksheets/sheet1.xml'))
        assert sheet.find('.//{*}v') is not None
    page.get_by_text('Exportar datos e informe',exact=True).click()
    document=export_as(page,'JSON')
    assert all(row['district']=='200601' for row in json.loads(Path(document.path()).read_text())['rows'])
    assert 'distrito=200601' in page.url and 'denguee' not in page.url
    page.evaluate('() => {window.print = () => window.printInvoked = true;}')
    page.get_by_label('Formato').select_option('PDF')
    page.get_by_role('button',name='Exportar selección').click()
    expect(page.locator('.open-print')).to_have_count(1)
    report=page.pdf(format='A4')
    assert len(report)>5000 and report[:5]==b'%PDF-'
    page.evaluate("() => window.dispatchEvent(new Event('afterprint'))")
    page.get_by_role('link',name='Abrir en el laboratorio').click()
    expect(page.get_by_role('heading',name='Laboratorio estadístico',exact=True)).to_be_visible()
    expect(page.get_by_role('img',name='Casos notificados · casos')).to_be_visible()
    axe(page)
    screenshot(page,'03-laboratorio-escritorio.png')
    page.get_by_label('Visualización').select_option('histogram')
    expect(page.get_by_role('img',name='Histograma de Casos notificados · casos')).to_be_visible()
    page.get_by_label('Conjunto',exact=True).select_option('poblacion-2017')
    page.get_by_label('Distrito',exact=True).select_option('')
    page.get_by_label('Visualización').select_option('map')
    expect(page.get_by_role('img',name='Mapa por distrito de Población censada · personas')).to_be_visible()
    page.get_by_text('Tabla comparativa',exact=True).click()
    expect(page.get_by_role('table').get_by_role('rowheader',name='Lancones',exact=True)).to_be_visible()
    page.goto(BASE+'/open.html#laboratorio?conjunto=exposicion-inundacion&grafico=scatter&variable=people&eje=homes&tipo=Muy+alta')
    expect(page.get_by_role('img',name='Dispersión · Personas expuestas · personas y Viviendas expuestas')).to_be_visible()
    expect(page.get_by_text('Una correlación no demuestra causalidad.',exact=False)).to_be_visible()
    page.goto(BASE+'/open.html#catalogo?conjunto=establecimientos-renipress')
    page.get_by_label('Buscar por tema o fuente').fill('RENIPRESS')
    expect(page.get_by_role('heading',name='Establecimientos sanitarios · RENIPRESS',exact=True)).to_be_visible()
    geo=export_as(page,'GeoJSON')
    features=json.loads(Path(geo.path()).read_text())['features']
    assert len(features)==10 and all(feature['geometry']['type']=='Point' for feature in features)
    route(page,'Desarrolladores','API de datos abiertos')
    axe(page)
    if '.pages.dev' in BASE:
        page.get_by_role('button',name='Consultar API').click()
        expect(page.get_by_text('HTTP 200',exact=True)).to_be_visible(timeout=15000)
    screenshot(page,'04-desarrolladores-escritorio.png')
    route(page,'Transparencia','Biblioteca de fuentes')
    page.get_by_label('Buscar documentos').fill('leptospirosis')
    expect(page.locator('.open-doc-list').get_by_role('heading').first).to_be_visible()
    axe(page)
    screenshot(page,'05-transparencia-escritorio.png')
    page.get_by_text('Medición voluntaria de uso',exact=True).click()
    page.get_by_role('button',name='Medir esta sesión').click()
    route(page,'Catálogo','Catálogo de datos')
    expect(page.get_by_role('table')).to_be_visible()
    route(page,'Transparencia','Biblioteca de fuentes')
    page.get_by_text('Medición voluntaria de uso',exact=True).click()
    with page.expect_download() as local:
        page.get_by_role('button',name='Descargar resumen de la sesión').click()
    summary=json.loads(Path(local.value.path()).read_text())
    assert summary['conjuntosConsultados']==1 and summary['informesPreparados']==0
    assert set(summary)=={'conjuntosConsultados','informesPreparados','descargasIniciadas','segundosHastaPrimerConjunto'}
    page.get_by_role('button',name='Terminar medición').click()
    for width in (320,390,768,1366,1920):
        page.set_viewport_size({'width':width,'height':860})
        for name,title in [('Explorar','Investiga qué ocurre en tu distrito'),('Catálogo','Catálogo de datos'),
                           ('Laboratorio','Laboratorio estadístico'),('Desarrolladores','API de datos abiertos'),
                           ('Transparencia','Biblioteca de fuentes')]:
            route(page,name,title)
            assert page.evaluate('() => document.documentElement.scrollWidth<=innerWidth'),(width,name)
            if width==390:
                page.emulate_media(color_scheme='dark')
                expect(page.locator('html')).to_have_attribute('data-theme','dark')
                axe(page)
                screenshot(page,'movil-'+name.lower()+'.png')
                page.emulate_media(color_scheme='light')
    assert not errors,errors
    assert not [url for url in requests if not url.startswith(BASE)],requests
    page.goto(BASE+'/offline-centro.html')
    download_pack(page,'open')
    go_offline(context,page)
    page.goto(BASE+'/open.html#catalogo?conjunto=base-dengue-2026&distrito=200601')
    expect(page.get_by_role('heading',name='Dengue · 2026',exact=True)).to_be_visible()
    expect(page.get_by_role('table')).to_be_visible()
    screenshot(page,'06-catalogo-sin-red.png')
    page.goto(BASE+'/open.html#catalogo?conjunto=modelo-sentinel&distrito=200601')
    expect(page.get_by_text('Corte de archivo de Sentinel.',exact=False)).to_be_visible()
    expect(page.get_by_role('table')).to_be_visible()
    browser.close()
print('PASS cinco vistas, filtros, paginación, mapas, CSV, JSON, XLSX, PDF, GeoJSON, dispersión, búsqueda documental, temas, axe, cinco anchos y catálogo offline')
