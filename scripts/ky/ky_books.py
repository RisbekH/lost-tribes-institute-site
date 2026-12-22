import sys, re
sys.path.insert(0, __import__('os').path.dirname(__file__))
from common import *

src = load('books.html')

# Pull the Kyrgyz and Russian cards out of their section, so the Kyrgyz books can go first
sec = re.search(r'<section class="section" id="kyrgyz-russian">.*?</section>', src, re.S)
assert sec, 'Kyrgyz/Russian section not found'
cards = re.findall(r'<article class="card book[^"]*">.*?</article>', sec.group(0), re.S)
ky_cards = [c for c in cards if 'Kyrgyz · Кыргызча' in c]
ru_cards = [c for c in cards if 'Russian · Русский' in c]
assert len(ky_cards) == 5 and len(ru_cards) == 3, (len(ky_cards), len(ru_cards))
src = src.replace(sec.group(0), '')

CARD = [
    # Манас: Жоголгону табылды
    ('<span class="meta">Manas: The Lost Is Found · 2011</span><p><span lang="ky">Пайгамбарлардын колжазмасы менен Манас эпосун салыштырып талдоо.</span> A comparison of the Manas epic with the writings of the prophets, with a foreword by the artist Nazira Turganbai. 225 pages.</p>',
     '<span class="meta">2011</span><p>Пайгамбарлардын колжазмасы менен «Манас» эпосун салыштырып талдоо. Баш сөзүн сүрөтчү Назира Турганбай жазган. 225 бет.</p>'),
    ('>Download PDF (4.6 MB) →</a>', '>PDF жүктөп алуу (4.6 MB) →</a>'),
    # Кыдыр (Окуя)
    ('<span class="meta">Kydyr: A Story · 2012</span><p>A story about Kydyr, the wandering figure Central Asians also know as Khidr. 80 pages. The list (<span lang="ky">Тизме</span>) that appears in the story is also online for readers who want it.</p>',
     '<span class="meta">Окуя · 2012</span><p>Орто Азия эли Хызыр деп да тааныган, жер кезип жүргөн Кыдыр тууралуу окуя. 80 бет. Окуядагы «Тизме» да каалагандар үчүн өзүнчө жеткиликтүү.</p>'),
    ('>Download PDF (0.4 MB) →</a>', '>PDF жүктөп алуу (0.4 MB) →</a>'),
    ('download lang="ky">Кыдыр – Тизме (the list), PDF →</a>', 'download lang="ky">Кыдыр – Тизме, PDF →</a>'),
    # Ала-Тоодогу Кырк Из
    ('<span class="meta">Forty Tracks in the Ala-Too · stories · 2000</span><p><span lang="ky">Аңгемелер жыйнагы.</span> A collection of short stories written for friends who were glad to become Kyrgyz.</p>',
     '<span class="meta">Аңгемелер · 2000</span><p>Аңгемелер жыйнагы. Кыргыз болгонуна сүйүнгөн достор үчүн жазылган кыска аңгемелер.</p>'),
    ('>Download PDF (19 MB) →</a>', '>PDF жүктөп алуу (19 MB) →</a>'),
    # Боз Үй
    ('<span class="meta">The Yurt · 2006</span><p>The Kyrgyz yurt and what its parts say: the tündük, the doorway, the white kalpak and Noah’s ark.</p>',
     '<span class="meta">2006</span><p>Кыргыз боз үйү жана анын бөлүктөрү эмнени айтат: түндүк, эшик, ак калпак жана Нухтун кемеси.</p>'),
    ('>Buy on Amazon →</a>', ">Amazon'дон сатып алуу →</a>"),
    ('>Download Kyrgyz–English edition, free (PDF, 2.5 MB) →</a>', '>Кыргызча-англисче басылышын акысыз жүктөп алуу (PDF, 2.5 MB) →</a>'),
    ('>Download Kyrgyz original (PDF, 1 MB) →</a>', '>Кыргызча түп нускасын жүктөп алуу (PDF, 1 MB) →</a>'),
    # Ак-Калпак
    ('<span class="meta">The White Kalpak</span><p>The Kyrgyz edition of Kyrgyz Kalpak, from the Jesus in All Nations series. The white kalpak read as a sign of the Creator’s dealings with people, from the first covering in Eden to the summit where all faiths meet. 39 pages.</p>',
     '<span class="meta">«Ыйса бардык элдерде» сериясы</span><p>Kyrgyz Kalpak китебинин кыргызча басылышы. Ак калпак Жаратуучунун адамдар менен болгон мамилесинин белгиси катары окулат: Эдемдеги биринчи кийимден тартып, бардык ишенимдер жолуккан чокуга чейин. 39 бет.</p>'),
    ('>Download PDF (0.7 MB) →</a>', '>PDF жүктөп алуу (0.7 MB) →</a>'),
    # Russian books
    ('<span class="meta">Come Home, Russian edition · 2022</span><p>The Russian edition of Come Home. 282 pages.</p>',
     '<span class="meta">Come Home, орусча басылышы · 2022</span><p>Come Home китебинин орусча басылышы. 282 бет.</p>'),
    ('>Download PDF (3 MB) →</a>', '>PDF жүктөп алуу (3 MB) →</a>'),
    ('<span class="meta">Kyrgyz Kalpak, Russian edition</span><p>The Russian edition of Kyrgyz Kalpak, from the Jesus in All Nations series.</p>',
     '<span class="meta">Kyrgyz Kalpak, орусча басылышы</span><p>Kyrgyz Kalpak китебинин орусча басылышы, «Ыйса бардык элдерде» сериясынан.</p>'),
    ('>Download PDF (21 MB) →</a>', '>PDF жүктөп алуу (21 MB) →</a>'),
    ('<span class="meta">Kydyr, Russian · 2010</span><p>A short Russian-language work on Kydyr (Khidr). 23 pages.</p>',
     '<span class="meta">2010</span><p>Кыдыр (Хызыр) тууралуу орус тилиндеги кыска эмгек. 23 бет.</p>'),
    ('>Download PDF (0.2 MB) →</a>', '>PDF жүктөп алуу (0.2 MB) →</a>'),
    ('>Read on Scribd →</a>', ">Scribd'да окуу →</a>"),
    ('<span class="kicker">Kyrgyz · Кыргызча</span>', '<span class="kicker">Кыргызча</span>'),
    ('<span class="kicker">Russian · Русский</span>', '<span class="kicker">Орусча</span>'),
    ('alt="Cover of ', 'alt="Мукабасы: '),
]

def tr_cards(cs):
    out = []
    for c in cs:
        for en, ky in CARD:
            c = c.replace(en, ky)
        out.append(c)
    return ''.join(out)

B = '/%D0%B1%D0%B8%D1%87%D0%B8%D0%BA/'
bichik = (f'<article class="card book"><span class="kicker">Кыргызча</span><h3><a href="{B}">Олуя-пайгамбарлардын Бичик Жазмасы</a></h3>'
          '<span class="meta">Онлайн, акысыз</span><p>Кыргыз ата-бабаларынын китеби: Тоорат, Забур, пайгамбарлардын китептери жана Сүйүнчүлөр кыргыз тилинде. Ушул сайтта акысыз окууга болот.</p>'
          f'<a class="more" href="{B}">Окуу →</a></article>')

ky_section = ('<section class="section" id="kyrgyz"><div class="section-head"><h2>Кыргыз тилиндеги китептер</h2></div>'
              '<p class="muted" style="max-width:46rem">Ричард Хьюитттин (Рисбектин) кыргыз окурмандары үчүн жазган китептери. Аларды <a href="https://www.scribd.com/risbek" rel="noopener">Scribd</a>\'да окууга же ушул жерден жүктөп алууга болот.</p>'
              f'<div class="grid">{bichik}{tr_cards(ky_cards)}</div></section>'
              '<section class="section" id="russian"><div class="section-head"><h2>Орус тилиндеги китептер</h2></div>'
              f'<div class="grid">{tr_cards(ru_cards)}</div></section>')

P = [
    ('<p class="eyebrow">Books</p><h1>Books from the Institute</h1>', '<p class="eyebrow">Китептер</p><h1>Институттун китептери</h1>'),
]
lead = re.search(r'<p class="lead">.*?</p>', src, re.S).group(0)
P.append((lead,
    "<p class=\"lead\">Ричард Хьюитт (Рисбек) менен Марго Кроссингдин китептери: симпозиумдардын жыйнактары, кыргыздар жана «Манас» эпосу, Бичик Жазмасы жана элдер тууралуу изилдөөлөр, ошондой эле <a href=\"#network\">LTI тармагындагы</a> изилдөөчүлөрдүн китептери. Адегенде кыргыз тилиндеги китептер берилет. Англис тилиндеги китептер <a href=\"https://www.amazon.com/author/richardhewitt\" rel=\"noopener\">Amazon'до</a> Kindle жана басма түрүндө сатылат, айрымдары аудиокитеп катары да бар.</p>"
    + ky_section))
P += [
    ('<h2>Symposium proceedings</h2>', '<h2>Симпозиумдардын жыйнактары (англисче)</h2>'),
    ('<h2>The Kyrgyz and the Epic of Manas</h2>', '<h2>Кыргыздар жана «Манас» эпосу (англисче)</h2>'),
    ('<h2>Scripture and the return</h2>', '<h2>Бичик Жазмасы жана кайтып келүү (англисче)</h2>'),
    ('<h2>Jesus in all nations</h2>', '<h2>Ыйса бардык элдерде (англисче)</h2>'),
    ('<h2>From the LTI network</h2>', '<h2>LTI тармагы (англисче)</h2>'),
    ('<p class="muted" style="max-width:46rem">Researchers and writers who work alongside the Institute.</p>', '<p class="muted" style="max-width:46rem">Институт менен бирге иштеген изилдөөчүлөр жана жазуучулар.</p>'),
    ('>View on Amazon →</a>', ">Amazon'до көрүү →</a>"),
    ('<span class="kicker">Margot Crossing</span>', '<span class="kicker">Марго Кроссинг</span>'),
    ('alt="Cover of ', 'alt="Мукабасы: '),
]

html = apply(src, P, 'books')
html = html.replace('>Books</a> · <a', '>Китептер</a> · <a').replace('>Library</a></p>', '>Китепкана</a></p>')
html = apply(html, SHELL, 'books shell')
html = fix_links(html)
html = head(html, '/books', '/ky/books',
            'Китептер — Lost Tribes Institute (Жоголгон уруулар институту)',
            'Ричард Хьюитттин (Рисбектин) кыргыз тилиндеги китептери, Олуя-пайгамбарлардын Бичик Жазмасы жана Институттун англис тилиндеги китептери.')
open('ky/books.html', 'w', encoding='utf-8').write(html)
print('ky/books.html written')
