"""Academy course flows, accessible layouts, shared worker and a bounded asset budget."""
import os
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from browser import CHROMIUM, go_offline, go_online

BASE = sys.argv[1].rstrip('/') if len(sys.argv) > 1 else 'http://127.0.0.1:8876'
AXE = Path(__file__).resolve().parents[1] / 'node_modules/axe-core/axe.min.js'


def accessible(page, width):
    page.set_viewport_size({'width': width, 'height': 850})
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), width
    violations = page.evaluate("""async () => (await axe.run({runOnly:{type:'tag',
      values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(
        issue=>[issue.id,issue.nodes.map(node=>node.target)])""")
    assert not violations, (width, violations)


def answer(page, index):
    page.get_by_role('radio').nth(index).check()
    page.get_by_role('button', name='Comprobar respuesta').click()


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROMIUM)
    context = browser.new_context(accept_downloads=True, reduced_motion='reduce')
    context.route('https://*.supabase.co/**', lambda route: route.abort())
    page = context.new_page()
    page.add_init_script(path=AXE)
    errors = []
    page.on('pageerror', lambda cause: errors.append(str(cause)))
    page.goto(BASE+'/#educacion')
    page.get_by_role('link', name='Chira Academy', exact=False).first.click()
    expect(page.get_by_role('heading', name='Aprende a prevenir')).to_be_visible()
    for width in (320,390,768,1440):
        accessible(page,width)
    page.get_by_role('link', name='Ver los 7 cursos').press('Enter')
    expect(page.get_by_role('heading', name='Cursos', exact=True)).to_be_focused()
    expect(page.locator('.ac-course')).to_have_count(7)
    page.get_by_role('button', name='Datos', exact=True).click()
    expect(page.locator('.ac-course')).to_have_count(1)
    expect(page.get_by_role('link', name='Interpretación de información sanitaria')).to_be_visible()
    page.get_by_role('button', name='Todos', exact=True).click()
    expect(page.locator('.ac-course')).to_have_count(7)
    page.goto(BASE+'/academy.html#evaluacion/dengue')
    expect(page.get_by_text('Completa las tres actividades del curso', exact=False)).to_be_visible()
    page.get_by_role('link', name='Continuar curso').click()
    expect(page.get_by_role('heading', name='Cómo se transmite el dengue')).to_be_focused()
    page.get_by_role('link',name='Saltar al contenido').press('Enter')
    expect(page.get_by_role('main')).to_be_focused()
    assert page.evaluate('location.hash')=='#leccion/dengue/1'
    page.get_by_role('combobox',name='Tema').select_option('dark')
    accessible(page,390)
    page.get_by_text('Fuentes oficiales',exact=True).click()
    expect(page.get_by_role('link', name='MINSA · Cómo prevenir los criaderos en casa')).to_be_visible()
    answer(page, 1)
    expect(page.get_by_text('Vuelve a intentarlo',exact=True)).to_be_visible()
    expect(page.get_by_role('link', name='Siguiente lección')).to_have_count(0)
    answer(page, 0)
    expect(page.get_by_text('Respuesta correcta',exact=True)).to_be_visible()
    for choice in (1,2):
        page.get_by_role('link', name='Siguiente lección').click()
        answer(page, choice)
    page.get_by_role('link', name='Ir a la evaluación').click()
    for index, choice in enumerate((0,2,1)):
        next_name='Ver resultado' if index==2 else 'Siguiente pregunta'
        expect(page.get_by_role('button', name=next_name)).to_have_count(0)
        answer(page,choice)
        page.get_by_role('button',name=next_name).click()
    expect(page.get_by_role('heading', name='Evaluación superada')).to_be_visible()
    expect(page.get_by_text('2 de 3 respuestas correctas.',exact=False)).to_be_visible()
    with page.expect_download() as event:
        page.get_by_role('button', name='Descargar constancia').click()
    assert event.value.suggested_filename=='constancia-no-oficial-dengue.html'
    assert 'Constancia no oficial' in Path(event.value.path()).read_text()
    page.goto(BASE+'/academy.html#curso/dengue')
    with page.expect_download() as event:
        page.get_by_role('button', name='Descargar guía de lectura').click()
    assert 'Fuentes oficiales' in Path(event.value.path()).read_text()
    page.locator('#academy-nav').get_by_role('link', name='Mi progreso').click()
    expect(page.get_by_text('3 de 3 actividades · Completado')).to_be_visible()
    assert page.evaluate("""() => Promise.race([
      navigator.serviceWorker.ready.then(()=>true),
      new Promise(resolve=>setTimeout(()=>resolve(false),20000))
    ])"""), 'El service worker no llegó a activarse'
    page.get_by_role('button',name='Preparar sin conexión').click()
    expect(page.get_by_text('Lecciones y actividades listas.',exact=False)).to_be_visible()
    go_offline(context,page)
    page.reload()
    expect(page.get_by_text('3 de 3 actividades · Completado')).to_be_visible()
    page.locator('#academy-nav').get_by_role('link', name='Cursos').click()
    page.get_by_role('link', name='Higiene y salud comunitaria').click()
    page.get_by_role('link', name='Iniciar curso').click()
    expect(page.get_by_role('heading', name='Actividad de la lección')).to_be_visible()
    go_online(context,page)
    page.locator('#academy-nav').get_by_role('link', name='Brigadas').click()
    page.get_by_role('button',name='Ruta segura ante lluvias').click()
    expect(page.get_by_role('heading', name='Plan de la brigada')).to_be_visible()
    page.get_by_role('link',name='Abrir panel docente').click()
    expect(page.get_by_text('El piloto docente todavía no está habilitado en este sitio.')).to_be_visible()
    expect(page.get_by_role('button',name='Programar misión')).to_have_count(0)
    accessible(page,320)
    assert not errors,errors
    print('PASS navegación, siete cursos, teclado, tema oscuro, axe, actividades, evaluación, constancia, brigadas y uso offline')

    context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,service_workers='block')
    page=context.new_page()
    requests=[]
    page.on('request',lambda request: requests.append(request.url))
    page.goto(BASE+'/academy.html',wait_until='networkidle')
    assert all(url.startswith(BASE+'/') for url in requests),requests
    timings=page.evaluate("""() => performance.getEntriesByType('resource')
      .filter(row=>new URL(row.name).pathname.match(/academy.*(mjs|css|webp)$/))
      .map(row=>[row.name,row.decodedBodySize])""")
    assert len(timings)>=6 and sum(size for _,size in timings)<177_000,timings
    assert page.locator('.ac-hero img').evaluate('img => img.complete && img.naturalWidth===900')
    print('PASS presupuesto de recursos propios de Academy y primera carga sin solicitudes externas')
    if os.environ.get('ACADEMY_SCREENSHOTS'):
        page.goto(BASE+'/academy.html#progreso')
        page.screenshot(path=Path(os.environ['ACADEMY_SCREENSHOTS'])/'03-progreso-movil.png',full_page=True)
