"""Build the Russian (/ru/) and Spanish (/es/) main pages from the English pages.

Run from the repo root:  python3 scripts/i18n/build_ru_es.py
Every English string must be found, or the script stops, so a change to an English page shows up here.
"""
import os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import langmenu
from ru_es_text import SHELL, INDEX, CONTACT, SYMPOSIUMS, THANKS, META

SITE = langmenu.SITE
PAGES = {'index.html', 'contact.html', 'symposiums.html', 'thanks.html', 'essays.html', 'books.html'}
COL = {'ru': 1, 'es': 2}
LOCALE = {'ru': 'ru_RU', 'es': 'es_ES'}


def load(name):
    return langmenu.strip(open(name, encoding='utf-8').read())


def apply(html, rows, lang, name):
    i = COL[lang]
    missing = [r[0][:80] for r in rows if r[0] not in html]
    if missing:
        print(f'{lang}/{name}: NOT FOUND:', *missing, sep='\n  ', file=sys.stderr)
        sys.exit(1)
    for r in rows:
        html = html.replace(r[0], r[i])
    return html


def fix_links(html):
    def rel(m):
        attr, url = m.group(1), m.group(2)
        page = url.split('#')[0].split('?')[0]
        if page in PAGES or (page == '' and url.startswith('#')):
            return m.group(0)
        return f'{attr}="../{url}"'
    return re.sub(r'(href|src)="(?!https?:|mailto:|#|/|\.\./)([^"]+)"', rel, html)


def head(html, lang, key):
    en_path = META[key][0]
    title, desc = META[key][COL[lang]]
    path = langmenu.path(lang, key)
    html = html.replace('<html lang="en">', f'<html lang="{lang}">', 1)
    html = re.sub(r'<title>.*?</title>', f'<title>{title}</title>', html, count=1, flags=re.S)
    for pat, val in [(r'<meta name="description" content="[^"]*">', f'<meta name="description" content="{desc}">'),
                     (r'<meta property="og:title" content="[^"]*">', f'<meta property="og:title" content="{title}">'),
                     (r'<meta property="og:description" content="[^"]*">', f'<meta property="og:description" content="{desc}">'),
                     (r'<link rel="canonical" href="[^"]*">', f'<link rel="canonical" href="{SITE}{path}">'),
                     (r'<meta property="og:url" content="[^"]*">', f'<meta property="og:url" content="{SITE}{path}">')]:
        html = re.sub(pat, val, html, count=1)
    html = html.replace('<meta property="og:type"', f'<meta property="og:locale" content="{LOCALE[lang]}"><meta property="og:type"', 1)
    return langmenu.apply(html, lang, key)


def finish(html, lang, key, rows):
    html = apply(html, rows, lang, key)
    html = apply(html, SHELL, lang, key + ' shell')
    html = fix_links(html)
    html = head(html, lang, key)
    os.makedirs(lang, exist_ok=True)
    out = f'{lang}/{key}.html'
    open(out, 'w', encoding='utf-8').write(html)
    print(out, 'written')


# ---------- Books ----------
CARD = [
    # (English, Russian, Spanish) for the Kyrgyz and Russian book cards
    ('<span class="meta">Manas: The Lost Is Found · 2011</span><p><span lang="ky">Пайгамбарлардын колжазмасы менен Манас эпосун салыштырып талдоо.</span> A comparison of the Manas epic with the writings of the prophets, with a foreword by the artist Nazira Turganbai. 225 pages.</p>',
     '<span class="meta">«Манас: потерянное найдено» · 2011</span><p>Сравнение эпоса «Манас» с писаниями пророков. Предисловие художницы Назиры Турганбай. 225 страниц, на кыргызском языке.</p>',
     '<span class="meta">«Manas: lo perdido se ha encontrado» · 2011</span><p>Una comparación de la epopeya de Manas con los escritos de los profetas, con prólogo de la artista Nazira Turganbai. 225 páginas, en kirguís.</p>'),
    ('<span class="meta">Kydyr: A Story · 2012</span><p>A story about Kydyr, the wandering figure Central Asians also know as Khidr. 80 pages. The list (<span lang="ky">Тизме</span>) that appears in the story is also online for readers who want it.</p>',
     '<span class="meta">«Кыдыр: рассказ» · 2012</span><p>Рассказ о Кыдыре — страннике, которого в Центральной Азии знают и как Хызра. 80 страниц, на кыргызском языке. Список («Тизме») из рассказа тоже можно скачать.</p>',
     '<span class="meta">«Kydyr: un relato» · 2012</span><p>Un relato sobre Kydyr, el caminante que en Asia Central también se conoce como Jidr. 80 páginas, en kirguís. La lista («Тизме») que aparece en el relato también se puede descargar.</p>'),
    ('download lang="ky">Кыдыр – Тизме (the list), PDF →</a>', 'download lang="ky">Кыдыр – Тизме (список), PDF →</a>', 'download lang="ky">Кыдыр – Тизме (la lista), PDF →</a>'),
    ('<span class="meta">Forty Tracks in the Ala-Too · stories · 2000</span><p><span lang="ky">Аңгемелер жыйнагы.</span> A collection of short stories written for friends who were glad to become Kyrgyz.</p>',
     '<span class="meta">«Сорок следов в Ала-Тоо» · рассказы · 2000</span><p>Сборник рассказов, написанных для друзей, которые были рады стать кыргызами. На кыргызском языке.</p>',
     '<span class="meta">«Cuarenta huellas en el Ala-Too» · relatos · 2000</span><p>Una colección de relatos escritos para amigos que se alegraron de hacerse kirguises. En kirguís.</p>'),
    ('<span class="meta">The Yurt · 2006</span><p>The Kyrgyz yurt and what its parts say: the tündük, the doorway, the white kalpak and Noah’s ark.</p>',
     '<span class="meta">«Юрта» · 2006</span><p>Кыргызская юрта и о чём говорят её части: түндүк, дверной проём, белый калпак и Ноев ковчег. На кыргызском языке.</p>',
     '<span class="meta">«La yurta» · 2006</span><p>La yurta kirguís y lo que dicen sus partes: el tündük, la puerta, el kalpak blanco y el arca de Noé. En kirguís.</p>'),
    ('>Download Kyrgyz–English edition, free (PDF, 2.5 MB) →</a>', '>Скачать кыргызско-английское издание бесплатно (PDF, 2,5 МБ) →</a>', '>Descargar la edición kirguís-inglés gratis (PDF, 2,5 MB) →</a>'),
    ('>Download Kyrgyz original (PDF, 1 MB) →</a>', '>Скачать оригинал на кыргызском (PDF, 1 МБ) →</a>', '>Descargar el original en kirguís (PDF, 1 MB) →</a>'),
    ('<span class="meta">The White Kalpak</span><p>The Kyrgyz edition of Kyrgyz Kalpak, from the Jesus in All Nations series. The white kalpak read as a sign of the Creator’s dealings with people, from the first covering in Eden to the summit where all faiths meet. 39 pages.</p>',
     '<span class="meta">«Белый калпак»</span><p>Кыргызское издание книги Kyrgyz Kalpak из серии «Иисус во всех народах». Белый калпак как знак того, как Творец ведёт людей, — от первой одежды в Эдеме до вершины, где встречаются все веры. 39 страниц.</p>',
     '<span class="meta">«El kalpak blanco»</span><p>La edición en kirguís de Kyrgyz Kalpak, de la serie «Jesús en todas las naciones». El kalpak blanco leído como señal del trato del Creador con las personas, desde la primera vestidura en el Edén hasta la cumbre donde se encuentran todas las creencias. 39 páginas.</p>'),
    ('<span class="meta">Come Home, Russian edition · 2022</span><p>The Russian edition of Come Home. 282 pages.</p>',
     '<span class="meta">Русское издание книги Come Home · 2022</span><p>Русское издание книги Come Home. 282 страницы.</p>',
     '<span class="meta">Come Home, edición en ruso · 2022</span><p>La edición en ruso de Come Home. 282 páginas.</p>'),
    ('<span class="meta">Kyrgyz Kalpak, Russian edition</span><p>The Russian edition of Kyrgyz Kalpak, from the Jesus in All Nations series.</p>',
     '<span class="meta">Русское издание книги Kyrgyz Kalpak</span><p>Русское издание книги Kyrgyz Kalpak из серии «Иисус во всех народах».</p>',
     '<span class="meta">Kyrgyz Kalpak, edición en ruso</span><p>La edición en ruso de Kyrgyz Kalpak, de la serie «Jesús en todas las naciones».</p>'),
    ('<span class="meta">Kydyr, Russian · 2010</span><p>A short Russian-language work on Kydyr (Khidr). 23 pages.</p>',
     '<span class="meta">2010</span><p>Небольшая работа на русском языке о Кыдыре (Хызре). 23 страницы.</p>',
     '<span class="meta">Kydyr, en ruso · 2010</span><p>Un breve trabajo en ruso sobre Kydyr (Jidr). 23 páginas.</p>'),
    ('<span class="kicker">Kyrgyz · Кыргызча</span>', '<span class="kicker">На кыргызском</span>', '<span class="kicker">En kirguís · Кыргызча</span>'),
    ('<span class="kicker">Russian · Русский</span>', '<span class="kicker">На русском</span>', '<span class="kicker">En ruso · Русский</span>'),
]

COMMON_BOOKS = [
    ('>Download PDF (', '>Скачать PDF (', '>Descargar PDF ('),
    (' MB) →</a>', ' МБ) →</a>', ' MB) →</a>'),
    ('>Read on Scribd →</a>', '>Читать на Scribd →</a>', '>Leer en Scribd →</a>'),
    ('>Buy on Amazon →</a>', '>Купить на Amazon →</a>', '>Comprar en Amazon →</a>'),
    ('>View on Amazon →</a>', '>Смотреть на Amazon →</a>', '>Ver en Amazon →</a>'),
    ('<span class="kicker">Margot Crossing</span>', '<span class="kicker">Марго Кроссинг</span>', '<span class="kicker">Margot Crossing</span>'),
    ('alt="Cover of ', 'alt="Обложка: ', 'alt="Portada de '),
]


def ru_decimal(html):
    # 4.6 МБ -> 4,6 МБ (Russian writes the decimal comma)
    return re.sub(r'\((\d+)\.(\d+) МБ\)', r'(\1,\2 МБ)', html)


def es_decimal(html):
    return re.sub(r'>Descargar PDF \((\d+)\.(\d+) MB\)', r'>Descargar PDF (\1,\2 MB)', html)


def books(lang):
    src = load('books.html')
    i = COL[lang]
    sec = re.search(r'<section class="section" id="kyrgyz-russian">.*?</section>', src, re.S).group(0)
    cards = re.findall(r'<article class="card book[^"]*">.*?</article>', sec, re.S)
    ky_cards = [c for c in cards if 'Kyrgyz · Кыргызча' in c]
    ru_cards = [c for c in cards if 'Russian · Русский' in c]
    assert len(ky_cards) == 5 and len(ru_cards) == 3, (len(ky_cards), len(ru_cards))

    def tr(cs):
        out = []
        for c in cs:
            for r in CARD:
                c = c.replace(r[0], r[i])
            out.append(c)
        return ''.join(out)

    B = '/%D0%B1%D0%B8%D1%87%D0%B8%D0%BA/'
    if lang == 'ru':
        bichik = (f'<article class="card book"><span class="kicker">На кыргызском</span><h3 lang="ky"><a href="{B}">Олуя-пайгамбарлардын Бичик Жазмасы</a></h3>'
                  '<span class="meta">Онлайн, бесплатно</span><p>Книга кыргызских предков: Тора, Псалмы, книги пророков и благая весть на кыргызском языке. Читать бесплатно на этом сайте.</p>'
                  f'<a class="more" href="{B}">Читать →</a></article>')
        new = ('<section class="section" id="russian"><div class="section-head"><h2>Книги на русском языке</h2></div>'
               '<p class="muted" style="max-width:46rem">Книги Ричарда Хьюитта (Рисбека) для русскоязычных читателей. Их можно читать на <a href="https://www.scribd.com/risbek" rel="noopener">Scribd</a> или скачать здесь.</p>'
               f'<div class="grid">{tr(ru_cards)}</div></section>'
               '<section class="section" id="kyrgyz"><div class="section-head"><h2>Книги на кыргызском языке</h2></div>'
               f'<div class="grid">{bichik}{tr(ky_cards)}</div></section>')
        src = src.replace(sec, '')
        lead_new = ('<p class="lead">Книги Ричарда Хьюитта (Рисбека) и Марго Кроссинг: сборники докладов симпозиумов, исследования о кыргызах и эпосе «Манас», книги о Писании и народах, а также книги исследователей из <a href="#network">сети LTI</a> — Howard Ha-Sung Chung, Mikkel S. Kragh, Arimasa Kubo и Susanne Ratcliffe. Книги Ричарда есть на <a href="https://www.amazon.com/author/richardhewitt" rel="noopener">его странице автора на Amazon</a> в электронном и печатном виде, некоторые и как аудиокниги. Сначала идут книги на русском и кыргызском языках, затем книги на английском.</p>'
                    + new)
        heads = [('<h2>Symposium proceedings</h2>', '<h2>Сборники симпозиумов (на английском)</h2>'),
                 ('<h2>The Kyrgyz and the Epic of Manas</h2>', '<h2>Кыргызы и эпос «Манас» (на английском)</h2>'),
                 ('<h2>Scripture and the return</h2>', '<h2>Писание и возвращение (на английском)</h2>'),
                 ('<h2>Jesus in all nations</h2>', '<h2>Иисус во всех народах (на английском)</h2>'),
                 ('<h2>From the LTI network</h2>', '<h2>Сеть LTI (на английском)</h2>'),
                 ('<p class="muted" style="max-width:46rem">Researchers and writers who work alongside the Institute.</p>', '<p class="muted" style="max-width:46rem">Исследователи и авторы, которые работают вместе с Институтом.</p>'),
                 ('<p class="eyebrow">Books</p><h1>Books from the Institute</h1>', '<p class="eyebrow">Книги</p><h1>Книги Института</h1>')]
    else:
        bichik = ''
        new_sec = tr([c for c in cards])
        new = ('<section class="section" id="kyrgyz-russian"><div class="section-head"><h2>En kirguís y en ruso</h2></div>'
               '<p class="muted" style="max-width:46rem">Los libros de Richard para lectores kirguises y rusos, para leer en <a href="https://www.scribd.com/risbek" rel="noopener">Scribd</a> o descargar aquí.</p>'
               f'<div class="grid">{new_sec}</div></section>')
        src = src.replace(sec, new)
        lead_new = ('<p class="lead">Actas de simposios, estudios sobre los kirguises y la epopeya de Manas, y libros sobre las Escrituras y las naciones de Richard Hewitt (Risbek) y Margot Crossing, además de libros de investigadores de la <a href="#network">red del LTI</a>: Howard Ha-Sung Chung, Mikkel S. Kragh, Arimasa Kubo y Susanne Ratcliffe. Los libros de Richard están en <a href="https://www.amazon.com/author/richardhewitt" rel="noopener">su página de autor en Amazon</a> en Kindle y en papel, varios también como audiolibros. Por ahora todos están en inglés, excepto sus libros en kirguís y en ruso, que están <a href="#kyrgyz-russian">en Scribd</a>.</p>')
        heads = [('<h2>Symposium proceedings</h2>', '<h2>Actas de simposios (en inglés)</h2>'),
                 ('<h2>The Kyrgyz and the Epic of Manas</h2>', '<h2>Los kirguises y la epopeya de Manas (en inglés)</h2>'),
                 ('<h2>Scripture and the return</h2>', '<h2>Las Escrituras y el regreso (en inglés)</h2>'),
                 ('<h2>Jesus in all nations</h2>', '<h2>Jesús en todas las naciones (en inglés)</h2>'),
                 ('<h2>From the LTI network</h2>', '<h2>La red del LTI (en inglés)</h2>'),
                 ('<p class="muted" style="max-width:46rem">Researchers and writers who work alongside the Institute.</p>', '<p class="muted" style="max-width:46rem">Investigadores y autores que trabajan junto al Instituto.</p>'),
                 ('<p class="eyebrow">Books</p><h1>Books from the Institute</h1>', '<p class="eyebrow">Libros</p><h1>Libros del Instituto</h1>')]
    lead = re.search(r'<p class="lead">.*?</p>', src, re.S).group(0)
    rows = [(lead, lead_new, lead_new)] + [(a, b, b) for a, b in heads]
    html = apply(src, rows, lang, 'books')
    for r in COMMON_BOOKS:  # some of these sit only in the moved cards
        html = html.replace(r[0], r[i])
    html = html.replace('>Books</a> · <a', '>Книги</a> · <a' if lang == 'ru' else '>Libros</a> · <a')
    html = html.replace('>Library</a></p>', '>Библиотека</a></p>' if lang == 'ru' else '>Biblioteca</a></p>')
    html = apply(html, SHELL, lang, 'books shell')
    html = ru_decimal(html) if lang == 'ru' else es_decimal(html)
    html = fix_links(html)
    html = head(html, lang, 'books')
    open(f'{lang}/books.html', 'w', encoding='utf-8').write(html)
    print(f'{lang}/books.html written')


for lang in [l for l in ('ru', 'es') if l in langmenu.LIVE or l in sys.argv[1:]]:
    finish(load('index.html'), lang, 'index', INDEX)
    finish(load('contact.html'), lang, 'contact', CONTACT)
    finish(load('symposiums.html'), lang, 'symposiums', SYMPOSIUMS)
    finish(load('thanks.html'), lang, 'thanks', THANKS)
    books(lang)
