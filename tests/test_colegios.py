"""Prueba el portal con Playwright y el SDK real, interceptando la API de Supabase."""
import base64
import json
import re
import sys
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import expect, sync_playwright
from browser import CHROMIUM

BASE = (sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8768').rstrip('/')
API = 'https://colegios-pruebas.supabase.co'
SCHOOL_A = '00000000-0000-4000-8000-000000000101'
SCHOOL_B = '00000000-0000-4000-8000-000000000102'
SCHOOL_C = '00000000-0000-4000-8000-000000000103'
CSP = re.search(r'Content-Security-Policy: ([^\n]+)',(Path(__file__).resolve().parents[1]/'_headers').read_text())[1]
PHOTO = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVQImWNgAAIAAAUAAWJVMogAAAAASUVORK5CYII=')
CONFIG = '''window.ALERTA_CHIRA_SUPABASE = {
  schoolPortalEnabled: true, url:'https://colegios-pruebas.supabase.co',
  publishableKey:'sb_publishable_mock-public-test-1234567890'
};'''
TURNSTILE_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
TURNSTILE_JS = '''
window.turnstile = {
  render(target, options) {
    const widget = document.createElement('div');
    widget.style.width = options.size === 'compact' ? '150px' : '300px';
    widget.textContent = 'Verificación de prueba';
    target.append(widget);
    window.challenge = options;
    return 'widget-id';
  },
  remove() { window.removedChallenges = (window.removedChallenges || 0) + 1; }
};
'''


class SupabaseMock:
    def __init__(self):
        self.schools = [
            {'id':SCHOOL_A,'nombre':'Colegio A','activo':True,'correo':'a@ejemplo.invalid'},
            {'id':SCHOOL_B,'nombre':'Colegio B','activo':True,'correo':'b@ejemplo.invalid'},
        ]
        self.files = {f'{SCHOOL_B}/proyecto-b.pdf':b'%PDF-1.4 prueba'}
        self.prefixes = []
        self.login_tokens = []
        self.require_captcha = False
        self.notices = []
        self.factors = []
        self.upload_error = None

    def api(self, route):
        request = route.request
        path = urlparse(request.url).path
        headers = {'access-control-allow-origin':'*','access-control-allow-headers':'*',
                   'access-control-allow-methods':'GET, POST, PATCH, DELETE, OPTIONS'}
        if request.method == 'OPTIONS':
            route.fulfill(status=204,headers=headers)
            return

        def reply(body, status=200):
            route.fulfill(status=status,headers=headers,json=body)

        def account(email):
            return {'id':email,'email':email,'aud':'authenticated','role':'authenticated',
                    'created_at':'2026-11-24T12:00:00Z',
                    'factors':self.factors if email == 'admin@ejemplo.invalid' else []}

        def session(email,aal):
            token = base64.urlsafe_b64encode(json.dumps({'sub':email,'exp':4102444800,'aal':aal}).encode()).decode().rstrip('=')
            return {'user':account(email),'access_token':f'eyJhbGciOiJIUzI1NiJ9.{token}.eA',
                    'refresh_token':'mock-refresh','token_type':'bearer','expires_in':3600}

        if path == '/auth/v1/token':
            login = request.post_data_json
            email = login['email']
            captcha = login.get('gotrue_meta_security',{}).get('captcha_token')
            self.login_tokens.append(captcha)
            if self.require_captcha and captcha != 'token-prueba-valido':
                reply({'code':'captcha_failed','msg':'captcha verification process failed'},400)
                return
            if login['password'] != 'solo-credencial-de-pruebas':
                reply({'code':'invalid_credentials','msg':'Invalid login credentials'},400)
                return
            reply(session(email,'aal1'))
            return

        try:
            token = request.headers['authorization'].split()[1].split('.')[1]
            claims = json.loads(base64.urlsafe_b64decode(token+'='*((-len(token))%4)))
            email = claims['sub']
        except (KeyError, ValueError, IndexError):
            if path == '/rest/v1/avisos_salud' and request.method == 'GET':
                reply([row for row in self.notices if row['estado'] == 'publicado'])
                return
            reply({'message':'Sin sesión'},401)
            return

        rostered = email == 'admin@ejemplo.invalid'
        admin = rostered and claims['aal']=='aal2'
        member = next((school for school in self.schools if school['correo']==email and school['activo']),None)
        if path == '/auth/v1/logout':
            route.fulfill(status=204,headers=headers)
        elif path == '/auth/v1/user':
            reply(account(email))
        elif path == '/auth/v1/factors' and rostered:
            assert request.post_data_json['issuer'] == 'Alerta Chira'
            assert request.post_data_json['friendly_name'].startswith('Alerta Chira ')
            factor_id=f'fixture-factor-{len(self.factors)+1}'
            self.factors.append({'id':factor_id,'factor_type':'totp','status':'unverified',
                                 'created_at':datetime.now(timezone.utc).isoformat()})
            reply({'id':factor_id,'type':'totp','totp':{'secret':'SOLOPRUEBA',
                   'qr_code':'<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="#000000"/></svg>',
                   'uri':'otpauth://totp/fixture'}})
        elif path.startswith('/auth/v1/factors/') and rostered:
            factor_id=path.split('/')[-2]
            factor=next((item for item in self.factors if item['id']==factor_id),None)
            if not factor:
                reply({'error_code':'mfa_factor_not_found','msg':'Factor inexistente'},404)
            elif path.endswith('/challenge'):
                reply({'id':'fixture-challenge','type':'totp'})
            elif request.post_data_json['code']!='123456':
                reply({'error_code':'mfa_verification_failed','msg':'Código inválido'},422)
            else:
                assert factor is self.factors[-1]
                factor['status']='verified'
                self.factors=[factor]
                reply(session(email,'aal2'))
        elif path == '/rest/v1/rpc/colegio_mfa_pendiente':
            reply(rostered and not admin)
        elif path == '/rest/v1/avisos_salud' and admin:
            if request.method == 'GET':
                reply(self.notices)
            elif request.method == 'POST':
                row = {**request.post_data_json,'id':str(len(self.notices)+1),'estado':'borrador',
                       'actualizado_en':datetime.now(timezone.utc).isoformat()}
                self.notices.append(row)
                reply([row],201)
            elif request.method == 'PATCH':
                query = parse_qs(urlparse(request.url).query)
                matches = [row for row in self.notices if all(query[key]==['eq.'+row[key]]
                           for key in ('id','estado','actualizado_en'))]
                for row in matches:
                    row.update(request.post_data_json,actualizado_en=datetime.now(timezone.utc).isoformat())
                reply(matches)
        elif path == '/rest/v1/rpc/colegio_contexto':
            reply([{'rol':'admin','colegio_id':None,'nombre':None}] if admin else
                  [{'rol':'colegio','colegio_id':member['id'],'nombre':member['nombre']}] if member else [])
        elif path == '/rest/v1/rpc/colegio_padron' and admin:
            reply(self.schools)
        elif path == '/rest/v1/rpc/colegio_guardar' and admin:
            data = request.post_data_json
            self.schools.append({'id':SCHOOL_C,'nombre':data['p_nombre'],'correo':data['p_correo'],'activo':True})
            reply(SCHOOL_C)
        elif path == '/rest/v1/rpc/colegio_cambiar_estado' and admin:
            data = request.post_data_json
            next(school for school in self.schools if school['id']==data['p_id'])['activo'] = data['p_activo']
            route.fulfill(status=204,headers=headers)
        elif path == '/functions/v1/colegio-evidencia' and member:
            if self.upload_error:
                reply({'code':self.upload_error},415)
            else:
                name = f"{member['id']}/{uuid.uuid4()}-{request.headers['x-evidence-name']}"
                assert int(request.headers['x-evidence-size']) == len(request.post_data_buffer)
                self.files[name] = request.post_data_buffer
                reply({'code':'uploaded'},201)
        elif path == '/storage/v1/object/list/colegios-evidencias':
            prefix = request.post_data_json['prefix']
            self.prefixes.append((email,prefix))
            if not admin and (not member or member['id']!=prefix):
                reply({'message':'Sin acceso'},403)
                return
            reply([{'name':name.split('/')[1], 'created_at':'2026-11-24T12:00:00Z','metadata':{'size':len(data)}}
                   for name,data in self.files.items() if name.startswith(prefix+'/')])
        elif '/colegios-evidencias/' in path:
            name = path.partition('/colegios-evidencias/')[2]
            if not admin and (not member or member['id']!=name.split('/')[0]):
                reply({'message':'Sin acceso'},403)
            elif request.method == 'POST':
                reply({'message':'Las subidas directas están deshabilitadas'},403)
            else:
                route.fulfill(body=self.files[name],headers=headers,content_type='image/png')
        else:
            reply({'message':f'Ruta imprevista: {path}'},404)


def setup(browser, mock, width=390, config=CONFIG, turnstile=None):
    page = browser.new_page(viewport={'width':width,'height':850},service_workers='block')
    page.route(BASE+'/colegios.html',lambda route:route.fulfill(response=route.fetch(),
               headers={'content-type':'text/html','content-security-policy':CSP}))
    page.route(BASE+'/cloud-config.js',lambda route:route.fulfill(body=config,content_type='application/javascript'))
    if turnstile:
        page.route(TURNSTILE_URL,turnstile)
    page.route(API+'/**',mock.api)
    page.goto(BASE+'/colegios.html',wait_until='domcontentloaded')
    return page


def login(page,email,password='solo-credencial-de-pruebas'):
    page.locator('#login-email').fill(email)
    page.locator('#login-password').fill(password)
    page.locator('#accept-portal-terms').check()
    page.get_by_role('button',name='Entrar al portal').click()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=CHROMIUM)
    public = browser.new_page(service_workers='block')
    public.route(BASE+'/cloud-config.js',lambda route:route.fulfill(
        body='window.ALERTA_CHIRA_SUPABASE = {schoolPortalEnabled: false};',
        content_type='application/javascript'))
    public.goto(BASE+'/colegios.html')
    expect(public.locator('#portal-status')).to_contain_text('aún no está conectado')
    expect(public.locator('#sign-in')).to_be_hidden()
    public.close()

    mock = SupabaseMock()
    school = setup(browser,mock)
    login(school,'a@ejemplo.invalid','clave-equivocada')
    expect(school.locator('#portal-status')).to_contain_text('Revisa tu correo y contraseña')
    login(school,'a@ejemplo.invalid')
    expect(school.locator('#portal-title')).to_have_text('Colegio A')
    expect(school.locator('#admin-area')).to_be_hidden()
    expect(school.locator('#avisos-admin')).to_be_hidden()
    expect(school.locator('#file-list')).to_contain_text('Todavía no hay')
    school.locator('#upload-files').set_input_files([
        {'name':'Foto de campaña.png','mimeType':'image/png','buffer':PHOTO},
        {'name':'grafica.pdf','mimeType':'application/pdf','buffer':b'%PDF-1.4 grafico'},
        {'name':'video.mp4','mimeType':'video/mp4','buffer':b'mock-video'},
    ])
    school.get_by_role('button',name='Subir a la nube').click()
    expect(school.locator('#portal-status')).to_contain_text('3 de 3 archivos subidos')
    expect(school.locator('#file-list')).to_contain_text('Foto-de-campana.png')
    expect(school.locator('#file-list')).to_contain_text('grafica.pdf')
    expect(school.locator('#file-list')).to_contain_text('video.mp4')
    school.get_by_role('button',name='Ver Foto-de-campana.png').click()
    expect(school.locator('#preview img')).to_be_visible()
    school.locator('#preview').get_by_role('button',name='Cerrar').click()
    expect(school.locator('#preview')).to_be_hidden()
    with school.expect_download() as download:
        school.get_by_role('button',name='Descargar Foto-de-campana.png').click()
    assert download.value.suggested_filename=='Foto-de-campana.png'
    mock.upload_error = 'format'
    school.locator('#upload-files').set_input_files({'name':'incorrecto.png','mimeType':'image/png','buffer':b'otro formato'})
    school.get_by_role('button',name='Subir a la nube').click()
    expect(school.locator('#portal-status')).to_contain_text('El contenido no coincide')
    expect(school.locator('#file-list')).not_to_contain_text('incorrecto.png')
    assert 'supabase' not in school.evaluate('JSON.stringify(localStorage)')
    assert school.evaluate('document.documentElement.scrollWidth===innerWidth')
    school.get_by_role('button',name='Cerrar sesión').click()
    expect(school.locator('#evidence-area')).to_be_hidden()
    expect(school.locator('#file-list')).to_be_empty()
    school.close()

    admin = setup(browser,mock,1440)
    login(admin,'admin@ejemplo.invalid')
    expect(admin.locator('#admin-mfa')).to_be_visible()
    expect(admin.locator('#admin-area')).to_be_hidden()
    admin.locator('#admin-mfa-enroll').click()
    expect(admin.locator('#admin-mfa-key')).to_have_text('SOLOPRUEBA')
    assert admin.locator('#admin-mfa-qr').evaluate("img => img.decode().then(() => img.naturalWidth === 200)")
    admin.context.grant_permissions(['clipboard-read','clipboard-write'])
    admin.locator('#admin-mfa-copy').click()
    expect(admin.locator('#admin-mfa-status')).to_contain_text('Clave copiada')
    assert admin.evaluate('navigator.clipboard.readText()') == 'SOLOPRUEBA'
    admin.reload(wait_until='domcontentloaded')
    login(admin,'admin@ejemplo.invalid')
    expect(admin.locator('#admin-mfa-enroll')).to_have_text('Generar un QR nuevo')
    expect(admin.locator('#admin-mfa-submit')).to_be_visible()
    expect(admin.locator('#admin-mfa-key')).to_be_empty()
    assert len(mock.factors) == 1
    admin.locator('#admin-mfa-submit').click()
    expect(admin.locator('#admin-mfa-status')).to_contain_text('Introduce los seis dígitos')
    admin.locator('#admin-mfa-code').fill('000000')
    admin.locator('#admin-mfa-submit').click()
    expect(admin.locator('#admin-mfa-status')).to_contain_text('Revisa el código')
    admin.locator('#admin-mfa-enroll').click()
    expect(admin.locator('#admin-mfa-key')).to_have_text('SOLOPRUEBA')
    assert len(mock.factors) == 2
    admin.locator('#admin-mfa-code').fill('123 456')
    expect(admin.locator('#admin-mfa-code')).to_have_value('123456')
    admin.locator('#admin-mfa-submit').click()
    expect(admin.locator('#admin-mfa-key')).to_be_empty()
    expect(admin.locator('#portal-title')).to_have_text('Administración de colegios')
    admin.locator('#school-select').select_option(SCHOOL_B)
    expect(admin.locator('#file-list')).to_contain_text('proyecto-b.pdf')
    expect(admin.locator('#upload-form')).to_be_hidden()
    admin.locator('#school-select').select_option(SCHOOL_A)
    expect(admin.locator('#file-list')).to_contain_text('Foto-de-campana.png')
    expect(admin.locator('#file-list')).not_to_contain_text('proyecto-b.pdf')
    admin.locator('#school-editor summary').click()
    admin.locator('#school-name').fill('Colegio C')
    admin.locator('#school-email').fill('c@ejemplo.invalid')
    admin.get_by_role('button',name='Vincular colegio').click()
    expect(admin.locator('#evidence-title')).to_have_text('Evidencias de Colegio C')
    admin.once('dialog',lambda dialog:dialog.accept())
    admin.get_by_role('button',name='Suspender acceso').click()
    expect(admin.locator('#school-access')).to_contain_text('Acceso suspendido')
    suspended = setup(browser,mock)
    login(suspended,'c@ejemplo.invalid')
    expect(suspended.locator('#portal-status')).to_contain_text('todavía no está vinculada')
    expect(suspended.locator('#evidence-area')).to_be_hidden()
    assert ('a@ejemplo.invalid',SCHOOL_B) not in mock.prefixes
    print('PASS portal desactivado, inicio y cierre de sesión, cargas, vista previa, descarga y administración por colegio')
    print('PASS QR decodificable con CSP, clave copiable, retomado al recargar, nuevo QR y código pegado con espacio')

    notices = admin.locator('#avisos-admin')
    expect(notices).to_be_visible()
    expires = (datetime.now(timezone.utc) + timedelta(days=7)).date().isoformat()
    title = 'Prevención de prueba en Sullana'
    plain = 'Lava y tapa los baldes de agua que uses en casa.'
    notices.locator('[name="distrito"]').select_option('200601')
    for field,value in {
        'titulo':title,
        'organismo':'MINSA',
        'fuente_url':'https://www.gob.pe/minsa',
        'vigente_hasta':expires,
        'resumen':'Revisa los recipientes con agua para prevenir criaderos.',
        'texto_claro':plain,
        'accion':'Vacía los recipientes que no uses.',
    }.items():
        notices.locator(f'[name="{field}"]').fill(value)
    notices.get_by_role('button',name='Guardar borrador').click()
    expect(notices.locator('#notice-review')).to_contain_text(plain)

    reader = browser.new_page(viewport={'width':320,'height':770},service_workers='block')
    reader.route(BASE+'/cloud-config.js',lambda route:route.fulfill(body=CONFIG,content_type='application/javascript'))
    reader.route(API+'/**',mock.api)
    def read_notices(page, district):
        url = f'{BASE}/{page}?distrito={district}#avisos-vigentes'
        if reader.url == url:
            reader.reload(wait_until='domcontentloaded')
        else:
            reader.goto(url,wait_until='domcontentloaded')
        return reader.locator('#avisos-vigentes')

    live = read_notices('salud.html','200601')
    expect(live).to_contain_text('no hay avisos vigentes')
    notices.get_by_role('button',name='Publicar aviso').click()
    expect(notices.locator('#notice-admin-status')).to_have_text('Aviso publicado.')
    live = read_notices('salud.html','200601')
    expect(live.get_by_role('heading',name=title)).to_be_visible()
    expect(live).to_contain_text('Revisa los recipientes')
    expect(live.get_by_role('link',name='Fuente oficial · MINSA')).to_have_attribute('href','https://www.gob.pe/minsa')
    live = read_notices('salud-facil.html','200602')
    expect(live).to_contain_text('no hay avisos vigentes')
    live = read_notices('salud-facil.html','200603')
    expect(live).to_contain_text('cubre Sullana y Bellavista')
    live = read_notices('salud-facil.html','200601')
    expect(live).to_contain_text(plain)
    assert live.evaluate('node => node.scrollWidth === node.clientWidth')
    notices.get_by_role('button',name='Retirar del listado').click()
    expect(notices.locator('#notice-admin-status')).to_have_text('Aviso retirado.')
    expect(read_notices('salud.html','200601')).to_contain_text('no hay avisos vigentes')
    notices.get_by_role('button',name='Volver a borrador').click()
    expect(notices.get_by_role('heading',name='Editar borrador')).to_be_visible()
    expect(notices.locator('[name="titulo"]')).to_have_value(title)
    reader.close()
    print('PASS avisos: borrador privado, publicación, filtro y lectura fácil, retiro y reapertura')

    protected = SupabaseMock()
    protected.require_captcha = True
    config = CONFIG + "window.ALERTA_CHIRA_SUPABASE.turnstileSiteKey='sitekey-para-pruebas';"
    loads = []

    def turnstile(route):
        loads.append(route.request.url)
        if len(loads) == 1:
            route.abort()
        else:
            route.fulfill(body=TURNSTILE_JS,content_type='application/javascript')

    page = setup(browser,protected,320,config,turnstile)
    captcha = page.locator('#login-captcha')
    submit = page.locator('#login-submit')
    assert not loads
    login(page,'a@ejemplo.invalid')
    expect(page.locator('#portal-status')).to_contain_text('No se pudo cargar')
    expect(submit).to_be_enabled()
    expect(captcha).to_be_hidden()
    assert not protected.login_tokens

    login(page,'a@ejemplo.invalid')
    expect(captcha).to_be_visible()
    expect(submit).to_be_disabled()
    assert not protected.login_tokens
    assert page.evaluate('window.challenge.action') == 'school_login'
    assert page.evaluate('window.challenge.size') == 'compact'
    assert page.evaluate('document.documentElement.scrollWidth===innerWidth')
    page.evaluate("() => window.challenge['expired-callback']()")
    expect(page.locator('#portal-status')).to_contain_text('caducó')
    expect(captcha).to_be_hidden()
    expect(submit).to_be_enabled()
    assert not protected.login_tokens

    login(page,'a@ejemplo.invalid')
    expect(captcha).to_be_visible()
    page.evaluate("() => window.challenge.callback('token-prueba-rechazado')")
    expect(page.locator('#portal-status')).to_contain_text('Supabase rechazó')
    expect(captcha).to_be_hidden()
    expect(submit).to_be_enabled()
    assert protected.login_tokens == ['token-prueba-rechazado']

    login(page,'a@ejemplo.invalid')
    expect(captcha).to_be_visible()
    page.evaluate("() => window.challenge.callback('token-prueba-valido')")
    expect(page.locator('#portal-title')).to_have_text('Colegio A')
    expect(captcha).to_be_hidden()
    assert protected.login_tokens == ['token-prueba-rechazado','token-prueba-valido']
    assert page.evaluate('window.removedChallenges') == 3
    assert len(loads) == 2
    print('PASS CAPTCHA compacto, reintento del proveedor, caducidad y verificación del token por Supabase simulado')
    browser.close()
