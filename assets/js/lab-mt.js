/*!
 * lab-mt.js — shared workspace helpers for the lab calculators
 * (Minitab-style plots: hover detail, window zoom, series on/off, point picking,
 *  a statistics strip under every plot, and the Arabic reading block).
 * Local only. Depends on assets/vendor/chart.umd.min.js.
 */
(function () {
  'use strict';
  var M = window.LabMT = window.LabMT || {};
  M.version = '1.0.0';

  function isEn() { return (document.documentElement.lang || 'ar').indexOf('en') === 0; }
  M.isEn = isEn;
  M.T = function (ar, en) { return isEn() ? en : ar; };
  M.q = function (s, r) { return (r || document).querySelector(s); };
  M.qa = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  M.esc = function (s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  };
  M.fin = function (v) { return typeof v === 'number' && isFinite(v); };
  /* decimal and thousands separators follow the page language; the session
     window and the printed report stay ASCII so the numbers can be pasted into
     Excel or Minitab. */
  M.seps = function () { return isEn() ? { d: '.', g: ',' } : { d: '\u066B', g: ',' }; };
  function group(intPart, g) { return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, g); }
  M.fmt = function (v, d, ascii) {
    if (!M.fin(v)) return '\u2014';
    var sp = ascii ? { d: '.', g: ',' } : M.seps();
    var s = (+v).toFixed(d === undefined ? 3 : d), neg = s.charAt(0) === '-';
    if (neg) s = s.slice(1);
    var p = s.split('.');
    return (neg ? '-' : '') + group(p[0], sp.g) + (p.length > 1 ? sp.d + p[1] : '');
  };
  M.fmtA = function (v, d) { return M.fmt(v, d, true); };
  /* the in-tool AR/EN switch: same contract as the site's [data-lang] buttons */
  M.syncLang = function (scope) {
    var on = isEn() ? 'en' : 'ar';
    M.qa('[data-lang]', scope || document).forEach(function (b) {
      var is = b.getAttribute('data-lang') === on;
      b.classList.toggle('is-on', is);
      b.setAttribute('aria-pressed', is ? 'true' : 'false');
    });
  };
  M.langSwitch = function (host) {
    if (!host) return;
    host.innerHTML = '<button type="button" class="mt-lang" data-lang="ar" aria-pressed="false">AR</button>' +
      '<button type="button" class="mt-lang" data-lang="en" aria-pressed="false">EN</button>';
    host.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-lang]') : null;
      if (!b) return;
      var lang = b.getAttribute('data-lang');
      if (window.haLang && window.haLang.set) window.haLang.set(lang);
      else { document.documentElement.lang = lang; document.documentElement.dir = lang === 'en' ? 'ltr' : 'rtl'; }
    });
    M.syncLang(host);
  };
  /* a language change re-labels the form, and some tools rebuild their rows to do
     it. Keep what the user has typed: snapshot the fields, run the redraw, put
     back anything the rebuild left empty. */
  M.keepInputs = function (scope, fn) {
    var root = scope || document;
    var ATTRS = ['data-cb', 'data-var', 'data-grr', 'data-cq', 'data-cq-i', 'data-cq-p', 'data-cq-t', 'data-cqopt', 'id'];
    function keyOf(el, i) {
      for (var a = 0; a < ATTRS.length; a++) {
        var v = el.getAttribute(ATTRS[a]);
        if (v !== null && v !== '') return ATTRS[a] + ':' + v;
      }
      return 'i:' + i;
    }
    var fields = M.qa('input,select,textarea', root);
    var snap = {};
    fields.forEach(function (el, i) { snap[keyOf(el, i)] = el.value; });
    fn();
    M.qa('input,select,textarea', root).forEach(function (el, i) {
      var k = keyOf(el, i);
      if (snap[k] !== undefined && String(el.value).trim() === '' && String(snap[k]).trim() !== '') el.value = snap[k];
    });
  };
  /* swap the static labels, placeholders and aria labels that sit in the page
     markup (options, table heads, formula captions) to the current language */
  M.localize = function (scope) {
    var root = scope || document;
    M.qa('[data-ar][data-en]', root).forEach(function (el) {
      var v = el.getAttribute(isEn() ? 'data-en' : 'data-ar');
      if (v === null) return;
      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') el.value = v;
      else el.textContent = v;
    });
    M.qa('[data-ph-ar][data-ph-en]', root).forEach(function (el) {
      el.setAttribute('placeholder', el.getAttribute(isEn() ? 'data-ph-en' : 'data-ph-ar'));
    });
    M.qa('[data-aria-ar][data-aria-en]', root).forEach(function (el) {
      el.setAttribute('aria-label', el.getAttribute(isEn() ? 'data-aria-en' : 'data-aria-ar'));
    });
  };
  /* re-render the tool when the page language changes (the site dispatches this) */
  M.onLang = function (fn) {
    document.addEventListener('langchange', function () { M.syncLang(); fn(); });
  };
  M.pct = function (v, d) { return M.fin(v) ? M.fmt(v * 100, d === undefined ? 2 : d) + '%' : '—'; };
  M.num = function (v) { var n = parseFloat(v); return isFinite(n) ? n : NaN; };

  /* ---------- html blocks ---------- */
  M.kpi = function (label, value, note, cls) {
    return '<div class="mt-kpi' + (cls ? ' ' + cls : '') + '"><span class="mt-kpi__k">' + label +
      '</span><b class="mt-kpi__v">' + value + '</b>' + (note ? '<span class="mt-kpi__n">' + note + '</span>' : '') + '</div>';
  };
  M.kpis = function (list) {
    return '<div class="mt-kpis">' + list.map(function (k) { return M.kpi(k[0], k[1], k[2], k[3]); }).join('') + '</div>';
  };
  M.reading = function (o) {
    if (!o) return '';
    var rows = '';
    if (o.what) rows += '<div class="mt-read__row"><span class="mt-read__k">' + M.T('إيه اللي حصل', 'What happened') + '</span><span class="mt-read__v">' + o.what + '</span></div>';
    if (o.cause) rows += '<div class="mt-read__row"><span class="mt-read__k">' + M.T('السبب المحتمل', 'Likely cause') + '</span><span class="mt-read__v">' + o.cause + '</span></div>';
    if (o.action) rows += '<div class="mt-read__row"><span class="mt-read__k">' + M.T('الإجراء المقترح', 'Suggested action') + '</span><span class="mt-read__v">' + o.action + '</span></div>';
    if (o.note) rows += '<div class="mt-read__row"><span class="mt-read__k">' + M.T('ملاحظة', 'Note') + '</span><span class="mt-read__v">' + o.note + '</span></div>';
    return '<div class="mt-read"><div class="mt-read__h"><span class="mt-badge is-' + (o.level || 'neutral') + '">' +
      (o.badge || M.T('قراءة النتيجة', 'Reading the result')) + '</span>' +
      (o.head ? '<span class="mt-src">' + o.head + '</span>' : '') + '</div>' + rows + '</div>';
  };
  /* the session window and the printed report keep ASCII numbers: the text is
     localized, the digits are not, so a copied block still pastes into Excel. */
  M.session = function (text) {
    var t = String(text === null || text === undefined ? '' : text).replace(/\u066B/g, '.').replace(/\u2212/g, '-');
    return '<div class="mt-session">' + M.esc(t) + '</div>';
  };
  M.table = function (head, rows, opts) {
    opts = opts || {};
    var h = '<div class="mt-scroll"><table class="mt-table"><thead><tr>' +
      head.map(function (c, i) { return '<th' + (i ? ' class="num"' : '') + '>' + c + '</th>'; }).join('') +
      '</tr></thead><tbody>' + rows.map(function (r) {
        return '<tr>' + r.map(function (c, i) { return '<td' + (i ? ' class="num"' : '') + '>' + c + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
    if (opts.caption) h = '<p class="mt-note" style="margin-block-end:6px">' + opts.caption + '</p>' + h;
    return h;
  };

  /* ---------- tabs ---------- */
  M.mountTabs = function (host, items, onPick) {
    if (!host) return null;
    host.innerHTML = items.map(function (it, i) {
      return '<button type="button" class="mt-tab' + (i === 0 ? ' is-on' : '') + '" data-mt-tab="' + it.key + '">' + it.label + '</button>';
    }).join('');
    var views = M.qa('[data-mt-view]');
    function show(key) {
      M.qa('[data-mt-tab]', host).forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-mt-tab') === key); });
      views.forEach(function (v) { v.hidden = v.getAttribute('data-mt-view') !== key; });
      if (onPick) onPick(key);
      document.dispatchEvent(new CustomEvent('mt:tab', { detail: key }));
    }
    host.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-mt-tab]') : null;
      if (b) show(b.getAttribute('data-mt-tab'));
    });
    return { show: show };
  };

  /* ---------- plot ---------- */
  var LIVE = [];
  function num(v) { return typeof v === 'number' && isFinite(v); }
  function css(v) { return v || '#1f7ae0'; }

  function erf(x) {
    var s = 1, t = 1 / (1 + Math.abs(x) / 2), y;
    y = 1 - t * Math.exp(-x * x - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 +
      t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 +
      t * (-0.82215223 + t * 0.17087277)))))))));
    return x >= 0 ? y : -y;
  }
  M.erf = erf;

  /* vertical reference lines on a category axis: cfg.vLines=[{value,color,label,dash}],
     cfg.vDomain={lo,hi} describes the value range the labels cover. */
  var vLinePlugin = {
    id: 'mtvlines',
    afterDatasetsDraw: function (chart, args, opts) {
      var o = chart.options.plugins && chart.options.plugins.mtvlines;
      if (!o || !o.lines || !o.lines.length) return;
      var sc = chart.scales.x, area = chart.chartArea, ctx = chart.ctx, n = chart.data.labels.length;
      if (!sc || !n) return;
      ctx.save();
      o.lines.forEach(function (ln) {
        var pos;
        if (sc.type === 'category') {
          var f = (ln.value - o.domain.lo) / (o.domain.hi - o.domain.lo) * n - 0.5;
          var i0 = Math.max(0, Math.min(n - 1, Math.floor(f)));
          var i1 = Math.max(0, Math.min(n - 1, i0 + 1));
          var p0 = sc.getPixelForValue(i0), p1 = sc.getPixelForValue(i1);
          pos = p0 + (p1 - p0) * (f - i0);
        } else {
          pos = sc.getPixelForValue(ln.value);
        }
        if (!isFinite(pos)) return;
        ctx.beginPath();
        ctx.setLineDash(ln.dash || [4, 3]);
        ctx.strokeStyle = ln.color || '#d92b2b';
        ctx.lineWidth = 1.3;
        ctx.moveTo(pos, area.top);
        ctx.lineTo(pos, area.bottom);
        ctx.stroke();
        ctx.setLineDash([]);
        if (ln.label) {
          ctx.fillStyle = ln.color || '#d92b2b';
          ctx.font = "600 10px 'JetBrains Mono',monospace";
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          var w = ctx.measureText(ln.label).width / 2 + 3;
          ctx.fillText(ln.label, Math.min(area.right - w, Math.max(area.left + w, pos)), area.top - 3);
        }
      });
      ctx.restore();
    }
  };
  try { Chart.register(vLinePlugin); } catch (e) {}

  M.plot = function (host, cfg) {
    if (!host) return null;
    if (host._mtPlot) { host._mtPlot.destroy(); }
    if (!window.Chart) { host.innerHTML = '<p class="mt-note">Chart.js</p>'; return null; }
    var id = 'mtp' + Math.random().toString(36).slice(2, 9);
    host.innerHTML = '<div class="mt-plot">' +
      '<div class="mt-plot__head"><span class="mt-plot__t">' + (cfg.title || '') +
      (cfg.sub ? '<small>' + cfg.sub + '</small>' : '') + '</span><span class="mt-tools" data-tools></span></div>' +
      '<div class="mt-canvas' + (cfg.tall ? ' mt-canvas--tall' : '') + (cfg.short ? ' mt-canvas--short' : '') +
      '" data-cv><canvas id="' + id + '"></canvas></div>' +
      (cfg.foot ? '<div class="mt-foot" data-foot></div>' : '') +
      (cfg.hint ? '<p class="mt-hint">' + cfg.hint + '</p>' : '') + '</div>';

    var wrap = M.q('[data-tools]', host), cv = M.q('[data-cv]', host);
    var n = (cfg.labels || []).length;
    (cfg.datasets || []).forEach(function (d) { if (d.data && d.data.length > n) n = d.data.length; });
    if (!n) n = 1;
    var st = { i0: 0, i1: n - 1, hidden: {}, api: null };

    function windowRange() {
      var len = n;
      var lo = Math.max(0, st.i0), hi = Math.min(len - 1, st.i1);
      if (hi - lo < 2) { lo = Math.max(0, Math.min(lo, len - 3)); hi = Math.min(len - 1, lo + 2); }
      return [lo, hi];
    }
    function slice(arr, lo, hi) { return (arr || []).slice(lo, hi + 1); }
    function hexA(hex, a) {
      var h = String(hex).replace('#', '');
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      var n2 = parseInt(h, 16);
      return 'rgba(' + ((n2 >> 16) & 255) + ',' + ((n2 >> 8) & 255) + ',' + (n2 & 255) + ',' + a + ')';
    }
    function build() {
      var r = windowRange(), lo = r[0], hi = r[1];
      var labels = slice(cfg.labels, lo, hi);
      var sets = (cfg.datasets || []).filter(function (d) { return !st.hidden[d.label]; }).map(function (d) {
        var ds = {
          label: d.label,
          data: slice(d.data, lo, hi),
          type: d.type || cfg.type || 'line',
          borderColor: css(d.color),
          backgroundColor: d.fillColor || (d.fill ? hexA(css(d.color), .12) : css(d.color)),
          borderWidth: d.width === undefined ? 1.8 : d.width,
          borderDash: d.dash || [],
          pointRadius: d.radius === undefined ? 0 : d.radius,
          pointHoverRadius: (d.radius === undefined ? 0 : d.radius) + 2.5,
          pointBackgroundColor: d.pointColors ? slice(d.pointColors, lo, hi) : css(d.color),
          pointBorderColor: d.pointColors ? slice(d.pointColors, lo, hi) : css(d.color),
          pointBorderWidth: d.pointBorder ? 1.2 : 0,
          pointStyle: d.pointStyle || 'circle',
          fill: d.fill || false,
          tension: d.tension === undefined ? 0 : d.tension,
          order: d.order === undefined ? 2 : d.order,
          yAxisID: d.y2 ? 'y2' : 'y',
          stepped: d.stepped || false,
          spanGaps: true,
          _src: d
        };
        if (d.type === 'bar' || (cfg.type === 'bar' && !d.type)) {
          ds.borderRadius = d.radius2 === undefined ? 2 : d.radius2;
          ds.borderWidth = d.borderWidth === undefined ? 0 : d.borderWidth;
          ds.maxBarThickness = d.maxBarThickness || 42;
        }
        return ds;
      });
      var xticks = {
        color: '#475569', font: { family: "'JetBrains Mono',monospace", size: 9.5 },
        maxTicksLimit: cfg.linearX ? 7 : 12, autoSkip: true, maxRotation: 0
      };
      if (cfg.xTick) xticks.callback = function (v) { return cfg.xTick(cfg.linearX ? +v : this.getLabelForValue(+v), +v); };
      var yticks = {
        color: '#475569', padding: 4, font: { family: "'JetBrains Mono',monospace", size: 9.5 }
      };
      if (cfg.yTick) yticks.callback = function (v) { return cfg.yTick(+v); };
      else if (cfg.yPercent) yticks.callback = function (v) { return (100 * (0.5 + 0.5 * erf(+v / Math.SQRT2))).toFixed(Math.abs(+v) < 1.6 ? 0 : 1) + '%'; };
      var opts = {
        responsive: true, maintainAspectRatio: false,
        animation: { duration: 200 },
        layout: { padding: { top: (cfg.vLines && cfg.vLines.length ? 20 : 6), right: 6, bottom: 2, left: 2 } },
        interaction: { mode: cfg.interaction || 'index', intersect: false },
        onClick: function (ev, els) {
          if (!cfg.onPick || !els.length) return;
          var el = els[0];
          var ds = sets[el.datasetIndex];
          cfg.onPick(el.index + lo, ds && ds.label, ds && ds._src);
        },
        plugins: {
          legend: { display: false },
          mtvlines: { lines: cfg.vLines || null, domain: cfg.vDomain || null },
          tooltip: {
            backgroundColor: 'rgba(255,255,255,.98)', titleColor: '#0f172a', bodyColor: '#334155',
            borderColor: '#cbd5e1', borderWidth: 1, padding: 9, displayColors: true, boxWidth: 8, boxHeight: 8,
            rtl: !isEn(), textDirection: isEn() ? 'ltr' : 'rtl', titleAlign: isEn() ? 'left' : 'right',
            bodyAlign: isEn() ? 'left' : 'right', caretPadding: 6,
            titleFont: { family: "'Cairo',sans-serif", size: 11.5, weight: '700' },
            bodyFont: { family: "'JetBrains Mono',monospace", size: 10.5 },
            callbacks: {
              title: function (items) {
                if (cfg.tipTitle) return cfg.tipTitle(items[0].dataIndex + lo, items[0]);
                return String(items[0].label);
              },
              label: function (c) {
                if (cfg.tipLabel) {
                  var out = cfg.tipLabel(c.dataIndex + lo, sets[c.datasetIndex] && sets[c.datasetIndex].label, c);
                  if (out === null || out === undefined) return '';
                  return Array.isArray(out) ? out : [out];
                }
                return (c.dataset.label ? c.dataset.label + ': ' : '') + (num(c.parsed.y) ? M.fmt(c.parsed.y, 3) : c.parsed.y);
              }
            }
          }
        },
        indexAxis: cfg.indexAxis || 'x',
        /* a horizontal chart swaps the roles of the two axes: y carries the
           categories and x carries the value, so the scales are built the other
           way round. cfg.xTitle always means the category axis and cfg.yTitle the
           value axis, whichever way the bars lie. */
        scales: (cfg.indexAxis === 'y') ? {
          /* horizontal: x is the value axis and y carries the categories. A caller
             that already describes a linear x (linearX, xMin/xMax, xTick) keeps
             that description; a caller that passed yMin/yMax/yTick for the value
             gets them here instead. */
          x: {
            type: 'linear',
            position: 'bottom',
            grid: { color: '#eef2f7', drawTicks: false }, border: { color: '#dbe4ee' },
            min: cfg.linearX ? cfg.xMin : cfg.yMin,
            max: cfg.linearX ? cfg.xMax : cfg.yMax,
            beginAtZero: !!cfg.beginAtZero,
            ticks: {
              color: '#475569', maxTicksLimit: 7, font: { family: "'JetBrains Mono',monospace", size: 9.5 },
              callback: (cfg.xTick || cfg.yTick) ? function (v) { return (cfg.xTick || cfg.yTick)(+v); } : undefined
            },
            title: cfg.yTitle ? { display: true, text: cfg.yTitle, color: '#64748b', font: { family: "'Cairo',sans-serif", size: 10 } } : undefined
          },
          y: {
            type: 'category',
            position: isEn() ? 'left' : 'right',
            grid: { display: false }, border: { color: '#dbe4ee' },
            ticks: { color: '#475569', padding: 4, autoSkip: false, font: { family: "'JetBrains Mono',monospace", size: 9.5 } },
            title: cfg.xTitle ? { display: true, text: cfg.xTitle, color: '#64748b', font: { family: "'Cairo',sans-serif", size: 10 } } : undefined
          }
        } : {
          x: {
            type: cfg.linearX ? 'linear' : 'category',
            min: cfg.linearX ? cfg.xMin : undefined,
            max: cfg.linearX ? cfg.xMax : undefined,
            grid: { display: false }, border: { color: '#dbe4ee' },
            ticks: xticks,
            title: cfg.xTitle ? { display: true, text: cfg.xTitle, color: '#64748b', font: { family: "'Cairo',sans-serif", size: 10 } } : undefined
          },
          y: {
            position: isEn() ? 'left' : 'right',
            grid: { color: '#eef2f7', drawTicks: false }, border: { color: '#dbe4ee' },
            min: cfg.yMin, max: cfg.yMax, beginAtZero: !!cfg.beginAtZero,
            ticks: yticks,
            title: cfg.yTitle ? { display: true, text: cfg.yTitle, color: '#64748b', font: { family: "'Cairo',sans-serif", size: 10 } } : undefined
          }
        }
      };
      if (cfg.y2) {
        opts.scales.y2 = {
          position: isEn() ? 'right' : 'left', grid: { display: false }, border: { color: '#dbe4ee' },
          min: cfg.y2.min, max: cfg.y2.max, beginAtZero: !!cfg.y2.beginAtZero,
          ticks: (function () {
            var t = { color: '#475569', font: { family: "'JetBrains Mono',monospace", size: 9.5 } };
            if (cfg.y2.tick) t.callback = function (v) { return cfg.y2.tick(+v); };
            return t;
          })(),
          title: cfg.y2.title ? { display: true, text: cfg.y2.title, color: '#64748b', font: { family: "'Cairo',sans-serif", size: 10 } } : undefined
        };
      }
      var ch = new Chart(M.q('canvas', cv).getContext('2d'), { type: cfg.type || 'line', data: { labels: labels, datasets: sets }, options: opts });
      st.api = ch;
      return ch;
    }
    function paint() {
      build();
      var foot = M.q('[data-foot]', host);
      if (foot && cfg.foot) foot.innerHTML = cfg.foot(api);
      M.qa('[data-sw]', wrap).forEach(function (b) {
        b.classList.toggle('is-off', !!st.hidden[b.getAttribute('data-sw')]);
      });
      if (cfg.onRender) cfg.onRender(api);
    }
    var api = {
      el: host, chart: function () { return st.api; },
      zoom: function (f) {
        var r = windowRange(), lo = r[0], hi = r[1], span = hi - lo + 1, mid = (lo + hi) / 2;
        var ns = Math.max(4, Math.round(span * f));
        var a = Math.round(mid - ns / 2), b = a + ns - 1;
        if (a < 0) { a = 0; b = ns - 1; }
        if (b > n - 1) { b = n - 1; a = Math.max(0, b - ns + 1); }
        st.i0 = a; st.i1 = b; paint();
      },
      reset: function () { st.i0 = 0; st.i1 = n - 1; paint(); },
      toggle: function (label) { st.hidden[label] = !st.hidden[label]; paint(); },
      redraw: function () { paint(); },
      window: function () { return windowRange(); },
      destroy: function () { if (st.api) { try { st.api.destroy(); } catch (e) {} } host._mtPlot = null; }
    };
    var tb = '<button type="button" class="mt-btn" data-z="in" title="' + M.T('تكبير', 'Zoom in') + '">+</button>' +
      '<button type="button" class="mt-btn" data-z="out" title="' + M.T('تصغير', 'Zoom out') + '">−</button>' +
      '<button type="button" class="mt-btn" data-z="reset" title="' + M.T('إعادة الضبط', 'Reset') + '">⟲</button>';
    if (cfg.seriesToggle !== false && (cfg.datasets || []).length > 1) {
      tb += (cfg.datasets || []).map(function (d) {
        return '<button type="button" class="mt-swatch" data-sw="' + M.esc(d.label) + '"><i style="background:' + css(d.color) + '"></i>' + M.esc(d.short || d.label) + '</button>';
      }).join('');
    }
    wrap.innerHTML = tb;
    wrap.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b) return;
      if (b.hasAttribute('data-z')) {
        var z = b.getAttribute('data-z');
        if (z === 'in') api.zoom(.65); else if (z === 'out') api.zoom(1.6); else api.reset();
      } else if (b.hasAttribute('data-sw')) api.toggle(b.getAttribute('data-sw'));
    });
    cv.addEventListener('wheel', function (e) {
      if (!e.ctrlKey && !e.shiftKey && Math.abs(e.deltaY) < 1) return;
      e.preventDefault();
      api.zoom(e.deltaY > 0 ? 1.25 : .8);
    }, { passive: false });
    cv.addEventListener('dblclick', function () { api.reset(); });
    host._mtPlot = api;
    LIVE.push(api);
    paint();
    return api;
  };
  document.addEventListener('langchange', function () {
    LIVE.forEach(function (p) { try { p.redraw(); } catch (e) {} });
  });
  window.addEventListener('resize', function () {
    LIVE.forEach(function (p) { try { var c = p.chart(); if (c) c.resize(); } catch (e) {} });
  });

  /* ---------- small helpers used by more than one tool ---------- */
  M.dec = function (span) {
    var a = Math.abs(span || 1);
    if (a >= 100) return 0; if (a >= 10) return 1; if (a >= 1) return 2; if (a >= .1) return 3; return 4;
  };
  M.nice = function (v) {
    if (!(v > 0)) return 1;
    var e = Math.pow(10, Math.floor(Math.log(v) / Math.LN10)), f = v / e;
    var m = f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10;
    return m * e;
  };
  M.parseList = function (raw) {
    if (!raw) return [];
    return String(raw).replace(/[\u0660-\u0669]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x0660 + 48); })
      .split(/[\s,;،\n\r\t]+/)
      .map(function (t) { return parseFloat(t.replace(/[^\d.\-+eE]/g, '')); })
      .filter(function (v) { return isFinite(v); });
  };
  M.save = function (key, obj) { try { localStorage.setItem(key, JSON.stringify(obj)); } catch (e) {} };
  M.load = function (key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; } };
  M.on = function (t, ty, fn, o) { if (t) t.addEventListener(ty, fn, o || false); };
})();
