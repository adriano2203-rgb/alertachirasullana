"""Reproduce las rutas limpias de Cloudflare Pages al instalar y usar la PWA."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit, urlunsplit
from playwright.sync_api import expect, sync_playwright
from browser import download_pack, CHROMIUM, go_offline

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / 'dist'
CSP = next(line.strip().split(': ',1)[1] for line in (ROOT/'_headers').read_text().splitlines()
           if 'Content-Security-Policy:' in line)


class PagesRoutes(SimpleHTTPRequestHandler):
    def do_GET(self):
        request = urlsplit(self.path)
        path = request.path
        if path.endswith('.html') and (DIST/path.lstrip('/')).is_file():
            destination = '/' if path == '/index.html' else path.removesuffix('.html')
            self.send_response(308)
            self.send_header('Location',urlunsplit(('', '', destination, request.query, '')))
            self.send_header('Content-Length','0')
            self.end_headers()
            return
        if not path.endswith('/') and (DIST/(path.lstrip('/')+'.html')).is_file():
            self.path = urlunsplit(('', '', path+'.html', request.query, ''))
        super().do_GET()

    def end_headers(self):
        self.send_header('Content-Security-Policy',CSP)
        super().end_headers()

    def log_message(self,*_):
        pass


with ThreadingHTTPServer(('127.0.0.1',0),partial(PagesRoutes,directory=DIST)) as server:
    Thread(target=server.serve_forever,daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_port}'
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=CHROMIUM)
            context = browser.new_context()
            page = context.new_page()
            page.goto(origin+'/#territorio')
            page.wait_for_function('() => Boolean(navigator.serviceWorker.controller)',timeout=25000)
            assert page.evaluate("""async () => {
              const [name]=await caches.keys();
              const cache=await caches.open(name);
              return (await cache.match('/index.html')).redirected && (await cache.match('/offline-centro.html')).redirected;
            }""")
            download_pack(page,'perfil-200605')
            page.reload(wait_until='networkidle')
            expect(page.locator('#territory-map .leaflet-district-boundaries-pane path')).to_have_count(8)
            go_offline(context,page)
            response = page.reload()
            assert response.ok and response.headers['content-security-policy']==CSP
            expect(page.locator('#territory-heading')).to_be_visible()
            expect(page.locator('#territory-map .leaflet-district-boundaries-pane path')).to_have_count(8)
            response = page.goto(origin+'/chira-360?distrito=200605')
            assert response.ok and response.headers['content-security-policy']==CSP
            expect(page.locator('#profile-name')).to_have_text('Marcavelica')
            expect(page.locator('#profile-map [data-active]')).to_have_attribute('data-district','200605')
            browser.close()
        print('PASS recarga sin conexión de raíz y rutas limpias con redirecciones de Pages, CSP y datos locales')
    finally:
        server.shutdown()
