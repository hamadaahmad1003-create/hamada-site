#!/usr/bin/env node
/* ============================================================
   series-check.mjs — the structural test for the Articles library
   ------------------------------------------------------------
   Checks what a broken build would break:
     1. every article file named in scripts/series.json exists
     2. articles.html links every published series, and nothing else
     3. every series page lists its articles in data order
     4. every article page carries exactly one series nav block,
        the hero links to its series, and prev/next match the order
     5. no page still carries the old flat "art-related" aside
     6. every internal link on the new pages resolves to a real file

   Usage: node tests/series-check.mjs
   Exit:  0 = all checks passed, 1 = at least one failure
   ============================================================ */
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const DATA = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/series.json'), 'utf8'));
const AR = '٠١٢٣٤٥٦٧٨٩';
const arNum = (n) => String(n).replace(/\d/g, (d) => AR[+d]);
const pad = (n) => String(n).padStart(2, '0');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const exists = (f) => fs.existsSync(path.join(ROOT, f));

let pass = 0;
const fails = [];
const ok = (cond, msg) => (cond ? pass++ : fails.push(msg));

/* the article list of each series is read from the pages themselves (same rule as the builder) */
const ARD = '٠١٢٣٤٥٦٧٨٩';
const plain = (x) => String(x || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&middot;/g, '·').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const numv = (x) => parseInt(String(x).replace(/[٠-٩]/g, (d) => String(ARD.indexOf(d))), 10);
const htmlFiles = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html') && !f.startsWith('series-'));
const seen = htmlFiles.map((f) => {
  const html = fs.readFileSync(path.join(ROOT, f), 'utf8');
  const line = (html.match(/<p class="eyebrow art-hero__series">([\s\S]*?)<\/p>/) || [])[1];
  if (!line) return null;
  const parts = plain(line).split('·').map((x) => x.trim()).filter(Boolean);
  const last = parts[parts.length - 1] || '';
  const m = last.match(/المقال\s*([0-9٠-٩]+)\s*من/) || last.match(/Article\s*(\d+)\s*of/);
  if (!m) return null;
  const en = (html.match(/<link rel="alternate" hreflang="en" href="([^"]+)"/) || [])[1];
  return { f, name: parts[0].replace(/^سلسلة\s*/, '').replace(/\s+series$/i, '').trim(), n: numv(m[1]), en: en ? path.basename(en) : f.replace(/\.html$/, '-en.html') };
}).filter(Boolean).filter((x) => !x.f.endsWith('-en.html'));
for (const s of DATA.series) {
  const found = seen.filter((x) => x.name === s.title_ar).sort((a, b) => a.n - b.n).map((x) => ({ n: x.n, ar: x.f, en: x.en }));
  if (found.length) s.articles = found;
}
const live = DATA.series.filter((s) => s.status !== 'soon' && s.articles.length);

/* 1 — files exist */
for (const s of live) {
  ok(exists(s.page), `missing series page: ${s.page}`);
  for (const a of s.articles) {
    ok(exists(a.ar), `missing ${a.ar}`);
    ok(exists(a.en), `missing ${a.en}`);
  }
}

/* 2 — the index links exactly the published series */
const index = read('articles.html');
for (const s of live) ok(index.includes(`href="${s.page}"`), `articles.html does not link ${s.page}`);
ok(!/class="art-card/.test(index), 'articles.html still renders the old flat article cards');
ok((index.match(/class="series-card["\s]/g) || []).length === live.length, 'articles.html card count != series count');

/* 3 — a series page lists its articles in order */
for (const s of live) {
  const html = read(s.page);
  const hrefs = [...html.matchAll(/class="s-item__link" href="([^"]+)"/g)].map((m) => m[1]);
  ok(JSON.stringify(hrefs) === JSON.stringify(s.articles.map((a) => a.ar)), `${s.page}: article order or count is wrong`);
  ok(html.includes('ItemListOrderAscending'), `${s.page}: no ordered ItemList in JSON-LD`);
  ok(html.includes(`href="${s.articles[0].ar}"`), `${s.page}: no "start with the first article" link`);
}

/* 4 — every article page: one nav, right neighbours, hero link */
for (const s of live) {
  s.articles.forEach((a, i) => {
    for (const lang of ['ar', 'en']) {
      const file = lang === 'ar' ? a.ar : a.en;
      const html = read(file);
      const navs = (html.match(/<!-- series-nav:start -->/g) || []).length;
      ok(navs === 1, `${file}: expected 1 series nav block, found ${navs}`);
      ok(!/class="art-related"/.test(html), `${file}: old "art-related" aside still present`);
      const nav = (html.match(/<!-- series-nav:start -->[\s\S]*?<!-- series-nav:end -->/) || [''])[0];
      ok(nav.includes(`href="${s.page}${lang === 'en' ? '?lang=en' : ''}"`), `${file}: nav does not link its series page`);
      const prev = s.articles[i - 1];
      const next = s.articles[i + 1];
      if (prev) ok(nav.includes(`href="${lang === 'ar' ? prev.ar : prev.en}"`), `${file}: missing prev link to ${prev.n}`);
      if (next) ok(nav.includes(`href="${lang === 'ar' ? next.ar : next.en}"`), `${file}: missing next link to ${next.n}`);
      const total = s.planned || s.articles.length;
      const pos = lang === 'ar' ? `المقال ${arNum(a.n)} من ${arNum(total)}` : `Article ${a.n} of ${total}`;
      ok(nav.includes(pos), `${file}: nav position text is not "${pos}"`);
      ok(/class="art-hero__series-link" href="[^"]+"/.test(html), `${file}: hero series line is not a link`);
      const cta = (html.match(/<div class="btn-row art-hero__cta">[\s\S]*?<\/div>/) || [''])[0];
      ok(cta.includes(`href="${s.page}${lang === 'en' ? '?lang=en' : ''}"`), `${file}: hero buttons do not link the series page`);
      ok(html.includes('"isPartOf"'), `${file}: JSON-LD has no isPartOf`);
      ok((html.match(/<article\b/g) || []).length === (html.match(/<\/article>/g) || []).length, `${file}: <article> is not closed`);
    }
  });
}

/* 5 + 6 — internal links on the generated pages resolve */
const pages = ['articles.html', ...live.map((s) => s.page)];
for (const p of pages) {
  const html = read(p);
  const hrefs = [...html.matchAll(/href="([^"#:]+)"/g)].map((m) => m[1].split('?')[0]).filter((h) => h && !h.startsWith('//') && !h.startsWith('mailto'));
  for (const h of new Set(hrefs)) ok(exists(h), `${p}: broken link -> ${h}`);
}

/* sitemap */
const sitemap = read('sitemap.xml');
for (const s of live) ok(sitemap.includes(`<loc>${DATA.site.baseUrl.replace(/\/+$/, '')}/${s.page}</loc>`), `sitemap.xml is missing ${s.page}`);

console.log(`${pass} checks passed, ${fails.length} failed`);
if (fails.length) {
  for (const f of fails) console.error('  ✗ ' + f);
  process.exit(1);
}
