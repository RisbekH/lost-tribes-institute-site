// Builds the site into dist/: copies the hand-made pages, then turns every
// essay in content/essays/*.md into its own page plus the Essays list
// (newest first). Netlify runs this on every change pushed to GitHub.
import fs from 'node:fs';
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
  essays.push({ slug, title: String(data.title), date, author: data.author || 'Richard Hewitt (Risbek)', summary: data.summary || '', layout: data.layout || '', lang: data.lang || 'en', html: marked.parse(body) });
}
essays.sort((a, b) => b.date - a.date || a.title.localeCompare(b.title));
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

const page = ({ title, desc, url, body, type = 'website' }) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${SITE}${url}"><meta property="og:type" content="${type}"><meta property="og:site_name" content="Lost Tribes Institute"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${SITE}${url}"><meta property="og:image" content="${SITE}/images/brand/lti-banner.jpg"><meta name="twitter:card" content="summary_large_image"><link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="apple-touch-icon" href="/images/brand/lti-mark-180.png"><link rel="alternate" type="application/rss+xml" title="Lost Tribes Institute essays" href="/essays.xml"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Young+Serif&family=Figtree:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet"><link rel="stylesheet" href="/assets/site.css"><style>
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
</style></head><body>
<a class="skip" href="#main">Skip to content</a>${topbar}
<main id="main"><div class="wrap">${body}</div></main>
${footer}
${body.includes('share-copy') ? shareScript : ''}
</body></html>
`;

// Search box on the essays list: filters by title, summary, author and date; stays at the top while scrolling
const essaySearchScript = `<script>(function(){var bar=document.getElementById('es-search'),q=document.getElementById('es-q'),cnt=document.getElementById('es-count'),none=document.getElementById('es-none');if(!bar||!q)return;var items=[].slice.call(document.querySelectorAll('.es-item')),total=items.length;var norm=function(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replace(/[^a-z0-9\\u0400-\\u04ff ]/g,' ').replace(/\\s+/g,' ').trim();};var txt=items.map(function(li){return norm(li.textContent);});var run=function(){var w=norm(q.value).split(' ').filter(Boolean),n=0;items.forEach(function(li,i){var ok=w.every(function(x){return txt[i].indexOf(x)>-1;});li.hidden=!ok;if(ok)n++;});cnt.textContent=w.length?n+' of '+total+' essays':total+' essays';none.hidden=n>0;var top=cnt.getBoundingClientRect().top;if(w.length&&top<bar.offsetHeight)window.scrollBy(0,top-bar.offsetHeight-8);};var tm;q.addEventListener('input',function(){clearTimeout(tm);tm=setTimeout(run,120);});var p=new URLSearchParams(location.search).get('q');if(p){q.value=p;run();}var f=function(){bar.classList.toggle('stuck',bar.getBoundingClientRect().top<=0&&window.scrollY>0);};addEventListener('scroll',f,{passive:true});f();})();</script>`;

// 4. Essays list
const list = essays.length
  ? `<ol class="es-list" reversed>${essays.map((e, i) => `<li class="es-item${i === 0 ? ' latest' : ''}"><time datetime="${iso(e.date)}">${fmt(e.date)}</time><div><h2><a href="/essays/${e.slug}.html">${esc(e.title)}</a></h2>${e.summary ? `<p>${esc(e.summary)}</p>` : ''}<div class="by">${esc(e.author)}</div></div></li>`).join('')}</ol>`
  : '<p class="empty">The first essay is on its way. Check back soon.</p>';
fs.writeFileSync(path.join(OUT, 'essays.html'), page({
  title: 'Essays — Lost Tribes Institute',
  desc: 'Short essays from the Lost Tribes Institute on peoples who trace their descent to ancient Israel, newest first.',
  url: '/essays',
  body: `<p class="eyebrow">Essays</p><h1>Essays</h1><p class="lead">Short pieces from the Institute's ongoing research, newest first. <a href="/essays.xml">Follow by RSS</a>.</p>${essays.length ? `<div class="es-search" id="es-search"><input type="search" id="es-q" placeholder="Search essays by title, summary or author" aria-label="Search the essays"></div><p class="es-count" id="es-count" role="status">${essays.length} essays</p>` : ''}${list}${essays.length ? `<p class="empty" id="es-none" hidden>No essays match that search.</p>${essaySearchScript}` : ''}`,
}));

// 5. One page per essay
fs.mkdirSync(path.join(OUT, 'essays'), { recursive: true });
essays.forEach((e, i) => {
  const newer = essays[i - 1], older = essays[i + 1];
  const pager = `<nav class="pager" aria-label="More essays"><span>${older ? `← <a href="/essays/${older.slug}.html">${esc(older.title)}</a>` : ''}</span><span>${newer ? `<a href="/essays/${newer.slug}.html">${esc(newer.title)}</a> →` : '<a href="/essays.html">All essays</a>'}</span></nav>`;
  fs.writeFileSync(path.join(OUT, 'essays', `${e.slug}.html`), page({
    title: `${e.title} — Lost Tribes Institute`,
    desc: e.summary || e.title,
    url: `/essays/${e.slug}`,
    type: 'article',
    // layout: wide lets an essay (such as a reading list) bring its own full-width header
    body: e.layout === 'wide' ? `<article class="essay essay-wide"><div class="body">${e.html}</div>${shareRow(e)}${pager}</article>` : `<article class="essay"><p class="eyebrow"><a href="/essays.html" style="text-decoration:none">Essays</a></p><h1>${esc(e.title)}</h1><p class="dateline"><time datetime="${iso(e.date)}">${fmt(e.date)}</time> · ${esc(e.author)}</p><div class="body">${e.html}</div>${shareRow(e)}${pager}</article>`,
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
    if (essay) { links.push({ label: 'Read here', url: `/essays/${essay.slug}.html` }); shownEssays.add(essay.slug); }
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
  const essaysHtml = restEssays.map(e => `<li class="wk-item"><div class="wk-main"><h3><a href="/essays/${e.slug}.html">${esc(e.title)}</a></h3><span class="wk-year">${fmt(e.date)}</span>${e.summary ? `<p>${esc(e.summary)}</p>` : ''}</div><div class="wk-links"><a href="/essays/${e.slug}.html">Read here</a></div></li>`).join('');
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
  const html = page({ title: 'Works by Richard Hewitt (Risbek) — Lost Tribes Institute', desc: `All ${count} works by Richard Hewitt (Risbek): books, papers, essays, screenplays and videos.`, url: '/risbek', body })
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
      pagerAria: 'Башка макалалар', all: 'Бардык макалалар', english: 'English',
    },
    ru: {
      locale: 'ru_RU', skip: 'Перейти к содержанию', inst: 'Lost Tribes Institute (Институт потерянных колен)',
      months: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
      fmt: (d, M) => `${d.getUTCDate()} ${M[d.getUTCMonth()]} ${d.getUTCFullYear()} г.`,
      essays: 'Статьи', own: 'Статьи на русском языке', en: 'Статьи на английском языке', enNote: ' · на английском',
      lead: 'Короткие статьи по исследованиям Института. Сначала статьи на русском языке, затем на английском.',
      desc: 'Статьи Lost Tribes Institute на русском и английском языках: исследования народов, которые говорят о своём происхождении от Израиля.',
      share: 'Поделиться', shareAria: 'Поделиться статьёй', mail: 'Почта', copy: 'Копировать ссылку', copied: 'Ссылка скопирована', copyPrompt: 'Скопируйте ссылку:',
      pagerAria: 'Другие статьи', all: 'Все статьи', english: 'English',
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
      pagerAria: 'আন প্ৰবন্ধ', all: 'সকলো প্ৰবন্ধ', english: 'English',
    },
    zh: {
      locale: 'zh_CN', htmlLang: 'zh-Hans', skip: '跳到正文', inst: 'Lost Tribes Institute（失落支派研究所）',
      months: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'],
      fmt: (d, M) => `${d.getUTCFullYear()}年${M[d.getUTCMonth()]}月${d.getUTCDate()}日`,
      essays: '文章', own: '中文文章', en: '英文文章', enNote: ' · 英文',
      lead: '本研究所研究成果的短文。先列中文文章，后列英文文章。',
      desc: 'Lost Tribes Institute 的中文和英文文章：关于自称源自以色列的民族的研究。',
      share: '分享', shareAria: '分享这篇文章', mail: '电子邮件', copy: '复制链接', copied: '链接已复制', copyPrompt: '复制这个链接：',
      pagerAria: '其他文章', all: '全部文章', english: 'English',
    },
    yue: {
      locale: 'zh_HK', htmlLang: 'yue-Hant-HK', skip: '跳去正文', inst: 'Lost Tribes Institute（失落支派研究所）',
      months: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'],
      fmt: (d, M) => `${d.getUTCFullYear()}年${M[d.getUTCMonth()]}月${d.getUTCDate()}日`,
      essays: '文章', own: '廣東話文章', en: '英文文章', enNote: ' · 英文',
      lead: '研究所研究成果嘅短文。先列廣東話文章，之後係英文文章。',
      desc: 'Lost Tribes Institute 嘅廣東話同英文文章：關於話自己源自以色列嘅民族嘅研究。',
      share: '分享', shareAria: '分享呢篇文章', mail: '電郵', copy: '複製連結', copied: '已經複製連結', copyPrompt: '複製呢條連結：',
      pagerAria: '其他文章', all: '所有文章', english: 'English',
    },
    es: {
      locale: 'es_ES', skip: 'Ir al contenido', inst: 'Lost Tribes Institute (Instituto de las Tribus Perdidas)',
      months: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
      fmt: (d, M) => `${d.getUTCDate()} de ${M[d.getUTCMonth()]} de ${d.getUTCFullYear()}`,
      essays: 'Artículos', own: 'Artículos en español', en: 'Artículos en inglés', enNote: ' · en inglés',
      lead: 'Artículos breves sobre las investigaciones del Instituto. Primero los artículos en español y después los que están en inglés.',
      desc: 'Artículos del Lost Tribes Institute en español e inglés: investigaciones sobre los pueblos que dicen descender de Israel.',
      share: 'Compartir', shareAria: 'Compartir este artículo', mail: 'Correo', copy: 'Copiar enlace', copied: 'Enlace copiado', copyPrompt: 'Copie este enlace:',
      pagerAria: 'Otros artículos', all: 'Todos los artículos', english: 'English',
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
      body: `<p class="eyebrow">${t.essays}</p><h1>${t.essays}</h1><p class="lead">${t.lead}</p>${ownList}${enList}`,
    }).replace('</style>', '.es-group{font-size:1.25rem;margin:40px 0 0}</style>'));
    list.forEach((e, i) => {
      const newer = list[i - 1], older = list[i + 1];
      const pager = `<nav class="pager" aria-label="${t.pagerAria}"><span>${older ? `← <a href="/${lang}/essays/${older.slug}.html">${esc(older.title)}</a>` : ''}</span><span>${newer ? `<a href="/${lang}/essays/${newer.slug}.html">${esc(newer.title)}</a> →` : `<a href="/${lang}/essays.html">${t.all}</a>`}</span></nav>`;
      fs.writeFileSync(path.join(OUT, lang, 'essays', `${e.slug}.html`), lp({
        title: `${e.title} — ${t.inst}`, desc: e.summary || e.title, url: `/${lang}/essays/${e.slug}`, type: 'article',
        body: `<article class="essay"><p class="eyebrow"><a href="/${lang}/essays.html" style="text-decoration:none">${t.essays}</a></p><h1>${esc(e.title)}</h1><p class="dateline"><time datetime="${iso(e.date)}">${fmt(e.date)}</time> · ${esc(e.author)}</p><div class="body">${e.html}</div>${share(e)}${pager}</article>`,
      }).replace(/'Link copied'/g, `'${t.copied}'`).replace(/'Copy link'/g, `'${t.copy}'`).replace("'Copy this link:'", `'${t.copyPrompt}'`));
    });
    const sm = path.join(OUT, 'sitemap.xml');
    if (fs.existsSync(sm)) fs.writeFileSync(sm, fs.readFileSync(sm, 'utf8').replace('</urlset>', [`  <url><loc>${SITE}/${lang}/essays</loc></url>`, ...list.map(e => `  <url><loc>${SITE}/${lang}/essays/${e.slug}</loc><lastmod>${iso(e.date)}</lastmod></url>`)].join('\n') + '\n</urlset>'));
    console.log(`Built ${list.length} ${lang} essay(s) into dist/${lang}/`);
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

if (redirects.length) fs.appendFileSync(path.join(OUT, '_redirects'), redirects.join('\n') + '\n');

console.log(`Built ${essays.length} essay(s) into dist/`);
