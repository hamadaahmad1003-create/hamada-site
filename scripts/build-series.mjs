#!/usr/bin/env node
/* ============================================================
   build-series.mjs — builds the Articles library from data
   ------------------------------------------------------------
   Source of truth : scripts/series.json
   Outputs         : articles.html            (series index)
                     series-<slug>.html       (one page per series)
                     article-NN[-en].html     (series link + prev/next nav)
                     sitemap.xml              (series pages)

   The generated pages are plain static HTML (no runtime dependency),
   so search engines and no-JS visitors get the full list.

   Usage:
     node scripts/build-series.mjs            write the files
     node scripts/build-series.mjs --check    exit 1 if any file is out of date
   ============================================================ */
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const CHECK = process.argv.includes('--check');
const DATA = JSON.parse(fs.readFileSync(path.join(HERE, 'series.json'), 'utf8'));
const SITE = DATA.site.baseUrl.replace(/\/+$/, '');
const UPDATED = DATA.site.updated || '2026-12-24';
const abs = (p) => `${SITE}/${p}`;
const partial = (n) => fs.readFileSync(path.join(HERE, 'partials', n), 'utf8').trim();

const AR = '٠١٢٣٤٥٦٧٨٩';
const arNum = (n) => String(n).replace(/\d/g, (d) => AR[+d]);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const attr = (s) => esc(s).replace(/"/g, '&quot;');
/** bilingual inline text (site pattern: data-ar / data-en, Arabic is the static fallback) */
const t = (ar, en) => `<span class="t" data-ar="${attr(ar)}" data-en="${attr(en)}">${esc(ar)}</span>`;
/** two-digit technical number, always latin digits + ltr isolation */
const pad = (n) => String(n).padStart(2, '0');

const MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function monthYear(iso) {
  const [y, m] = iso.split('-').map(Number);
  return { ar: `${MONTHS_AR[m - 1]} ${arNum(y)}`, en: `${MONTHS_EN[m - 1]} ${y}` };
}

const STATUS = {
  published: { ar: 'منشورة', en: 'Published', badge: 'badge--live' },
  ongoing: { ar: 'جارية', en: 'Ongoing', badge: 'badge--free' },
  soon: { ar: 'قريبًا', en: 'Coming soon', badge: 'badge--soon' },
};


const LANG_HREF = `<script>/* keep article + series links in the reader's language */
(function(){function swap(l){var as=document.querySelectorAll('[data-href-ar][data-href-en]');for(var i=0;i<as.length;i++){var h=as[i].getAttribute(l==='en'?'data-href-en':'data-href-ar');if(h)as[i].setAttribute('href',h);}}
document.addEventListener('langchange',function(e){swap(e.detail&&e.detail.lang);});
try{var q=new URLSearchParams(location.search).get('lang'),l=q||localStorage.getItem('ha_lang');if(l==='en')swap('en');}catch(e){}
})();</script>`;


/* ---------- discovery: read each article page's own series line ---------- */
const plain = (x) => String(x || '')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ')
  .replace(/&middot;/g, '·')
  .replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ')
  .trim();
const decode = (x) => String(x || '')
  .replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const num = (x) => parseInt(String(x).replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))), 10);

function pageInfo(file) {
  const html = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const line = (html.match(/<p class="eyebrow art-hero__series">([\s\S]*?)<\/p>/) || [])[1];
  if (!line) return null;
  const parts = plain(line).split('·').map((x) => x.trim()).filter(Boolean);
  const last = parts[parts.length - 1] || '';
  const m = last.match(/المقال\s*([0-9٠-٩]+)\s*من\s*([0-9٠-٩]+)/) || last.match(/Article\s*(\d+)\s*of\s*(\d+)/);
  if (!m) return null;
  const metaTxt = plain((html.match(/<div class="art-hero__meta">([\s\S]*?)<\/div>/) || [])[1]);
  const ma = metaTxt.match(/قراءة\s*([0-9٠-٩]+)/);
  const me = metaTxt.match(/(\d+)\s*min/);
  return {
    name: parts[0].replace(/^سلسلة\s*/, '').replace(/\s+series$/i, '').trim(),
    extra: parts.slice(1, -1).join(' · '),
    n: num(m[1]),
    total: num(m[2]),
    title: plain((html.match(/<h1 class="h-display art-hero__title">([\s\S]*?)<\/h1>/) || [])[1]),
    desc: (html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '',
    mins: ma ? num(ma[1]) : null,
    minsEn: me ? +me[1] : null,
    published: (html.match(/article:published_time" content="([^"]+)"/) || [])[1] || UPDATED,
    en: (html.match(/<link rel="alternate" hreflang="en" href="([^"]+)"/) || [])[1],
  };
}

const ARTICLE_FILES = () => fs.readdirSync(ROOT).filter((f) => f.endsWith('.html') && !f.startsWith('series-'));

/** every page that says it belongs to this series, in the order the pages give */
function discover(s) {
  const out = [];
  for (const f of ARTICLE_FILES()) {
    const info = pageInfo(f);
    if (!info || info.name !== s.title_ar) continue;
    const enFile = info.en ? path.basename(info.en) : f.replace(/\.html$/, '-en.html');
    const en = fs.existsSync(path.join(ROOT, enFile)) ? pageInfo(enFile) : null;
    out.push({
      n: info.n, ar: f, en: enFile,
      title_ar: info.title, title_en: en ? en.title : info.title,
      desc_ar: decode(info.desc), desc_en: en ? decode(en.desc) : '',
      mins_ar: info.mins, mins_en: en && en.minsEn ? en.minsEn : info.mins,
      status: 'published', published: info.published,
    });
  }
  return out.sort((a, b) => a.n - b.n);
}

for (const s of DATA.series) {
  const found = discover(s);
  if (found.length) s.articles = found;
  if (s.articles.length > (s.planned || 0)) s.planned = s.articles.length;
  const first = s.articles.length ? pageInfo(s.articles[0].ar) : null;
  if (first && first.extra && !s.extra_ar) { s.extra_ar = first.extra; s.extra_en = first.extra; }
}
const published = DATA.series.filter((s) => s.status !== 'soon' && s.articles.length);

function head({ titleAr, titleEn, descAr, descEn, canonical, jsonld = [] }) {
  const T = attr(titleAr), TE = attr(titleEn), D = attr(descAr), DE = attr(descEn), C = attr(canonical);
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title data-ar="${T}" data-en="${TE}">${esc(titleAr)}</title>
<meta name="description" content="${D}" data-ar="${D}" data-en="${DE}">
<meta name="theme-color" content="#06111F">
<meta property="og:title" content="${T}" data-ar="${T}" data-en="${TE}">
<meta property="og:description" content="${D}" data-ar="${D}" data-en="${DE}">
<meta property="og:type" content="website">
<link rel="icon" href="assets/img/favicon-32.png" sizes="32x32" type="image/png">
<link rel="icon" href="assets/img/favicon.png" sizes="64x64" type="image/png">
<link rel="apple-touch-icon" href="assets/img/apple-touch-icon.png">
<meta property="og:image" content="${abs('assets/img/og-image.png')}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${abs('assets/img/og-image.png')}">
<link rel="preload" as="font" type="font/woff2" crossorigin href="assets/fonts/Tajawal-800-arabic.woff2">
<link rel="preload" as="font" type="font/woff2" crossorigin href="assets/fonts/Tajawal-400-arabic.woff2">
<link rel="preload" as="font" type="font/woff2" crossorigin href="assets/fonts/Tajawal-700-arabic.woff2">
<link rel="stylesheet" href="assets/css/fonts.css">
<link rel="stylesheet" href="assets/css/site.css">
<link rel="stylesheet" href="assets/css/articles.css">
<noscript><style>.reveal{opacity:1!important;transform:none!important}</style></noscript>

<link rel="canonical" href="${C}">
<meta property="og:url" content="${C}">
${jsonld.map((o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('\n')}
</head>`;
}

function page({ headHtml, body }) {
  return `${headHtml}
<body data-page="articles">
<script>try{var q=new URLSearchParams(location.search).get('lang'),l=q||localStorage.getItem('ha_lang');if(l==='en'){document.documentElement.lang='en';document.documentElement.dir='ltr';}}catch(e){}</script>
<div class="progress" aria-hidden="true"></div>
<a class="skip" href="#main"><span class="t" data-ar="تخطَّ إلى المحتوى" data-en="Skip to content">تخطَّ إلى المحتوى</span></a>
${partial('chrome.html')}
${body}
${partial('cta-band.html')}
${partial('footer.html').replace('</body>', LANG_HREF + '\n</body>')}
</html>
`;
}

/* ---------- series index (articles.html) ---------- */
const INDEX = {
  titleAr: 'مقالات — سلاسل | حمادة أحمد',
  titleEn: 'Articles — series | Hamada Ahmed',
  descAr: 'مقالات في الجودة والهندسة والبيانات والذكاء الاصطناعي، مرتبة في سلاسل. كل سلسلة لها ترتيبها، وتقدر تتنقل بين مقالاتها من الأول للآخر.',
  descEn: 'Articles on quality, engineering, data and AI, organised in series. Every series has its own order, and you can read its articles from the first to the last.',
  leadAr: 'كل مقال هنا جزء من سلسلة، ولكل سلسلة ترتيب. اختار سلسلة تشوف مقالاتها من الأول للآخر، وتنقّل بينهم من غير ما ترجع تدوّر.',
  leadEn: 'Every article here belongs to a series, and every series has an order. Pick a series to see its articles from the first to the last, and move between them without hunting.',
};

function seriesCard(s) {
  const st = STATUS[s.status] || STATUS.published;
  const count = s.planned || s.articles.length;
  const done = s.articles.filter((a) => a.status === 'published').length;
  const mins = s.articles.filter((a) => a.status === 'published').reduce((m, a) => m + (a.mins_ar || 0), 0);
  const my = monthYear(s.updated || UPDATED);
  const pct = count ? Math.round((done / count) * 100) : 0;
  const soon = s.status === 'soon' || !count;
  const tag = soon ? 'div' : 'a';
  const open = soon ? '' : ` href="${s.page}" data-href-ar="${s.page}" data-href-en="${s.page}?lang=en"`;
  return `<${tag} class="series-card${soon ? ' series-card--soon' : ''}"${open}>
  <div class="series-card__top"><span class="series-card__kicker mono">SERIES ${pad(s.id)}</span><span class="badge ${st.badge}">${t(st.ar, st.en)}</span></div>
  <h3 class="series-card__title">${t(s.title_ar, s.title_en)}</h3>
  ${s.extra_ar ? `<p class="series-card__extra">${t(s.extra_ar, s.extra_en)}</p>` : ''}
  <p class="series-card__en">${esc(s.title_en)}</p>
  <p class="series-card__desc">${t(s.desc_ar, s.desc_en)}</p>
  <div class="art-progress"><div class="art-progress__row"><span class="mono">${t(`${arNum(done)} من ${arNum(count)} منشور`, `${done} of ${count} published`)}</span><span class="mono">${t(`≈ ${arNum(mins)} دقيقة ${done < count ? 'حتى الآن' : 'قراءة'}`, `≈ ${mins} min ${done < count ? 'so far' : 'read'}`)}</span></div><div class="art-progress__bar"><span style="width:${pct}%"></span></div></div>
  <div class="series-card__foot"><span class="series-card__meta">${t(`${arNum(count)} مقالًا · آخر تحديث ${my.ar}`, `${count} articles · updated ${my.en}`)}</span><span class="series-card__go">${t('افتح السلسلة', 'Open the series')} <span aria-hidden="true">←</span></span></div>
</${tag}>`;
}

function renderIndex() {
  const totalArticles = published.reduce((n, s) => n + s.articles.length, 0);
  const totalMins = published.reduce((n, s) => n + s.articles.reduce((m, a) => m + (a.mins_ar || 0), 0), 0);
  const jsonld = [{
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'مقالات',
    alternateName: 'Articles',
    url: abs('articles.html'),
    inLanguage: 'ar',
    description: INDEX.descAr,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: published.length,
      itemListElement: published.map((s, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(s.page), name: s.title_ar })),
    },
  }];
  const hero = `<main id="main">
<section class="hero art-hero art-hero--index"><div class="hero__bg" aria-hidden="true"></div><div class="hero__glow" aria-hidden="true"></div><div class="wrap">
<div class="crumbs mono"><a href="index.html">${t('الرئيسية', 'Home')}</a> <span aria-hidden="true">/</span> <span>${t('مقالات', 'Articles')}</span></div>
<div class="sec-head"><p class="eyebrow">${t('مقالات', 'Articles')}</p><h1 class="h-display" style="font-size:clamp(30px,4.4vw,54px)">${t('سلاسل المقالات', 'Article series')}</h1><p class="lead">${t(INDEX.leadAr, INDEX.leadEn)}</p></div>
<div class="s-stats">
<div class="s-stat"><span class="s-stat__v mono">${published.length}</span><span class="s-stat__k">${t('سلسلة منشورة', 'series published')}</span></div>
<div class="s-stat"><span class="s-stat__v mono">${totalArticles}</span><span class="s-stat__k">${t('مقالًا', 'articles')}</span></div>
<div class="s-stat"><span class="s-stat__v mono">${totalMins}</span><span class="s-stat__k">${t('دقيقة قراءة', 'minutes of reading')}</span></div>
</div>
</div></section>
<section class="section section--tight"><div class="wrap">
<div class="series-head"><h2 class="h2">${t('السلاسل', 'Series')}</h2><p class="series-head__note mono" dir="ltr">${published.length} SERIES · ${totalArticles} ARTICLES</p></div>
<div class="series-grid">${published.map(seriesCard).join('\n')}</div>
<p class="series-foot-note">${t('سلاسل جديدة بتتضاف هنا بنفس الترتيب: سلسلة، مقالاتها، ونفس التنقّل بينهم.', 'New series land here in the same shape: a series, its articles, and the same navigation between them.')}</p>
</div></section>
</main>`;
  return page({
    headHtml: head({
      titleAr: INDEX.titleAr, titleEn: INDEX.titleEn,
      descAr: INDEX.descAr, descEn: INDEX.descEn,
      canonical: abs('articles.html'), jsonld,
    }),
    body: hero,
  });
}

/* ---------- one series page ---------- */
function renderSeries(s) {
  const count = s.planned || s.articles.length;
  const done = s.articles.filter((a) => a.status === 'published').length;
  const minsAr = s.articles.filter((a) => a.status === 'published').reduce((m, a) => m + (a.mins_ar || 0), 0);
  const minsEn = s.articles.filter((a) => a.status === 'published').reduce((m, a) => m + (a.mins_en || 0), 0);
  const first = s.articles[0];
  const my = monthYear(s.updated || UPDATED);
  const jsonld = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: s.title_ar,
      alternateName: s.title_en,
      url: abs(s.page),
      inLanguage: 'ar',
      description: s.desc_ar,
      isPartOf: { '@type': 'CollectionPage', name: 'مقالات', url: abs('articles.html') },
      dateModified: s.updated || UPDATED,
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: count,
        itemListOrder: 'https://schema.org/ItemListOrderAscending',
        itemListElement: s.articles.map((a, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(a.ar), name: a.title_ar })),
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'الرئيسية', item: abs('index.html') },
        { '@type': 'ListItem', position: 2, name: 'مقالات', item: abs('articles.html') },
        { '@type': 'ListItem', position: 3, name: s.title_ar, item: abs(s.page) },
      ],
    },
  ];
  const items = s.articles.map((a) => `<li class="s-item"><a class="s-item__link" href="${a.ar}" data-href-ar="${a.ar}" data-href-en="${a.en}">
<span class="s-item__n mono">${pad(a.n)}</span>
<span class="s-item__body"><span class="s-item__title">${t(a.title_ar, a.title_en)}</span><span class="s-item__en">${esc(a.title_en)}</span><span class="s-item__desc">${t(a.desc_ar, a.desc_en)}</span></span>
<span class="s-item__side"><span class="s-item__mins mono">${t(`${arNum(a.mins_ar)} دقيقة`, `${a.mins_en} min`)}</span><span class="s-item__go" aria-hidden="true">←</span></span>
</a></li>`).join('\n');

  const body = `<main id="main">
<section class="hero art-hero art-hero--series"><div class="hero__bg" aria-hidden="true"></div><div class="hero__glow" aria-hidden="true"></div><span class="art-hero__ghost" aria-hidden="true">${pad(s.id)}</span><div class="wrap">
<div class="crumbs mono"><a href="index.html">${t('الرئيسية', 'Home')}</a> <span aria-hidden="true">/</span> <a href="articles.html">${t('مقالات', 'Articles')}</a> <span aria-hidden="true">/</span> <span>${t(s.title_ar, s.title_en)}</span></div>
<p class="eyebrow art-hero__series">${t(`سلسلة ${pad(s.id)}`, `Series ${pad(s.id)}`)} &nbsp;&middot;&nbsp; ${s.extra_ar ? t(s.extra_ar, s.extra_en) + ' &nbsp;&middot;&nbsp; ' : ''}${t(`${arNum(count)} مقالًا`, `${count} articles`)}</p>
<h1 class="h-display art-hero__title">${t(s.title_ar, s.title_en)}</h1>
<p class="lead">${t(s.desc_ar, s.desc_en)}</p>
<div class="art-hero__meta"><span class="art-meta__item">${t(`${arNum(done)} من ${arNum(count)} منشور`, `${done} of ${count} published`)}</span><span class="art-meta__item art-meta__dot" aria-hidden="true"></span><span class="art-meta__item">${t(`≈ ${arNum(minsAr)} دقيقة ${done < count ? 'حتى الآن' : 'للسلسلة كاملة'}`, `≈ ${minsEn} min ${done < count ? 'so far' : 'for the whole series'}`)}</span><span class="art-meta__item art-meta__dot" aria-hidden="true"></span><span class="art-meta__item">${t(`آخر تحديث ${my.ar}`, `updated ${my.en}`)}</span></div>
<div class="btn-row art-hero__cta"><a class="btn" href="${first.ar}" data-href-ar="${first.ar}" data-href-en="${first.en}">${t('ابدأ من المقال الأول', 'Start with the first article')}</a><a class="btn btn--ghost" href="articles.html">${t('كل السلاسل', 'All series')}</a></div>
</div></section>
<section class="section section--tight"><div class="wrap">
<div class="series-head"><h2 class="h2">${t('المقالات بالترتيب', 'The articles, in order')}</h2><p class="series-head__note mono">${t(`${arNum(count)} مقالًا`, `${count} ARTICLES`)}</p></div>
<ol class="s-list">
${items}
${done < count ? `<li class="s-item s-item--soon"><div class="s-item__link"><span class="s-item__n mono">…</span><span class="s-item__body"><span class="s-item__title">${t(`باقي السلسلة: ${arNum(count - done)} مقالات`, `${count - done} more articles`)}</span><span class="s-item__desc">${t('بتتضاف هنا بنفس الترتيب، وكل واحدة بتاخد مكانها في السلسلة.', 'They land here in the same order, each one taking its place in the series.')}</span></span><span class="s-item__side"><span class="s-item__mins mono">${t('قريبًا', 'SOON')}</span></span></div></li>` : ''}
</ol>
</div></section>
</main>`;
  return page({
    headHtml: head({
      titleAr: `${s.title_ar}${s.subtitle_ar ? ': ' + s.subtitle_ar : ''} — سلسلة مقالات | حمادة أحمد`,
      titleEn: `${s.title_en}${s.subtitle_en ? ': ' + s.subtitle_en : ''} — a series | Hamada Ahmed`,
      descAr: s.desc_ar, descEn: s.desc_en,
      canonical: abs(s.page), jsonld,
    }),
    body,
  });
}

/* ---------- article pages: series link + in-series navigation ---------- */
function seriesNav(s, art, lang) {
  const idx = s.articles.findIndex((a) => a.n === art.n);
  const prev = s.articles[idx - 1];
  const next = s.articles[idx + 1];
  const total = s.planned || s.articles.length;
  const href = lang === 'en' ? `${s.page}?lang=en` : s.page;
  const L = lang === 'en'
    ? { k: 'Series', pos: `Article ${art.n} of ${total}`, prev: 'Previous article', next: 'Next article', all: 'All articles in this series', arrow: '→', aria: 'Series navigation' }
    : { k: 'سلسلة', pos: `المقال ${arNum(art.n)} من ${arNum(total)}`, prev: 'المقال السابق', next: 'المقال التالي', all: 'كل مقالات السلسلة', arrow: '←', aria: 'التنقل داخل السلسلة' };
  const pct = Math.round(((idx + 1) / total) * 100);
  // the card number is the article's own number (from its file name), not its position in the series
  const fileNo = (a) => { const m = String(a.ar).match(/(\d+)\.html$/); return m ? m[1] : String(a.n); };
  const cardNo = (a) => (lang === 'en' ? fileNo(a) : arNum(fileNo(a)));
  const card = (a, kind) => `<a class="s-nav__card" href="${lang === 'en' ? a.en : a.ar}"><span class="s-nav__k">${kind === 'prev' ? L.prev : L.next}</span><span class="s-nav__t"><span class="s-nav__num mono">${cardNo(a)}</span> ${esc(lang === 'en' ? a.title_en : a.title_ar)}</span></a>`;
  return `<!-- series-nav:start -->
<aside class="s-nav" aria-label="${esc(lang === 'en' ? s.title_en : s.title_ar)}">
<p class="s-nav__eyebrow"><span class="s-nav__k">${L.k}</span> <a href="${href}">${esc(lang === 'en' ? s.title_en : s.title_ar)}</a> <span class="s-nav__pos">${L.pos}</span></p>
<div class="s-nav__bar" aria-hidden="true"><span style="width:${pct}%"></span></div>
${prev || next ? `<div class="s-nav__grid${prev && next ? '' : ' s-nav__grid--single'}">${prev ? card(prev, 'prev') : ''}${next ? card(next, 'next') : ''}</div>` : ''}
<a class="s-nav__all" href="${href}">${L.all} <span aria-hidden="true">${L.arrow}</span></a>
</aside>
<!-- series-nav:end -->`;
}

function patchArticle(s, art, lang) {
  const file = path.join(ROOT, lang === 'en' ? art.en : art.ar);
  const before = fs.readFileSync(file, 'utf8');
  let out = before;
  const href = lang === 'en' ? `${s.page}?lang=en` : s.page;
  const total = s.articles.length;

  // 1) the series line in the hero becomes a link to the series page (and always carries the right position)
  const label = lang === 'en'
    ? `${esc(s.title_en)}${s.extra_en ? ' · ' + esc(s.extra_en) : ' series'}`
    : `سلسلة ${esc(s.title_ar)}${s.extra_ar ? ' · ' + esc(s.extra_ar) : ''}`;
  const pos = lang === 'en' ? `Article ${art.n} of ${total}` : `المقال ${arNum(art.n)} من ${arNum(total)}`;
  const line = `<p class="eyebrow art-hero__series"><a class="art-hero__series-link" href="${href}">${label}</a>&nbsp;&middot;&nbsp; ${pos}</p>`;
  if (!/<p class="eyebrow art-hero__series">[\s\S]*?<\/p>/.test(out)) throw new Error(`no series line: ${file}`);
  out = out.replace(/<p class="eyebrow art-hero__series">[\s\S]*?<\/p>/, line);

  // 2) the hero button points at the series, not the flat index
  const ctaText = lang === 'en' ? 'All articles in this series' : 'كل مقالات السلسلة';
  const ctaRe = /<div class="btn-row art-hero__cta">[\s\S]*?<\/div>/;
  const cta = (out.match(ctaRe) || [])[0];
  if (!cta) throw new Error(`no hero buttons: ${file}`);
  if (/href="articles\.html">[^<]*<\/a>/.test(cta)) {
    out = out.replace(cta, cta.replace(/<a class="btn btn--ghost" href="articles\.html">[^<]*<\/a>/, `<a class="btn btn--ghost" href="${href}">${ctaText}</a>`));
  } else if (!cta.includes(`href="${href}"`)) {
    out = out.replace(cta, cta.replace(/<\/div>$/, `<a class="btn btn--ghost" href="${href}">${ctaText}</a></div>`));
  }

  // 3) end of the article: prev / next inside the series (replaces the old single "read next" aside)
  const nav = seriesNav(s, art, lang);
  if (/<!-- series-nav:start -->[\s\S]*?<!-- series-nav:end -->/.test(out)) {
    out = out.replace(/<!-- series-nav:start -->[\s\S]*?<!-- series-nav:end -->/, nav);
  } else if (/<aside class="art-related"[\s\S]*?<\/aside>/.test(out)) {
    out = out.replace(/<aside class="art-related"[\s\S]*?<\/aside>/, nav);
  } else if (/<aside class="s-nav"[\s\S]*?<\/aside>/.test(out)) {
    // pages written without the series-nav markers still carry a nav aside
    out = out.replace(/<aside class="s-nav"[\s\S]*?<\/aside>/, nav);
  } else {
    throw new Error(`no place for the series nav: ${file}`);
  }

  // 3b) 22 of the 24 pages never closed <article> (the old aside sat where the close tag should be)
  const opens = (out.match(/<article\b/g) || []).length;
  const closes = (out.match(/<\/article>/g) || []).length;
  if (closes < opens) out = out.replace('<!-- series-nav:end -->', '<!-- series-nav:end --></article>');

  // 4) structured data: say which series the article belongs to
  if (!out.includes('"isPartOf"')) {
    const name = lang === 'en' ? s.title_en : s.title_ar;
    const part = { '@type': 'CreativeWorkSeries', name, url: abs(s.page) };
    if (/<script type="application\/ld\+json">[\s\S]*?<\/script>/.test(out)) {
      out = /"mainEntityOfPage":\s*\{/.test(out)
        ? out.replace(/"mainEntityOfPage":\s*\{/, `"isPartOf": ${JSON.stringify(part)}, "mainEntityOfPage": {`)
        : out.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/, (m, a, body, z) => {
            const obj = JSON.parse(body);
            obj.isPartOf = part;
            return a + JSON.stringify(obj) + z;
          });
    } else {
      // this page shipped without structured data at all: give it the same Article block as its siblings
      const canonical = (out.match(/<link rel="canonical" href="([^"]+)">/) || [])[1] || abs(lang === 'en' ? art.en : art.ar);
      const pub = (out.match(/<meta property="article:published_time" content="([^"]+)">/) || [])[1] || UPDATED;
      const person = lang === 'en' ? 'Hamada Ahmed' : 'حمادة أحمد';
      const ld = {
        '@context': 'https://schema.org', '@type': 'Article',
        headline: name, description: lang === 'en' ? art.desc_en : art.desc_ar,
        inLanguage: lang, datePublished: pub, dateModified: pub,
        author: { '@type': 'Person', name: person, url: `${SITE}/` },
        publisher: { '@type': 'Person', name: person },
        isPartOf: part,
        mainEntityOfPage: { '@type': 'WebPage', '@id': canonical },
        image: abs('assets/img/og-image.png'),
      };
      out = out.replace('</head>', `<script type="application/ld+json">${JSON.stringify(ld)}</script>\n</head>`);
    }
  }
  return { file, before, after: out };
}

/* ---------- sitemap ---------- */
function buildSitemap() {
  const file = path.join(ROOT, 'sitemap.xml');
  const before = fs.readFileSync(file, 'utf8');
  let out = before;
  for (const s of published) {
    if (out.includes(`<loc>${abs(s.page)}</loc>`)) continue;
    const block = `  <url>\n    <loc>${abs(s.page)}</loc>\n    <lastmod>${s.updated || UPDATED}</lastmod>\n    <priority>0.9</priority>\n  </url>\n`;
    out = out.replace('</urlset>', block + '</urlset>');
  }
  return { file, before, after: out };
}

/* ---------- guard: every series a page claims must exist in series.json ---------- */
const knownNames = new Set(DATA.series.flatMap((x) => [x.title_ar, x.title_en]));
const unknown = ARTICLE_FILES().map((f) => pageInfo(f)).filter((i) => i && !knownNames.has(i.name));
if (unknown.length) {
  const names = [...new Set(unknown.map((i) => i.name))];
  console.error(`these series are used by article pages but missing from scripts/series.json:\n  ${names.join('\n  ')}\nAdd a series entry (slug, page, title_ar/en, desc_ar/en, planned), then run again.`);
  process.exit(1);
}

/* ---------- run ---------- */
const results = [];
const emit = (r) => results.push(r);
emit({ file: path.join(ROOT, 'articles.html'), before: fs.existsSync(path.join(ROOT, 'articles.html')) ? fs.readFileSync(path.join(ROOT, 'articles.html'), 'utf8') : null, after: renderIndex() });
for (const s of published) emit({ file: path.join(ROOT, s.page), before: fs.existsSync(path.join(ROOT, s.page)) ? fs.readFileSync(path.join(ROOT, s.page), 'utf8') : null, after: renderSeries(s) });
for (const s of published) for (const a of s.articles) { emit(patchArticle(s, a, 'ar')); emit(patchArticle(s, a, 'en')); }
emit(buildSitemap());

const changed = results.filter((r) => r.before !== r.after);
if (!CHECK) for (const r of changed) fs.writeFileSync(r.file, r.after);
const rel = (f) => path.relative(ROOT, f);
if (CHECK) {
  if (changed.length) {
    console.error(`out of date (${changed.length}):\n  ` + changed.map((r) => rel(r.file)).join('\n  '));
    process.exit(1);
  }
  console.log(`up to date (${results.length} files)`);
} else {
  console.log(changed.length ? `wrote ${changed.length} file(s):\n  ` + changed.map((r) => rel(r.file)).join('\n  ') : 'nothing to write — already up to date');
}
