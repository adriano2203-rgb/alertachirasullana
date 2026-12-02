"""Regresión del Atlas en el artefacto estático con cartografía oficial y datos de prueba aislados."""
import json
import re
import sys
from pathlib import Path
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import expect, sync_playwright
from browser import CHROMIUM, go_offline

BASE = sys.argv[1].rstrip('/') if len(sys.argv)>1 else 'http://127.0.0.1:8872'
ROOT = Path(__file__).resolve().parents[1]
AXE = ROOT/'node_modules/axe-core/axe.min.js'
CSP = re.search(r'Content-Security-Policy: ([^\n]+)',(ROOT/'_headers').read_text())[1]


def open_controls(page):
    controls=page.locator('#atlas-controls')
    if not controls.evaluate('node => node.open'):
        controls.locator(':scope > summary').click()
    filters=page.locator('.atlas-filter-disclosure')
    if not filters.evaluate('node => node.open'):
        filters.locator('summary').click()


def fixture_headers(route):
    route.fulfill(response=route.fetch(),headers={'Content-Security-Policy':CSP,'Content-Type':'text/html'})


def axe(page):
    violations=page.evaluate("""async () => (await axe.run({runOnly:{type:'tag',
        values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(
        item=>[item.id,item.nodes.map(node=>node.target)])""")
    assert not violations,(page.url,violations)


with sync_playwright() as playwright:
    browser=playwright.chromium.launch(executable_path=CHROMIUM)
    context=browser.new_context(viewport={'width':1440,'height':900},reduced_motion='reduce',
        permissions=['geolocation'],geolocation={'latitude':-4.892955,'longitude':-80.680372,'accuracy':15},
        service_workers='block')
    page=context.new_page()
    page.route(BASE+'/atlas.html*',fixture_headers)
    page.add_init_script(path=AXE)
    requests=[]
    errors=[]
    page.on('request',lambda request:requests.append(request.url))
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.goto(BASE+'/#inteligencia-territorial')
    page.get_by_role('link',name='Chira Atlas').first.press('Enter')
    expect(page.get_by_role('heading',name='Chira Atlas')).to_be_visible()
    search_trigger=page.get_by_role('button',name='Buscar herramientas')
    expect(search_trigger).to_be_visible()
    page.keyboard.press('Control+k')
    expect(page.get_by_role('dialog',name='Buscar herramientas')).to_be_visible()
    page.keyboard.press('Escape')
    expect(search_trigger).to_be_focused()
    expect(page.locator('#atlas-list-status')).to_contain_text(re.compile(r'\d+ elementos'))
    expect(page.locator('#atlas-map.leaflet-container')).to_be_visible()
    expect(page.locator('[data-cluster]').first).to_be_visible()
    assert all(url.startswith(BASE) for url in requests),requests
    assert sum('/atlas-agua.json' in url for url in requests)==1
    assert not any('/atlas-avisos.json' in url or '/atlas-inundacion.json' in url for url in requests)
    count=int(page.locator('#atlas-list-status').text_content().split()[0])
    assert count>160
    page.locator('#atlas-next').click()
    expect(page.locator('#atlas-page')).to_contain_text('Página 2')
    page.locator('#atlas-list-link').click()
    expect(page.locator('#atlas-list')).to_be_focused()
    page.locator('#atlas-return').click()
    expect(page.locator('#atlas-query')).to_be_focused()
    print('PASS agrupación, lista paginada, ruta de entrada y carga condicionada sin tráfico externo')

    page.locator('#atlas-query').fill('bEllavÍsta')
    page.locator('#atlas-query').press('Enter')
    page.locator('#atlas-search-results').get_by_role('button',name='Bellavista Distrito').click()
    expect(page.locator('#atlas-district')).to_have_value('200602')
    expect(page.locator('#atlas-context-title')).to_have_text('Bellavista')
    expect(page.locator('#atlas-context a[href*="chira-360"]')).to_have_attribute('href','./chira-360.html?distrito=200602')
    open_controls(page)
    page.locator('#atlas-category').select_option('centro')
    expect(page.locator('#atlas-rows li')).to_have_count(1)
    expect(page.locator('#atlas-rows')).to_contain_text('Centro de Salud Bellavista')
    page.locator('#atlas-from').fill('2026-11-01')
    expect(page.locator('#atlas-list-status')).to_contain_text('Sin elementos')
    page.locator('#atlas-to').fill('2026-10-01')
    expect(page.locator('#atlas-filter-status')).to_contain_text('fecha inicial')
    page.locator('#atlas-reset').click()
    page.locator('#atlas-close-controls').click()
    page.locator('#atlas-geo').click()
    expect(page.locator('#atlas-district')).to_have_value('200602')
    context.set_geolocation({'latitude':-12.08,'longitude':-77.07,'accuracy':10})
    page.locator('#atlas-geo').click()
    expect(page.locator('#atlas-status')).to_contain_text('fuera de cobertura')
    expect(page.locator('#atlas-district')).to_have_value('200602')
    page.locator('#atlas-share').click()
    dialog=page.get_by_role('dialog',name='Compartir esta vista')
    expect(dialog).to_be_visible()
    parameters=parse_qs(urlparse(dialog.locator('input').input_value()).query)
    assert parameters['distrito']==['200602']
    assert set(parameters)=={'distrito','capas'}
    assert not any('-4.892955' in url or '-80.680372' in url or 'bEllav' in url for url in requests)
    assert not page.evaluate("""()=>Object.values(localStorage).some(x=>String(x).includes('-4.892955'))""")
    page.keyboard.press('Escape')
    expect(page.locator('#atlas-share')).to_be_focused()
    page.locator('#atlas-full').click()
    expect(page.locator('#atlas-full')).to_have_attribute('aria-pressed','true')
    page.locator('#atlas-full').click()
    expect(page.locator('#atlas-full')).to_have_attribute('aria-pressed','false')
    print('PASS búsqueda sin tildes, fecha, distrito, GPS voluntario, enlace privado y pantalla completa')

    open_controls(page)
    page.locator('#atlas-district').select_option('200601')
    for id in ('inundacion','epidemiologia','avisos','incidencias'):
        page.locator('#layer-'+id).check()
    expect(page.locator('#atlas-layers')).to_contain_text('Consulta comunitaria desactivada')
    page.locator('#atlas-category').select_option('pluvial')
    expect(page.locator('#atlas-rows')).to_contain_text('Canal Vía Cieneguillo')
    page.locator('#atlas-rows').get_by_role('button',name=re.compile('Canal Vía Cieneguillo')).click()
    expect(page.locator('#atlas-context')).to_contain_text('cuadro 45')
    page.locator('#atlas-category').select_option('dengue')
    expect(page.locator('#atlas-rows li')).to_have_count(1)
    page.locator('#atlas-rows button').click()
    expect(page.locator('#atlas-context')).to_contain_text('SE 44 de 2026')
    expect(page.locator('#atlas-context')).to_contain_text('174 notificaciones')
    page.locator('#atlas-district').select_option('')
    page.locator('#atlas-category').select_option('lluvias')
    expect(page.locator('#atlas-rows li')).to_have_count(2)
    page.locator('#atlas-rows button').first.click()
    expect(page.locator('#atlas-context')).to_contain_text('30 nov. 2026')
    expect(page.locator('#atlas-context')).to_contain_text('confirmar vigencia')
    assert all(url.startswith(BASE) for url in requests),requests
    assert errors==[],errors
    print('PASS fechas y geometrías de SENAMHI, fuentes de inundación y series oficiales reutilizadas')

    for width,theme in ((320,'light'),(390,'dark'),(768,'light'),(1440,'dark')):
        page.set_viewport_size({'width':width,'height':900})
        page.emulate_media(color_scheme=theme)
        expect(page.locator('html')).to_have_attribute('data-theme',theme)
        assert page.evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth'),width
        if width in (320,390):
            axe(page)
            page.locator('#atlas-close-controls').click()
            page.locator('#atlas-share').click()
            axe(page)
            page.keyboard.press('Escape')
            open_controls(page)
    print('PASS Chromium en 320, 390, 768 y 1440 px, temas y axe WCAG 2.2 AA')

    gated=browser.new_page(service_workers='block')
    gated.route(BASE+'/cloud.js',lambda route:route.fulfill(content_type='text/javascript',body="""
      window.AlertaChiraCloud={configured:true,publicReports:async()=>[
        {district:'Bellavista',observed_on:'2026-11-10',id:'identificador-privado',category:'texto libre',
         approx_lat:-4.89111,approx_lon:-80.68111,description:'domicilio irrelevante'}
      ]};
    """))
    gated.goto(BASE+'/atlas.html?capas=incidencias&desde=2026-11-01&hasta=2026-11-30')
    expect(gated.locator('#atlas-rows li')).to_have_count(1)
    assert gated.locator('#atlas-map .leaflet-marker-icon').count()==0
    gated.locator('#atlas-rows button').click()
    expect(gated.locator('#atlas-context')).to_contain_text('Menos de 5')
    assert not any(value in gated.locator('body').inner_text() for value in ('identificador-privado','texto libre','domicilio irrelevante','-4.89111'))
    print('PASS observaciones controladas agregadas por distrito sin marcadores ni campos privados')

    offline=browser.new_context()
    cached=offline.new_page()
    cached.goto(BASE+'/atlas.html?distrito=200604&capas=limites,agua')
    cached.wait_for_function('() => Boolean(navigator.serviceWorker.controller)',timeout=24000)
    cached.reload(wait_until='networkidle')
    expect(cached.locator('#atlas-rows')).to_contain_text('Lancones')
    go_offline(offline,cached)
    cached.reload()
    expect(cached.locator('#atlas-district')).to_have_value('200604')
    expect(cached.locator('#atlas-rows')).to_contain_text('Lancones')
    expect(cached.locator('#atlas-map.leaflet-container')).to_be_visible()
    data=ROOT/'assets/territorio'
    size=sum(file.stat().st_size for file in data.glob('atlas-*.json'))
    assert size<300_000,size
    print('PASS Atlas sin conexión y presupuesto de cartografía (datos brutos por debajo de 300 KB)')
    browser.close()
