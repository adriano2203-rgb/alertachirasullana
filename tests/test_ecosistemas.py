"""Verifica el rediseño y el acceso a las herramientas desde un build local."""
import sys
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from browser import CHROMIUM

BASE = sys.argv[1].rstrip('/') if len(sys.argv) > 1 else 'http://127.0.0.1:8830'
AXE = Path(__file__).resolve().parents[1] / 'node_modules/axe-core/axe.min.js'
HUBS = {
    'ciudadania': ('#evaluacion', '#seguimiento', './salud.html?'),
    'inteligencia-territorial': ('#territorio', '#clima', './salud.html#situacion', './salud.html#avisos'),
    'participacion-comunitaria': ('#comunidad', '#territorio?accion=reporte', '#territorio?accion=zona', './barrio.html'),
    'educacion': ('#aprender', './salud-facil.html', './barrio.html'),
    'instituciones': ('#proyecto', './colegios.html', './privacidad.html', './terminos.html'),
}
LEGACY = ('evaluacion', 'seguimiento', 'territorio', 'clima', 'comunidad', 'aprender', 'proyecto')
PAGES = ('salud', 'barrio', 'salud-facil', 'salud-facil-en', 'salud-facil-pt', 'mi-plan', 'colegios', 'privacidad', 'terminos')


def view(page, name):
    return page.locator(f'.view.active[data-view="{name}"]')


def check_axe(page, route, theme):
    page.add_script_tag(path=AXE)
    issues = page.evaluate("""async () => {
        const {violations} = await axe.run({runOnly:{type:'tag',
            values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});
        return violations.map(({id,nodes}) => [id,nodes.map(node =>
            [node.target,node.any.map(check => check.message)])]);
    }""")
    assert not issues, (theme, route, issues)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=CHROMIUM)
    context = browser.new_context(viewport={'width':1440,'height':900}, reduced_motion='reduce', service_workers='block')
    page = context.new_page()
    page.route('https://**/*', lambda route: route.abort())
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(BASE+'/#inicio')
    expect(page.get_by_role('heading', name='Salud y prevención en Sullana')).to_be_visible()
    expect(view(page, 'inicio').get_by_role('link', name='Necesito atención ahora')).to_have_attribute('href', './salud-facil.html?distrito=Sullana#atencion-ahora')
    expect(view(page, 'inicio').get_by_role('button', name='Evaluar mis síntomas')).to_be_visible()
    expect(page.locator('.chira-bento > section')).to_have_count(7)
    for hub, links in HUBS.items():
        if hub=='instituciones':
            page.get_by_label('Cuenta y preferencias').press('Enter')
        page.locator(f'[data-nav="{hub}"]').press('Enter')
        expect(view(page, hub).get_by_role('heading', level=1)).to_be_focused()
        expect(page.locator(f'[data-nav="{hub}"]')).to_have_attribute('aria-current', 'page')
        addresses = view(page, hub).get_by_role('link').evaluate_all("links => links.map(link => link.getAttribute('href'))")
        assert all(any(address.startswith(link) for address in addresses) for link in links), (hub, addresses)
    for route in LEGACY:
        page.goto(BASE+'/#'+route)
        expect(view(page, route)).to_be_visible()
        expect(view(page, route).locator('.ecosystem-return')).to_be_visible()
    print('PASS cinco espacios, accesos prioritarios, enlaces antiguos y retornos contextuales')

    page.goto(BASE+'/#participacion-comunitaria')
    page.route('**/vendor/leaflet/leaflet.js', lambda route: route.abort())
    view(page, 'participacion-comunitaria').locator('[href="#territorio?accion=reporte"]').press('Enter')
    expect(page.locator('#report-dialog')).to_be_visible()
    page.keyboard.press('Escape')
    expect(page.locator('#open-report')).to_be_focused()
    page.go_back()
    view(page, 'participacion-comunitaria').locator('[href="#territorio?accion=reporte"]').press('Enter')
    expect(page.locator('#report-dialog')).to_be_visible()
    page.go_back()
    expect(view(page, 'participacion-comunitaria').get_by_role('heading',level=1)).to_be_focused()
    expect(page.locator('#report-dialog')).to_be_hidden()
    page.unroute('**/vendor/leaflet/leaflet.js')
    page.goto(BASE+'/#participacion-comunitaria')
    view(page, 'participacion-comunitaria').locator('[href="#territorio?accion=zona"]').press('Enter')
    expect(page.locator('#zone-pick')).to_be_focused()
    expect(page.locator('#territory-map')).to_have_attribute('aria-busy','false')
    assert not errors, errors
    print('PASS reporte directo con mapa bloqueado y foco en selección de zonas')

    small = browser.new_page(viewport={'width':320,'height':800}, has_touch=True, is_mobile=True,
                             reduced_motion='reduce', service_workers='block')
    small.goto(BASE+'/#inicio')
    menu = small.get_by_role('button', name='Abrir menú')
    menu.press('Enter')
    drawer = small.get_by_role('dialog', name='Navegación principal')
    expect(drawer).to_be_visible()
    expect(drawer.get_by_role('button', name='Cerrar menú')).to_be_focused()
    small.add_script_tag(path=AXE)
    assert small.evaluate("""async () => (await axe.run(document.querySelector('#sidebar')))
        .violations.map(violation => violation.id)""") == []
    drawer.get_by_role('link', name='Llamar al 113').focus()
    small.keyboard.press('Tab')
    expect(drawer.get_by_role('link', name='Alerta Chira')).to_be_focused()
    small.keyboard.press('Shift+Tab')
    expect(drawer.get_by_role('link', name='Llamar al 113')).to_be_focused()
    small.keyboard.press('Escape')
    expect(menu).to_be_focused()
    menu.press('Enter')
    drawer.get_by_role('link', name='Educación', exact=True).press('Enter')
    expect(view(small, 'educacion').get_by_role('heading', level=1)).to_be_focused()
    expect(menu).to_have_attribute('aria-expanded','false')
    assert small.evaluate("document.querySelector('.view.active').getAnimations().length === 0")
    for width in (320,390,768,1440):
        small.set_viewport_size({'width':width,'height':800})
        for route in ('inicio', *HUBS):
            small.goto(BASE+'/#'+route)
            expect(view(small, route)).to_be_visible()
            assert small.evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth'), (width, route)
    small.close()
    print('PASS menú, foco, teclado, movimiento reducido y ancho a 320, 390, 768 y 1440 px')

    page.goto(BASE+'/#inicio')
    page.emulate_media(color_scheme='dark')
    expect(page.locator('html')).to_have_attribute('data-theme','dark')
    page.get_by_label('Cuenta y preferencias').press('Enter')
    theme = page.get_by_label('Tema')
    theme.select_option('light')
    other = page.context.new_page()
    other.goto(BASE+'/salud-facil-en.html')
    expect(other.get_by_label('Theme')).to_have_value('light')
    theme.select_option('dark')
    expect(other.locator('html')).to_have_attribute('data-theme','dark')
    expect(other.get_by_label('Theme')).to_have_value('dark')
    other.get_by_role('link', name='Back to Education').click()
    expect(view(other, 'educacion')).to_be_visible()
    other.close()
    theme.select_option('system')
    page.emulate_media(color_scheme='light')
    expect(page.locator('html')).to_have_attribute('data-theme','light')
    print('PASS tema del sistema, selección persistente y sincronización entre pestañas')

    context.close()
    for theme_name in ('light','dark'):
        page = browser.new_page(viewport={'width':390,'height':900},color_scheme=theme_name,
                                reduced_motion='reduce',service_workers='block')
        page.route('https://**/*', lambda route: route.abort())
        routes = ['/#'+name for name in ('inicio',*HUBS,*LEGACY) if theme_name=='dark' or name not in LEGACY]
        if theme_name=='dark':
            routes.extend('/'+name+'.html' for name in PAGES)
        for route in routes:
            page.goto(BASE+route)
            expect(page.locator('html')).to_have_attribute('data-theme',theme_name)
            if route=='/#territorio':
                expect(page.locator('#territory-map.leaflet-container')).to_be_visible()
            check_axe(page, route, theme_name)
        page.close()
    print('PASS axe en portada y cinco espacios en ambos temas, y en las herramientas públicas en oscuro a 390 px')
    browser.close()
