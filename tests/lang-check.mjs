/*!
 * lang-check.mjs — every lab tool must be fully English when the page is English.
 *
 *   node tests/lang-check.mjs
 *
 * Serves the repo on a local port, opens each page with ?lang=en, walks every
 * tab, and fails if any Arabic character is left in the visible text.
 * Needs puppeteer-core and a Chrome binary:
 *   PUPPETEER_PATH=/path/to/puppeteer-core CHROME=/usr/bin/google-chrome node tests/lang-check.mjs
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const puppeteer = require(process.env.PUPPETEER_PATH || 'puppeteer-core');
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const ROOT = path.resolve(new URL('..', import.meta.url).pathname);
const ARABIC = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
const PAGES = ['lab-variation.html', 'lab-grr.html', 'lab-coq.html', 'lab-cba.html', 'lab-track.html', 'lab-path.html'];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.svg': 'image/svg+xml', '.json': 'application/json' };

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const file = path.join(ROOT, url === '/' ? 'index.html' : url);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

let failures = 0, checks = 0;
function fail(where, text) {
  failures++;
  console.log('  FAIL ' + where + ' :: ' + text.replace(/\s+/g, ' ').slice(0, 160));
}

await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });

for (const p of PAGES) {
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewport({ width: 1440, height: 1200 });
  await page.goto(base + '/' + p + '?lang=en', { waitUntil: 'networkidle0', timeout: 60000 });
  await new Promise(r => setTimeout(r, 700));
  const lang = await page.evaluate(() => ({ lang: document.documentElement.lang, dir: document.documentElement.dir }));
  checks++;
  if (lang.lang !== 'en' || lang.dir !== 'ltr') fail(p, 'page language is ' + lang.lang + '/' + lang.dir + ' with ?lang=en');
  /* walk every tab inside the tool */
  const tabs = await page.$$eval('[data-mt-tab]', bs => bs.map(b => b.getAttribute('data-mt-tab')));
  for (const t of tabs) {
    await page.evaluate(k => { const b = document.querySelector('[data-mt-tab="' + k + '"]'); if (b) b.click(); }, t);
    await new Promise(r => setTimeout(r, 250));
    const texts = await page.evaluate(() => {
      const out = [];
      const tool = document.querySelector('.lab__tool') || document.body;
      out.push(tool.innerText);
      tool.querySelectorAll('[title],[aria-label],[placeholder]').forEach(el => {
        ['title', 'aria-label', 'placeholder'].forEach(a => { const v = el.getAttribute(a); if (v) out.push(v); });
      });
      return out.join('\n');
    });
    checks++;
    const hit = texts.split('\n').filter(l => ARABIC.test(l));
    if (hit.length) fail(p + ' [' + t + ']', hit[0]);
  }
  /* the charts: every Chart.js instance on the page */
  const chartText = await page.evaluate(() => {
    const out = [];
    Object.keys(window.Chart && Chart.instances ? Chart.instances : {}).forEach(k => {
      const c = Chart.instances[k];
      const o = c.options || {};
      out.push(JSON.stringify([o.plugins && o.plugins.title && o.plugins.title.text, o.plugins && o.plugins.legend && o.plugins.legend.labels && o.plugins.legend.labels.generateLabels ? '' : '', c.data.datasets.map(d => d.label), (o.scales && Object.keys(o.scales).map(s => o.scales[s].title && o.scales[s].title.text)) || []]));
    });
    return out.join('\n');
  });
  checks++;
  if (ARABIC.test(chartText)) fail(p + ' [charts]', chartText.split('\n').filter(l => ARABIC.test(l))[0] || 'arabic in chart config');
  /* the in-tool switch: it must drive the site state, flip the direction, and
     change the decimal separator */
  const sw = await page.evaluate(() => {
    const b = document.querySelector('.mt-lang[data-lang="ar"]');
    if (!b) return { ok: false };
    b.click();
    return { ok: true };
  });
  checks++;
  if (!sw.ok) fail(p, 'no in-tool AR/EN switch');
  await new Promise(r => setTimeout(r, 400));
  const ar = await page.evaluate(() => ({
    lang: document.documentElement.lang, dir: document.documentElement.dir,
    saved: (() => { try { return localStorage.getItem('ha_lang'); } catch (e) { return null; } })(),
    kpi: (document.querySelector('[data-var-kpis],[data-grr-kpis],[data-cq-kpis],[data-cb-kpis],[data-tk-kpis],[data-pa-kpis]') || {}).innerText || ''
  }));
  checks++;
  if (ar.lang !== 'ar' || ar.dir !== 'rtl' || ar.saved !== 'ar') fail(p, 'switch to AR did not reach the site state (' + ar.lang + '/' + ar.dir + '/' + ar.saved + ')');
  checks++;
  if (!/\u066B/.test(ar.kpi)) fail(p, 'Arabic decimal separator not used in AR mode: ' + ar.kpi.replace(/\s+/g, ' ').slice(0, 60));
  const back = await page.evaluate(() => {
    document.querySelector('.mt-lang[data-lang="en"]').click();
    return true;
  });
  await new Promise(r => setTimeout(r, 400));
  const en = await page.evaluate(() => ({
    dir: document.documentElement.dir, saved: (() => { try { return localStorage.getItem('ha_lang'); } catch (e) { return null; } })(),
    kpi: (document.querySelector('[data-var-kpis],[data-grr-kpis],[data-cq-kpis],[data-cb-kpis],[data-tk-kpis],[data-pa-kpis]') || {}).innerText || ''
  }));
  checks++;
  if (en.dir !== 'ltr' || en.saved !== 'en') fail(p, 'switch back to EN did not reach the site state');
  checks++;
  if (!/\d\.\d/.test(en.kpi) || /\u066B/.test(en.kpi)) fail(p, 'English decimal point missing in EN mode: ' + en.kpi.replace(/\s+/g, ' ').slice(0, 60));
  if (errs.length) { checks++; fail(p, 'page error: ' + errs[0]); }
  await page.close();
  console.log((failures ? ' ' : ' ') + p + ' — ' + tabs.length + ' tabs checked');
}

await browser.close();
server.close();
console.log('\n' + (failures ? 'FAILED ' + failures + ' of ' + checks + ' checks' : 'OK — ' + checks + ' checks, no Arabic text in English mode'));
process.exit(failures ? 1 : 0);
