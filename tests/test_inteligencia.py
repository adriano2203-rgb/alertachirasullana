"""Chira Intelligence en el artefacto local. Los servicios externos se interceptan."""
import csv
import sys
from time import monotonic
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from browser import download_pack, CHROMIUM

BASE = sys.argv[1].rstrip('/') if len(sys.argv) > 1 else 'http://127.0.0.1:8842'
AXE = Path(__file__).resolve().parents[1] / 'node_modules/axe-core/axe.min.js'
MOCK = {
    'current': {'time': '2026-11-29T10:00', 'temperature_2m': 27.5, 'relative_humidity_2m': 61},
    'daily': {'time': ['2026-11-29', '2026-11-30'], 'precipitation_sum': [0, 14],
              'precipitation_probability_max': [4, 70], 'temperature_2m_min': [20, 21],
              'temperature_2m_max': [30, 31]},
}
CSP=next(line.strip().split(': ',1)[1] for line in (AXE.parents[2]/'_headers').read_text().splitlines()
         if 'Content-Security-Policy:' in line)

with sync_playwright() as playwright:
    browser=playwright.chromium.launch(executable_path=CHROMIUM)
    page=browser.new_page(viewport={'width':320,'height':850}, has_touch=True, is_mobile=True,
                          reduced_motion='reduce', service_workers='block', accept_downloads=True)
    page.clock.install()
    errors=[]
    calls=[]
    pending=[]
    def next_weather():
        deadline=monotonic()+5
        while not pending and monotonic()<deadline:
            page.wait_for_timeout(25)
        assert pending, 'El navegador no inició la consulta meteorológica'
        return pending.pop()
    page.add_init_script(path=AXE)
    page.on('pageerror', lambda error:errors.append(str(error)))
    page.route('https://api.open-meteo.com/**', lambda route: (calls.append(route.request.url), pending.append(route)))
    page.route(BASE+'/inteligencia.html*', lambda route: route.fulfill(response=route.fetch(),
               headers={'Content-Security-Policy':CSP,'Content-Type':'text/html'}))
    page.goto(BASE+'/#inteligencia-territorial')
    page.get_by_role('link',name='Chira Intelligence').press('Enter')
    expect(page.get_by_role('heading',name='Chira Intelligence')).to_be_visible()
    expect(page.locator('#epi-comparison li')).to_have_count(8)
    expect(page.locator('#intel-district option')).to_have_count(8)
    expect(page.locator('#epi-source')).to_contain_text('11 nov')
    expect(page.locator('#wx-status')).to_contain_text('desactivado')
    assert calls==[]
    page.locator('#epi-to').select_option('2')
    page.get_by_label('Explorar semana').select_option('0')
    expect(page.locator('#epi-plot [role=status]')).to_contain_text('SE 1 · 1')
    expect(page.locator('#epi-summary')).to_contain_text('4 · 2 de 2')
    with page.expect_download() as event:
        page.locator('#epi-export').click()
    contents=Path(event.value.path()).read_text(encoding='utf-8-sig')
    rows=list(csv.DictReader(contents.splitlines()))
    assert len(rows)==16
    assert {row['ubigeo'] for row in rows}=={str(i) for i in range(200601,200609)}
    assert all(row['url'].startswith('https://cdn.www.gob.pe/') for row in rows)
    page.locator('#epi-series').select_option('base-lepto-2026')
    page.locator('#epi-to').select_option('29')
    expect(page.locator('#epi-summary')).to_contain_text('505 en la SE 29')
    page.locator('#epi-from').select_option('30')
    expect(page.locator('#epi-summary')).to_contain_text('Sin dato')
    expect(page.locator('#epi-export')).to_be_disabled()
    page.locator('#epi-series').select_option('base-dengue-2025')
    page.locator('#intel-district').select_option('200605')
    expect(page.locator('#env-documents')).to_contain_text('Marcavelica')
    expect(page.locator('#env-flood')).to_contain_text('cuadro 62')
    expect(page.locator('#env-stations')).to_contain_text('201 mm')
    with page.expect_download() as environment_export:
        page.get_by_role('button',name='Descargar exposición CSV').click()
    contents=Path(environment_export.value.path()).read_text(encoding='utf-8-sig')
    rows=list(csv.DictReader(contents.splitlines()))
    assert len(rows)==20
    assert sum(int(row['personas_expuestas']) for row in rows)==311454
    assert {row['ubigeo'] for row in rows}=={str(i) for i in range(200601,200609)}
    print('PASS ruta, comparaciones, filtros de semana, ceros, cortes faltantes y CSV de ambas fuentes')

    page.get_by_role('button',name='Cargar clima de Open-Meteo').press('Enter')
    expect(page.locator('#wx-content')).to_have_attribute('aria-busy','true')
    initial=next_weather()
    assert 'latitude=-4.886' in initial.request.url
    initial.fulfill(json=MOCK)
    expect(page.locator('#wx-status')).to_contain_text('disponible para Marcavelica')
    expect(page.locator('#wx-content')).to_contain_text('27,5' if page.evaluate("Intl.NumberFormat('es-PE').format(27.5)").startswith('27,') else '27.5')
    page.get_by_label('Explorar día').select_option('1')
    expect(page.locator('#wx-content [role=status]')).to_contain_text('14 mm')
    page.locator('#wx-refresh').click()
    expect(page.locator('#wx-status')).to_contain_text('Actualizando')
    next_weather().abort()
    expect(page.locator('#wx-status')).to_contain_text('última consulta guardada')
    page.context.set_offline(True)
    expect(page.locator('#wx-status')).to_contain_text('Sin conexión')
    expect(page.locator('#wx-content')).to_contain_text('Humedad relativa')
    page.locator('#intel-district').select_option('200608')
    expect(page.locator('#wx-status')).to_contain_text('sin una consulta reciente')
    page.context.set_offline(False)
    expect(page.locator('#wx-content')).to_have_attribute('aria-busy','true')
    next_weather().fulfill(json=MOCK)
    expect(page.locator('#wx-status')).to_contain_text('Salitral')
    before_refresh=len(calls)
    page.clock.fast_forward(21*60*1000)
    expect(page.locator('#wx-status')).to_contain_text('Actualizando')
    refreshed=next_weather()
    assert len(calls)==before_refresh+1
    refreshed.fulfill(json=MOCK)
    expect(page.locator('#wx-status')).to_contain_text('Salitral')
    assert errors==[],errors
    print('PASS consentimiento, carga, actualización periódica, error y caché sin conexión por distrito')

    for width,theme in ((320,'light'),(390,'dark'),(768,'light'),(1440,'dark')):
        page.set_viewport_size({'width':width,'height':850})
        page.emulate_media(color_scheme=theme)
        expect(page.locator('html')).to_have_attribute('data-theme',theme)
        assert page.evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth'), width
        if width in (320,390):
            violations=page.evaluate("""async()=> (await axe.run({runOnly:{type:'tag',
                values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(
                item=>[item.id,item.nodes.map(node=>node.target)])""")
            assert violations==[],(width,violations)
    print('PASS ancho móvil y escritorio, temas y axe WCAG 2.2 AA en los estados recorridos')

    privacy=page.goto(BASE+'/privacidad.html#preferencias')
    assert privacy.ok
    page.locator('input[name=weather]').uncheck()
    page.get_by_role('button',name='Guardar preferencias').click()
    assert page.evaluate("localStorage.getItem('alerta-chira-v2:inteligencia-meteo')") is None
    offline=browser.new_context()
    cached=offline.new_page()
    cached.goto(BASE+'/inteligencia.html?distrito=200604')
    cached.wait_for_function("Boolean(navigator.serviceWorker.controller)",timeout=20000)
    download_pack(cached,'intelligence')
    offline.set_offline(True)
    cached.reload()
    expect(cached.locator('#intel-district')).to_have_value('200604')
    expect(cached.locator('#env-stations')).to_contain_text('200 mm')
    expect(cached.locator('#epi-comparison li')).to_have_count(8)
    print('PASS revocación de la caché y recarga offline del catálogo y las series')
    browser.close()
