"""Language menu and hreflang tags shared by the English, Kyrgyz, Russian and Spanish pages."""
import re

SITE = 'https://losttribesinstitute.com'
ALL = ['ky', 'ru', 'es', 'en']
# Languages whose main pages are live. Russian is built but held back until Risbek says to publish it:
# add 'ru' here, run build_ru_es.py, scripts/i18n/en_menu.py and scripts/ky/*.py, and add /ru/ to the sitemap.
LIVE = {'ky', 'ru', 'es', 'en'}
ORDER = [l for l in ALL if l in LIVE]
LABEL = {'ky': 'Кыргызча', 'ru': 'Русский', 'es': 'Español', 'en': 'English'}
# Pages that exist in every language, by key; None means the language's home page
EN_PATH = {'index': '/', 'contact': '/contact', 'symposiums': '/symposiums', 'thanks': '/thanks', 'books': '/books', None: '/'}


def path(lang, key):
    en = EN_PATH.get(key, '/')
    if lang == 'en':
        return en
    return f'/{lang}/' if en == '/' else f'/{lang}{en}'


def menu(current, key):
    return ''.join(f'<a class="lang" href="{path(l, key)}" lang="{l}" hreflang="{l}">{LABEL[l]}</a>'
                   for l in ORDER if l != current)


def alternates(key):
    return ''.join(f'<link rel="alternate" hreflang="{l}" href="{SITE}{path(l, key)}">' for l in ORDER) + \
        f'<link rel="alternate" hreflang="x-default" href="{SITE}{path("en", key)}">'


def strip(html):
    html = re.sub(r'<a class="lang"[^>]*>[^<]*</a>', '', html)
    return re.sub(r'<link rel="alternate" hreflang="[^"]*" href="[^"]*">', '', html)


def apply(html, current, key, with_alternates=True):
    """Replace any language links and hreflang tags with the full set for this page."""
    html = strip(html)
    assert html.count('</nav></div></div>') == 1
    html = html.replace('</nav></div></div>', menu(current, key) + '</nav></div></div>', 1)
    if with_alternates and key is not None:
        m = re.search(r'<link rel="canonical" href="[^"]*">', html)
        html = html[:m.end()] + alternates(key) + html[m.end():]
    return html
