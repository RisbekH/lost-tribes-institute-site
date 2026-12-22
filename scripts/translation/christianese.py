"""Flag church language ("Christianese") in translated essays and the translated pages.

Usage: python3 scripts/translation/christianese.py [files...]
With no files it checks every essay with lang ky/ru/es and the pages in ky/.
Each hit is printed with its context. A hit may stay only if it sits inside a quotation
of someone else (a person quoted in the essay, or a book title such as an English title);
everything in the site's own voice must be reworded. Exit code 1 if anything was found.
"""
import os, re, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')

# Stems, matched at the start of a word (case-insensitive)
WORDS = {
    'ky': ['христ', 'чиркөө', 'евангел', 'библия', 'библиял', 'пастор', 'миссионердик кызмат', 'кайра төрөл',
           'ишенүүчүлөр', 'аминь', 'аллилуй', 'крест', 'чокун', 'Иисус', 'Господь', 'Саваоф'],
    'ru': ['христ', 'церк', 'евангел', 'благовест', 'библи', 'пастор', 'служени', 'спасени', 'спасён', 'спасен',
           'уверов', 'покаяни', 'возрожд', 'свидетельств', 'аминь', 'аллилуй', 'крещ', 'причаст', 'братья и сёстр',
           'братья и сестр', 'слово божь', 'агнец', 'саваоф', 'ГОСПОДЬ', 'обращени', 'миссионерск'],
    'es': ['crist', 'iglesia', 'evangel', 'biblia', 'bíblic', 'biblic', 'pastor', 'ministerio', 'salvaci', 'salvo',
           'nacer de nuevo', 'nacido de nuevo', 'testific', 'testimonio', 'amén', 'aleluya', 'bautism', 'bautiz',
           'comunión', 'hermanos en', 'palabra de dios', 'cordero de dios', 'SEÑOR', 'convers', 'convertir'],
}
# Ordinary words that share a stem with a church word; removed before the scan
ALLOW = {
    'ky': [],
    'ru': [r'библиотек\w*'],                       # library
    'es': [r'Ministerio de Cultura', r'\b[Bb]iblical\b'],  # a government ministry; the English word in English book titles
}
CASE_SENSITIVE = {'ГОСПОДЬ', 'SEÑOR', 'Иисус', 'Господь'}


def lang_of(path, text):
    m = re.search(r'^lang:\s*(\S+)', text, re.M)
    if m:
        return m.group(1)
    rel = os.path.relpath(path, ROOT).replace('\\', '/')
    return rel.split('/')[0] if rel.split('/')[0] in WORDS else None


def strip_markup(text):
    text = re.sub(r'<script.*?</script>|<style.*?</style>', ' ', text, flags=re.S)
    text = re.sub(r'\]\([^)]*\)', ']', text)          # markdown link targets
    text = re.sub(r'<[^>]+>', ' ', text)               # html tags
    return text


def check(path):
    raw = open(path, encoding='utf-8').read()
    lang = lang_of(path, raw)
    if lang not in WORDS:
        return 0
    text = strip_markup(raw)
    for a in ALLOW.get(lang, []):
        text = re.sub(a, ' ', text, flags=re.I)
    hits = 0
    for w in WORDS[lang]:
        flags = 0 if w in CASE_SENSITIVE else re.I
        for m in re.finditer(r'(?<![\w-])' + re.escape(w), text, flags):
            ctx = text[max(0, m.start() - 70):m.end() + 70].replace('\n', ' ')
            print(f'{os.path.relpath(path, ROOT)} [{lang}] "{w}": …{ctx}…')
            hits += 1
    return hits


if __name__ == '__main__':
    files = sys.argv[1:]
    if not files:
        ess = os.path.join(ROOT, 'content', 'essays')
        files = [os.path.join(ess, f) for f in sorted(os.listdir(ess)) if f.endswith('.md')]
        files += [os.path.join(ROOT, 'ky', f) for f in sorted(os.listdir(os.path.join(ROOT, 'ky'))) if f.endswith('.html')]
    total = sum(check(f) for f in files)
    print(f'{total} possible church word(s) found' if total else 'No church words found')
    sys.exit(1 if total else 0)
