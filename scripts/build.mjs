// Builds the site into dist/: copies the hand-made pages, then turns every
// essay in content/essays/*.md into its own page plus the Essays list
// (newest first). Netlify runs this on every change pushed to GitHub.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { marked } from 'marked';
import markedFootnote from 'marked-footnote';
import yaml from 'js-yaml';

marked.use(markedFootnote({ description: 'Notes' }));

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'dist');
const SITE = 'https://losttribesinstitute.com';
const SKIP = new Set(['dist', 'node_modules', 'content', 'scripts', '.git', '.github', 'package.json', 'package-lock.json', 'netlify.toml', '.gitignore', 'README.md']);

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// 1. Copy the static site
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
for (const name of fs.readdirSync(ROOT)) {
  if (SKIP.has(name)) continue;
  fs.cpSync(path.join(ROOT, name), path.join(OUT, name), { recursive: true });
}

// 2. Read essays
const dir = path.join(ROOT, 'content', 'essays');
const essays = [];
const redirects = [];
for (const file of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
  if (!file.endsWith('.md')) continue;
  const raw = fs.readFileSync(path.join(dir, file), 'utf8');
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  const data = m ? (yaml.load(m[1]) || {}) : {};
  const body = m ? m[2] : raw;
  if (data.draft) continue;
  const date = data.date ? new Date(data.date) : null;
  if (!data.title || !date || isNaN(date)) { console.warn(`Skipping ${file}: needs a title and a date`); continue; }
  const fileSlug = file.replace(/\.md$/, '');
  // Web-safe address: no apostrophes, accents or other characters that break links on X and other sites
  const slug = fileSlug.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/['’‘`]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (slug !== fileSlug) redirects.push(`/essays/${encodeURI(fileSlug)}  /essays/${slug}  301`, `/essays/${encodeURI(fileSlug)}.html  /essays/${slug}  301`);
  essays.push({ file: fileSlug, slug, title: String(data.title), date, author: data.author || 'Richard Hewitt (Risbek)', summary: data.summary || '', layout: data.layout || '', lang: data.lang || 'en', html: marked.parse(body) });
}
essays.sort((a, b) => b.date - a.date || a.title.localeCompare(b.title));
// Each essay and its translations, from the translation queue (source file → translated file per language),
// so every version can point search engines and readers to the others.
const HREFLANG = { en: 'en', ky: 'ky', ru: 'ru', es: 'es', as: 'as', zh: 'zh-Hans', yue: 'zh-HK' };
const LANGNAME = { en: 'English', ky: 'Кыргызча', ru: 'Русский', es: 'Español', as: 'অসমীয়া', zh: '中文', yue: '廣東話' };
const ALSO_IN = { en: 'Also in', ky: 'Башка тилдерде', ru: 'На других языках', es: 'En otros idiomas', as: 'আন ভাষাত', zh: '其他语言', yue: '其他語言' };
const versions = new Map();
{
  const qp = path.join(ROOT, 'scripts', 'translation', 'queue.json');
  const done = fs.existsSync(qp) ? (JSON.parse(fs.readFileSync(qp, 'utf8')).done || {}) : {};
  const byFile = new Map(essays.map(e => [e.file, e]));
  const groups = new Map();
  for (const tr of Object.values(done)) for (const [src, file] of Object.entries(tr || {})) {
    if (!byFile.has(src) || !byFile.has(file) || src === file) continue;
    if (!groups.has(src)) groups.set(src, new Set([byFile.get(src)]));
    groups.get(src).add(byFile.get(file));
  }
  for (const g of groups.values()) { const list = [...g]; if (new Set(list.map(e => e.lang)).size !== list.length) continue; for (const e of list) versions.set(e, list); }
}
const hrefOfEssay = e => (e.lang === 'en' ? `/essays/${e.slug}` : `/${e.lang}/essays/${e.slug}`);
const altLinks = e => { const g = versions.get(e); if (!g) return ''; const en = g.find(x => x.lang === 'en') || g[0]; return g.map(x => `<link rel="alternate" hreflang="${HREFLANG[x.lang] || x.lang}" href="${SITE}${hrefOfEssay(x)}">`).join('') + `<link rel="alternate" hreflang="x-default" href="${SITE}${hrefOfEssay(en)}">`; };
const alsoIn = e => { const g = (versions.get(e) || []).filter(x => x !== e); return g.length ? `<p class="also-in">${ALSO_IN[e.lang] || ALSO_IN.en}: ${g.map(x => `<a href="${hrefOfEssay(x)}" lang="${x.lang}" hreflang="${HREFLANG[x.lang] || x.lang}">${LANGNAME[x.lang] || x.lang}</a>`).join(' · ')}</p>` : ''; };
// Translated essays (lang: ky, ru or es) get their own pages under /<lang>/essays/ and stay out of the English list, RSS and works page
const transEssays = essays.filter(e => e.lang !== 'en');
for (let i = essays.length - 1; i >= 0; i--) if (essays[i].lang !== 'en') essays.splice(i, 1);

// 3. Page shell taken from library.html so header and footer always match the rest of the site
const lib = fs.readFileSync(path.join(ROOT, 'library.html'), 'utf8');
const abs = s => s.replace(/(href|src)="(?!https?:|mailto:|#|\/)([^"]+)"/g, '$1="/$2"');
const topbar = abs(lib.match(/<div class="topbar">[\s\S]*?<\/nav><\/div><\/div>/)[0])
  .replace(' aria-current="page"', '')
  .replace('<a href="/essays.html">', '<a href="/essays.html" aria-current="page">');
const footer = abs(lib.match(/<footer class="foot">[\s\S]*?<\/footer>/)[0]);
const fmt = d => d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
const iso = d => d.toISOString().slice(0, 10);

// Language menu on every essays list: English plus each language that has translated essays, with the number in each
const ESSAY_LANGS = [['en', 'English', 'en'], ['ky', 'Кыргызча', 'ky'], ['ru', 'Русский', 'ru'], ['es', 'Español', 'es'], ['as', 'অসমীয়া', 'as'], ['zh', '简体中文', 'zh-Hans'], ['yue', '廣東話', 'yue-Hant-HK']];
const essayCount = l => l === 'en' ? essays.length : transEssays.filter(e => e.lang === l).length;
const essayLangBar = (current, label) => `<nav class="es-langs" aria-label="${esc(label)}">${ESSAY_LANGS.filter(([l]) => essayCount(l) > 0)
  .map(([l, name, hl]) => `<a href="${l === 'en' ? '/essays' : `/${l}/essays`}" lang="${hl}" hreflang="${hl === 'yue-Hant-HK' ? 'zh-HK' : hl}"${l === current ? ' aria-current="page"' : ''}>${name} <span>${essayCount(l)}</span></a>`).join('')}</nav>`;

// Search and AI-answer helpers: short meta descriptions, structured data (schema.org JSON-LD) and related-essay links
const clip = (s, n = 160) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); if (s.length <= n) return s; const c = s.slice(0, n - 1); const cut = c.lastIndexOf(' '); return (cut > n * 0.6 ? c.slice(0, cut) : c).replace(/[\s,;:.–—-]+$/, '') + '…'; };
const ld = obj => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;
const ORG = { '@type': 'NGO', '@id': `${SITE}/#organization`, name: 'Lost Tribes Institute', legalName: 'Lost Tribes Institute Corp.', url: `${SITE}/`, logo: `${SITE}/images/brand/lti-mark-180.png`, foundingDate: '2024-06-24', sameAs: ['https://www.youtube.com/@LostTribesInstitute'] };
const RISBEK = { '@type': 'Person', '@id': `${SITE}/risbek#person`, name: 'Richard Hewitt (Risbek)', alternateName: ['Richard Hewitt', 'Risbek', 'Irisbek', 'Ырысбек', 'Ричард Хьюитт'], url: `${SITE}/risbek`, affiliation: { '@id': `${SITE}/#organization` },
  sameAs: ['https://www.amazon.com/author/richardhewitt', 'https://www.youtube.com/@LostTribesInstitute', 'https://www.linkedin.com/in/risbek', 'https://www.scribd.com/risbek', 'https://losttribesinstitute.academia.edu/RichardRisbekHewitt'] };
const authorOf = a => { a = String(a || ''); if (/Hewitt|Risbek|Хьюитт|Рисбек/.test(a)) return RISBEK; if (/^Lost Tribes Institute$/.test(a.trim())) return { '@id': ORG['@id'] }; return { '@type': 'Person', name: a.split(/\s+[–—-]\s+|,\s*/)[0].trim() }; };
const firstImg = html => { const m = html.match(/<img[^>]+src="([^"]+)"/); if (!m) return ''; const u = m[1].replace(/&amp;/g, '&'); return /^https?:/.test(u) ? u : u.startsWith('/') ? SITE + u : ''; };
const plain = html => html.replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
const articleLd = ({ e, url, lang, listUrl, listName, homeUrl, homeName, image }) => ld({ '@context': 'https://schema.org', '@graph': [
  { '@type': 'BlogPosting', '@id': `${url}#article`, headline: e.title.slice(0, 110), description: clip(e.summary || e.title, 300), datePublished: iso(e.date), dateModified: iso(e.date), inLanguage: lang, url, mainEntityOfPage: url, image, author: authorOf(e.author), publisher: ORG,
    ...(/^(zh|yue)/.test(lang) ? {} : { wordCount: plain(e.html).split(' ').length }), isPartOf: { '@type': 'Blog', name: listName, url: listUrl } },
  { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: homeName, item: homeUrl }, { '@type': 'ListItem', position: 2, name: listName, item: listUrl }, { '@type': 'ListItem', position: 3, name: e.title, item: url }] },
] });
// Related essays: the three closest by shared words in title, summary and opening text (rarer words count for more)
const STOP = new Set('the and for with from that this these those his her their our you they them was were are been being have has had not but into than then what which who whom how why when where all any can could would should will may might must does did about over also more most such only one two three very there here out own same other each both just like through between after before upon its it\'s who\'s that\'s'.split(' '));
const relatedIndex = list => {
  const toks = s => (s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').match(/[\p{L}\p{N}]{3,}/gu) || []).filter(w => !STOP.has(w));
  const docs = list.map(e => { const tf = new Map(); for (const w of toks(`${e.title} ${e.title} ${e.summary} ${e.summary} ${plain(e.html).slice(0, 6000)}`)) tf.set(w, (tf.get(w) || 0) + 1); return tf; });
  const df = new Map(); for (const tf of docs) for (const w of tf.keys()) df.set(w, (df.get(w) || 0) + 1);
  const N = docs.length;
  const vec = docs.map(tf => { const v = new Map(); let n = 0; for (const [w, c] of tf) { const d = df.get(w); if (d < 2 || d > N * 0.5) continue; const x = (1 + Math.log(c)) * Math.log(N / d); v.set(w, x); n += x * x; } return { v, n: Math.sqrt(n) || 1 }; });
  return (i, skip = new Set()) => vec.map((b, j) => { if (j === i || skip.has(j)) return [j, 0]; const a = vec[i]; const [sm, lg] = a.v.size < b.v.size ? [a.v, b.v] : [b.v, a.v]; let s = 0; for (const [w, x] of sm) { const y = lg.get(w); if (y) s += x * y; } return [j, s / (a.n * b.n)]; })
    .filter(x => x[1] > 0.02).sort((x, y) => y[1] - x[1]).slice(0, 3).map(x => list[x[0]]);
};
const relatedBlock = (items, hrefOf, heading, more = '') => items.length ? `<aside class="related" aria-labelledby="related-h"><h2 id="related-h">${heading}</h2><ul>${items.map(e => `<li><a href="${hrefOf(e)}">${esc(e.title)}</a>${e.summary ? `<p>${esc(clip(e.summary, 150))}</p>` : ''}</li>`).join('')}</ul>${more}</aside>` : '';
// An essay's own title is the page's one h1, so headings inside the body start at h2
const demoteH1 = html => html.replace(/<h1(\s[^>]*)?>/g, '<h2$1>').replace(/<\/h1>/g, '</h2>');
// Browser-tab and search-result title: drop the Institute's name when the essay title is already long
const docTitle = (t, suffix) => (t.length + suffix.length + 3 > 70 ? t : `${t} — ${suffix}`);

// Share buttons under each essay
const shareRow = e => {
  const u = encodeURIComponent(`${SITE}/essays/${e.slug}`), t = encodeURIComponent(e.title);
  const links = [
    ['X', `https://x.com/intent/post?text=${t}&url=${u}`],
    ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${u}`],
    ['LinkedIn', `https://www.linkedin.com/sharing/share-offsite/?url=${u}`],
    ['WhatsApp', `https://wa.me/?text=${t}%20${u}`],
    ['Telegram', `https://t.me/share/url?url=${u}&text=${t}`],
    ['Email', `mailto:?subject=${t}&body=${u}`],
  ];
  return `<div class="share" aria-label="Share this essay"><span class="share-h">Share</span>${links.map(([n, h]) => `<a href="${h}"${n === 'Email' ? '' : ' target="_blank" rel="noopener"'}>${n}</a>`).join('')}<button type="button" class="share-copy" data-url="${SITE}/essays/${e.slug}">Copy link</button></div>`;
};
const shareScript = `<script>document.querySelectorAll('.share-copy').forEach(b=>b.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(b.dataset.url);b.textContent='Link copied';}catch(_){prompt('Copy this link:',b.dataset.url);}setTimeout(()=>b.textContent='Copy link',2500);}));</script>`;

const page = ({ title, desc, url, body, type = 'website', head = '', image = '' }) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>${esc(title)}</title><meta name="description" content="${esc(clip(desc))}"><link rel="canonical" href="${SITE}${url}"><meta property="og:type" content="${type}"><meta property="og:site_name" content="Lost Tribes Institute"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(clip(desc, 200))}"><meta property="og:url" content="${SITE}${url}"><meta property="og:image" content="${image || `${SITE}/images/brand/lti-banner.jpg`}"><meta name="twitter:card" content="summary_large_image"><link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="apple-touch-icon" href="/images/brand/lti-mark-180.png"><link rel="alternate" type="application/rss+xml" title="Lost Tribes Institute essays" href="/essays.xml"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Young+Serif&family=Figtree:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet"><link rel="stylesheet" href="/assets/site.css"><style>
.es-topics{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:18px 0 0}
.es-topics-h{font-family:var(--mono);font-size:12.5px;letter-spacing:.06em;text-transform:uppercase;color:var(--ink-3);margin-right:4px}
.es-topics button{font:inherit;font-size:14.5px;color:var(--ink);background:none;border:1px solid var(--rule);border-radius:999px;padding:4px 12px;cursor:pointer}
.es-topics button b{font-family:var(--mono);font-weight:500;color:var(--accent);margin-left:4px}
.es-topics button[aria-pressed=true]{background:var(--accent);border-color:var(--accent);color:var(--surface,#fff)}
.es-topics button[aria-pressed=true] b{color:inherit}
.es-langs{display:flex;flex-wrap:wrap;gap:8px;margin:20px 0 0}
.es-langs a{border:1px solid var(--rule);border-radius:999px;padding:4px 12px;font-size:15px;text-decoration:none;color:var(--ink-2)}
.es-langs a:hover{border-color:var(--accent);color:var(--accent)}
.es-langs a[aria-current]{border-color:var(--ink);color:var(--ink);font-weight:600}
.es-langs span{color:var(--ink-3);font-size:13px;margin-left:2px}
.es-langs a[aria-current] span{color:var(--ink-2)}
.es-search{position:sticky;top:0;z-index:20;margin:24px 0 0;padding:8px 0;background:var(--bg);border-bottom:1px solid transparent}
.es-search.stuck{border-bottom-color:var(--rule);box-shadow:0 6px 10px -8px rgba(0,0,0,.35)}
.es-search input[type=search]{display:block;width:100%;box-sizing:border-box;font:16px var(--body);color:var(--ink);background:var(--surface);border:1px solid var(--rule);border-radius:4px;padding:10px 12px}
.es-item[hidden]{display:none}
.es-count{font-family:var(--mono);font-size:12.5px;color:var(--ink-3);margin:8px 0 0}
.es-list{list-style:none;margin:16px 0 0;padding:0;border-top:2px solid var(--ink)}
.es-item{display:grid;grid-template-columns:minmax(0,11rem) minmax(0,1fr);gap:4px 28px;padding:24px 0;border-bottom:1px solid var(--rule)}
.es-item time{font-family:var(--mono);font-size:12.5px;color:var(--accent);padding-top:6px}
.es-item h2{font-size:1.45rem;margin:0 0 6px}
.es-item h2 a{color:var(--ink);text-decoration:none}
.es-item h2 a:hover{color:var(--accent)}
.es-item p{margin:0;color:var(--ink-2);max-width:66ch}
.es-item .by{font-size:13.5px;color:var(--ink-3);margin-top:6px}
.es-item.latest h2{font-size:1.9rem}
@media (max-width:720px){.es-item{grid-template-columns:1fr}.es-item time{padding-top:0}}
.essay{max-width:44rem;margin:0 auto}
.essay.essay-wide{max-width:60rem}
.essay .dateline{font-family:var(--mono);font-size:12.5px;color:var(--ink-3);margin:0 0 28px}
.essay .body{font-size:1.08rem;line-height:1.75;overflow-wrap:anywhere}
.essay .body .footnotes{font-size:.95rem;border-top:1px solid var(--rule);margin-top:40px}
.essay .body h2{margin:36px 0 10px}.essay .body h3{margin:28px 0 8px}
.essay .body blockquote{margin:22px 0;padding:4px 0 4px 18px;border-left:3px solid var(--accent);color:var(--ink-2)}
.essay .body img{max-width:100%;max-height:75vh;width:auto;height:auto;border-radius:4px;display:block;margin:0 auto 6px}
.essay .body table{border-collapse:collapse;display:block;overflow-x:auto}
.essay .body td,.essay .body th{border:1px solid var(--rule);padding:8px 12px;overflow-wrap:normal;word-break:normal;vertical-align:top;text-align:left;font-size:.95rem;line-height:1.55}.essay .body td:first-child,.essay .body th:first-child{min-width:6.5em;font-weight:600}
.essay .body pre{overflow-x:auto}
.share{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:40px;padding-top:18px;border-top:1px solid var(--rule)}
.share-h{font-family:var(--mono);font-size:12.5px;letter-spacing:.06em;text-transform:uppercase;color:var(--ink-3);margin-right:4px}
.share a,.share button{font:inherit;font-size:14px;color:var(--accent);background:none;border:1px solid currentColor;border-radius:999px;padding:4px 12px;text-decoration:none;cursor:pointer}
.share a:hover,.share button:hover{background:var(--accent);color:var(--surface,#fff)}
.share + .pager{margin-top:24px}
.pager{display:flex;justify-content:space-between;gap:18px;flex-wrap:wrap;border-top:1px solid var(--rule);margin-top:48px;padding-top:18px;font-size:15px}
.empty{color:var(--ink-2);margin-top:28px}
.related{margin-top:44px;padding-top:18px;border-top:2px solid var(--ink)}
.related h2{font-size:1.3rem;margin:0 0 6px}
.related ul{list-style:none;margin:0;padding:0}
.related li{padding:12px 0;border-bottom:1px solid var(--rule)}
.related li a{font-weight:600;text-decoration:none;font-size:1.05rem}
.related li a:hover{text-decoration:underline}
.related li p{margin:4px 0 0;color:var(--ink-2);font-size:15px;max-width:66ch}
.related-more{font-size:14.5px;color:var(--ink-3);margin:14px 0 0}
.also-in{font-size:14.5px;color:var(--ink-3);margin:-18px 0 24px}
.also-in a{margin:0 2px}
</style>${head}</head><body>
<a class="skip" href="#main">Skip to content</a>${topbar}
<main id="main"><div class="wrap">${body}</div></main>
${footer}
${body.includes('share-copy') ? shareScript : ''}
</body></html>
`;

// Search box on the essays list: filters by title, summary, author and date; stays at the top while scrolling
const essaySearchScript = `<script>(function(){var bar=document.getElementById('es-search'),q=document.getElementById('es-q'),cnt=document.getElementById('es-count'),none=document.getElementById('es-none');if(!bar||!q)return;var items=[].slice.call(document.querySelectorAll('.es-item')),total=items.length;var norm=function(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replace(/[^a-z0-9\\u0400-\\u04ff ]/g,' ').replace(/\\s+/g,' ').trim();};var txt=items.map(function(li){return norm(li.textContent);});var run=function(){var w=norm(q.value).split(' ').filter(Boolean),n=0;items.forEach(function(li,i){var ok=w.every(function(x){return txt[i].indexOf(x)>-1;})&&(!window.esTopic||(' '+(li.dataset.topics||'')+' ').indexOf(' '+window.esTopic+' ')>-1);li.hidden=!ok;if(ok)n++;});cnt.textContent=(w.length||window.esTopic)?n+' of '+total+' essays':total+' essays';none.hidden=n>0;var top=cnt.getBoundingClientRect().top;if(w.length&&top<bar.offsetHeight)window.scrollBy(0,top-bar.offsetHeight-8);};window.esRun=run;var tm;q.addEventListener('input',function(){clearTimeout(tm);tm=setTimeout(run,120);});var p=new URLSearchParams(location.search).get('q');if(p){q.value=p;run();}var f=function(){bar.classList.toggle('stuck',bar.getBoundingClientRect().top<=0&&window.scrollY>0);};addEventListener('scroll',f,{passive:true});f();})();</script>`;

// 4. Essays list
// Topic shortcuts on the Essays list: each essay gets the topics its title, summary and opening name
const TOPICS = [
  ['americas', 'The Americas', /\b(americas?|american indians?|native americans?|cherokee|chickasaw|choctaw|catawba|din[eé]|navajo|lakota|black elk|maya|aztec|inca|hopi|mound builders?|melungeon|adair)\b/i],
  ['africa', 'Africa', /\b(africa|african|yoruba|igbo|maasai|lemba|beta israel|ethiopia|ethiopian|malagasy|madagascar|nigeria|kenya|tabot|sigd)\b/i],
  ['east-asia', 'China, Japan and Korea', /\b(china|chinese|kaifeng|qiang|japan|japanese|korea|korean|shinto|jingjiao|luminous religion|kubo)\b/i],
  ['central-asia', 'Central Asia and Persia', /\b(kyrgyz|manas|kydyr|khidr|al-khidr|central asia|silk road|persia|persian|iran|kazakh|uzbek|afghan|pashtun|bukhara)\b/i],
  ['south-asia', 'India and Southeast Asia', /\b(india|indian subcontinent|mikir|karbi|mizo|kuki|chin|karen|kachin|assam|naga|bnei menashe|bene ephraim|myanmar|burma|thailand|hindu|buddhist|knanaya|kerala)\b/i],
  ['pacific', 'The Pacific', /\b(pacific|polynesia|maori|hawaii|papua|gogodala|melanesia)\b/i],
];
const topicsOf = e => { const t = `${e.title} ${e.summary} ${plain(e.html).slice(0, 600)}`; return TOPICS.filter(([, , re]) => re.test(t)).map(([id]) => id); };
for (const e of essays) e.topics = topicsOf(e);
const topicShown = () => TOPICS.map(([id, label]) => [id, label, essays.filter(e => e.topics.includes(id)).length]).filter(x => x[2] >= 3);
const topicNav = () => { const shown = topicShown(); return shown.length ? `<nav class="es-topics" aria-label="Essays by region"><span class="es-topics-h">By region</span><button type="button" data-t="" aria-pressed="true">All</button>${shown.map(([id, label, n]) => `<button type="button" data-t="${id}" aria-pressed="false">${esc(label)} <b>${n}</b></button>`).join('')}</nav>` : ''; };
const topicScript = () => topicShown().length ? `<script>(function(){var bs=[].slice.call(document.querySelectorAll('.es-topics button'));var set=function(t,push){window.esTopic=t;bs.forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.t===t));});if(window.esRun)window.esRun();if(push){var u=new URL(location);if(t)u.searchParams.set('topic',t);else u.searchParams.delete('topic');history.replaceState(null,'',u);}};bs.forEach(function(b){b.addEventListener('click',function(){set(b.dataset.t,true);});});var t=new URLSearchParams(location.search).get('topic');if(t&&bs.some(function(b){return b.dataset.t===t;}))set(t,false);})();</script>` : '';
const list = essays.length
  ? `<ol class="es-list" reversed>${essays.map((e, i) => `<li class="es-item${i === 0 ? ' latest' : ''}"${e.topics.length ? ` data-topics="${e.topics.join(' ')}"` : ''}><time datetime="${iso(e.date)}">${fmt(e.date)}</time><div><h2><a href="/essays/${e.slug}">${esc(e.title)}</a></h2>${e.summary ? `<p>${esc(e.summary)}</p>` : ''}<div class="by">${esc(e.author)}</div></div></li>`).join('')}</ol>`
  : '<p class="empty">The first essay is on its way. Check back soon.</p>';
const essaysListHtml = page({
  title: 'Essays — Lost Tribes Institute',
  desc: 'Short essays from the Lost Tribes Institute on peoples who trace their descent to ancient Israel, newest first.',
  url: '/essays',
  body: `<p class="eyebrow">Essays</p><h1>Essays</h1><p class="lead">Short pieces from the Institute's ongoing research, newest first. New here? Start with <a href="/about">About &amp; Method</a>. <a href="/essays.xml">Follow by RSS</a>.</p>${essayLangBar('en', 'Essays in other languages')}${essays.length ? `${topicNav()}<div class="es-search" id="es-search"><input type="search" id="es-q" placeholder="Search essays by title, summary or author" aria-label="Search the essays"></div><p class="es-count" id="es-count" role="status">${essays.length} essays</p>` : ''}${list}${essays.length ? `<p class="empty" id="es-none" hidden>No essays match that search.</p>${essaySearchScript}${topicScript()}` : ''}`,
});
// The language drop-down on the English essays list points at each language's essays list, where there is one
fs.writeFileSync(path.join(OUT, 'essays.html'), essaysListHtml.replace(/<a class="lang" href="\/(ky|ru|es|as|zh|yue)\/"/g, (m, l) => essayCount(l) ? `<a class="lang" href="/${l}/essays.html"` : m));

// 5. One page per essay
fs.mkdirSync(path.join(OUT, 'essays'), { recursive: true });
const relatedEn = relatedIndex(essays);
// World map ↔ essays: each people on the map lists the essays whose title or summary names it,
// and each of those essays links back to that people's entry on the map (/map#e-<id>).
const MAP_TERMS = { native: ['Native Americans?', 'American Indians?'], chart: [], nweu: ['Northwest Europe'], bi: ['British Israel'], solomonic: ['Ethiopia', 'Ethiopian', 'Tabot'], bhi: ['Hebrew Israelites', 'Black Hebrews?'],
  mounds: ['Mound Builders', 'Hopewell'], persia: ['Persian Jews', 'Iranians?', 'Persia'], wafr: ['Ashanti', 'Ewe', 'Yoruba'], timbuktu: ['Timbuktu'], falashmura: ['Falash Mura'], assyr: ['Assyrian Christians'], kurds: ['Kurds', 'Kurdish', 'Yarsan'],
  bagrat: ['Bagratids?'], greeks: ['Danaans', 'Spartans'], cauc: ['Mountain Jews', 'Georgian Jews'], bukh: ['Bukharan'], karaim: ['Karaites?'], somali: ['Yibir'], han: ['Han Chinese'], japan: ['Japan', 'Japanese'], korea: ['Korea', 'Koreans?'],
  andes: ['Andean', 'Bnei Moshe', 'Inca'], brazil: ['Bnei Anusim'], maya: ['Maya'], nahua: ['Nahua', 'Aztecs?'], rasta: ['Rastafari'], kaifeng: ['Kaifeng'] };
const mapEntries = (() => { const p = path.join(ROOT, 'assets', 'entries.json'); return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : []; })();
const entryEssays = new Map(), essayEntries = new Map();
for (const m of mapEntries) {
  const terms = MAP_TERMS[m.id] || String(m.name).split(/[():,&/]| and /).map(x => x.trim().replace(/\s+(Jews|Christians)$/, '')).filter(x => x.length > 2 && !/^(the general claim|jews|christians|tradition)$/i.test(x));
  if (!terms.length) continue;
  const rx = new RegExp(`(^|[^\\p{L}])(${terms.map(t => (t.endsWith('?') ? t : t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('|')})(?![\\p{L}])`, 'iu');
  const hits = essays.filter(e => rx.test(`${e.title} ${e.summary}`)).sort((a, b) => Number(rx.test(b.title)) - Number(rx.test(a.title)) || b.date - a.date).slice(0, 5);
  if (!hits.length) continue;
  entryEssays.set(m.id, hits);
  for (const e of hits) { if (!essayEntries.has(e)) essayEntries.set(e, []); essayEntries.get(e).push(m); }
}
const onMap = e => { const ms = (essayEntries.get(e) || []).slice(0, 4); return ms.length ? `<p class="related-more on-map">On the world map: ${ms.map(m => `<a href="/map#e-${m.id}">${esc(m.name)}</a>`).join(' · ')}</p>` : ''; };
const moreEn = '<p class="related-more">More from the Institute: <a href="/essays">all essays</a> · <a href="/books">books</a> · <a href="/videos">videos</a> · <a href="/map">the world map</a> · <a href="/about">how we weigh the evidence</a></p>';
essays.forEach((e, i) => {
  const newer = essays[i - 1], older = essays[i + 1];
  const pager = `<nav class="pager" aria-label="More essays"><span>${older ? `← <a href="/essays/${older.slug}">${esc(older.title)}</a>` : ''}</span><span>${newer ? `<a href="/essays/${newer.slug}">${esc(newer.title)}</a> →` : '<a href="/essays">All essays</a>'}</span></nav>`;
  const html = demoteH1(e.html);
  const url = `${SITE}/essays/${e.slug}`;
  const image = firstImg(html) || `${SITE}/images/brand/lti-banner.jpg`;
  const skip = new Set([i - 1, i + 1].filter(j => j >= 0 && j < essays.length));
  const related = relatedBlock(relatedEn(i, skip), r => `/essays/${r.slug}`, 'Keep reading', onMap(e) + moreEn);
  fs.writeFileSync(path.join(OUT, 'essays', `${e.slug}.html`), page({
    title: docTitle(e.title, 'Lost Tribes Institute'),
    desc: e.summary || e.title,
    url: `/essays/${e.slug}`,
    type: 'article',
    image,
    head: `<meta property="article:published_time" content="${iso(e.date)}">${altLinks(e)}${articleLd({ e, url, lang: 'en', listUrl: `${SITE}/essays`, listName: 'Essays', homeUrl: `${SITE}/`, homeName: 'Lost Tribes Institute', image })}`,
    // layout: wide lets an essay (such as a reading list) bring its own full-width header
    body: e.layout === 'wide' ? `<article class="essay essay-wide"><div class="body">${e.html}</div>${shareRow(e)}${related}${pager}</article>` : `<article class="essay"><p class="eyebrow"><a href="/essays" style="text-decoration:none">Essays</a></p><h1>${esc(e.title)}</h1><p class="dateline"><time datetime="${iso(e.date)}">${fmt(e.date)}</time> · ${esc(e.author)}</p>${alsoIn(e)}<div class="body">${html}</div>${shareRow(e)}${related}${pager}</article>`,
  }));
});

// 5b. Works page: everything by Richard Hewitt (Risbek) in one list, from assets/works.json + library.json + essays
const worksPath = path.join(ROOT, 'assets', 'works.json');
if (fs.existsSync(worksPath)) {
  const works = JSON.parse(fs.readFileSync(worksPath, 'utf8'));
  const library = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'library.json'), 'utf8'));
  const byId = new Map(library.map(e => [e.id, e]));
  const norm = s => { try { return decodeURIComponent(s).replace(/^\//, ''); } catch { return s.replace(/^\//, ''); } };
  const mine = e => /Hewitt|Risbek/.test(e.author || '');
  const myEssays = essays.filter(mine);
  // essay pages that offer a given PDF, so a paper can link to its readable page
  const essayForFile = new Map();
  for (const e of myEssays) for (const m of e.html.matchAll(/href="(\/papers\/[^"]+)"/g)) essayForFile.set(norm(m[1]), e);
  const host = u => /losttribesinstitute\.com/.test(u) ? 'Read here' : /amazon\./.test(u) ? 'Amazon' : /academia\.edu/.test(u) ? 'Academia.edu' : /scribd\.com/.test(u) ? 'Scribd' : /youtu/.test(u) ? 'YouTube' : 'Link';
  const used = new Set();
  const shownEssays = new Set();
  const row = it => {
    const lib = it.lib ? byId.get(it.lib) : null;
    if (it.lib && !lib) { console.warn(`works.json: no library entry ${it.lib}`); return ''; }
    if (lib) used.add(lib.id);
    const title = it.title || lib.title;
    const year = it.year ?? lib?.year;
    const note = it.note ?? lib?.note ?? '';
    const links = [];
    const essay = lib?.file ? essayForFile.get(norm(lib.file)) : null;
    if (essay) { links.push({ label: 'Read here', url: `/essays/${essay.slug}` }); shownEssays.add(essay.slug); }
    if (lib?.file) links.push({ label: 'PDF', url: '/' + lib.file, dl: true });
    if (lib?.url) links.push({ label: host(lib.url), url: lib.url });
    for (const l of it.links || []) if (!links.some(x => x.url === l.url)) links.push(l);
    const main = links[0];
    const author = lib && lib.author && lib.author !== 'Richard Hewitt (Risbek)' ? `<span class="wk-by">${esc(lib.author)}</span>` : '';
    const cover = it.cover ? `<a class="wk-cover" href="${esc(main?.url || '#')}"${main && /^https?:/.test(main.url) ? ' rel="noopener"' : ''} tabindex="-1" aria-hidden="true"><img src="${esc(it.cover)}" alt="" width="64" loading="lazy" decoding="async"></a>`
      : it.thumb ? `<a class="wk-cover wk-thumb" href="${esc(main?.url || '#')}"${main && /^https?:/.test(main.url) ? ' rel="noopener"' : ''} tabindex="-1" aria-hidden="true"><img src="${esc(it.thumb)}" alt="" width="128" height="72" loading="lazy" decoding="async" onerror="this.remove()"></a>` : '';
    return `<li class="wk-item${it.cover ? ' has-cover' : it.thumb ? ' has-thumb' : ''}">${cover}<div class="wk-main"><h3><a href="${esc(main?.url || '#')}"${main && /^https?:/.test(main.url) ? ' rel="noopener"' : ''}>${esc(title)}</a></h3>${year ? `<span class="wk-year">${esc(year)}</span>` : ''}${note ? `<p>${esc(note)}</p>` : ''}${author}</div><div class="wk-links">${links.map(l => `<a href="${esc(l.url)}"${l.dl ? ' download' : /^https?:/.test(l.url) ? ' rel="noopener"' : ''}>${esc(l.label)}</a>`).join('')}</div></li>`;
  };
  const sections = works.sections.map(s => ({ ...s, html: s.items.map(row).join('') }));
  // essays section (all essays by him, newest first)
  const restEssays = myEssays.filter(e => !shownEssays.has(e.slug));
  const essaysHtml = restEssays.map(e => `<li class="wk-item"><div class="wk-main"><h3><a href="/essays/${e.slug}">${esc(e.title)}</a></h3><span class="wk-year">${fmt(e.date)}</span>${e.summary ? `<p>${esc(e.summary)}</p>` : ''}</div><div class="wk-links"><a href="/essays/${e.slug}">Read here</a></div></li>`).join('');
  sections.splice(sections.findIndex(s => s.id === 'papers') + 1, 0, { id: 'essays', title: 'Essays', intro: 'Written for this site, newest first. Papers that can be read here are listed above.', html: essaysHtml, items: restEssays });
  const missing = library.filter(e => mine(e) && !used.has(e.id));
  if (missing.length) console.warn('works.json does not list:', missing.map(e => e.id).join(', '));
  const count = sections.reduce((n, s) => n + s.items.length, 0);
  const toc = sections.map(s => `<a href="#${s.id}">${esc(s.title)} <b>${s.items.length}</b></a>`).join('');
  const body = `<p class="eyebrow">Works</p><h1>Works by Richard Hewitt (Risbek)</h1><p class="lead">Books, papers, essays, screenplays and videos in one place. Some can be read or downloaded here; the rest link to where they are published.</p>
<nav class="wk-toc" aria-label="Sections">${toc}</nav>
${sections.map(s => `<section class="wk-sec" id="${s.id}"><div class="section-head"><h2>${esc(s.title)}</h2></div>${s.intro ? `<p class="muted">${esc(s.intro)}</p>` : ''}<ul class="wk-list">${s.html}</ul></section>`).join('\n')}
<p class="muted" style="margin-top:40px">Also on ${works.elsewhere.map(l => `<a href="${esc(l.url)}" rel="noopener">${esc(l.label)}</a>`).join(', ')}.</p>`;
  const css = `<style>
.wk-toc{display:flex;flex-wrap:wrap;gap:8px;margin:22px 0 8px}
.wk-toc a{border:1px solid var(--rule);border-radius:999px;padding:5px 12px;font-size:14px;text-decoration:none;color:var(--ink)}
.wk-toc a b{font-family:var(--mono);font-weight:500;color:var(--accent);margin-left:4px}
.wk-sec{margin-top:44px;scroll-margin-top:80px}
.wk-list{list-style:none;margin:8px 0 0;padding:0}
.wk-item{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 24px;padding:14px 0;border-bottom:1px solid var(--rule)}
.wk-item.has-cover{grid-template-columns:64px minmax(0,1fr) auto}
.wk-cover{display:block;width:64px;align-self:start}
.wk-cover img{display:block;width:64px;height:auto;max-height:100px;object-fit:cover;object-position:top;border-radius:2px;box-shadow:0 1px 4px rgba(0,0,0,.18);background:var(--rule)}
.wk-item.has-thumb{grid-template-columns:128px minmax(0,1fr) auto}
.wk-thumb,.wk-thumb img{width:128px}
.wk-thumb img{height:72px;max-height:none;object-fit:cover;object-position:center;border-radius:4px}
.wk-item h3{display:inline;font-size:1.12rem;margin:0}
.wk-item h3 a{color:var(--ink);text-decoration:none}.wk-item h3 a:hover{color:var(--accent)}
.wk-year{font-family:var(--mono);font-size:12.5px;color:var(--ink-3);margin-left:10px}
.wk-item p{margin:4px 0 0;color:var(--ink-2);font-size:15px;max-width:66ch}
.wk-by{display:block;font-size:13.5px;color:var(--ink-3);margin-top:3px}
.wk-links{display:flex;flex-wrap:wrap;gap:6px;align-content:start;justify-content:flex-end}
.wk-links a{font-size:13px;border:1px solid currentColor;border-radius:999px;padding:2px 10px;white-space:nowrap}
@media (max-width:720px){.wk-item{grid-template-columns:1fr}.wk-item.has-thumb{grid-template-columns:96px minmax(0,1fr)}.wk-thumb,.wk-thumb img{width:96px}.wk-thumb img{height:54px}.wk-item.has-thumb .wk-links{grid-column:2}.wk-item.has-cover{grid-template-columns:52px minmax(0,1fr)}.wk-cover,.wk-cover img{width:52px}.wk-item.has-cover .wk-links{grid-column:2}.wk-links{justify-content:flex-start}}
</style>`;
  const html = page({ title: 'Works by Richard Hewitt (Risbek) — Lost Tribes Institute', desc: `All ${count} works by Richard Hewitt (Risbek), cofounder of the Lost Tribes Institute: books, papers, essays, screenplays and videos on Israel's scattered tribes, the Kyrgyz and the Epic of Manas.`, url: '/risbek', body, head: ld({ '@context': 'https://schema.org', '@type': 'ProfilePage', url: `${SITE}/risbek`, name: 'Works by Richard Hewitt (Risbek)', mainEntity: { ...RISBEK, description: 'Researcher of Scripture and cofounder of the Lost Tribes Institute. Lived in Kyrgyzstan from 1994 to 2013 and writes in English and Kyrgyz.', worksFor: ORG } }) })
    .replace('</head>', css + '</head>')
    .replace(' aria-current="page"', '');
  fs.writeFileSync(path.join(OUT, 'risbek.html'), html);
  redirects.push('/works  /risbek  301', '/works.html  /risbek  301');
  console.log(`Built works page with ${count} items`);
}

// 6. RSS feed and sitemap
const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>Lost Tribes Institute — Essays</title><link>${SITE}/essays</link><description>Essays from the Lost Tribes Institute</description>
${essays.slice(0, 50).map(e => `<item><title>${esc(e.title)}</title><link>${SITE}/essays/${e.slug}</link><guid>${SITE}/essays/${e.slug}</guid><pubDate>${e.date.toUTCString()}</pubDate><description>${esc(e.summary)}</description></item>`).join('\n')}
</channel></rss>
`;
fs.writeFileSync(path.join(OUT, 'essays.xml'), rss);

const smPath = path.join(OUT, 'sitemap.xml');
const extra = [`  <url><loc>${SITE}/risbek</loc></url>`, `  <url><loc>${SITE}/subscribe</loc></url>`, `  <url><loc>${SITE}/essays</loc>${essays[0] ? `<lastmod>${iso(essays[0].date)}</lastmod>` : ''}</url>`,
  ...essays.map(e => `  <url><loc>${SITE}/essays/${e.slug}</loc><lastmod>${iso(e.date)}</lastmod></url>`)].join('\n');
fs.writeFileSync(smPath, fs.readFileSync(smPath, 'utf8').replace('</urlset>', `${extra}\n</urlset>`));

// 6b. Translated essays: /<lang>/essays list (that language first, then the English essays) and one page per essay.
//     Each language takes its menu and footer from its own home page.
{
  const L = {
    ky: {
      locale: 'ky_KG', skip: 'Мазмунга өтүү', inst: 'Lost Tribes Institute (Жоголгон уруулар институту)',
      months: ['январы', 'февралы', 'марты', 'апрели', 'майы', 'июну', 'июлу', 'августу', 'сентябры', 'октябры', 'ноябры', 'декабры'],
      fmt: (d, M) => `${d.getUTCFullYear()}-жылдын ${d.getUTCDate()}-${M[d.getUTCMonth()]}`,
      essays: 'Макалалар', own: 'Кыргыз тилиндеги макалалар', en: 'Англис тилиндеги макалалар', enNote: ' · англисче',
      lead: 'Институттун изилдөөлөрүнөн кыска макалалар. Адегенде кыргыз тилиндеги макалалар, андан кийин англис тилиндегилер берилет.',
      desc: 'Lost Tribes Institute’тун кыргыз жана англис тилиндеги макалалары: Ысрайылдан тарагабыз деген элдер тууралуу изилдөөлөр.',
      share: 'Бөлүшүү', shareAria: 'Бул макаланы бөлүшүү', mail: 'Почта', copy: 'Шилтемени көчүрүү', copied: 'Шилтеме көчүрүлдү', copyPrompt: 'Бул шилтемени көчүрүңүз:',
      pagerAria: 'Башка макалалар', all: 'Бардык макалалар', english: 'English', more: 'Дагы окуңуз', home: 'Башкы бет',
    },
    ru: {
      locale: 'ru_RU', skip: 'Перейти к содержанию', inst: 'Lost Tribes Institute (Институт потерянных колен)',
      months: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
      fmt: (d, M) => `${d.getUTCDate()} ${M[d.getUTCMonth()]} ${d.getUTCFullYear()} г.`,
      essays: 'Статьи', own: 'Статьи на русском языке', en: 'Статьи на английском языке', enNote: ' · на английском',
      lead: 'Короткие статьи по исследованиям Института. Сначала статьи на русском языке, затем на английском.',
      desc: 'Статьи Lost Tribes Institute на русском и английском языках: исследования народов, которые говорят о своём происхождении от Израиля.',
      share: 'Поделиться', shareAria: 'Поделиться статьёй', mail: 'Почта', copy: 'Копировать ссылку', copied: 'Ссылка скопирована', copyPrompt: 'Скопируйте ссылку:',
      pagerAria: 'Другие статьи', all: 'Все статьи', english: 'English', more: 'Читайте также', home: 'Главная',
      nav: [['>Home</a>', '>Главная</a>'], ['>Map</a>', '>Карта</a>'], ['>Library</a>', '>Библиотека</a>'], ['>Essays</a>', '>Статьи</a>'], ['>Symposiums</a>', '>Симпозиумы</a>'], ['>Books</a>', '>Книги</a>'], ['>Videos</a>', '>Видео</a>'], ['>Contact</a>', '>Контакты</a>'],
        ['>World map</a>', '>Карта мира</a>'], ['>The promised return</a>', '>Обещанное возвращение</a>'], ['>Email updates</a>', '>Новости по почте</a>'], ['>Photo credits</a>', '>Авторы фотографий</a>'], ['>Books on Amazon</a>', '>Книги на Amazon</a>'],
        ['<h4>Explore</h4>', '<h4>Разделы</h4>'], ['<h4>Elsewhere</h4>', '<h4>В других местах</h4>'], ['<span>Est. 2024</span>', '<span>С 2024 года</span>'], ["<p>A network of scholars connecting indigenous nations and other peoples. By “lost tribe” we mean a people whose national identity was shaped from within by a seed of scattered Israel, carried in its names, customs, and memory (like the Kyrgyz hero Manas, son of Jakyb, being named in God's Script), whether or not most of its ancestors came from Israel. Lost Tribes Institute Corp. is a California nonprofit corporation founded June 24, 2024.</p>", "<p>Сеть исследователей, объединяющая коренные народы и других людей, которые говорят о своём происхождении от северных колен Израиля. Lost Tribes Institute Corp. — некоммерческая корпорация штата Калифорния, основанная 24 июня 2024 года.</p>"], ["<p>The Lost Tribes Institute does not necessarily endorse the statements or positions of those quoted or linked on this site.</p>", "<p>Lost Tribes Institute не обязательно разделяет высказывания и взгляды тех, кого цитирует или на кого ссылается этот сайт.</p>"]],
    },
    as: {
      locale: 'as_IN', skip: 'মূল লেখালৈ যাওক', inst: 'Lost Tribes Institute (হেৰুৱা ফৈদসমূহৰ প্ৰতিষ্ঠান)',
      months: ['জানুৱাৰী', 'ফেব্ৰুৱাৰী', 'মাৰ্চ', 'এপ্ৰিল', 'মে’', 'জুন', 'জুলাই', 'আগষ্ট', 'ছেপ্তেম্বৰ', 'অক্টোবৰ', 'নৱেম্বৰ', 'ডিচেম্বৰ'],
      fmt: (d, M) => { const n = x => String(x).replace(/\d/g, c => '০১২৩৪৫৬৭৮৯'[c]); return `${n(d.getUTCDate())} ${M[d.getUTCMonth()]}, ${n(d.getUTCFullYear())}`; },
      essays: 'প্ৰবন্ধ', own: 'অসমীয়া প্ৰবন্ধ', en: 'ইংৰাজী প্ৰবন্ধ', enNote: ' · ইংৰাজীত',
      lead: 'প্ৰতিষ্ঠানৰ গৱেষণাৰ পৰা চমু প্ৰবন্ধ। প্ৰথমে অসমীয়া প্ৰবন্ধ, তাৰ পিছত ইংৰাজী প্ৰবন্ধ।',
      desc: 'Lost Tribes Institute-ৰ অসমীয়া আৰু ইংৰাজী প্ৰবন্ধ: ইস্ৰায়েলৰ পৰা অহা বুলি কোৱা জাতিসমূহৰ বিষয়ে গৱেষণা।',
      share: 'শ্বেয়াৰ কৰক', shareAria: 'এই প্ৰবন্ধটো শ্বেয়াৰ কৰক', mail: 'ইমেইল', copy: 'লিংক কপি কৰক', copied: 'লিংক কপি কৰা হ’ল', copyPrompt: 'এই লিংকটো কপি কৰক:',
      pagerAria: 'আন প্ৰবন্ধ', all: 'সকলো প্ৰবন্ধ', english: 'English', more: 'আৰু পঢ়ক', home: 'মূল পৃষ্ঠা',
    },
    zh: {
      locale: 'zh_CN', htmlLang: 'zh-Hans', skip: '跳到正文', inst: 'Lost Tribes Institute（失落支派研究所）',
      months: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'],
      fmt: (d, M) => `${d.getUTCFullYear()}年${M[d.getUTCMonth()]}月${d.getUTCDate()}日`,
      essays: '文章', own: '中文文章', en: '英文文章', enNote: ' · 英文',
      lead: '本研究所研究成果的短文。先列中文文章，后列英文文章。',
      desc: 'Lost Tribes Institute 的中文和英文文章：关于自称源自以色列的民族的研究。',
      share: '分享', shareAria: '分享这篇文章', mail: '电子邮件', copy: '复制链接', copied: '链接已复制', copyPrompt: '复制这个链接：',
      pagerAria: '其他文章', all: '全部文章', english: 'English', more: '继续阅读', home: '首页',
    },
    yue: {
      locale: 'zh_HK', htmlLang: 'yue-Hant-HK', skip: '跳去正文', inst: 'Lost Tribes Institute（失落支派研究所）',
      months: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'],
      fmt: (d, M) => `${d.getUTCFullYear()}年${M[d.getUTCMonth()]}月${d.getUTCDate()}日`,
      essays: '文章', own: '廣東話文章', en: '英文文章', enNote: ' · 英文',
      lead: '研究所研究成果嘅短文。先列廣東話文章，之後係英文文章。',
      desc: 'Lost Tribes Institute 嘅廣東話同英文文章：關於話自己源自以色列嘅民族嘅研究。',
      share: '分享', shareAria: '分享呢篇文章', mail: '電郵', copy: '複製連結', copied: '已經複製連結', copyPrompt: '複製呢條連結：',
      pagerAria: '其他文章', all: '所有文章', english: 'English', more: '繼續閱讀', home: '主頁',
    },
    es: {
      locale: 'es_ES', skip: 'Ir al contenido', inst: 'Lost Tribes Institute (Instituto de las Tribus Perdidas)',
      months: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
      fmt: (d, M) => `${d.getUTCDate()} de ${M[d.getUTCMonth()]} de ${d.getUTCFullYear()}`,
      essays: 'Artículos', own: 'Artículos en español', en: 'Artículos en inglés', enNote: ' · en inglés',
      lead: 'Artículos breves sobre las investigaciones del Instituto. Primero los artículos en español y después los que están en inglés.',
      desc: 'Artículos del Lost Tribes Institute en español e inglés: investigaciones sobre los pueblos que dicen descender de Israel.',
      share: 'Compartir', shareAria: 'Compartir este artículo', mail: 'Correo', copy: 'Copiar enlace', copied: 'Enlace copiado', copyPrompt: 'Copie este enlace:',
      pagerAria: 'Otros artículos', all: 'Todos los artículos', english: 'English', more: 'Siga leyendo', home: 'Inicio',
      nav: [['>Home</a>', '>Inicio</a>'], ['>Map</a>', '>Mapa</a>'], ['>Library</a>', '>Biblioteca</a>'], ['>Essays</a>', '>Artículos</a>'], ['>Symposiums</a>', '>Simposios</a>'], ['>Books</a>', '>Libros</a>'], ['>Videos</a>', '>Videos</a>'], ['>Contact</a>', '>Contacto</a>'],
        ['>World map</a>', '>Mapa del mundo</a>'], ['>The promised return</a>', '>El regreso prometido</a>'], ['>Email updates</a>', '>Novedades por correo</a>'], ['>Photo credits</a>', '>Créditos de fotos</a>'], ['>Books on Amazon</a>', '>Libros en Amazon</a>'],
        ['<h4>Explore</h4>', '<h4>Secciones</h4>'], ['<h4>Elsewhere</h4>', '<h4>En otros sitios</h4>'], ['<span>Est. 2024</span>', '<span>Desde 2024</span>'], ["<p>A network of scholars connecting indigenous nations and other peoples. By “lost tribe” we mean a people whose national identity was shaped from within by a seed of scattered Israel, carried in its names, customs, and memory (like the Kyrgyz hero Manas, son of Jakyb, being named in God's Script), whether or not most of its ancestors came from Israel. Lost Tribes Institute Corp. is a California nonprofit corporation founded June 24, 2024.</p>", "<p>Una red de investigadores que conecta a pueblos indígenas y a otros que dicen descender de las tribus del norte de Israel. Lost Tribes Institute Corp. es una corporación sin fines de lucro de California fundada el 24 de junio de 2024.</p>"], ["<p>The Lost Tribes Institute does not necessarily endorse the statements or positions of those quoted or linked on this site.</p>", "<p>El Lost Tribes Institute no respalda necesariamente las declaraciones o posiciones de quienes se citan o enlazan en este sitio.</p>"]],
    },
  };
  const relAbs = (s, lang) => s.replace(/(href|src)="\.\.\/([^"]*)"/g, '$1="/$2"')
    .replace(/(href|src)="(?!https?:|mailto:|#|\/)([^"]+)"/g, `$1="/${lang}/$2"`);
  const item = (e, i, href, date, note) => `<li class="es-item${i === 0 ? ' latest' : ''}"><time datetime="${iso(e.date)}">${date}</time><div><h2><a href="${href}">${esc(e.title)}</a></h2>${e.summary ? `<p>${esc(e.summary)}</p>` : ''}<div class="by">${esc(e.author)}${note}</div></div></li>`;
  for (const [lang, t] of Object.entries(L)) {
    const list = transEssays.filter(e => e.lang === lang);
    // Every language takes its menu and footer from its own home page (<lang>/index.html)
    const home = path.join(ROOT, lang, 'index.html');
    let top, foot;
    if (fs.existsSync(home)) {
      const src = fs.readFileSync(home, 'utf8');
      top = relAbs(src.match(/<div class="topbar">[\s\S]*?<\/nav><\/div><\/div>/)[0], lang);
      foot = relAbs(src.match(/<footer class="foot">[\s\S]*?<\/footer>/)[0], lang);
      // Language links point to the essays list in each language
      // (only for languages that have an essays list; others keep their home page link)
      const withList = new RegExp(`<a class="lang" href="(\\/(?:(?:${Object.keys(L).join('|')})\\/)?)"`, 'g');
      top = top.replace(withList, '<a class="lang" href="$1essays.html"');
    } else if (t.nav && list.length) {
      // Fallback while a language has no home page yet: translate the English menu word by word
      top = topbar.replace(/<a class="lang"[^>]*>[^<]*<\/a>/g, '').replace(/ aria-current="page"/g, ''); foot = footer;
      for (const [a, b] of t.nav) { top = top.split(a).join(b); foot = foot.split(a).join(b); }
      top = top.replace('<a href="/essays.html">', `<a href="/${lang}/essays.html">`).replace('</nav></div></div>', `<a class="lang" href="/essays.html" lang="en" hreflang="en">${t.english}</a></nav></div></div>`);
      foot = foot.replace('<a href="/essays.html">', `<a href="/${lang}/essays.html">`);
    } else continue;
    top = top.replace(' aria-current="page"', '').replace(`<a href="/${lang}/essays.html">`, `<a href="/${lang}/essays.html" aria-current="page">`);
    const fmt = d => t.fmt(d, t.months);
    const lp = o => page(o)
      .replace('<html lang="en">', `<html lang="${t.htmlLang || lang}">`)
      .replace('<meta property="og:type"', `<meta property="og:locale" content="${t.locale}"><meta property="og:type"`)
      .replace('>Skip to content</a>', `>${t.skip}</a>`)
      .replace(topbar, top)
      .replace(footer, foot);
    const share = e => {
      const url = `${SITE}/${lang}/essays/${e.slug}`, u = encodeURIComponent(url), ti = encodeURIComponent(e.title);
      const links = [['WhatsApp', `https://wa.me/?text=${ti}%20${u}`], ['Telegram', `https://t.me/share/url?url=${u}&text=${ti}`], ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${u}`], ['X', `https://x.com/intent/post?text=${ti}&url=${u}`], [t.mail, `mailto:?subject=${ti}&body=${u}`]];
      return `<div class="share" aria-label="${t.shareAria}"><span class="share-h">${t.share}</span>${links.map(([n, h]) => `<a href="${h}"${n === t.mail ? '' : ' target="_blank" rel="noopener"'}>${n}</a>`).join('')}<button type="button" class="share-copy" data-url="${url}">${t.copy}</button></div>`;
    };
    const ownList = list.length ? `<h2 class="es-group">${t.own}</h2><ol class="es-list" reversed>${list.map((e, i) => item(e, i, `/${lang}/essays/${e.slug}.html`, fmt(e.date), '')).join('')}</ol>` : '';
    const enList = `<h2 class="es-group">${t.en}</h2><ol class="es-list" reversed>${essays.map(e => item(e, -1, `/essays/${e.slug}.html`, fmt(e.date), t.enNote)).join('')}</ol>`;
    fs.mkdirSync(path.join(OUT, lang, 'essays'), { recursive: true });
    fs.writeFileSync(path.join(OUT, lang, 'essays.html'), lp({
      title: `${t.essays} — ${t.inst}`, desc: t.desc, url: `/${lang}/essays`,
      body: `<p class="eyebrow">${t.essays}</p><h1>${t.essays}</h1><p class="lead">${t.lead}</p>${essayLangBar(lang, t.essays)}${ownList}${enList}`,
    }).replace('</style>', '.es-group{font-size:1.25rem;margin:40px 0 0}</style>'));
    const relatedT = relatedIndex(list);
    list.forEach((e, i) => {
      const newer = list[i - 1], older = list[i + 1];
      const pager = `<nav class="pager" aria-label="${t.pagerAria}"><span>${older ? `← <a href="/${lang}/essays/${older.slug}.html">${esc(older.title)}</a>` : ''}</span><span>${newer ? `<a href="/${lang}/essays/${newer.slug}.html">${esc(newer.title)}</a> →` : `<a href="/${lang}/essays.html">${t.all}</a>`}</span></nav>`;
      const NOTES = { ky: 'Эскертүүлөр', ru: 'Примечания', es: 'Notas', as: 'টোকা', zh: '注释', yue: '註釋' };
      const html = demoteH1(e.html).replace(/(<h2 id="footnote-label"[^>]*>)Notes(<\/h2>)/, `$1${NOTES[lang] || 'Notes'}$2`), url = `${SITE}/${lang}/essays/${e.slug}`, image = firstImg(html) || `${SITE}/images/brand/lti-banner.jpg`;
      const related = t.more && list.length > 2 ? relatedBlock(relatedT(i, new Set([i - 1, i + 1].filter(j => j >= 0 && j < list.length))), r => `/${lang}/essays/${r.slug}`, t.more) : '';
      fs.writeFileSync(path.join(OUT, lang, 'essays', `${e.slug}.html`), lp({
        title: docTitle(e.title, t.inst), desc: e.summary || e.title, url: `/${lang}/essays/${e.slug}`, type: 'article', image,
        head: `<meta property="article:published_time" content="${iso(e.date)}">${altLinks(e)}${articleLd({ e, url, lang: t.htmlLang || lang, listUrl: `${SITE}/${lang}/essays`, listName: t.essays, homeUrl: `${SITE}/${lang}/`, homeName: t.home || 'Lost Tribes Institute', image })}`,
        body: `<article class="essay"><p class="eyebrow"><a href="/${lang}/essays.html" style="text-decoration:none">${t.essays}</a></p><h1>${esc(e.title)}</h1><p class="dateline"><time datetime="${iso(e.date)}">${fmt(e.date)}</time> · ${esc(e.author)}</p>${alsoIn(e)}<div class="body">${html}</div>${share(e)}${related}${pager}</article>`,
      }).replace(/'Link copied'/g, `'${t.copied}'`).replace(/'Copy link'/g, `'${t.copy}'`).replace("'Copy this link:'", `'${t.copyPrompt}'`));
    });
    const sm = path.join(OUT, 'sitemap.xml');
    if (fs.existsSync(sm)) fs.writeFileSync(sm, fs.readFileSync(sm, 'utf8').replace('</urlset>', [`  <url><loc>${SITE}/${lang}/essays</loc></url>`, ...list.map(e => `  <url><loc>${SITE}/${lang}/essays/${e.slug}</loc><lastmod>${iso(e.date)}</lastmod></url>`)].join('\n') + '\n</urlset>'));
    console.log(`Built ${list.length} ${lang} essay(s) into dist/${lang}/`);
  }
}

// 6c. Site name for search results (WebSite) on the home page, and /llms.txt: a plain-text guide to the site for
//     AI answer engines, built from each page's own description so it stays in step with the site.
{
  const home = path.join(OUT, 'index.html');
  if (fs.existsSync(home)) {
    const h = fs.readFileSync(home, 'utf8');
    if (!h.includes('"WebSite"')) fs.writeFileSync(home, h.replace('</head>', ld({ '@context': 'https://schema.org', '@graph': [{ '@type': 'WebSite', '@id': `${SITE}/#website`, name: 'Lost Tribes Institute', alternateName: ['LTI', 'LostTribesInstitute.com'], url: `${SITE}/`, inLanguage: ['en', 'ky', 'ru', 'es', 'as', 'zh-Hans', 'yue'], publisher: { '@id': ORG['@id'] } }, ORG] }) + '</head>'));
  }
  const metaDesc = f => { const p = path.join(OUT, f); if (!fs.existsSync(p)) return ''; const m = fs.readFileSync(p, 'utf8').match(/<meta name="description" content="([^"]*)"/); return m ? m[1].replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&') : ''; };
  const pages = [['About & Method', '/about', 'about.html'], ['World map', '/map', 'map.html'], ['Library', '/library', 'library.html'], ['Essays', '/essays', 'essays.html'], ['Books', '/books', 'books.html'], ['Symposiums', '/symposiums', 'symposiums.html'], ['Videos', '/videos', 'videos.html'], ['Works by Richard Hewitt (Risbek)', '/risbek', 'risbek.html'], ['Contact and speaking invitations', '/contact', 'contact.html'], ['Email updates', '/subscribe', 'subscribe.html']];
  const langs = [['Kyrgyz (Кыргызча)', 'ky'], ['Russian (Русский)', 'ru'], ['Spanish (Español)', 'es'], ['Assamese (অসমীয়া)', 'as'], ['Mandarin (中文)', 'zh'], ['Cantonese (廣東話)', 'yue']].filter(([, l]) => fs.existsSync(path.join(OUT, l, 'index.html')));
  const txt = `# Lost Tribes Institute

> A network of scholars connecting indigenous nations and other peoples. By "lost tribe" the Institute means a people whose national identity was shaped from within by a seed of scattered Israel, carried in its names, customs and memory, whether or not most of its ancestors came from Israel. Lost Tribes Institute Corp. is a California nonprofit founded June 24, 2024.

The Institute holds symposiums with the peoples it studies, from Kyrgyzstan to Northeast India, Thailand and Japan, publishes the papers as books, and posts new essays most days. Its cofounder, Richard Hewitt (Risbek), lived in Kyrgyzstan from 1994 to 2013 and writes in English and Kyrgyz. When quoting the site, please cite the page and its author.

## Start here

${pages.map(([n, u, f]) => `- [${n}](${SITE}${u}): ${metaDesc(f)}`).join('\n')}

## Kyrgyz scripture

- [Олуя-пайгамбарлардын Бичик Жазмасы](${SITE}/%D0%B1%D0%B8%D1%87%D0%B8%D0%BA/): ${metaDesc('бичик/index.html')}

## Other languages

${langs.map(([n, l]) => `- [${n}](${SITE}/${l}/)`).join('\n')}

## Essays (newest first)

${essays.map(e => `- [${e.title}](${SITE}/essays/${e.slug}): ${clip(e.summary || e.title, 220)} (${iso(e.date)}, ${e.author})`).join('\n')}
`;
  fs.writeFileSync(path.join(OUT, 'llms.txt'), txt);
}

// 6d. Books page: book data for search and AI answers, taken from the page's own cards.
//     About page: its Key terms as a glossary (DefinedTermSet). Home page: the map's count of peoples kept in step.
//     Sitemap: hand-made pages get the date they last changed in git.
{
  const dec = s => s.replace(/<[^>]+>/g, '').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  const absU = u => (/^https?:/.test(u) ? u : SITE + (u.startsWith('/') ? '' : '/') + u);
  const PEOPLE = ['Margot Crossing', 'Howard Ha-Sung Chung', 'Mikkel S. Kragh', 'Arimasa Kubo', 'Susanne Ratcliffe'];
  const bp = path.join(OUT, 'books.html');
  if (fs.existsSync(bp)) {
    const h = fs.readFileSync(bp, 'utf8');
    const books = [...h.matchAll(/<article class="card book[^"]*">([\s\S]*?)<\/article>/g)].map(([, c]) => {
      const t = c.match(/<h3([^>]*)><a href="([^"]+)"[^>]*>([\s\S]*?)<\/a><\/h3>/); if (!t) return null;
      const img = c.match(/<img src="([^"]+)"/), kick = c.match(/<span class="kicker">([^<]+)<\/span>/), meta = c.match(/<span class="meta">([\s\S]*?)<\/span>/), desc = c.match(/<p>([\s\S]*?)<\/p>/), lang = t[1].match(/lang="([^"]+)"/);
      const who = kick && PEOPLE.find(n => dec(kick[1]) === n);
      return { '@type': 'Book', name: dec(t[3]), url: absU(t[2].replace(/&amp;/g, '&')), ...(img ? { image: absU(img[1]) } : {}), ...(meta ? { alternativeHeadline: dec(meta[1]) } : {}), ...(desc ? { description: clip(dec(desc[1]), 300) } : {}), ...(lang ? { inLanguage: lang[1] } : {}), ...(who ? { author: { '@type': 'Person', name: who } } : {}) };
    }).filter(Boolean);
    if (books.length) fs.writeFileSync(bp, h.replace('</head>', ld({ '@context': 'https://schema.org', '@type': 'ItemList', name: 'Books from the Lost Tribes Institute', url: `${SITE}/books`, numberOfItems: books.length, itemListElement: books.map((b, i) => ({ '@type': 'ListItem', position: i + 1, item: b })) }) + '</head>'));
  }
  const ap = path.join(OUT, 'about.html');
  if (fs.existsSync(ap)) {
    const h = fs.readFileSync(ap, 'utf8');
    const dl = h.match(/<dl class="terms">([\s\S]*?)<\/dl>/);
    const terms = dl ? [...dl[1].matchAll(/<dt id="([^"]+)">([\s\S]*?)<\/dt>\s*<dd>([\s\S]*?)<\/dd>/g)].map(([, id, n, d]) => ({ '@type': 'DefinedTerm', '@id': `${SITE}/about#${id}`, name: dec(n), description: dec(d), url: `${SITE}/about#${id}` })) : [];
    if (terms.length) fs.writeFileSync(ap, h.replace('</head>', ld({ '@context': 'https://schema.org', '@type': 'DefinedTermSet', name: 'Key terms of the Lost Tribes Institute', url: `${SITE}/about#terms`, publisher: { '@id': ORG['@id'] }, hasDefinedTerm: terms }) + '</head>'));
  }
  const vp = path.join(OUT, 'videos.html');
  if (fs.existsSync(vp)) {
    const h = fs.readFileSync(vp, 'utf8'), seen = new Set();
    const vids = [...h.matchAll(/<a class="vid" href="https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})[^"]*"[^>]*>[\s\S]*?<span>([\s\S]*?)<\/span><\/a>/g)]
      .filter(([, id]) => !seen.has(id) && seen.add(id))
      .map(([, id, name]) => ({ '@type': 'VideoObject', name: dec(name), url: `https://www.youtube.com/watch?v=${id}`, embedUrl: `https://www.youtube.com/embed/${id}`, thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, publisher: { '@id': ORG['@id'] } }));
    if (vids.length) fs.writeFileSync(vp, h.replace('</head>', ld({ '@context': 'https://schema.org', '@type': 'ItemList', name: 'Talks and films from the Lost Tribes Institute', url: `${SITE}/videos`, numberOfItems: vids.length, itemListElement: vids.map((v, i) => ({ '@type': 'ListItem', position: i + 1, item: v })) }) + '</head>'));
  }
  const ep = path.join(ROOT, 'assets', 'entries.json'), hp = path.join(OUT, 'index.html');
  if (fs.existsSync(ep) && fs.existsSync(hp)) { const n = JSON.parse(fs.readFileSync(ep, 'utf8')).length; fs.writeFileSync(hp, fs.readFileSync(hp, 'utf8').replace(/world map of \d+ claims/g, `world map of ${n} claims`).replace(/<b>\d+<\/b><span>ethnic claims mapped<\/span>/, `<b>${n}</b><span>ethnic claims mapped</span>`)); }
  { const ap2 = path.join(OUT, 'about.html'), ep2 = path.join(ROOT, 'assets', 'entries.json'); if (fs.existsSync(ap2) && fs.existsSync(ep2)) { const n = JSON.parse(fs.readFileSync(ep2, 'utf8')).length; fs.writeFileSync(ap2, fs.readFileSync(ap2, 'utf8').replace(/with \d+ claims mapped/g, `with ${n} claims mapped`)); } }
  let shallow = true;
  try { shallow = execFileSync('git', ['rev-parse', '--is-shallow-repository'], { cwd: ROOT }).toString().trim() !== 'false'; } catch { }
  const sm = path.join(OUT, 'sitemap.xml');
  if (!shallow && fs.existsSync(sm)) {
    const when = f => { try { return execFileSync('git', ['log', '-1', '--format=%cs', '--', f], { cwd: ROOT }).toString().trim(); } catch { return ''; } };
    fs.writeFileSync(sm, fs.readFileSync(sm, 'utf8').replace(/<url><loc>([^<]+)<\/loc>(?:<lastmod>[^<]*<\/lastmod>)?<\/url>/g, (all, loc) => {
      let rel; try { rel = decodeURIComponent(loc.replace(SITE, '')).replace(/^\//, ''); } catch { return all; }
      const file = rel === '' ? 'index.html' : rel.endsWith('/') ? rel + 'index.html' : rel + '.html';
      if (!fs.existsSync(path.join(ROOT, file))) return all;
      const d = when(file); return d ? `<url><loc>${loc}</loc><lastmod>${d}</lastmod></url>` : all;
    }));
  }
}

// 6e. World map: each people's entry lists its essays, and /map#e-<id> opens that entry
{
  const mp = path.join(OUT, 'map.html');
  if (fs.existsSync(mp) && entryEssays.size) {
    let h = fs.readFileSync(mp, 'utf8');
    const data = Object.fromEntries([...entryEssays].map(([id, list]) => [id, list.map(e => [`/essays/${e.slug}`, e.title])]));
    const fn = `const ESSAYS_BY=${JSON.stringify(data).replace(/</g, '\\u003c')};const escT=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));function essaysHTML(id){const m=ESSAYS_BY[id];if(!m)return '';return \`<div class="media"><h4>Essays on this site</h4><ul>\${m.map(x=>\`<li><span class="k a">Essay</span><span><a href="\${x[0]}">\${escT(x[1])}</a></span></li>\`).join('')}</ul></div>\`;}\n`;
    const call = '${mediaHTML(d.id)}</div>`;';
    if (h.includes(call) && h.includes('function mediaHTML(id){')) {
      h = h.replace('function mediaHTML(id){', fn + 'function mediaHTML(id){').replace(call, '${mediaHTML(d.id)}${essaysHTML(d.id)}</div>`;');
      const i = h.lastIndexOf('</script>\n</main>');
      if (i > -1) h = h.slice(0, i) + "if(/^#e-[\\w-]+$/.test(location.hash)&&document.getElementById(location.hash.slice(1)))setTimeout(()=>jump(location.hash.slice(3)),60);\n" + h.slice(i);
      fs.writeFileSync(mp, h);
      console.log(`Map: essays listed under ${entryEssays.size} peoples`);
    } else console.warn('map.html changed shape; essays not added to map entries');
  }
}

// 7. Email sign-up band above the footer on every page (one Netlify form, "subscribe", shared with /subscribe).
//    assets/subscribe.js also sends each sign-up to the Kit mailing list, tagged by topic.
const NO_BAND = new Set(['subscribe.html', 'subscribed.html', 'thanks.html', '404.html']);
const band = src => `<section class="sub-band" aria-labelledby="sub-band-h"><div class="in"><div><h2 id="sub-band-h">Get updates from the Institute</h2><p>Upcoming symposiums, project news and new essays, by email. <a href="/subscribe">Choose what you receive</a>.</p></div><form name="subscribe" method="POST" action="/subscribed" data-netlify="true" netlify-honeypot="bot-field"><input type="hidden" name="form-name" value="subscribe"><input type="hidden" name="source" value="${esc(src)}"><input type="hidden" name="name" value=""><input type="hidden" name="symposiums" value="yes"><input type="hidden" name="projects" value="yes"><input type="hidden" name="essays" value="yes"><p class="hp"><label>Leave this empty: <input name="bot-field" tabindex="-1" autocomplete="off"></label></p><label class="hp" for="sub-band-email">Email</label><input type="email" id="sub-band-email" name="email" autocomplete="email" placeholder="Your email address" required><button class="btn primary" type="submit">Sign up</button></form></div></section>\n`;
const addBand = d => {
  for (const name of fs.readdirSync(d)) {
    const f = path.join(d, name);
    if (fs.statSync(f).isDirectory()) { if (name !== 'admin') addBand(f); continue; }
    if (!name.endsWith('.html') || (d === OUT && NO_BAND.has(name))) continue;
    const html = fs.readFileSync(f, 'utf8');
    if (!html.includes('<footer class="foot">') || html.includes('class="sub-band"')) continue;
    // The email list is English-only for now, so the translated pages carry no sign-up band.
    if (/^(ky|ru|es|as|mjw|zh|yue)\//.test(path.relative(OUT, f).replace(/\\/g, '/'))) continue;
    const rel = '/' + path.relative(OUT, f).replace(/\\/g, '/').replace(/\.html$/, '').replace(/^index$/, '');
    fs.writeFileSync(f, html.replace('<footer class="foot">', band(rel) + '<footer class="foot">').replace('</body>', '<script src="/assets/subscribe.js" defer></script>\n</body>'));
  }
};
addBand(OUT);

// Compact mobile menu on every page that has the shared top bar, including generated essays.
const addNav = d => {
  for (const name of fs.readdirSync(d)) {
    const f = path.join(d, name);
    if (fs.statSync(f).isDirectory()) { if (name !== 'admin') addNav(f); continue; }
    if (!name.endsWith('.html')) continue;
    const html = fs.readFileSync(f, 'utf8');
    if (!html.includes('class="topbar"') || html.includes('/assets/nav.js')) continue;
    fs.writeFileSync(f, html.replace('</body>', '<script src="/assets/nav.js" defer></script>\n</body>'));
  }
};
addNav(OUT);

// Links inside the site point to the clean address each page is indexed under (/map, not /map.html).
// Only links whose page exists in dist/ are changed; files such as PDFs and the posting screen are left alone.
{
  let changed = 0;
  const fix = d => {
    for (const name of fs.readdirSync(d)) {
      const f = path.join(d, name);
      if (fs.statSync(f).isDirectory()) { if (name !== 'admin') fix(f); continue; }
      if (!name.endsWith('.html')) continue;
      const here = path.dirname(f);
      const html = fs.readFileSync(f, 'utf8');
      const out = html.replace(/href="((?!https?:|mailto:|\/\/|#)[^"#?]*?)\.html([?#][^"]*)?"/g, (all, p, rest = '') => {
        let target; try { target = decodeURIComponent(p); } catch { return all; }
        const file = target.startsWith('/') ? path.join(OUT, target + '.html') : path.join(here, target + '.html');
        if (!fs.existsSync(file) || /(^|\/)admin\//.test(target)) return all;
        changed++;
        const clean = /(^|\/)index$/.test(p) ? p.replace(/index$/, '') || './' : p;
        return `href="${clean}${rest}"`;
      });
      if (out !== html) fs.writeFileSync(f, out);
    }
  };
  fix(OUT);
  console.log(`Clean addresses: ${changed} links updated`);
}

if (redirects.length) fs.appendFileSync(path.join(OUT, '_redirects'), redirects.join('\n') + '\n');

console.log(`Built ${essays.length} essay(s) into dist/`);
