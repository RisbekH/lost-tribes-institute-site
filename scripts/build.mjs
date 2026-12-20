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
// Kyrgyz essays (lang: ky) get their own pages under /ky/essays/ and stay out of the English list, RSS and works page
const kyEssays = essays.filter(e => e.lang === 'ky');
for (let i = essays.length - 1; i >= 0; i--) if (essays[i].lang === 'ky') essays.splice(i, 1);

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

// 6b. Kyrgyz essays: /ky/essays list (Kyrgyz first, then the English essays) and one page per Kyrgyz essay
{
  const kySrc = fs.readFileSync(path.join(ROOT, 'ky', 'index.html'), 'utf8');
  const kyAbs = s => s.replace(/(href|src)="\.\.\/([^"]*)"/g, '$1="/$2"')
    .replace(/(href|src)="(?!https?:|mailto:|#|\/)([^"]+)"/g, '$1="/ky/$2"');
  const kyTop = kyAbs(kySrc.match(/<div class="topbar">[\s\S]*?<\/nav><\/div><\/div>/)[0])
    .replace(' aria-current="page"', '')
    .replace('<a href="/ky/essays.html">', '<a href="/ky/essays.html" aria-current="page">');
  const kyFoot = kyAbs(kySrc.match(/<footer class="foot">[\s\S]*?<\/footer>/)[0]);
  const MONTHS = ['январы', 'февралы', 'марты', 'апрели', 'майы', 'июну', 'июлу', 'августу', 'сентябры', 'октябры', 'ноябры', 'декабры'];
  const kyFmt = d => `${d.getUTCFullYear()}-жылдын ${d.getUTCDate()}-${MONTHS[d.getUTCMonth()]}`;
  const kyPage = o => page(o)
    .replace('<html lang="en">', '<html lang="ky">')
    .replace('<meta property="og:type"', '<meta property="og:locale" content="ky_KG"><meta property="og:type"')
    .replace('>Skip to content</a>', '>Мазмунга өтүү</a>')
    .replace(topbar, kyTop)
    .replace(footer, kyFoot);
  const kyShare = e => {
    const url = `${SITE}/ky/essays/${e.slug}`, u = encodeURIComponent(url), t = encodeURIComponent(e.title);
    const links = [['WhatsApp', `https://wa.me/?text=${t}%20${u}`], ['Telegram', `https://t.me/share/url?url=${u}&text=${t}`], ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${u}`], ['X', `https://x.com/intent/post?text=${t}&url=${u}`], ['Почта', `mailto:?subject=${t}&body=${u}`]];
    return `<div class="share" aria-label="Бул макаланы бөлүшүү"><span class="share-h">Бөлүшүү</span>${links.map(([n, h]) => `<a href="${h}"${n === 'Почта' ? '' : ' target="_blank" rel="noopener"'}>${n}</a>`).join('')}<button type="button" class="share-copy" data-url="${url}">Шилтемени көчүрүү</button></div>`;
  };
  const item = (e, i, href, date, note) => `<li class="es-item${i === 0 ? ' latest' : ''}"><time datetime="${iso(e.date)}">${date}</time><div><h2><a href="${href}">${esc(e.title)}</a></h2>${e.summary ? `<p>${esc(e.summary)}</p>` : ''}<div class="by">${esc(e.author)}${note}</div></div></li>`;
  const kyList = kyEssays.length ? `<h2 class="es-group">Кыргыз тилиндеги макалалар</h2><ol class="es-list" reversed>${kyEssays.map((e, i) => item(e, i, `/ky/essays/${e.slug}.html`, kyFmt(e.date), '')).join('')}</ol>` : '';
  const enList = `<h2 class="es-group">Англис тилиндеги макалалар</h2><ol class="es-list" reversed>${essays.map((e, i) => item(e, -1, `/essays/${e.slug}.html`, kyFmt(e.date), ' · англисче')).join('')}</ol>`;
  fs.mkdirSync(path.join(OUT, 'ky', 'essays'), { recursive: true });
  fs.writeFileSync(path.join(OUT, 'ky', 'essays.html'), kyPage({
    title: 'Макалалар — Lost Tribes Institute (Жоголгон уруулар институту)',
    desc: 'Lost Tribes Institute’тун кыргыз жана англис тилиндеги макалалары: Ысрайылдан тарагабыз деген элдер тууралуу изилдөөлөр.',
    url: '/ky/essays',
    body: `<p class="eyebrow">Макалалар</p><h1>Макалалар</h1><p class="lead">Институттун изилдөөлөрүнөн кыска макалалар. Адегенде кыргыз тилиндеги макалалар, андан кийин англис тилиндегилер берилет.</p>${kyList}${enList}`,
  }).replace('</style>', '.es-group{font-size:1.25rem;margin:40px 0 0}</style>'));
  kyEssays.forEach((e, i) => {
    const newer = kyEssays[i - 1], older = kyEssays[i + 1];
    const pager = `<nav class="pager" aria-label="Башка макалалар"><span>${older ? `← <a href="/ky/essays/${older.slug}.html">${esc(older.title)}</a>` : ''}</span><span>${newer ? `<a href="/ky/essays/${newer.slug}.html">${esc(newer.title)}</a> →` : '<a href="/ky/essays.html">Бардык макалалар</a>'}</span></nav>`;
    fs.writeFileSync(path.join(OUT, 'ky', 'essays', `${e.slug}.html`), kyPage({
      title: `${e.title} — Lost Tribes Institute (Жоголгон уруулар институту)`,
      desc: e.summary || e.title,
      url: `/ky/essays/${e.slug}`,
      type: 'article',
      body: `<article class="essay"><p class="eyebrow"><a href="/ky/essays.html" style="text-decoration:none">Макалалар</a></p><h1>${esc(e.title)}</h1><p class="dateline"><time datetime="${iso(e.date)}">${kyFmt(e.date)}</time> · ${esc(e.author)}</p><div class="body">${e.html}</div>${kyShare(e)}${pager}</article>`,
    }).replace(/'Link copied'/g, "'Шилтеме көчүрүлдү'").replace(/'Copy link'/g, "'Шилтемени көчүрүү'").replace("'Copy this link:'", "'Бул шилтемени көчүрүңүз:'"));
  });
  const sm = path.join(OUT, 'sitemap.xml');
  if (fs.existsSync(sm)) fs.writeFileSync(sm, fs.readFileSync(sm, 'utf8').replace('</urlset>', [`  <url><loc>${SITE}/ky/essays</loc></url>`, ...kyEssays.map(e => `  <url><loc>${SITE}/ky/essays/${e.slug}</loc><lastmod>${iso(e.date)}</lastmod></url>`)].join('\n') + '\n</urlset>'));
  console.log(`Built ${kyEssays.length} Kyrgyz essay(s) into dist/ky/`);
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
    // The email list is English-only for now, so the Kyrgyz pages carry no sign-up band.
    if (path.relative(OUT, f).replace(/\\/g, '/').startsWith('ky/')) continue;
    const rel = '/' + path.relative(OUT, f).replace(/\\/g, '/').replace(/\.html$/, '').replace(/^index$/, '');
    fs.writeFileSync(f, html.replace('<footer class="foot">', band(rel) + '<footer class="foot">').replace('</body>', '<script src="/assets/subscribe.js" defer></script>\n</body>'));
  }
};
addBand(OUT);

if (redirects.length) fs.appendFileSync(path.join(OUT, '_redirects'), redirects.join('\n') + '\n');

console.log(`Built ${essays.length} essay(s) into dist/`);
