"""Put the full language menu (and hreflang tags where a page exists in every language) on the English pages."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import langmenu
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
KEYS = {'index.html': 'index', 'contact.html': 'contact', 'symposiums.html': 'symposiums', 'thanks.html': 'thanks', 'books.html': 'books'}
for f in ['404.html', 'about.html', 'books.html', 'contact.html', 'credits.html', 'index.html', 'library.html', 'map.html',
          'subscribe.html', 'subscribed.html', 'symposiums.html', 'thanks.html', 'videos.html']:
    p = os.path.join(ROOT, f)
    h = open(p, encoding='utf-8').read()
    key = KEYS.get(f)
    h = langmenu.apply(h, 'en', key, with_alternates=key is not None)
    open(p, 'w', encoding='utf-8').write(h)
    print('menu:', f)
