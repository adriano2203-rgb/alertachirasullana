"""Generate the static Salud fácil pages from one template and three translations."""
import argparse
from html import escape
import json
from pathlib import Path
from string import Template

ROOT = Path(__file__).resolve().parent.parent
FILES = {
    'es-PE': ('salud-facil.html', '', 'Español'),
    'en': ('salud-facil-en.html', '-en', 'English'),
    'pt-BR': ('salud-facil-pt.html', '-pt', 'Português'),
}


def language_links(locale):
    links = []
    for lang, (filename, _, label) in FILES.items():
        current = ' aria-current="page"' if lang == locale else ''
        links.append(
            f'<a href="./{filename}" data-easy-language lang="{lang}" hreflang="{lang}"'
            f'{current}>{label}</a>'
        )
    return '\n        '.join(links)


def render(template, strings, locale, audio_suffix):
    copy = {key: escape(value) for key, value in strings.items()
            if key not in {'messages', 'help_translation'}}
    message = strings['help_translation']
    translation = f'<p class="easy-note">{escape(message)}</p>' if message else ''
    messages = json.dumps(strings['messages'], ensure_ascii=False).replace('<', r'\u003c')
    return template.substitute(
        copy, locale=locale, audio_suffix=audio_suffix, language_links=language_links(locale),
        help_translation=translation, messages=messages,
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true', help='Verify that the static pages are up to date.')
    args = parser.parse_args()
    scripts = ROOT / 'scripts'
    template = Template((scripts / 'salud-facil.template').read_text(encoding='utf-8'))
    locales = json.loads((scripts / 'salud-facil-textos.json').read_text(encoding='utf-8'))
    for locale, (filename, suffix, _) in FILES.items():
        page = ROOT / filename
        contents = render(template, locales[locale], locale, suffix)
        if args.check:
            if not page.exists() or page.read_text(encoding='utf-8') != contents:
                parser.exit(1, f'{filename} is out of date. Run this script without --check.\n')
        else:
            page.write_text(contents, encoding='utf-8')


if __name__ == '__main__':
    main()
