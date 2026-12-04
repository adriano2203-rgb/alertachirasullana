"""Perfiles Chira 360 sobre dist. Fuentes remotas interceptadas para pruebas controladas."""
from datetime import date, timedelta
from pathlib import Path
import sys
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import expect, sync_playwright
from browser import download_pack, CHROMIUM, go_offline

BASE = sys.argv[1].rstrip('/') if len(sys.argv) > 1 else 'http://127.0.0.1:8862'
ROOT = Path(__file__).resolve().parents[1]
AXE = ROOT/'node_modules/axe-core/axe.min.js'
CSP = next(line.strip().split(': ',1)[1] for line in (ROOT/'_headers').read_text().splitlines()
           if 'Content-Security-Policy:' in line)
DATA = [
    ('200601','Sullana','Sullana','Hospital de Especialidades Sullana'),
    ('200602','Bellavista','Bellavista','Centro de Salud Bellavista'),
    ('200603','Ignacio Escudero','San Jacinto','Centro de Salud Ignacio Escudero'),
    ('200604','Lancones','Lancones','Centro de Salud Lancones'),
    ('200605','Marcavelica','Marcavelica','Centro de Salud Marcavelica'),
    ('200606','Miguel Checa','Sojo','Centro de Salud Miguel Checa'),
    ('200607','Querecotillo','Querecotillo','Centro de Salud CLAS Querecotillo'),
    ('200608','Salitral','Salitral','Centro de Salud Salitral'),
]
DAYS = [(date(2026,11,30)+timedelta(days=index)).isoformat() for index in range(7)]
WEATHER = {
    'current':{'time':'2026-11-30T10:00','temperature_2m':27.5,'relative_humidity_2m':61},
    'daily':{'time':DAYS,'precipitation_sum':[0,14,2,0,0,0,0],
             'precipitation_probability_max':[4,70,20,3,5,4,1],'temperature_2m_min':[20]*7,'temperature_2m_max':[31]*7},
}

def csp(route):
    route.fulfill(response=route.fetch(), headers={'Content-Security-Policy':CSP,'Content-Type':'text/html'})

def profile(code):
    return BASE+'/chira-360.html?distrito='+code

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=CHROMIUM)
    ctx = browser.new_context(viewport={'width':320,'height':850},has_touch=True,is_mobile=True,
                              reduced_motion='reduce',service_workers='block')
    page = ctx.new_page()
    errors = []
    meteo = []
    requests = []
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.on('request',lambda request:requests.append(request.url))
    page.add_init_script(path=AXE)
    page.route(BASE+'/chira-360.html*',csp)
    page.route('https://**.supabase.co/**/avisos_salud*',lambda route:route.fulfill(json=[]))
    page.route('https://api.open-meteo.com/**',lambda route:meteo.append(route))
    page.goto(BASE+'/#inteligencia-territorial')
    page.get_by_role('link',name='Abrir perfil distrital').press('Enter')
    expect(page.locator('#profile-name')).to_have_text('Sullana')

    for code,name,capital,facility in DATA:
        page.goto(profile(code))
        expect(page.locator('#profile-name')).to_have_text(name)
        expect(page.locator('#profile-district')).to_have_value(code)
        expect(page.locator('#profile-district option')).to_have_count(8)
        expect(page.locator('#profile-facts dd').first).to_have_text(capital)
        expect(page.locator('#profile-facts')).to_contain_text('Censo 2017')
        expect(page.locator('#profile-map [data-active]')).to_have_attribute('data-district',code)
        expect(page.locator('#profile-map')).to_be_visible()
        expect(page.locator('#profile-places')).to_contain_text(facility)
        expect(page.locator('#profile-places')).to_contain_text('RENIPRESS')
        expect(page.locator('#profile-cuts')).to_contain_text('SE 44 de 2026')
        expect(page.locator('#profile-cuts')).to_contain_text('nov')
        expect(page.locator('#profile-cuts')).to_contain_text('Recuento por semana')
        expect(page.locator('#profile-series')).to_be_enabled()
        expect(page.locator('#profile-history')).to_contain_text('Explorar semana')
        expect(page.locator('#profile-weather-status')).to_contain_text('desactivado')
        expect(page.locator('#profile-observations-status')).to_contain_text('desactivada')
        expect(page.locator('#profile-campaigns')).to_contain_text('Sin campañas distritales')
        expect(page.locator('#profile-context')).to_contain_text(name)
        if code in ('200601','200604'):
            page.locator('#profile-campaigns summary').click()
            expect(page.locator('#profile-campaigns')).to_contain_text('Campaña de fumigación')
        expect(page.locator('#profile-live-notices [role=status]')).to_contain_text(
            'no hay avisos vigentes' if code in ('200601','200602') else 'piloto de avisos')
        assert parse_qs(urlparse(page.locator('#profile-directory').get_attribute('href')).query)['distrito']==[code]
        assert page.evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth'),name
    assert not meteo
    assert errors==[],errors
    print('PASS perfiles, enlaces directos, límites, establecimientos, series, avisos y campañas en los ocho distritos')

    page.locator('#profile-district').select_option('200604')
    expect(page).to_have_url(profile('200604'))
    page.go_back()
    expect(page.locator('#profile-name')).to_have_text('Salitral')
    page.go_forward()
    expect(page.locator('#profile-name')).to_have_text('Lancones')
    page.goto(BASE+'/chira-360.html')
    expect(page.locator('#profile-district')).to_have_value('200604')
    expect(page).to_have_url(profile('200604'))
    page.evaluate("""() => {
      Object.defineProperty(navigator,'share',{value:undefined});
      Object.defineProperty(navigator,'clipboard',{value:undefined});
    }""")
    page.locator('#profile-share').click()
    expect(page.locator('#profile-url')).to_have_value(profile('200604'))
    expect(page.locator('#profile-url')).to_be_focused()

    ctx.grant_permissions(['geolocation'])
    ctx.set_geolocation({'latitude':-4.892955,'longitude':-80.680372,'accuracy':18})
    page.locator('#profile-location').click()
    expect(page.locator('#profile-feedback')).to_contain_text('Bellavista')
    expect(page).to_have_url(profile('200602'))
    assert page.evaluate("localStorage.getItem('alerta-chira-v2:district')")=='"Bellavista"'
    assert not any('-4.892955' in url or '-80.680372' in url for url in requests)
    ctx.set_geolocation({'latitude':-12.08,'longitude':-77.072,'accuracy':18})
    page.locator('#profile-location').click()
    expect(page.locator('#profile-feedback')).to_contain_text('No pudimos confirmar')
    expect(page.locator('#profile-name')).to_have_text('Bellavista')
    page.locator('#profile-map-link').click()
    expect(page.locator('#territory-district')).to_have_text('Bellavista')
    print('PASS persistencia, historial, enlace copiable, GPS voluntario y mapa interactivo')

    page.goto(profile('200605'))
    page.get_by_role('button',name='Activar clima externo').press('Enter')
    expect(page.locator('#profile-weather-status')).to_have_text('Cargando el pronóstico…')
    assert len(meteo)==1
    parameters=parse_qs(urlparse(meteo[0].request.url).query)
    assert parameters['latitude']==['-4.886'] and parameters['forecast_days']==['7']
    meteo.pop().fulfill(json=WEATHER)
    expect(page.locator('#profile-weather .profile-days li')).to_have_count(7)
    expect(page.locator('#profile-weather')).to_contain_text('Open-Meteo')
    expect(page.locator('#profile-weather')).to_contain_text('Hora de Perú')
    expect(page.locator('#profile-context')).to_contain_text('pronóstico disponible incluye lluvia')
    page.get_by_role('link',name='Comparar distritos').click()
    expect(page.locator('#intel-district')).to_have_value('200605')
    expect(page.locator('#wx-status')).to_contain_text('disponible para Marcavelica')
    assert not meteo
    page.get_by_role('link',name='Ver perfil en Chira 360').click()
    expect(page.locator('#profile-weather .profile-days li')).to_have_count(7)
    page.locator('#profile-weather-retry').click()
    expect(page.locator('#profile-weather-status')).to_contain_text('última consulta')
    meteo.pop().abort()
    expect(page.locator('#profile-weather-status')).to_contain_text('No se pudo actualizar')
    expect(page.locator('#profile-weather .profile-days li')).to_have_count(7)
    assert errors==[],errors
    print('PASS consentimiento, siete días, pronóstico compartido con Intelligence y error con datos guardados')

    for width,theme in ((320,'light'),(390,'dark'),(768,'light'),(1440,'dark')):
        page.set_viewport_size({'width':width,'height':850})
        page.emulate_media(color_scheme=theme)
        expect(page.locator('html')).to_have_attribute('data-theme',theme)
        assert page.evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth'),width
        if width in (320,390):
            violations=page.evaluate("""async()=> (await axe.run({runOnly:{type:'tag',
                values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(
                item=>[item.id,item.nodes.map(node=>node.target)])""")
            assert violations==[],(width,violations)
    print('PASS anchos 320/390/768/1440, tema y axe WCAG 2.2 AA en los estados revisados')

    live = browser.new_page(service_workers='block')
    live.route(BASE+'/cloud.js',lambda route:route.fulfill(content_type='text/javascript',body="""
      window.AlertaChiraCloud={configured:true,calls:0,publicReports(){
        this.calls++;
        return Promise.resolve([
          {category:'Agua acumulada',district:'Sullana',observed_on:'2026-11-25',description:'sensible',lat:-4.88},
          {category:'Residuos',district:'Lancones',observed_on:'2026-11-19'}]);
      }};
    """))
    live.route('https://**.supabase.co/**/avisos_salud*',lambda route:route.fulfill(json=[{
        'distrito':'200601','titulo':'Aviso controlado para la prueba','resumen':'Resumen para la prueba','accion':'Consulta',
        'organismo':'MINSA','fuente_url':'https://www.gob.pe/minsa','fecha_fuente':'2026-11-25','vigente_hasta':'2099-12-31'
    }]))
    live.goto(profile('200601'))
    expect(live.locator('#profile-observations')).to_contain_text('Agua acumulada')
    expect(live.locator('#profile-observations')).not_to_contain_text('sensible')
    expect(live.locator('#profile-live-notices')).to_contain_text('Aviso controlado')
    live.locator('#profile-district').select_option('200604')
    expect(live.locator('#profile-observations')).to_contain_text('Residuos')
    expect(live.locator('#profile-live-notices')).not_to_contain_text('Aviso controlado')
    assert live.evaluate('AlertaChiraCloud.calls')==1
    print('PASS avisos por cobertura y observaciones moderadas sin detalles privados con servicios interceptados')

    offline = browser.new_context()
    cached = offline.new_page()
    cached.goto(profile('200607'))
    cached.wait_for_function('Boolean(navigator.serviceWorker.controller)',timeout=20000)
    download_pack(cached,'perfil-200607')
    go_offline(offline,cached)
    cached.reload()
    expect(cached.locator('#profile-name')).to_have_text('Querecotillo')
    expect(cached.locator('#profile-map [data-active]')).to_have_attribute('data-district','200607')
    expect(cached.locator('#profile-places')).to_contain_text('Centro de Salud CLAS Querecotillo')
    expect(cached.locator('#profile-history')).to_contain_text('Explorar semana')
    print('PASS recarga offline con mapa local, directorio y vigilancia')
    browser.close()
