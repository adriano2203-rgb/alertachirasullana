"""Browser checks for Alerta Chira's motion. Run against a local HTTP server."""
import sys
from datetime import datetime
from zoneinfo import ZoneInfo
from playwright.sync_api import expect, sync_playwright
from browser import CHROMIUM

BASE = sys.argv[1].rstrip('/') if len(sys.argv) > 1 else 'http://127.0.0.1:8765'
NOW = datetime.now(ZoneInfo('America/Lima'))
WEATHER = {
    'current': {'time':NOW.strftime('%Y-%m-%dT%H:%M'), 'temperature_2m': 27.4,
                'relative_humidity_2m': 65, 'weather_code': 2},
    'daily': {'time': [NOW.date().isoformat()], 'precipitation_sum': [0],
              'temperature_2m_max':[29], 'temperature_2m_min':[22],
              'precipitation_probability_max':[10], 'weather_code':[2]}
}


def animation_properties(locator):
    return locator.evaluate("""element => element.getAnimations().map(
        animation => animation.transitionProperty || animation.animationName ||
            Object.keys(animation.effect.getKeyframes()[0]).find(key => key === 'transform')
    )""")


def open_page(browser, *, width=1440, reduced='no-preference', mobile=False):
    page = browser.new_page(
        viewport={'width': width, 'height': 900}, reduced_motion=reduced,
        has_touch=mobile, is_mobile=mobile, service_workers='block',
    )
    page.route('https://api.open-meteo.com/**', lambda route: route.fulfill(json=WEATHER))
    page.add_init_script("""
      window.motionStarts = [];
      window.motionTransitions = [];
      window.coverStarts = [];
      new MutationObserver(records => {
        for (const {target} of records) {
          if (target.matches('.home-photo img') && target.style.transform) {
            coverStarts.push(target.style.transform);
          }
        }
      }).observe(document,{subtree:true,attributes:true,attributeFilter:['style']});
      addEventListener('animationstart', event => motionStarts.push(event.animationName));
      addEventListener('transitionrun', event => {
        if (event.propertyName === 'transform') motionTransitions.push(event.target.className);
      });
    """)
    page.goto(BASE, wait_until='domcontentloaded')
    expect(page.locator('#home-heading')).to_be_visible()
    return page


def tool(page, hub, route, action='click'):
    group=page.locator(f'[data-nav="{hub}"]')
    link=page.locator(f'[data-view="{hub}"] a[href="#{route}"]')
    if action=='keyboard':
        group.press('Enter')
        expect(link).to_be_visible()
        link.press('Enter')
    else:
        getattr(group,action)()
        getattr(link,action)()


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=CHROMIUM)
    desktop = open_page(browser)
    photo = desktop.locator('.home-photo img')
    assert photo.evaluate('img => img.decode().then(() => img.naturalWidth > 0)')
    desktop.wait_for_function("() => window.gsap?.version && coverStarts.some(transform => transform !== 'none')")
    expect(desktop.locator('.home-photo figcaption')).to_contain_text('LensOfTime')
    desktop.get_by_role('button', name='Evaluar mis síntomas').click()
    expect(desktop.locator('#eval-heading')).to_be_focused()
    assert animation_properties(desktop.locator('.view.active')) == []
    assert desktop.evaluate("routeAnimation?.effect.target.matches('.view.active .page-heading') && routeAnimation.effect.getTiming().duration === 220")
    marker = desktop.locator('.nav-marker')
    desktop.wait_for_function("() => motionTransitions.includes('nav-marker')")
    desktop.locator('[data-nav="inicio"]').click()
    expect(desktop.locator('#home-heading')).to_be_focused()
    desktop.wait_for_function("() => window.gsap.isTweening(document.querySelector('.home-photo img'))")
    assert not desktop.evaluate("window.gsap.isTweening(document.querySelector('.home-hero-heading'))")

    tool(desktop,'ciudadania','evaluacion','keyboard')
    expect(desktop.locator('#eval-heading')).to_be_focused()
    assert animation_properties(marker) == []
    assert desktop.evaluate('routeAnimation === null')
    assert not desktop.evaluate("window.gsap.isTweening(document.querySelector('.home-photo img'))")
    print('PASS GSAP en la portada, cancelación al salir, retorno por puntero y foco inmediato por teclado')

    resources = open_page(browser)
    discovery = resources.locator('[data-home-jump]')
    discovery.click()
    resources.wait_for_function("document.documentElement.classList.contains('lenis')")
    expect(resources.locator('#home-resources-title')).to_be_focused()
    resources.wait_for_function("!document.documentElement.classList.contains('lenis')")
    assert resources.locator('#home-resources-title').evaluate("node => node.getBoundingClientRect().top < innerHeight * .65")
    first_tool=resources.locator('.ecosystem-directory .ecosystem-tool').first
    arrow=first_tool.locator('.ecosystem-arrow')
    first_tool.hover()
    resources.wait_for_function("getComputedStyle(document.querySelector('.ecosystem-arrow')).transform.includes('3, 0')")
    assert arrow.evaluate("node => getComputedStyle(node).transitionProperty === 'transform'")
    first_tool.click()
    expect(resources.locator('#ciudadania-heading')).to_be_focused()
    resources.close()
    print('PASS Lenis desplaza al título y se detiene al terminar. Respuesta al puntero en el directorio.')

    fever = desktop.locator('input[value="fiebre"]')
    eyes = desktop.locator('input[value="ocular"]')
    submit = desktop.locator('#evaluate-button')
    fever.check()
    eyes.check()
    submit.click()
    bar = desktop.locator('.result-bar.dengue .bar-fill')
    expect(desktop.locator('.result-bar.dengue strong')).to_contain_text('%')
    assert animation_properties(bar) == ['transform']
    # Recalculate mid-transition and verify that the replacement starts from the rendered transform.
    continuity = desktop.evaluate("""() => {
      const previous = document.querySelector('.result-bar.dengue .bar-fill');
      const animation = previous.getAnimations()[0];
      animation.pause();
      animation.currentTime = 80;
      const actual = new DOMMatrixReadOnly(getComputedStyle(previous).transform).a;
      document.querySelector('input[value="ocular"]').checked = false;
      document.querySelector('#evaluate-button').dispatchEvent(new MouseEvent('click', {detail: 1}));
      const next = document.querySelector('.result-bar.dengue .bar-fill').getAnimations()[0];
      return Math.abs(new DOMMatrixReadOnly(next.effect.getKeyframes()[0].transform).a - actual);
    }""")
    assert continuity < .001
    desktop.locator('input[data-kind="alarm"][value="sangrado"]').check()
    expect(desktop.locator('#eval-live-warning')).to_be_visible()
    submit.click()
    expect(desktop.locator('.alarm-result')).to_be_visible()
    assert animation_properties(bar) == []
    print('PASS las barras continúan desde el valor visible y el resultado urgente aparece al instante')

    consultation = desktop.locator('#consult-dialog')
    desktop.locator('#result-panel [data-consult]').click()
    assert consultation.evaluate('node => node.open')
    desktop.wait_for_function("() => motionTransitions.includes('consult-dialog')")
    desktop.keyboard.press('Escape')
    consultation.wait_for(state='hidden')

    tool(desktop,'inteligencia-territorial','territorio','click')
    dialog = desktop.locator('#report-dialog')
    desktop.locator('#open-report').click()
    assert 'transform' in animation_properties(dialog)
    desktop.locator('#close-report').click()
    assert not dialog.evaluate('node => node.open')
    expect(desktop.locator('#open-report')).to_be_focused()
    dialog.wait_for(state='hidden')
    desktop.locator('#open-report').press('Enter')
    assert dialog.evaluate('node => node.open')
    assert animation_properties(dialog) == []
    desktop.keyboard.press('Escape')
    dialog.wait_for(state='hidden')
    print('PASS diálogo con entrada por clic, salida, cierre inmediato por Escape y retorno del foco')

    mobile = open_page(browser, width=320, mobile=True)
    menu = mobile.locator('#mobile-menu')
    drawer = mobile.locator('#sidebar')
    close = mobile.locator('#close-menu')
    menu.tap()
    expect(close).to_be_focused()
    mobile.wait_for_function("() => motionTransitions.includes('sidebar open')")
    assert mobile.locator('.workspace').evaluate('node => node.inert')
    close.tap()
    expect(menu).to_be_focused()
    assert drawer.evaluate('node => node.inert')
    mobile.evaluate("document.querySelector('#mobile-menu').dispatchEvent(new MouseEvent('click', {detail: 1}))")
    expect(close).to_be_focused()
    tool(mobile,'ciudadania','evaluacion','tap')
    expect(mobile.locator('#eval-heading')).to_be_focused()
    assert mobile.evaluate('document.documentElement.scrollWidth <= innerWidth')
    print('PASS menú táctil a 320 px, cierre y reapertura rápida, foco y ancho de pantalla')

    reduced = open_page(browser, width=390, reduced='reduce', mobile=True)
    assert animation_properties(reduced.locator('.home-photo img')) == []
    assert reduced.evaluate('coverStarts.length===0 && window.gsap === undefined')
    reduced.locator('[data-home-jump]').click()
    expect(reduced.locator('#home-resources-title')).to_be_focused()
    assert reduced.locator('html').evaluate("node => !node.classList.contains('lenis')")
    assert reduced.locator('#home-resources-title').evaluate("node => node.getBoundingClientRect().top < innerHeight * .65")
    assert reduced.evaluate('document.documentElement.scrollWidth === visualViewport.width')
    reduced.locator('#mobile-menu').tap()
    expect(reduced.locator('#close-menu')).to_be_focused()
    assert animation_properties(reduced.locator('#sidebar')) == []
    tool(reduced,'ciudadania','evaluacion','tap')
    reduced.locator('input[value="fiebre"]').check()
    reduced.locator('#evaluate-button').tap()
    expect(reduced.locator('.result-bar.dengue strong')).to_contain_text('%')
    assert animation_properties(reduced.locator('.result-bar.dengue .bar-fill')) == []
    print('PASS movimiento reducido a 390 px conserva navegación, resultados y foco')

    # Hold actual requests so the test observes the loading state before delivering data.
    pending = browser.new_page(reduced_motion='no-preference',service_workers='block')
    pending.add_init_script("localStorage.setItem('alerta-chira-v2:privacidad', JSON.stringify({version:1,weather:true,map:true}));")
    forecasts = []
    pending.route('https://api.open-meteo.com/**',lambda route: forecasts.append(route))
    pending.goto(BASE+'/#clima',wait_until='domcontentloaded')
    expect(pending.locator('#weather-hero')).to_have_attribute('data-loading','')
    expect(pending.locator('#forecast-list')).to_have_attribute('aria-busy','true')
    expect(pending.locator('.forecast-placeholder')).to_have_count(7)
    assert len(forecasts)==1
    forecasts.pop().fulfill(json=WEATHER)
    expect(pending.locator('#weather-temp')).to_have_text('27,4')
    expect(pending.locator('#forecast-list')).to_have_attribute('aria-busy','false')
    expect(pending.locator('.forecast-placeholder')).to_have_count(0)
    pending.locator('#refresh-weather').click()
    expect(pending.locator('#weather-updated')).to_contain_text('Actualizando')
    expect(pending.locator('#weather-temp')).to_be_visible()
    assert len(forecasts)==1
    forecasts.pop().fulfill(json=WEATHER)
    tool(pending,'ciudadania','seguimiento','click')
    expect(pending.locator('#follow-heading')).to_be_focused()
    assert pending.evaluate("routeAnimation?.effect.target.dataset.view === 'seguimiento'")
    tool(pending,'inteligencia-territorial','clima','click')
    expect(pending.locator('#weather-heading')).to_be_focused()
    assert animation_properties(pending.locator('[data-view="seguimiento"]')) == []
    assert pending.locator('.view.active').count() == 1
    tiles = []
    pending.route('https://tile.openstreetmap.org/**', lambda route: tiles.append(route))
    tool(pending,'inteligencia-territorial','territorio','click')
    expect(pending.locator('#map-loading')).to_be_visible()
    expect(pending.locator('#territory-map')).to_have_attribute('aria-busy','true')
    expect(pending.locator('#google-map-link')).to_be_visible()
    assert tiles
    tiles.pop().abort()
    expect(pending.locator('#map-loading')).to_be_hidden()
    expect(pending.locator('#map-status')).to_contain_text('No cargó')
    for tile in tiles:
        tile.abort()
    print('PASS el clima y el mapa muestran peticiones activas, conservan accesos y permiten navegación rápida')
    browser.close()
