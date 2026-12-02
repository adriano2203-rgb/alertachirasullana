"""Regresión de Sentinel. Las respuestas simuladas viven solo en Playwright."""
import json
import sys
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

from playwright.sync_api import expect, sync_playwright
from browser import download_pack, CHROMIUM, go_offline

BASE = sys.argv[1].rstrip('/') if len(sys.argv) > 1 else 'http://127.0.0.1:8873'
AXE = Path(__file__).resolve().parents[1] / 'node_modules/axe-core/axe.min.js'
RULES = json.loads((Path(__file__).parent / 'fixtures/sentinel-rules.json').read_text())


def weather(rain, conflict=False):
    current = datetime.now(ZoneInfo('America/Lima'))
    return {
        'current': {'time': current.strftime('%Y-%m-%dT%H:%M'), 'temperature_2m': 27,
                    'relative_humidity_2m': 74},
        'daily': {'time': [str(current.date() + timedelta(days=offset)) for offset in range(-3, 3)],
                  'precipitation_sum': rain, 'temperature_2m_min': [35 if conflict else 21] + [21] * 5,
                  'temperature_2m_max': [32] * 6}
    }


def check_accessibility(page, width):
    page.set_viewport_size({'width': width, 'height': 850})
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    issues = page.evaluate("""async () => (await axe.run({runOnly:{type:'tag',
        values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(
        issue => [issue.id,issue.nodes.map(node=>node.target)])""")
    assert not issues, (width, issues)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=CHROMIUM)
    context = browser.new_context(service_workers='block', reduced_motion='reduce')
    page = context.new_page()
    page.add_init_script(path=AXE)
    errors, weather_requests = [], []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.route(BASE + '/sentinel-reglas.json', lambda route: route.fulfill(json=RULES))
    page.route(BASE + '/sentinel-snapshot', lambda route: route.fulfill(status=503, json={'status':'unavailable'}))
    fixture = weather([7, 3, 12, 0, 10, 12])

    def forecast(route):
        weather_requests.append(route.request.url)
        route.fulfill(json=fixture, headers={'Access-Control-Allow-Origin':'*'})

    page.route('https://api.open-meteo.com/**', forecast)
    page.goto(BASE + '/#inteligencia-territorial')
    page.get_by_role('link', name='Chira Sentinel').first.press('Enter')
    expect(page.get_by_role('heading', name='Chira Sentinel', exact=True)).to_be_visible()
    expect(page.locator('#sentinel-status')).to_contain_text('Corte meteorológico no disponible.')
    expect(page.locator('[data-state="insufficient"]')).to_have_count(3)
    expect(page.locator('#sentinel-epi')).to_contain_text('Casos notificados')
    assert not weather_requests
    page.get_by_role('button', name='Permitir consulta directa').press('Enter')
    expect(page.locator('[data-state="active"]')).to_have_count(2)
    assert 'past_days=3' in weather_requests[0]
    active = page.locator('[data-state="active"]').first
    active.locator('summary').press('Enter')
    expect(active).to_contain_text('MINSA')
    expect(active).to_contain_text('Última evaluación')
    expect(page.locator('.sentinel-timeline > li')).to_have_count(2)
    page.locator('#sentinel-refresh').click()
    page.wait_for_function("!document.querySelector('#sentinel-refresh').hasAttribute('aria-disabled')")
    expect(page.locator('.sentinel-timeline > li')).to_have_count(2)
    page.locator('#sentinel-comparison').locator('..').locator('summary').press('Enter')
    expect(page.locator('#sentinel-comparison tbody tr')).to_have_count(8)
    page.locator('#sentinel-district').select_option('200607')
    expect(page.locator('#sentinel-profile')).to_have_attribute('href','./chira-360.html?distrito=200607')
    expect(page.locator('#sentinel-atlas')).to_have_attribute('href','./atlas.html?distrito=200607&capas=limites,avisos')
    expect(page.locator('[data-state="active"]')).to_have_count(2)
    assert 'distrito=200607' in page.url
    page.locator('#sentinel-check-community').click()
    expect(page.locator('#sentinel-report-stats')).to_contain_text('aún no ofrece')
    expect(page.locator('#sentinel-community')).to_contain_text('desactivado')
    print('PASS navegación, autorización meteorológica, historial sin duplicados y servicios comunitarios desactivados')

    fixture = weather([7, 5, 3, 0, 80, None], conflict=True)
    page.locator('#sentinel-refresh').click()
    expect(page.locator('[data-state="insufficient"]')).to_have_count(3)
    expect(page.locator('#sentinel-metrics')).to_contain_text('Datos contradictorios')
    expect(page.locator('.sentinel-timeline > li')).to_have_count(2)
    for width in (320,390,768,1440):
        check_accessibility(page,width)
    page.get_by_role('combobox', name='Tema').select_option('dark')
    expect(page.locator('html')).to_have_attribute('data-theme','dark')
    check_accessibility(page,390)
    print('PASS datos contradictorios e incompletos, contraste automatizado, ancho móvil y tema oscuro')

    page.goto(BASE + '/sentinel-admin.html')
    expect(page.locator('#sentinel-export')).to_be_enabled()
    field = page.get_by_role('spinbutton', name='Lluvia estimada', exact=False)
    field.fill('0')
    page.locator('#sentinel-export').press('Enter')
    assert not field.evaluate('(element) => element.validity.valid')
    field.fill('6')
    with page.expect_download() as downloaded:
        page.locator('#sentinel-export').press('Enter')
    config = json.loads(Path(downloaded.value.path()).read_text())
    assert config['rules'][0]['conditions']['rainRecent'] == 6
    expect(page.locator('#sentinel-admin-status')).to_contain_text('Borrador descargado')
    check_accessibility(page,320)
    assert not errors, errors
    context.close()
    print('PASS límites del editor, borrador sin publicación y accesibilidad del panel')

    context = browser.new_context()
    page = context.new_page()
    page.goto(BASE + '/sentinel.html', wait_until='networkidle')
    page.wait_for_function('navigator.serviceWorker.controller', timeout=20000)
    download_pack(page,'sentinel')
    go_offline(context, page)
    page.reload()
    expect(page.get_by_role('heading', name='Chira Sentinel', exact=True)).to_be_visible()
    expect(page.locator('#sentinel-status')).to_contain_text('Sin conexión')
    expect(page.locator('#sentinel-epi')).to_contain_text('Casos notificados')
    context.close()
    print('PASS tablero, reglas y series oficiales incluidas sin conexión')
