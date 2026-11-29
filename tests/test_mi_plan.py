"""Prueba el plan y el SDK de Auth en Chromium con Supabase y Turnstile simulados."""
import base64
import json
import sys
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import expect, sync_playwright

BASE = (sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8792').rstrip('/')
API = 'https://prueba.supabase.co'
CONFIG = f"window.ALERTA_CHIRA_SUPABASE={{personalAccountEnabled:true,url:'{API}',publishableKey:'sb_publishable_prueba123',turnstileSiteKey:'sitekey-para-pruebas'}};"
TURNSTILE = """
window.turnstile = {
  render(target, opts) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Validar en la prueba';
    button.addEventListener('click',() => opts.callback('captcha-de-prueba'));
    target.append(button);
    return 1;
  },
  remove() {},
};
"""
DAY_TASK = 'agua-tapada'
OTHER_TASK = 'basura'
EMAIL = 'vecina@ejemplo.invalid'
EMAIL_B = 'vecino@ejemplo.invalid'
PASSWORD = 'frase-de-prueba-123456'


class Cloud:
    def __init__(self):
        self.rows = {}
        self.events = []
        self.accounts = {'sesion-a':EMAIL,'sesion-b':EMAIL_B}

    def api(self, route):
        request = route.request
        url = urlparse(request.url)
        queries = parse_qs(url.query)
        headers = {'access-control-allow-origin':'*','access-control-allow-headers':'*',
                   'access-control-allow-methods':'GET,POST,PUT,DELETE,OPTIONS'}
        if request.method == 'OPTIONS':
            route.fulfill(status=204,headers=headers)
            return

        def send(value,status=200):
            route.fulfill(status=status,headers=headers,json=value)

        def user(uid):
            return {'id':uid,'email':self.accounts[uid],'aud':'authenticated','role':'authenticated',
                    'email_confirmed_at':'2026-11-24T12:00:00Z','created_at':'2026-11-24T12:00:00Z'}

        def session(uid):
            token = base64.urlsafe_b64encode(json.dumps({'sub':uid,'exp':4102444800}).encode()).decode().rstrip('=')
            return {'user':user(uid),'access_token':f'eyJhbGciOiJIUzI1NiJ9.{token}.x',
                    'refresh_token':'refresh-prueba','token_type':'bearer','expires_in':3600}

        body = request.post_data_json
        path = url.path
        if path in ('/auth/v1/signup','/auth/v1/recover'):
            assert body['gotrue_meta_security']['captcha_token']=='captcha-de-prueba'
            assert len(body['code_challenge'])>=43
            assert queries['redirect_to']==[BASE+'/mi-plan.html']
            self.events.append(path)
            send(user('sesion-a') if path.endswith('signup') else {})
        elif path == '/auth/v1/token':
            if queries['grant_type']==['pkce']:
                assert body['auth_code'] in ('confirmacion-prueba','recuperacion-prueba')
                assert len(body['code_verifier'])>=43
                self.events.append(body['auth_code'])
                send(session('sesion-a'))
            else:
                assert body['gotrue_meta_security']['captcha_token']=='captcha-de-prueba'
                assert body['password']==PASSWORD
                uid = next(uid for uid,email in self.accounts.items() if email==body['email'])
                send(session(uid))
        elif path == '/auth/v1/user' and request.method=='PUT':
            assert body['password']=='Nueva-frase-prueba-654321'
            self.events.append('password')
            send(user('sesion-a'))
        elif path == '/auth/v1/logout':
            route.fulfill(status=204,headers=headers)
        elif path == '/rest/v1/plan_prevencion':
            token = request.headers['authorization'].split('.')[1]
            uid = json.loads(base64.urlsafe_b64decode(token+'='*((-len(token))%4)))['sub']
            rows = self.rows.setdefault(uid,{})
            if request.method=='POST':
                for item in body if isinstance(body,list) else [body]:
                    assert set(item)=={'tarea','semana'}
                    rows[item['tarea']]=item['semana']
                route.fulfill(status=201,headers=headers)
                return
            assert queries['usuario_id']==['eq.'+uid]
            week = queries.get('semana',[''])[0]
            only = queries.get('tarea',[''])[0]
            selected = [task for task,date in rows.items() if (not week or week=='eq.'+date) and (not only or only=='eq.'+task)]
            if request.method=='GET':
                send([{'tarea':task} for task in selected])
            else:
                for task in selected:
                    del rows[task]
                route.fulfill(status=204,headers=headers)
        else:
            send({'message':'Ruta inesperada'},404)


def connect(context,cloud):
    context.route(BASE+'/cloud-config.js',lambda route:route.fulfill(body=CONFIG,content_type='application/javascript'))
    context.route(API+'/**',cloud.api)
    context.route('https://challenges.cloudflare.com/turnstile/**',
                  lambda route:route.fulfill(body=TURNSTILE,content_type='application/javascript'))


def choose(page,value):
    return page.locator(f'#plan-tasks input[value="{value}"]')


def login(page,email):
    page.locator('#account-email').fill(email)
    page.locator('#account-password').fill(PASSWORD)
    page.locator('#account-submit').click()
    page.get_by_role('button',name='Validar en la prueba').click()
    expect(page.locator('#account-owner')).to_have_text(email)
    expect(page.locator('#plan-status')).to_have_text('El avance se guarda en tu cuenta.')


with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    guest=browser.new_page(viewport={'width':320,'height':740},accept_downloads=True)
    guest.goto(BASE+'/index.html#inicio')
    guest.locator('.home-hero').get_by_role('link',name='Mi plan de salud').click()
    choose(guest,DAY_TASK).check()
    expect(guest.locator('#plan-count')).to_have_text('1 de 4 hechas')
    guest.reload()
    expect(choose(guest,DAY_TASK)).to_be_checked()
    expect(guest.locator('#mi-cuenta')).to_be_hidden()
    with guest.expect_download() as download:
        guest.get_by_role('link',name='Agregar recordatorio al calendario').click()
    assert download.value.suggested_filename=='prevencion-semanal.ics'
    assert 'RRULE:FREQ=WEEKLY;BYDAY=SA' in download.value.path().read_text()
    for width in (320,390,768,1440):
        guest.set_viewport_size({'width':width,'height':850})
        assert guest.evaluate('document.documentElement.scrollWidth<=innerWidth')
    guest.set_viewport_size({'width':320,'height':850})
    guest.locator('.reading-settings summary').click()
    guest.locator('select[data-reading-size]').select_option('largest')
    guest.locator('input[data-reading-contrast]').check()
    assert guest.evaluate('document.documentElement.scrollWidth<=innerWidth')
    guest.locator('[data-reading-reset]').click()
    expect(guest.locator('#plan-clear-local')).to_be_visible()
    guest.once('dialog',lambda dialog:dialog.accept())
    guest.locator('#plan-clear-local').click()
    expect(choose(guest,DAY_TASK)).not_to_be_checked()
    guest.close()

    cloud=Cloud()
    context=browser.new_context(service_workers='block')
    connect(context,cloud)
    page=context.new_page()
    page.goto(BASE+'/mi-plan.html')
    choose(page,DAY_TASK).check()
    page.get_by_role('button',name='Crear cuenta',exact=True).click()
    page.locator('#account-email').fill(EMAIL)
    page.locator('#account-password').fill(PASSWORD)
    page.locator('#account-consent input').check()
    page.locator('#account-submit').click()
    page.get_by_role('button',name='Validar en la prueba').click()
    expect(page.locator('#account-status')).to_contain_text('Revisa tu correo')
    assert not cloud.rows
    new_tab=context.new_page()
    new_tab.goto(BASE+'/mi-plan.html?code=confirmacion-prueba')
    expect(new_tab.locator('#account-status')).to_have_text('Tu cuenta está lista.')
    expect(new_tab.locator('#plan-count')).to_have_text('0 de 4 hechas')
    assert 'code=' not in new_tab.url
    new_tab.locator('#plan-import').click()
    expect(choose(new_tab,DAY_TASK)).to_be_checked()
    choose(new_tab,OTHER_TASK).check()
    expect(new_tab.locator('#plan-count')).to_have_text('2 de 4 hechas')
    assert 'chira-mi-cuenta-v1' not in new_tab.evaluate('JSON.stringify(localStorage)')

    other=browser.new_context(service_workers='block')
    connect(other,cloud)
    second=other.new_page()
    second.goto(BASE+'/mi-plan.html')
    login(second,EMAIL_B)
    expect(second.locator('#plan-count')).to_have_text('0 de 4 hechas')
    second.locator('#account-logout').click()
    expect(second.locator('#account-status')).to_have_text('Cerraste sesión.')
    login(second,EMAIL)
    expect(second.locator('#plan-count')).to_have_text('2 de 4 hechas')
    second.once('dialog',lambda dialog:dialog.accept())
    second.locator('#account-clear').click()
    expect(second.locator('#plan-count')).to_have_text('0 de 4 hechas')
    second.locator('#account-logout').click()
    second.get_by_role('button',name='Olvidé mi contraseña').click()
    second.locator('#account-email').fill(EMAIL)
    second.locator('#account-submit').click()
    second.get_by_role('button',name='Validar en la prueba').click()
    expect(second.locator('#account-status')).to_contain_text('recibirás un enlace')
    second.goto(BASE+'/mi-plan.html?code=recuperacion-prueba')
    expect(second.locator('#account-status')).to_have_text('Escribe una nueva contraseña.')
    second.locator('#account-password').fill('Nueva-frase-prueba-654321')
    second.locator('#account-submit').click()
    expect(second.locator('#account-status')).to_have_text('Guardaste tu nueva contraseña.')
    assert cloud.events==['/auth/v1/signup','confirmacion-prueba','/auth/v1/recover','recuperacion-prueba','password']
    browser.close()
    print('PASS lista, calendario, persistencia local, cuenta, recuperación y sincronización aislada')
