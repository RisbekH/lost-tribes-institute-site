import sys
sys.path.insert(0, __import__('os').path.dirname(__file__))
from common import *

src = load('symposiums.html')

P = [
    ('<p class="eyebrow">Symposiums</p><h1>Symposiums and round tables</h1>',
     '<p class="eyebrow">Симпозиумдар</p><h1>Симпозиумдар жана талкуулар</h1>'),
    ('<p class="lead">Since 2006 the Institute’s researchers and their partners have brought together scholars, community leaders and the peoples themselves to present their traditions and the evidence for an Israelite origin. Most are published as books.</p>',
     '<p class="lead">2006-жылдан бери Lost Tribes Institute\'тун (Жоголгон уруулар институтунун) изилдөөчүлөрү жана алардын өнөктөштөрү окумуштууларды, жамааттардын жетекчилерин жана элдердин өздөрүн чогултуп, алардын салттарын жана теги Ысрайылдан экенинин далилдерин сунуштап келишет. Баяндамалардын көбү китеп болуп басылып чыккан.</p>'),
    # Dates and places
    ('<div class="place">Bishkek, Kyrgyzstan</div>', '<div class="place">Бишкек, Кыргызстан</div>'),
    ('<div class="when">November 23, 2023</div><div class="place">Aizawl, Mizoram, India</div>', '<div class="when">2023-жылдын 23-ноябры</div><div class="place">Айзол, Мизорам, Индия</div>'),
    ('<div class="when">May 9–10, 2024</div><div class="place">Chiang Mai, Thailand</div>', '<div class="when">2024-жылдын 9–10-майы</div><div class="place">Чиангмай, Таиланд</div>'),
    ('<div class="when">December 11–12, 2024</div><div class="place">Plasa, Meghalaya, India</div>', '<div class="when">2024-жылдын 11–12-декабры</div><div class="place">Пласа, Мегхалая, Индия</div>'),
    ('<div class="place">Tokyo, Japan</div>', '<div class="place">Токио, Япония</div>'),
    ('<div class="when">September 2025</div><div class="place">Assam, India</div>', '<div class="when">2025-жылдын сентябры</div><div class="place">Ассам, Индия</div>'),
    # Photo captions
    ('Kyrgyz elder in an ak-kalpak', 'Ак калпак кийген кыргыз аксакалы'),
    ('Inside a Kyrgyz boz-üy (yurt)', 'Кыргыз боз үйүнүн ичи'),
    ('Mizo dancers at Chapchar Kut', 'Чапчар Кут майрамындагы мизо бийчилери'),
    ('Karen weaver, northern Thailand', 'Карен токуучусу, Түндүк Таиланд'),
    ('Karbi dancers', 'Карби бийчилери'),
    ('Golden mikoshi, Japan’s “ark,” Tokyo', 'Алтын микоси — Япониянын «келишим сандыгы», Токио'),
    ('Karbi elder in traditional dress', 'Салттуу кийимчен карби аксакалы'),
    ('<small>Photo: ', '<small>Сүрөт: '),
    # Section labels
    ('<p class="lab">Published volume</p>', '<p class="lab">Басылып чыккан жыйнак (англисче)</p>'),
    ('<p class="lab">Papers</p>', '<p class="lab">Илимий макалалар (англисче)</p>'),
    ('<p class="lab">Talks</p>', '<p class="lab">Баяндамалар (видео)</p>'),
    # 2006
    ('<h3>1st International Symposium of World Epic</h3><p class="muted" style="margin:6px 0 0">At the first International Festival of Epics, Richard Hewitt (Risbek) presented a comparison of Jakyb, father of the Kyrgyz hero Manas, with the biblical Jacob.</p>',
     '<h3>Дүйнөлүк эпостордун I эл аралык симпозиуму</h3><p class="muted" style="margin:6px 0 0">Эпостордун биринчи эл аралык фестивалында Ричард Хьюитт (Рисбек) кыргыздын баатыры Манастын атасы Жакыпты Тоораттагы Жакып ата менен салыштырган баяндама жасаган.</p>'),
    # 2019
    ("<h3>World Epic Festival scientific symposium</h3><p class=\"muted\" style=\"margin:6px 0 0\">Papers on the Epic of Manas and its links to the biblical patriarchs, including Margot Crossing&#x27;s “Lost Book Peoples,” which traces a chain of peoples from Kyrgyzstan to northeast India who remember a lost sacred book.</p>",
     '<h3>Дүйнөлүк эпостор фестивалынын илимий симпозиуму</h3><p class="muted" style="margin:6px 0 0">«Манас» эпосу жана анын Тоораттагы ата-бабалар менен байланышы тууралуу баяндамалар. Алардын арасында Марго Кроссингдин «Жоголгон китептин элдери» аттуу баяндамасы бар: анда жоголгон ыйык китепти эстеген элдердин Кыргызстандан Түндүк-Чыгыш Индияга чейинки чынжыры изилденет.</p>'),
    # 2023
    ("<h3>1st Scientific Symposium on the Interconnectedness of the Israelites in Asia</h3><p class=\"muted\" style=\"margin:6px 0 0\">The Institute&#x27;s first symposium brought together oral histories of the Kyrgyz, Mizo, Chin, Kuki, Q&#x27;iang Min and Karen peoples.</p>",
     '<h3>Азиядагы ысрайылдыктардын өз ара байланышы боюнча I илимий симпозиум</h3><p class="muted" style="margin:6px 0 0">Институттун биринчи симпозиуму кыргыз, мизо, чин, куки, цян-мин жана карен элдеринин оозеки тарыхын бир жерге чогулткан.</p>'),
    # 2024 Chiang Mai
    ("<h3>Lost Tribes Institute&#x27;s 2nd International Symposium</h3><p class=\"muted\" style=\"margin:6px 0 0\">Talks on the Karen and other Lost Book peoples, the evidence for ancient Israelites in Japan, and the Bible chapters that promise Israel&#x27;s return.</p>",
     "<h3>Lost Tribes Institute'тун II эл аралык симпозиуму</h3><p class=\"muted\" style=\"margin:6px 0 0\">Карендер жана «Жоголгон китептин» башка элдери, Японияда байыркы ысрайылдыктар болгонунун далилдери жана Ысрайылдын кайтып келишин убада кылган пайгамбарлардын бөлүмдөрү тууралуу баяндамалар.</p>"),
    ('<span>Arimasa Kubo: Evidence of ancient Israelites in Japan</span>', '<span>Аримаса Кубо: Японияда байыркы ысрайылдыктар болгонунун далилдери</span>'),
    ('<span>Margot Crossing: Karen, a lost tribe of Israel, and other Lost Book peoples</span>', '<span>Марго Кроссинг: карендер — Ысрайылдын жоголгон уруусу, жана «Жоголгон китептин» башка элдери</span>'),
    ('<span>Dr Howard Ha-Sung Chung</span>', '<span>Доктор Howard Ha-Sung Chung</span>'),
    ('<span>Margot Crossing: Restoration of Israel, Part 1</span>', '<span>Марго Кроссинг: Ысрайылдын калыбына келиши, 1-бөлүк</span>'),
    ('<span>Margot Crossing: Restoration of Israel, Part 2</span>', '<span>Марго Кроссинг: Ысрайылдын калыбына келиши, 2-бөлүк</span>'),
    # 2024 Plasa
    ("<h3>Scientific Symposium of the United Mikir&#x27;s Research Society &amp; Lost Tribes Institute</h3><p class=\"muted\" style=\"margin:6px 0 0\">A joint symposium with the United Mikir&#x27;s Research Society on the Israelite origin of the Mikir/Karbi people of Assam and Meghalaya. Papers covered the Mikir monoliths, their ceremonies and feasts compared with Israel&#x27;s, and the Humble King Sot Recho. The reciter Longsing Bey performed the Moserah, the Mikir oral history. The Institute&#x27;s written analysis concludes that the Mikir/Karbi are Israelite in origin.</p>",
     '<h3>Бириккен микир изилдөө коому жана Lost Tribes Institute өткөргөн илимий симпозиум</h3><p class="muted" style="margin:6px 0 0">Бириккен микир изилдөө коому менен бирге өткөрүлгөн, Ассам менен Мегхалаядагы микир (карби) элинин теги Ысрайылдан экени тууралуу симпозиум. Баяндамаларда микирлердин таш эстеликтери, алардын ырым-жырымдары жана майрамдары Ысрайылдыкы менен салыштырылып, момун падыша Сот Речо тууралуу айтылган. Жомокчу Лонгсинг Бей микирлердин оозеки тарыхы болгон «Мосераны» аткарып берген. Институттун жазуу жүзүндөгү талдоосу микирлер (карбилер) теги боюнча ысрайылдык деген жыйынтыкка келген.</p>'),
    ('<span>Harlongbi Ingti Kathar keynote, Part 1</span>', '<span>Харлонгби Ингти Катардын негизги баяндамасы, 1-бөлүк</span>'),
    ('<span>Part 2</span>', '<span>2-бөлүк</span>'),
    ('<span>Part 3</span>', '<span>3-бөлүк</span>'),
    ('<span>Part 4</span>', '<span>4-бөлүк</span>'),
    ('<span>A Mikir/Karbi grandmother on the Sot Recho</span>', '<span>Микир (карби) чоң энеси Сот Речо тууралуу</span>'),
    # 2025 Tokyo
    ("<h3>Israel&#x27;s Ten Lost Tribes in Japan and throughout Asia</h3><p class=\"muted\" style=\"margin:6px 0 0\">An international symposium in Tokyo on the Japanese and Israel&#x27;s lost tribes, opened by researcher Arimasa Kubo.</p>",
     '<h3>Япониядагы жана бүт Азиядагы Ысрайылдын жоголгон он уруусу</h3><p class="muted" style="margin:6px 0 0">Токиодо өткөн, япондор жана Ысрайылдын жоголгон уруулары тууралуу эл аралык симпозиум. Аны изилдөөчү Аримаса Кубо ачкан.</p>'),
    ('<span>Arimasa Kubo at the Bible and Japan symposium, Tokyo 2025</span>', '<span>Аримаса Кубо «Бичик Жазмасы жана Япония» симпозиумунда, Токио, 2025</span>'),
    ('<span>Margot Crossing: Sons of Joseph</span>', '<span>Марго Кроссинг: Жусуптун уулдары</span>'),
    ('<span>Arimasa Kubo opens the symposium (Russian)</span>', '<span>Аримаса Кубо симпозиумду ачат (орусча)</span>'),
    # 2025 Assam
    ("<h3>2nd Mikir Symposium</h3><p class=\"muted\" style=\"margin:6px 0 0\">The Institute&#x27;s seventh symposium and its second with the Mikir (Karbi) people, held in Assam, their homeland. It follows the first Mikir symposium at Plasa, Meghalaya, in December 2024. Papers and recordings will be added here.</p>",
     '<h3>Экинчи микир симпозиуму</h3><p class="muted" style="margin:6px 0 0">Институттун жетинчи симпозиуму жана микир (карби) эли менен экинчи симпозиуму. Ал микирлердин мекени Ассамда өттү. Бул симпозиум 2024-жылдын декабрында Мегхалаянын Пласа шаарында өткөн биринчи микир симпозиумунун уландысы. Баяндамалар жана жазуулар бул жерге кийин кошулат.</p>'),
]

html = apply(src, P, 'symposiums')
html = apply(html, SHELL, 'symposiums shell')
html = fix_links(html)
html = head(html, '/symposiums', '/ky/symposiums',
            'Симпозиумдар — Lost Tribes Institute (Жоголгон уруулар институту)',
            'Lost Tribes Institute’тун Бишкекте, Айзолдо, Чиангмайда, Мегхалаяда, Токиодо жана Ассамда өткөн симпозиумдары: баяндамалар, жыйнактар жана видеолор.')
open('ky/symposiums.html', 'w', encoding='utf-8').write(html)
print('ky/symposiums.html written')
