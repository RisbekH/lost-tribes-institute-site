import sys
sys.path.insert(0, __import__('os').path.dirname(__file__))
from common import *
src = load('thanks.html')
P = [
 ('<p class="eyebrow">Thank you</p><h1>Your message is on its way</h1>', '<p class="eyebrow">Рахмат</p><h1>Билдирүүңүз жөнөтүлдү</h1>'),
 ('<p class="lead">Thank you for writing to the Lost Tribes Institute. We read every message and reply by email, usually within a few days.</p>',
  "<p class=\"lead\">Lost Tribes Institute'ка (Жоголгон уруулар институтуна) жазганыңыз үчүн рахмат. Ар бир билдирүүнү окуйбуз жана адатта бир нече күндүн ичинде электрондук почта аркылуу жооп беребиз.</p>"),
 ('>Back to the home page</a>', '>Башкы бетке кайтуу</a>'),
 ('>Browse the library</a>', '>Китепкананы карап чыгуу</a>'),
]
html = apply(src, P, 'thanks'); html = apply(html, SHELL, 'thanks shell'); html = fix_links(html)
html = head(html, '/thanks', '/ky/thanks', 'Рахмат — Lost Tribes Institute (Жоголгон уруулар институту)', 'Билдирүүңүз Lost Tribes Institute’ка жөнөтүлдү.')
open('ky/thanks.html', 'w', encoding='utf-8').write(html); print('ok')
