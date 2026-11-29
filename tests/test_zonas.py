"""Prueba mapa, verificación, propuestas y administración con Chromium y Supabase simulado."""
import base64
import json
from pathlib import Path
import re
import sys
import uuid
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8774').rstrip('/')
API = 'https://zonas-prueba.supabase.co'
TURNSTILE = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
ROOT = Path(__file__).resolve().parents[1]
SDK = ROOT/'vendor/supabase/supabase.js'
CSP = re.search(r'Content-Security-Policy: ([^\n]+)',(ROOT/'_headers').read_text())[1]
TILE = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1cAAAAASUVORK5CYII=')
CONFIG = f"""window.ALERTA_CHIRA_SUPABASE={{
  zonesEnabled:true,communityEnabled:false,schoolPortalEnabled:true,
  url:'{API}',publishableKey:'sb_publishable_test-zone-fixture-12345',
  turnstileSiteKey:'fixture-public-sitekey'
}};"""


class Backend:
    def __init__(self):
        self.zones = []
        self.tokens = []
        self.payloads = []

    def handle(self, route):
        request = route.request
        path = urlparse(request.url).path
        headers = {'access-control-allow-origin':'*','access-control-allow-headers':'*',
                   'access-control-allow-methods':'GET, POST, DELETE, OPTIONS'}
        if request.method == 'OPTIONS':
            route.fulfill(status=204,headers=headers)
            return

        def reply(body, status=200):
            route.fulfill(status=status,headers=headers,json=body)

        def user(id):
            return {'id':id,'aud':'authenticated','role':'authenticated',
                    'created_at':'2026-10-01T00:00:00Z','is_anonymous':id == 'reporter'}

        try:
            token = request.headers['authorization'].split()[1].split('.')[1]
            actor = json.loads(base64.urlsafe_b64decode(token+'='*((-len(token))%4)))['sub']
        except (IndexError,KeyError,ValueError):
            actor = None
        payload = request.post_data_json if request.method == 'POST' else {}

        if path in ('/auth/v1/signup','/auth/v1/token'):
            captcha = payload.get('gotrue_meta_security',{}).get('captcha_token')
            self.tokens.append(captcha)
            if captcha != 'simulated-zone-token':
                reply({'message':'captcha rejected'},400)
                return
            actor = 'reporter' if path.endswith('signup') else (
                'admin' if payload['email'] == 'admin@example.invalid' else 'school')
            token = base64.urlsafe_b64encode(json.dumps({'sub':actor,'exp':4102444800}).encode()).decode().rstrip('=')
            reply({'user':user(actor),'access_token':f'eyJhbGciOiJIUzI1NiJ9.{token}.x',
                   'refresh_token':'mock-refresh','token_type':'bearer','expires_in':3600})
        elif path == '/auth/v1/user':
            reply(user(actor) if actor else {'message':'No session'},200 if actor else 401)
        elif path.endswith('/colegio_contexto'):
            reply([{'rol':'admin','colegio_id':None,'nombre':None}] if actor=='admin' else
                  [{'rol':'colegio','colegio_id':'sample-school','nombre':'Colegio de prueba'}])
        elif path.endswith('/colegio_padron') or '/storage/v1/object/list/' in path:
            reply([])
        elif path.endswith('/zonas_enviar') and actor=='reporter':
            self.payloads.append(payload)
            zone={'id':str(uuid.uuid4()),'fila':payload['p_fila'],'columna':payload['p_columna'],
                  'categoria':payload['p_categoria'],'motivo':payload['p_motivo'],
                  'estado':'pendiente','ubigeo':'200601','fecha':'2026-11-25'}
            self.zones.append(zone)
            reply(zone['id'])
        elif path.endswith('/zonas_publicadas'):
            reply([{key:z[key] for key in ('fila','columna','ubigeo','categoria','fecha')}
                   for z in self.zones if z['estado']=='aprobada'])
        elif path.endswith('/zonas_mis_propuestas'):
            reply(self.zones if actor=='reporter' else [])
        elif path.endswith('/zonas_cola') and actor=='admin':
            reply([z for z in self.zones if z['estado']==payload['p_estado']])
        elif path.endswith('/zonas_moderar') and actor=='admin':
            match = next(z for z in self.zones if z['id']==payload['p_id'])
            match['estado'] = payload['p_decision']
            reply(True)
        else:
            reply({'message':f'Ruta de prueba no permitida: {path}'},403)


def open_page(browser,backend,path,width=390,enabled=True):
    page=browser.new_page(viewport={'width':width,'height':850},service_workers='block',
                          has_touch=width<600,is_mobile=width<600,reduced_motion='reduce')
    page.route(re.compile(re.escape(BASE)+r'/(?:colegios\.html)?$'),lambda route:route.fulfill(
        response=route.fetch(),headers={'content-type':'text/html','content-security-policy':CSP}))
    config=CONFIG if enabled else CONFIG.replace('zonesEnabled:true','zonesEnabled:false')
    page.route(BASE+'/cloud-config.js',lambda route:route.fulfill(
        body=config,content_type='application/javascript'))
    page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.8',lambda route:route.fulfill(
        path=str(SDK),content_type='application/javascript'))
    page.route(TURNSTILE,lambda route:route.fulfill(content_type='application/javascript',body="""
        window.turnstile={render(target,options){
          const button=document.createElement('button');
          button.type='button';
          button.textContent='Verificar prueba';
          button.onclick=()=>options.callback('simulated-zone-token');
          target.append(button);
          return 'fixture';
        },remove(){}};
    """))
    page.route('https://tile.openstreetmap.org/**',lambda route:route.fulfill(body=TILE,content_type='image/png'))
    page.route('https://api.open-meteo.com/**',lambda route:route.abort())
    page.route(API+'/**',backend.handle)
    page.goto(BASE+path,wait_until='domcontentloaded')
    return page


def sign_in(page,email):
    page.locator('#login-email').fill(email)
    page.locator('#login-password').fill('fixture-only')
    page.locator('#accept-portal-terms').check()
    page.get_by_role('button',name='Entrar al portal').click()
    page.get_by_role('button',name='Verificar prueba').click()


with sync_playwright() as playwright:
    browser=playwright.chromium.launch(executable_path='/usr/bin/chromium')
    backend=Backend()
    author=open_page(browser,backend,'/#territorio',width=320)
    expect(author.locator('#territory-map .leaflet-tile-pane')).to_be_attached()
    author.locator('#map-search-input').fill('Calle Pariñas')
    author.locator('#map-search-form button').click()
    author.locator('#map-search-results').get_by_role('button',name=re.compile('Calle Pariñas')).first.click()
    expect(author.locator('#map-search-status')).to_contain_text('Mapa centrado')
    value=author.evaluate('map.getCenter().lat')
    assert -4.93 < value < -4.89
    author.locator('#map-search-input').fill('un nombre que no existe 999999')
    author.locator('#map-search-form button').click()
    expect(author.locator('#map-search-status')).to_contain_text('Sin coincidencias')
    expect(author.locator('#google-map-link')).to_have_attribute('href',re.compile('999999'))
    author.locator('#map-search-input').fill('-4.903,-80.685')
    author.locator('#map-search-form button').click()
    expect(author.locator('#map-search-status')).to_contain_text('coordenadas')
    author.get_by_role('button',name='Seleccionar zona').click()
    author.get_by_role('button',name='Usar centro del mapa').click()
    expect(author.locator('.zone-draft-outline')).to_have_count(1)
    expect(author.locator('#zone-draft-area')).to_contain_text('1 km')
    assert author.evaluate('document.documentElement.scrollWidth <= visualViewport.width+1')
    author.select_option('#zone-category','dengue')
    author.select_option('#zone-reason','recipientes')
    author.get_by_role('button',name='Enviar a revisión').click()
    expect(author.locator('#zone-captcha')).to_be_visible()
    assert not backend.payloads
    author.get_by_role('button',name='Verificar prueba').click()
    expect(author.locator('#zone-submit-status')).to_contain_text('pendiente de revisión')
    expect(author.locator('#zones-my')).to_be_visible()
    assert set(backend.payloads[0]) == {'p_solicitud','p_fila','p_columna','p_categoria','p_motivo'}
    assert (backend.payloads[0]['p_fila'],backend.payloads[0]['p_columna'])==(-491,-8069)
    print('PASS calle real, coordenadas, cuadrícula y envío con CAPTCHA a 320 px',flush=True)

    public=open_page(browser,backend,'/#territorio')
    expect(public.locator('#zones-public-status')).to_contain_text('Aún no hay zonas aprobadas')
    expect(public.locator('.zone-approved')).to_have_count(0)
    school=open_page(browser,backend,'/colegios.html')
    sign_in(school,'colegio@example.invalid')
    expect(school.locator('#portal-title')).to_have_text('Colegio de prueba')
    expect(school.locator('#zones-admin')).to_be_hidden()
    admin=open_page(browser,backend,'/colegios.html',width=1440)
    sign_in(admin,'admin@example.invalid')
    expect(admin.locator('#zones-admin')).to_be_visible()
    admin.get_by_role('button',name='Consultar zonas').click()
    expect(admin.locator('#zones-admin-list')).to_contain_text('Dengue · Sullana')
    link=admin.get_by_role('link',name='Ver zona en el mapa').get_attribute('href')
    inspection=open_page(browser,backend,link[1:])
    expect(inspection.locator('.zone-draft-outline')).to_have_count(1)
    expect(inspection.locator('.zone-approved')).to_have_count(0)

    admin.once('dialog',lambda dialog:dialog.accept())
    admin.get_by_role('button',name='Aprobar y publicar').click()
    expect(admin.locator('#zones-admin-status')).to_contain_text('Zona aprobada y publicada')
    public.get_by_role('button',name='Actualizar zonas').click()
    expect(public.locator('.zone-approved.zone-dengue')).to_have_count(1)
    expect(public.locator('#zones-public-list')).to_contain_text('Dengue · Sullana')
    public.locator('#zones-show-dengue').uncheck()
    expect(public.locator('.zone-approved')).to_have_count(0)
    public.locator('#zones-show-dengue').check()
    expect(public.locator('.zone-approved')).to_have_count(1)

    admin.select_option('#zones-admin-filter','aprobada')
    admin.once('dialog',lambda dialog:dialog.accept())
    admin.get_by_role('button',name='Retirar del mapa').click()
    expect(admin.locator('#zones-admin-status')).to_contain_text('Propuesta retirada')
    public.get_by_role('button',name='Actualizar zonas').click()
    expect(public.locator('.zone-approved')).to_have_count(0)
    print('PASS aprobación desde administración, publicación para visitantes, filtros y retiro',flush=True)

    local=open_page(browser,backend,'/#territorio',enabled=False)
    local.get_by_role('button',name='Seleccionar zona').click()
    local.get_by_role('button',name='Usar centro del mapa').click()
    expect(local.locator('.zone-draft-outline')).to_have_count(1)
    expect(local.locator('#zone-submit')).to_be_disabled()
    print('PASS exploración y selección disponibles antes de activar Supabase',flush=True)
    browser.close()
