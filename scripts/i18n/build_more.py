"""Build the home pages in Assamese (/as/), Mandarin (/zh/), Cantonese (/yue/) and the Karbi placeholder (/mjw/).

Run from the repo root:  python3 scripts/i18n/build_more.py
Text is in scripts/i18n/more_text.py. Every English string must be found, or the script stops.
Links to pages a language does not have yet go to the English page.
"""
import os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import langmenu
from more_text import SHELL, INDEX, CONTACT, THANKS, SYMPOSIUMS, BOOKS, BOOKS_COMMON, META

SITE = langmenu.SITE
COL = {'as': 1, 'zh': 2, 'yue': 3}
LOCALE = {'as': 'as_IN', 'zh': 'zh_CN', 'yue': 'zh_HK', 'mjw': 'en_US'}
# Pages each language has in its own folder; any other relative link goes back to the English site
OWN = {'index.html', 'essays.html', 'contact.html', 'thanks.html', 'symposiums.html', 'books.html'}


def load(name):
    return langmenu.strip(open(name, encoding='utf-8').read())


def apply(html, rows, i, name):
    missing = [r[0][:80] for r in rows if r[0] not in html]
    if missing:
        print(f'{name}: NOT FOUND:', *missing, sep='\n  ', file=sys.stderr)
        sys.exit(1)
    for r in rows:
        html = html.replace(r[0], r[i])
    return html


def fix_links(html, own):
    def rel(m):
        attr, url = m.group(1), m.group(2)
        page = url.split('#')[0].split('?')[0]
        if page in own or (page == '' and url.startswith('#')):
            return m.group(0)
        return f'{attr}="../{url}"'
    return re.sub(r'(href|src)="(?!https?:|mailto:|#|/|\.\./)([^"]+)"', rel, html)


def head(html, lang, title, desc, robots=None, key='index'):
    path = langmenu.path(lang, key if lang != 'mjw' else None)
    html = html.replace('<html lang="en">', f'<html lang="{langmenu.html_lang(lang) if lang != "mjw" else "en"}">', 1)
    html = re.sub(r'<title>.*?</title>', f'<title>{title}</title>', html, count=1, flags=re.S)
    for pat, val in [(r'<meta name="description" content="[^"]*">', f'<meta name="description" content="{desc}">'),
                     (r'<meta property="og:title" content="[^"]*">', f'<meta property="og:title" content="{title}">'),
                     (r'<meta property="og:description" content="[^"]*">', f'<meta property="og:description" content="{desc}">'),
                     (r'<link rel="canonical" href="[^"]*">', f'<link rel="canonical" href="{SITE}{path}">'),
                     (r'<meta property="og:url" content="[^"]*">', f'<meta property="og:url" content="{SITE}{path}">')]:
        html = re.sub(pat, val, html, count=1)
    html = html.replace('<meta property="og:type"', f'<meta property="og:locale" content="{LOCALE[lang]}"><meta property="og:type"', 1)
    if robots:
        html = html.replace('<link rel="canonical"', f'<meta name="robots" content="{robots}"><link rel="canonical"', 1)
    return langmenu.apply(html, lang, key if langmenu.has(lang, key) else None)


def write(lang, html, key='index'):
    os.makedirs(lang, exist_ok=True)
    open(f'{lang}/{key}.html', 'w', encoding='utf-8').write(html)
    print(f'{lang}/{key}.html written')


PAGE_ROWS = {'index': INDEX, 'contact': CONTACT, 'thanks': THANKS, 'symposiums': SYMPOSIUMS, 'books': BOOKS}
for lang, i in COL.items():
    for key, rows in PAGE_ROWS.items():
        html = apply(load(f'{key}.html'), rows, i, f'{lang}/{key}')
        if key == 'books':  # button labels and kickers on the book cards; not every card has every one
            for r in BOOKS_COMMON:
                html = html.replace(r[0], r[i])
        html = apply(html, SHELL, i, f'{lang}/{key} shell')
        html = fix_links(html, OWN)
        title, desc = META[key][i]
        write(lang, head(html, lang, title, desc, key=key), key)

# Karbi: no translation yet. The page is the English home page with a note at the top, kept out of search
# results (noindex) until Karbi readers have checked a translation.
NOTE = ('<section class="section" id="karbi-note" lang="en"><div style="border:1px solid var(--rule);border-left:4px solid var(--accent);'
        'border-radius:6px;padding:18px 22px;background:var(--surface)"><p class="kicker">Karbi</p>'
        '<p style="margin:6px 0 0">We are preparing this page in Karbi together with Karbi readers. Until it is ready, the page is in English. '
        'The same page is also in <a href="/as/" lang="as">অসমীয়া</a>. If you can help translate into Karbi, please '
        '<a href="/contact">write to us</a>.</p></div></section>')
html = load('index.html')
assert html.count('<main id="main"><div class="wrap">') == 1
html = html.replace('<main id="main"><div class="wrap">', '<main id="main"><div class="wrap">' + NOTE, 1)
html = fix_links(html, {'index.html'})
write('mjw', head(html, 'mjw', 'Lost Tribes Institute — Karbi', 'The Lost Tribes Institute home page. A Karbi translation is being prepared with Karbi readers.', robots='noindex'))
