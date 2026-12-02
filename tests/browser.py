"""Usa Chromium del sistema o la instalación gestionada por Playwright."""
import os
from shutil import which

CHROMIUM = os.environ.get('CHIRA_CHROMIUM') or which('chromium')


def go_offline(context, page):
    """Disable traffic and preserve the offline signal across a Chromium reload."""
    context.set_offline(True)
    page.evaluate("sessionStorage.setItem('playwright:offline', 'true')")
    page.add_init_script("""
      if (sessionStorage.getItem('playwright:offline')) {
        Object.defineProperty(navigator, 'onLine', {configurable:true, get: () => false});
      }
    """)


def go_online(context, page):
    context.set_offline(False)
    page.evaluate("""() => {
      sessionStorage.removeItem('playwright:offline');
      delete navigator.onLine;
      window.dispatchEvent(new Event('online'));
    }""")


def download_pack(page, package):
    """Exercise the same worker channel as the download center."""
    result = page.evaluate("""async id => {
      const {packageAction}=await import('/lite-client.mjs');
      return packageAction('lite-load',{id});
    }""", package)
    assert any(row['id']==package and row['savedAt'] for row in result['packages']), package
