"""Print verses from the site's Kyrgyz scripture (бичик/), word for word.

Usage: python3 scripts/translation/verse.py book-04:31:19:24 book-43:14:27
       book-NN:chapter:first_verse[:last_verse]
List the book numbers with:  python3 scripts/translation/verse.py --books
"""
import html, os, re, sys

BICHIK = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'бичик')


def page(book):
    with open(os.path.join(BICHIK, f'{book}.html'), encoding='utf-8') as f:
        return f.read()


def get(book, ch, v1, v2=None):
    h = page(book)
    out = []
    for v in range(v1, (v2 or v1) + 1):
        m = re.search(rf'<p id="c{ch}-v{v}">(.*?)</p>', h, re.S)
        out.append(html.unescape(re.sub(r'<[^>]+>', '', m.group(1))) if m else f'[MISSING {ch}:{v}]')
    return ' '.join(out)


if __name__ == '__main__':
    if sys.argv[1:] == ['--books']:
        for f in sorted(os.listdir(BICHIK)):
            if f.startswith('book-'):
                m = re.search(r'<h1 id="top">([^<]*)', page(f[:-5]))
                print(f[:-5], m.group(1) if m else '')
        sys.exit()
    for arg in sys.argv[1:]:
        b, c, a, *z = arg.split(':')
        print(arg, '→', get(b, int(c), int(a), int(z[0]) if z else None), '\n')
