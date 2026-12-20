import re, glob
SITE='https://losttribesinstitute.com'
PAIRS={'index.html':('/','/ky/'),'contact.html':('/contact','/ky/contact'),'symposiums.html':('/symposiums','/ky/symposiums'),'thanks.html':('/thanks','/ky/thanks')}
for f in ['404.html','books.html','contact.html','credits.html','index.html','library.html','map.html','subscribe.html','subscribed.html','symposiums.html','thanks.html','videos.html']:
    h=open(f,encoding='utf-8').read()
    if 'class="lang"' in h: continue
    en,ky=PAIRS.get(f,(None,'/ky/'))
    assert h.count('</nav></div></div>')==1, f
    h=h.replace('</nav></div></div>',f'<a class="lang" href="{ky}" lang="ky" hreflang="ky">Кыргызча</a></nav></div></div>')
    if en:
        tag=f'<link rel="canonical" href="{SITE}{en}">'
        assert tag in h, f
        h=h.replace(tag, tag+f'<link rel="alternate" hreflang="en" href="{SITE}{en}"><link rel="alternate" hreflang="ky" href="{SITE}{ky}"><link rel="alternate" hreflang="x-default" href="{SITE}{en}">',1)
    open(f,'w',encoding='utf-8').write(h); print('switch added:',f)
