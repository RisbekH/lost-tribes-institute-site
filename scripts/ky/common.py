import re, sys

SITE = 'https://losttribesinstitute.com'
KY_PAGES = {'index.html', 'contact.html', 'symposiums.html', 'thanks.html', 'essays.html', 'books.html'}

# Header and footer text, shared by every Kyrgyz page
SHELL = [
    ('<a class="skip" href="#main">Skip to content</a>', '<a class="skip" href="#main">Мазмунга өтүү</a>'),
    ('<span>Est. 2024</span>', '<span>2024-жылдан бери</span>'),
    ('>Home</a>', '>Башкы бет</a>'),
    ('>Map</a><a', '>Карта</a><a'),
    ('>Library</a><a', '>Китепкана</a><a'),
    ('>Essays</a><a', '>Макалалар</a><a'),
    ('>Symposiums</a><a', '>Симпозиумдар</a><a'),
    ('>Books</a><a', '>Китептер</a><a'),
    ('>Videos</a><a', '>Видеолор</a><a'),
    ('>Contact</a></nav>', '>Байланыш</a></nav>'),
    ("<p>A network of scholars connecting indigenous nations and others who say they descend from Israel's northern tribes. Lost Tribes Institute Corp. is a California nonprofit corporation founded June 24, 2024.</p>",
     '<p>Ысрайылдын түндүк урууларынан тарагабыз деген түпкү элдерди жана башкаларды бириктирген изилдөөчүлөрдүн тармагы. Lost Tribes Institute Corp. — 2024-жылдын 24-июнунда негизделген Калифорниядагы коммерциялык эмес корпорация.</p>'),
    ('<p>The Lost Tribes Institute does not necessarily endorse the statements or positions of those quoted or linked on this site.</p>',
     '<p>Lost Tribes Institute бул сайтта сөзү келтирилген же шилтемеси берилген адамдардын пикирин сөзсүз эле колдобойт.</p>'),
    ('<h4>Explore</h4>', '<h4>Сайт боюнча</h4>'),
    ('>World map</a>', '>Дүйнө картасы</a>'),
    ('>The promised return</a></li>', '>Убада кылынган кайтуу</a></li>'),
    ('>Library</a></li>', '>Китепкана</a></li>'),
    ('>Бичик Жазмасы · Kyrgyz Bible</a>', '>Олуя-пайгамбарлардын Бичик Жазмасы</a>'),
    ('>Essays</a></li>', '>Макалалар</a></li>'),
    ('>Symposiums</a></li>', '>Симпозиумдар</a></li>'),
    ('>Email updates</a>', '>Жаңылыктарды почтага алуу</a>'),
    ('>Photo credits</a></li>', '>Сүрөттөрдүн авторлору</a></li>'),
    ('<h4>Elsewhere</h4>', '<h4>Башка сайттарда</h4>'),
    ('>Books on Amazon</a>', ">Amazon'догу китептер</a>"),
    ('>Margot Crossing on Academia.edu</a>', ">Марго Кроссинг Academia.edu'да</a>"),
    ('>Richard Hewitt on Academia.edu</a>', ">Ричард Хьюитт Academia.edu'да</a>"),
]


def apply(html, pairs, name):
    missing = []
    for en, ky in pairs:
        n = html.count(en)
        if n == 0:
            missing.append(en[:80])
            continue
        html = html.replace(en, ky)
    if missing:
        print(f'{name}: NOT FOUND:', *missing, sep='\n  ', file=sys.stderr)
        sys.exit(1)
    return html


def fix_links(html):
    """Point relative links from /ky/ back to the English site, except the Kyrgyz pages."""
    def rel(m):
        attr, url = m.group(1), m.group(2)
        page = url.split('#')[0].split('?')[0]
        if page in KY_PAGES:
            return m.group(0)
        if page == '' and url.startswith('#'):
            return m.group(0)
        return f'{attr}="../{url}"'
    return re.sub(r'(href|src)="(?!https?:|mailto:|#|/|\.\./)([^"]+)"', rel, html)


def head(html, path_en, path_ky, title, desc):
    html = html.replace('<html lang="en">', '<html lang="ky">', 1)
    html = re.sub(r'<title>.*?</title>', f'<title>{title}</title>', html, count=1, flags=re.S)
    html = re.sub(r'<meta name="description" content="[^"]*">', f'<meta name="description" content="{desc}">', html, count=1)
    html = re.sub(r'<meta property="og:title" content="[^"]*">', f'<meta property="og:title" content="{title}">', html, count=1)
    html = re.sub(r'<meta property="og:description" content="[^"]*">', f'<meta property="og:description" content="{desc}">', html, count=1)
    html = re.sub(r'<link rel="canonical" href="[^"]*">', f'<link rel="canonical" href="{SITE}{path_ky}">', html, count=1)
    html = re.sub(r'<meta property="og:url" content="[^"]*">', f'<meta property="og:url" content="{SITE}{path_ky}">', html, count=1)
    alt = (f'<link rel="alternate" hreflang="en" href="{SITE}{path_en}">'
           f'<link rel="alternate" hreflang="ky" href="{SITE}{path_ky}">'
           f'<link rel="alternate" hreflang="x-default" href="{SITE}{path_en}">')
    html = html.replace(f'<link rel="canonical" href="{SITE}{path_ky}">', f'<link rel="canonical" href="{SITE}{path_ky}">' + alt, 1)
    html = html.replace('<meta property="og:type"', '<meta property="og:locale" content="ky_KG"><meta property="og:type"', 1)
    # Language switch back to English
    html = html.replace('</nav></div></div>', f'<a class="lang" href="{path_en}" lang="en" hreflang="en">English</a></nav></div></div>', 1)
    return html


def load(name):
    html = open(name, encoding='utf-8').read()
    html = re.sub(r'<a class="lang"[^>]*>[^<]*</a>', '', html)
    html = re.sub(r'<link rel="alternate" hreflang="[^"]*" href="[^"]*">', '', html)
    return html
