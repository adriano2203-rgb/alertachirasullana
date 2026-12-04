"""Regresiones de navegación e interfaz del artefacto de Alerta Chira."""
import sys
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from browser import CHROMIUM

BASE = sys.argv[1].rstrip('/') if len(sys.argv) > 1 else 'http://127.0.0.1:8871'
AXE = Path(__file__).resolve().parents[1] / 'node_modules/axe-core/axe.min.js'
ROUTES = (
    '/#inicio', '/#evaluacion', '/#territorio', '/#clima', '/#educacion', '/#instituciones',
    '/inteligencia.html', '/reporte.html', '/chira-360.html?distrito=200605', '/salud.html#situacion',
    '/colegios.html', '/salud-facil.html', '/atlas.html', '/sentinel.html', '/connect.html',
    '/academy.html', '/academy.html#leccion/dengue/1', '/reporte-admin.html',
)
CSP = next(line.strip().split(': ',1)[1] for line in (AXE.parents[2]/'_headers').read_text().splitlines()
           if 'Content-Security-Policy:' in line)


def check_axe(page):
    issues = page.evaluate("""async () => (await axe.run({runOnly:{type:'tag',
      values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(
        issue=>[issue.id,issue.nodes.map(node=>node.target)])""")
    assert not issues,(page.url,issues)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=CHROMIUM)
    desktop = browser.new_page(viewport={'width':1366,'height':900},reduced_motion='reduce',service_workers='block')
    desktop.route('https://**/*',lambda route:route.abort())
    errors = []
    desktop.on('pageerror',lambda error:errors.append(str(error)))
    desktop.goto(BASE+'/#inicio')
    expect(desktop.locator('#product-map [data-active]')).to_have_attribute('data-district','200601')
    expect(desktop.locator('.urgent-band a')).to_have_attribute('href','tel:106')
    desktop.locator('#district-select').select_option('Lancones')
    expect(desktop.locator('#product-map [data-active]')).to_have_attribute('data-district','200604')
    expect(desktop.locator('#product-profile-link')).to_have_attribute('href','./chira-360.html?distrito=200604')

    expect(desktop.locator('#sidebar')).to_be_hidden()
    menu = desktop.get_by_label('Herramientas de Territorio')
    menu.press('Enter')
    expect(desktop.locator('.chira-dropdown').get_by_role('link',name='Chira Sentinel')).to_be_visible()
    desktop.keyboard.press('Escape')
    expect(menu).to_be_focused()
    expect(desktop.locator('.chira-dropdown').get_by_role('link',name='Chira Sentinel')).to_be_hidden()
    expect(desktop.locator('#home-epidemiology')).to_contain_text('6')
    expect(desktop.locator('#home-epidemiology')).to_contain_text('SE 44')

    desktop.keyboard.press('Control+k')
    dialog = desktop.get_by_role('dialog',name='Buscar herramientas')
    field = dialog.get_by_role('searchbox')
    expect(field).to_be_focused()
    field.fill('epIdemiolgica')
    expect(dialog.get_by_role('link',name='Chira Intelligence')).to_be_visible()
    field.fill('🧪' * 35)
    expect(dialog.get_by_role('status')).to_contain_text('Sin coincidencias')
    assert dialog.evaluate('node => node.scrollWidth <= node.clientWidth')
    field.fill('Mapa del territorio')
    field.press('ArrowDown')
    expect(dialog.get_by_role('link',name='Mapa del territorio')).to_be_focused()
    desktop.keyboard.press('Escape')
    expect(desktop.get_by_role('button',name='Buscar herramientas')).to_be_focused()
    desktop.get_by_role('button',name='Buscar herramientas').click()
    field.fill('mapa del territorio')
    field.press('Enter')
    expect(desktop.locator('#territory-heading')).to_be_focused()
    assert desktop.evaluate("JSON.parse(localStorage.getItem('alerta-chira-v2:tool-history'))")==['#territorio']
    desktop.keyboard.press('Control+k')
    expect(dialog.get_by_role('heading',name='Abiertos recientemente')).to_be_visible()
    dialog.get_by_role('button',name='Borrar historial').click()
    expect(field).to_be_focused()
    field.fill('Como se transmite el denge')
    expect(dialog.get_by_role('link',name='Cómo se transmite el dengue')).to_be_visible()
    desktop.keyboard.press('Escape')
    borders = desktop.get_by_label('Límites distritales')
    expect(borders).to_be_enabled()
    expect(desktop.locator('#territory-map .leaflet-district-boundaries-pane path')).to_have_count(8)
    borders.uncheck()
    expect(desktop.locator('#territory-map .leaflet-district-boundaries-pane path')).to_have_count(0)
    borders.check()
    expect(desktop.locator('#territory-map .leaflet-district-boundaries-pane path')).to_have_count(8)
    desktop.locator('[data-nav="educacion"]').click()
    expect(desktop.locator('#education-practice .quiz-card')).to_be_visible()
    desktop.locator('#quiz-container [data-quiz-answer]').first.click()
    desktop.locator('[data-view="educacion"] a[href="#aprender"]').press('Enter')
    expect(desktop.locator('[data-view="aprender"] .quiz-card')).to_be_visible()
    assert errors==[],errors
    print('PASS búsqueda global, foco, navegación horizontal y menú plegable, capas y ejercicio compartido')

    for width in (320,390,768,1366,1920):
        ctx=browser.new_context(viewport={'width':width,'height':900},is_mobile=width<600,has_touch=width<600,
                                reduced_motion='reduce',service_workers='block')
        page=ctx.new_page()
        page.route('https://**/*',lambda route:route.abort())
        for route in ROUTES:
            response=page.goto(BASE+route,wait_until='domcontentloaded')
            if response is not None:
                assert response.ok,route
            if route.startswith('/#'):
                expect(page.locator(f'.view.active[data-view="{route[2:]}"]')).to_be_visible()
            assert page.evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth'),(width,route)
        page.goto(BASE+'/#inicio')
        if width<=850:
            expect(page.get_by_role('link',name='Ver centros de salud')).to_be_visible()
            n=page.get_by_role('navigation',name='Accesos rápidos en móvil')
            expect(n.get_by_role('link',name='Inicio')).to_have_attribute('aria-current','page')
            n.get_by_role('link',name='Salud').click()
            expect(page.locator('#ciudadania-heading')).to_be_focused()
            expect(n.get_by_role('link',name='Salud')).to_have_attribute('aria-current','page')
            expect(n.get_by_role('link',name='Educación')).to_be_visible()
            page.get_by_role('button',name='Abrir menú').click()
            expect(page.get_by_role('dialog',name='Navegación principal')).to_be_visible()
        else:
            expect(page.locator('.product-mobile-nav')).to_be_hidden()
        ctx.close()
    print('PASS 18 interfaces en 320, 390, 768, 1366 y 1920 px')

    for theme in ('light','dark'):
        audit=browser.new_page(viewport={'width':390,'height':900},color_scheme=theme,
                               reduced_motion='reduce',service_workers='block')
        audit.route('https://**/*',lambda route:route.abort())
        audit.route(BASE+'/index.html*',lambda route:route.fulfill(response=route.fetch(),
            headers={'Content-Security-Policy':CSP,'Content-Type':'text/html'}))
        audit.add_init_script(path=AXE)
        audit.goto(BASE+'/index.html#inicio')
        check_axe(audit)
        audit.get_by_role('button',name='Buscar herramientas').click()
        check_axe(audit)
        audit.keyboard.press('Escape')
        audit.locator('#home-district').evaluate("node => node.textContent='Distrito' + 'MuyLargo'.repeat(26)")
        assert audit.evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth')
        audit.close()
    print('PASS axe en inicio y búsqueda con ambos temas, y etiquetas extensas sin desbordamiento')
    browser.close()
