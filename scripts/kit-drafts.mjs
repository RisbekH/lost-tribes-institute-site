// After each production build, turn new English essays into DRAFT emails in Kit.
// Nothing is sent: a draft waits in Kit (Send → Broadcasts) until Richard opens it and clicks Send.
// Needs the KIT_API_SECRET environment variable in Netlify (Kit's V3 API Secret).
// Any problem is logged and skipped, so the website build never fails because of email.
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { marked } from 'marked';
import markedFootnote from 'marked-footnote';
marked.use(markedFootnote());

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SITE = 'https://losttribesinstitute.com';
const API = 'https://api.convertkit.com/v3';
// Only essays dated on or after this day become drafts, so the back catalog is not emailed.
const START = new Date('2026-12-24T00:00:00Z');
const DRY = process.argv.includes('--dry-run');
const SECRET = process.env.KIT_API_SECRET;

const log = (...a) => console.log('[kit-drafts]', ...a);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function slugOf(file) {
  return file.replace(/\.md$/, '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/['’‘`]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function newEssays() {
  const dir = path.join(ROOT, 'content', 'essays');
  const out = [];
  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith('.md')) continue;
    const raw = fs.readFileSync(path.join(dir, file), 'utf8');
    const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
    if (!m) continue;
    const data = yaml.load(m[1]) || {};
    if (data.draft || (data.lang && data.lang !== 'en') || !data.title || !data.date) continue;
    const date = new Date(data.date);
    if (isNaN(date) || date < START) continue;
    out.push({ title: String(data.title), date, summary: data.summary || '', author: data.author || 'Richard Hewitt (Risbek)', body: m[2], url: `${SITE}/essays/${slugOf(file)}` });
  }
  return out.sort((a, b) => a.date - b.date);
}

// The opening of the essay (about 300 words), with links and images made absolute, then a link to read on.
function emailHtml(e) {
  const html = marked.parse(e.body)
    .replace(/(href|src)="\/(?!\/)/g, `$1="${SITE}/`)
    .replace(/<sup[^>]*>[\s\S]*?<\/sup>/g, '');
  const blocks = html.match(/<(p|h2|h3|blockquote|ul|ol)[\s>][\s\S]*?<\/\1>/g) || [];
  let words = 0; const keep = [];
  for (const b of blocks) {
    if (/<img/i.test(b)) continue;
    keep.push(b);
    words += b.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
    if (words >= 300) break;
  }
  const day = e.date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
  return `<h1>${esc(e.title)}</h1>
<p><em>${esc(e.author)} · ${day}</em></p>
${keep.join('\n')}
<p><a href="${e.url}"><strong>Read the full essay on LostTribesInstitute.com</strong></a></p>
<p>You are receiving this because you signed up at <a href="${SITE}">LostTribesInstitute.com</a>.</p>`;
}

async function kit(pathPart, opts = {}) {
  const res = await fetch(`${API}${pathPart}`, { ...opts, headers: { 'Content-Type': 'application/json', Accept: 'application/json' } });
  const text = await res.text();
  if (!res.ok) throw new Error(`${opts.method || 'GET'} ${pathPart.split('?')[0]} → HTTP ${res.status}: ${text.slice(0, 200)}`);
  return JSON.parse(text || '{}');
}

async function existingSubjects() {
  const seen = new Set();
  for (let page = 1; page <= 10; page++) {
    const r = await kit(`/broadcasts?page=${page}&api_secret=${encodeURIComponent(SECRET)}`);
    const list = r.broadcasts || [];
    list.forEach(b => seen.add(String(b.subject || '').trim()));
    if (list.length < 50) break;
  }
  return seen;
}

async function main() {
  const essays = newEssays();
  if (DRY) {
    for (const e of essays) log(`would draft: "${e.title}" (${e.url})`);
    if (essays[0]) fs.writeFileSync(path.join(ROOT, 'dist', 'kit-draft-preview.html'), emailHtml(essays[essays.length - 1]));
    return;
  }
  if (!SECRET) { log('KIT_API_SECRET not set; skipping.'); return; }
  if (process.env.CONTEXT && process.env.CONTEXT !== 'production') { log(`not a production build (${process.env.CONTEXT}); skipping.`); return; }
  if (!essays.length) { log('no new essays.'); return; }
  const seen = await existingSubjects();
  for (const e of essays) {
    if (seen.has(e.title.trim())) continue;
    await kit('/broadcasts', { method: 'POST', body: JSON.stringify({ api_secret: SECRET, subject: e.title, description: `Essay: ${e.url}`, content: emailHtml(e), public: false }) });
    log(`draft created in Kit: "${e.title}"`);
  }
}

main().catch(err => log('skipped after an error:', err.message));
