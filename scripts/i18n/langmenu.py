"""Language menu and hreflang tags shared by the pages in every language.

The menu is a small drop-down (<details class="langs">) in the top bar. Each link keeps class="lang",
which scripts/build.mjs relies on to point the links on essay pages at each language's essays list.

To add a language: add it to ALL, LABEL and PAGES (and to HREF/HTML if its code differs), build its pages,
then rerun scripts/i18n/en_menu.py, scripts/i18n/build_ru_es.py, scripts/i18n/build_more.py and scripts/ky/*.py
so every page gets the new menu, and add its pages to sitemap.xml.
"""
import re

SITE = 'https://losttribesinstitute.com'
# Folder codes, in menu order
ALL = ['en', 'ky', 'ru', 'es', 'as', 'mjw', 'zh', 'yue']
LIVE = set(ALL)
ORDER = [l for l in ALL if l in LIVE]
LABEL = {'ky': 'Кыргызча', 'ru': 'Русский', 'es': 'Español', 'en': 'English',
         'as': 'অসমীয়া', 'mjw': 'Karbi', 'zh': '简体中文', 'yue': '廣東話'}
# hreflang value (what search engines read) and the html lang attribute, where they differ from the folder code
HREF = {'zh': 'zh-Hans', 'yue': 'zh-HK'}
HTML = {'zh': 'zh-Hans', 'yue': 'yue-Hant-HK'}
MAIN = {'index', 'contact', 'symposiums', 'thanks', 'books'}
# Main pages that exist in each language. A link to a page a language does not have yet goes to that language's home page.
PAGES = {'en': MAIN, 'ky': MAIN, 'ru': MAIN, 'es': MAIN,
         'as': {'index', 'contact', 'thanks', 'symposiums', 'books'}, 'zh': {'index', 'contact', 'thanks', 'symposiums', 'books'}, 'yue': {'index', 'contact', 'thanks', 'symposiums', 'books'},
         'mjw': set()}  # Karbi: placeholder page only, no hreflang until a translation is checked
# Pages that exist in every language, by key; None means the language's home page
EN_PATH = {'index': '/', 'contact': '/contact', 'symposiums': '/symposiums', 'thanks': '/thanks', 'books': '/books', None: '/'}
# The menu button's name, in each language
MENU_NAME = {'en': 'Language', 'ky': 'Тил', 'ru': 'Язык', 'es': 'Idioma', 'as': 'ভাষা', 'mjw': 'Language',
             'zh': '语言', 'yue': '語言'}
GLOBE = ('<svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" '
         'stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 3 2.5 15 0 18M12 3c-2.5 3-2.5 15 0 18"/></svg>')


def href_lang(l):
    return HREF.get(l, l)


def html_lang(l):
    return HTML.get(l, l)


def has(lang, key):
    return key is None or key in PAGES.get(lang, set())


def path(lang, key):
    en = EN_PATH.get(key, '/') if has(lang, key) else '/'
    if lang == 'en':
        return en
    return f'/{lang}/' if en == '/' else f'/{lang}{en}'


def menu(current, key):
    links = ''.join(f'<a class="lang" href="{path(l, key)}" lang="{html_lang(l)}" hreflang="{href_lang(l)}">{LABEL[l]}</a>'
                    for l in ORDER if l != current)
    return (f'<details class="langs"><summary aria-label="{MENU_NAME.get(current, "Language")}: {LABEL[current]}">'
            f'{GLOBE}<span>{LABEL[current]}</span></summary><span class="langs-list">{links}</span></details>')


def alternates(key):
    return ''.join(f'<link rel="alternate" hreflang="{href_lang(l)}" href="{SITE}{path(l, key)}">' for l in ORDER if has(l, key)) + \
        f'<link rel="alternate" hreflang="x-default" href="{SITE}{path("en", key)}">'


def strip(html):
    html = re.sub(r'<details class="langs">.*?</details>', '', html, flags=re.S)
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
