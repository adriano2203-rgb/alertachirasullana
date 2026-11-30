"""Usa Chromium del sistema o la instalación gestionada por Playwright."""
import os
from shutil import which

CHROMIUM = os.environ.get('CHIRA_CHROMIUM') or which('chromium')
