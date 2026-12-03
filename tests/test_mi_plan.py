"""Prueba el plan y el SDK de Auth en Chromium con Supabase y Turnstile simulados."""
import base64
import hashlib
import json
import sys
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import expect, sync_playwright
from browser import CHROMIUM

BASE = (sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8792').rstrip('/')
API = 'https://prueba.supabase.co'
CONFIG = f"window.ALERTA_CHIRA_SUPABASE={{personalAccountEnabled:true,url:'{API}',publishableKey:'sb_publishable_prueba123',personalAccountAnonKey:'eyJprueba.token.firma',turnstileSiteKey:'sitekey-para-pruebas'}};"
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
USERNAME = 'vecina'
USERNAME_B = 'vecino'
DOMAIN = '@cuentas.alertachira.invalid'
PASSWORD = 'frase-de-prueba-123456'


class Cloud:
    def __init__(self):
        self.rows = {}
        self.events = []
        self.accounts = {'sesion-b':USERNAME_B}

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
            return {'id':uid,'email':self.accounts[uid]+DOMAIN,'aud':'authenticated','role':'authenticated',
                    'app_metadata':{'chira_account':'personal'},
                    'email_confirmed_at':'2026-11-24T12:00:00Z','created_at':'2026-11-24T12:00:00Z'}

        def session(uid):
            token = base64.urlsafe_b64encode(json.dumps({'sub':uid,'exp':4102444800}).encode()).decode().rstrip('=')
            return {'user':user(uid),'access_token':f'eyJhbGciOiJIUzI1NiJ9.{token}.x',
                    'refresh_token':'refresh-prueba','token_type':'bearer','expires_in':3600}

        body = request.post_data_json
        path = url.path
        if path == '/functions/v1/cuenta-personal':
            assert request.headers['authorization'] == 'Bearer eyJprueba.token.firma'
            salt='reto-prueba&'
            challenge=hashlib.sha256(f'{salt}1'.encode()).hexdigest()
            if body == {'action':'challenge'}:
                send({'algorithm':'SHA-256','challenge':challenge,'maxnumber':10,'salt':salt,'signature':'a'*64})
                return
            assert body.pop('proof')['number']==1
            assert body == {'usuario':USERNAME,'password':PASSWORD,'accepted':True}
            self.events.append(path)
            if USERNAME in self.accounts.values():
                send({'code':'taken'},409)
            else:
                self.accounts['sesion-a']=USERNAME
                send({'code':'created'},201)
        elif path == '/auth/v1/token':
            assert queries['grant_type']==['password']
            assert body['gotrue_meta_security']['captcha_token']=='captcha-de-prueba'
            assert body['password']==PASSWORD
            uid = next(uid for uid,name in self.accounts.items() if name+DOMAIN==body['email'])
            send(session(uid))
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


def login(page,username):
    page.locator('#account-username').fill(username)
    page.locator('#account-password').fill(PASSWORD)
    page.locator('#account-submit').click()
    page.get_by_role('button',name='Validar en la prueba').click()
    expect(page.locator('#account-owner')).to_have_text(username)
    expect(page.locator('#plan-status')).to_have_text('El avance se guarda en tu cuenta.')


with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=CHROMIUM)
    guest=browser.new_page(viewport={'width':320,'height':740},accept_downloads=True,service_workers='block')
    guest.route(BASE+'/cloud-config.js',lambda route:route.fulfill(body='window.ALERTA_CHIRA_SUPABASE={personalAccountEnabled:false};',content_type='application/javascript'))
    guest.goto(BASE+'/index.html#inicio')
    guest.get_by_label('Cuenta y preferencias').click()
    guest.locator('.chira-account').get_by_role('link',name='Mi plan de salud').click()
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
    home=page.locator('.chira-account')
    account_menu=home.get_by_label('Cuenta y preferencias')
    sign_in=home.get_by_role('link',name='Iniciar sesión',exact=True)
    sign_up=home.get_by_role('link',name='Crear cuenta',exact=True)
    account_link=home.get_by_role('link',name='Mi cuenta',exact=True)
    page.goto(BASE+'/index.html#inicio')
    account_menu.click()
    expect(sign_in).to_be_visible()
    expect(account_link).to_be_hidden()
    sign_up.click()
    choose(page,DAY_TASK).check()
    expect(page.locator('#account-submit')).to_have_text('Crear cuenta personal')
    page.locator('#account-username').fill(USERNAME.upper())
    page.locator('#account-password').fill(PASSWORD)
    page.locator('#account-password-again').fill(PASSWORD)
    page.locator('#account-consent input').check()
    page.locator('#account-submit').click()
    expect(page.locator('#account-status')).to_contain_text('Tu cuenta está lista')
    assert not cloud.rows
    login(page,USERNAME)
    expect(page.get_by_role('link',name='Mi cuenta',exact=True)).to_be_visible()
    expect(page.locator('#account-guest')).to_be_hidden()
    expect(page.locator('#plan-count')).to_have_text('0 de 4 hechas')
    page.locator('#plan-import').click()
    expect(choose(page,DAY_TASK)).to_be_checked()
    choose(page,OTHER_TASK).check()
    expect(page.locator('#plan-count')).to_have_text('2 de 4 hechas')
    assert 'chira-mi-cuenta-v2' not in page.evaluate('JSON.stringify(localStorage)')
    page.reload()
    expect(page.locator('#account-owner')).to_have_text(USERNAME)
    expect(page.locator('#plan-count')).to_have_text('2 de 4 hechas')
    page.go_back(wait_until='domcontentloaded')
    account_menu.click()
    expect(account_link).to_be_visible()
    expect(sign_in).to_be_hidden()
    expect(sign_up).to_be_hidden()
    account_link.click()
    expect(page.locator('#account-owner')).to_have_text(USERNAME)
    page.locator('#account-logout').click()
    expect(page.get_by_role('link',name='Iniciar sesión',exact=True)).to_be_visible()
    page.go_back(wait_until='domcontentloaded')
    account_menu.click()
    expect(sign_in).to_be_visible()
    expect(sign_up).to_be_visible()
    expect(account_link).to_be_hidden()
    sign_in.click()
    expect(page.locator('#account-submit')).to_have_text('Iniciar sesión')

    other=browser.new_context(service_workers='block')
    connect(other,cloud)
    second=other.new_page()
    second.goto(BASE+'/mi-plan.html')
    second.locator('#account-link').click()
    login(second,USERNAME_B)
    expect(second.locator('#plan-count')).to_have_text('0 de 4 hechas')
    second.locator('#account-logout').click()
    expect(second.locator('#account-status')).to_have_text('Cerraste sesión.')
    login(second,USERNAME)
    expect(second.locator('#plan-count')).to_have_text('2 de 4 hechas')
    second.once('dialog',lambda dialog:dialog.accept())
    second.locator('#account-clear').click()
    expect(second.locator('#plan-count')).to_have_text('0 de 4 hechas')
    second.locator('#account-logout').click()
    second.get_by_role('button',name='Crear cuenta',exact=True).click()
    second.locator('#account-username').fill(USERNAME)
    second.locator('#account-password').fill(PASSWORD)
    second.locator('#account-password-again').fill(PASSWORD)
    second.locator('#account-consent input').check()
    second.locator('#account-submit').click()
    expect(second.locator('#account-status')).to_contain_text('ya está en uso')
    assert cloud.events==['/functions/v1/cuenta-personal']*2
    browser.close()
    print('PASS lista, calendario, registro, sincronización y accesos de Inicio al entrar y salir')
