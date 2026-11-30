"""Playwright integration tests for map, permission handling and district forecasts."""
import base64
import re
import sys
from datetime import datetime, timedelta
from pathlib import Path
from urllib.parse import parse_qs, urlparse
from zoneinfo import ZoneInfo
from playwright.sync_api import expect, sync_playwright
from browser import CHROMIUM

BASE = (sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8766').rstrip('/')
POINT = {'latitude': -4.91282, 'longitude': -80.66717, 'accuracy': 70}
LIMA = ZoneInfo('America/Lima')
TODAY = datetime.now(LIMA).date()
CSP = re.search(r'Content-Security-Policy: ([^\n]+)',(Path(__file__).resolve().parents[1]/'_headers').read_text())[1]
TILE = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVQImWNgAAIAAAUAAWJVMogAAAAASUVORK5CYII=')


def weather(temperature=28.4):
    return {
        'current': {'time': f'{TODAY}T14:15', 'interval': 900, 'temperature_2m': temperature,
                    'apparent_temperature': 32.2, 'relative_humidity_2m': 82, 'weather_code': 63,
                    'precipitation': .6, 'wind_speed_10m': 11.2},
        'daily': {'time': [str(TODAY+timedelta(days=i)) for i in (-1,0,1)],
                  'weather_code': [0,63,2], 'temperature_2m_max': [30,31,32],
                  'temperature_2m_min': [20,21,22], 'precipitation_sum': [99,7.5,1.4],
                  'precipitation_probability_max': [90,80,25]},
    }


def init(browser, *, gps=True, tiles=True):
    options = {'viewport': {'width': 390, 'height': 844}, 'is_mobile': True, 'has_touch': True,
               'service_workers': 'block', 'reduced_motion':'reduce'}
    if gps:
        options.update(permissions=['geolocation'], geolocation=POINT)
    context = browser.new_context(**options)
    page = context.new_page()
    page.add_init_script("localStorage.setItem('alerta-chira-v2:privacidad', JSON.stringify({version:1,weather:true,map:true}));")
    # Run with the same Content Security Policy as the static deployment.
    page.route(BASE+'/', lambda route: route.fulfill(
        response=route.fetch(), headers={'content-type':'text/html', 'content-security-policy':CSP}))
    page.route('https://tile.openstreetmap.org/**', lambda route:
               route.fulfill(body=TILE, content_type='image/png') if tiles else route.abort())
    def forecast(route):
        query = parse_qs(urlparse(route.request.url).query)
        assert query['timezone']==['America/Lima']
        assert 'apparent_temperature' in query['current'][0]
        assert 'precipitation_probability_max' in query['daily'][0]
        route.fulfill(json=weather(24.7 if query['latitude']==['-4.641'] else 28.4))
    page.route('https://api.open-meteo.com/**', forecast)
    return context,page


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=CHROMIUM)
    context,page = init(browser)
    page.goto(BASE+'/#territorio')
    canvas = page.locator('#territory-map')
    expect(canvas).to_have_class(re.compile('leaflet-container'))
    expect(canvas.locator('.leaflet-tile-loaded').first).to_be_visible()
    map_pane = canvas.locator('.leaflet-map-pane')
    assert map_pane.evaluate("node => getComputedStyle(node).position")== 'absolute'
    assert canvas.evaluate("node => getComputedStyle(node).isolation")== 'isolate'
    page.locator('#my-location').tap()
    expect(page.locator('#location-status')).to_contain_text('Ubicación aproximada centrada')
    point = page.evaluate("() => ({center:map.getCenter(),zoom:map.getZoom(),size:map.getSize().x})")
    assert abs(point['center']['lat']-(-4.913))<.00015 and abs(point['center']['lng']-(-80.667))<.00015
    assert point['zoom']==15
    google = urlparse(page.locator('#google-map-link').get_attribute('href'))
    assert google.netloc=='www.google.com' and parse_qs(google.query)['query']==['-4.913,-80.667']
    assert not page.evaluate("JSON.parse(localStorage.getItem('alerta-chira-v2:reports')||'[]').length")
    page.locator('#open-report').tap()
    expect(page.locator('#report-coords')).to_contain_text('-4.913, -80.667')
    page.locator('#close-report').tap()
    page.set_viewport_size({'width': 768, 'height': 900})
    page.wait_for_function("() => map.getSize().x===document.querySelector('#territory-map').clientWidth")
    page.evaluate("location.hash='clima'")
    expect(page.locator('#weather-condition')).to_have_text('Lluvia')
    expect(page.locator('#weather-temp')).to_have_text('28,4')
    expect(page.locator('#weather-feels')).to_have_text('32,2 °C')
    expect(page.locator('#weather-precip')).to_have_text('0,6 mm / 15 min')
    expect(page.locator('#weather-updated')).to_contain_text('14:15 (Perú)')
    expect(page.locator('#weather-symbol')).to_have_attribute('href','#ic-droplet')
    expect(page.locator('#home-rain')).to_have_text('7,5 mm')
    expect(page.locator('.forecast-day')).to_have_count(2)
    expect(page.locator('.forecast-day').first).to_contain_text('Prob. máx. 80%')
    page.select_option('#district-select','Lancones')
    expect(page.locator('#weather-district')).to_have_text('Lancones')
    expect(page.locator('#weather-temp')).to_have_text('24,7')
    page.route('https://api.open-meteo.com/**',lambda route:route.abort())
    page.locator('#refresh-weather').tap()
    expect(page.locator('#weather-updated')).to_contain_text('Datos guardados')
    expect(page.locator('#weather-temp')).to_have_text('24,7')
    page.evaluate("location.hash='territorio'")
    expect(page.locator('#territory-district')).to_have_text('Lancones')
    assert page.evaluate("map.getSize().x===document.querySelector('#territory-map').clientWidth")
    context.close()

    denied,page = init(browser,gps=False,tiles=False)
    page.add_init_script("""Object.defineProperty(navigator,'geolocation',{value:{
      getCurrentPosition(ok, fail) { fail({code:1}); }
    }});""")
    page.goto(BASE+'/#territorio')
    expect(page.locator('#map-status')).to_contain_text('No cargó parte del mapa base')
    expect(page.locator('#google-map-link')).to_be_visible()
    page.locator('#my-location').tap()
    expect(page.locator('#location-status')).to_contain_text('No se concedió permiso')
    assert parse_qs(urlparse(page.locator('#google-map-link').get_attribute('href')).query)['query']==['-4.903,-80.685']
    denied.close()

    outside,page = init(browser)
    outside.set_geolocation({'latitude':-12.04,'longitude':-77.03})
    page.goto(BASE+'/#territorio')
    page.locator('#my-location').tap()
    expect(page.locator('#location-status')).to_contain_text('fuera del área')
    page.locator('#open-report').tap()
    expect(page.locator('#report-coords')).to_contain_text('Sin punto elegido')
    outside.close()
    browser.close()

print('PASS mapa con CSP, teselas, ajuste al redimensionar, GPS concedido/rechazado/fuera de zona y enlace a Google Maps')
print('PASS pronóstico por distrito y fecha de Perú, icono WMO, lluvia, sensación térmica y recuperación con caché')
