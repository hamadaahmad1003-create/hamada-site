/*!
 * coq-ui.js — cost of quality workspace
 * Tabs: PAF summary, by product or line, trend by period, economic conformance
 * level, session. Plots zoom and toggle series; the reading says where the money
 * sits and where to start.
 */
(function () {
  'use strict';
  var C = window.CoqCore, M = window.LabMT;
  if (!C || !M) return;
  var T = function (ar, en) { return M.T(ar, en); };
  var q = function (s, r) { return (r || document).querySelector(s); };
  var qa = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var KEY = 'ha_coq', KEY2 = 'ha_coq_mt';

  var EXAMPLE = {
    sales: 61075, units: 7000, goodUnits: 7000, factor: 3, reduce: 20,
    lines: { 0: 2931.6, 8: 6253.1, 16: 4519.4, 24: 327.8 }
  };
  var PRODUCTS = [
    { name: 'خط 1 — شيرت', nameEn: 'Line 1 — shirt', sales: 26000, prevention: 1100, appraisal: 2400, internal: 1800, external: 140 },
    { name: 'خط 2 — بنطلون', nameEn: 'Line 2 — trousers', sales: 21000, prevention: 1200, appraisal: 2300, internal: 1600, external: 120 },
    { name: 'خط 3 — جاكيت', nameEn: 'Line 3 — jacket', sales: 14075, prevention: 631, appraisal: 1553, internal: 1119, external: 68 }
  ];
  var PERIODS = [
    { name: 'Q1', sales: 56000, prevention: 2200, appraisal: 5600, internal: 5200, external: 700 },
    { name: 'Q2', sales: 58000, prevention: 2600, appraisal: 5400, internal: 4700, external: 560 },
    { name: 'Q3', sales: 60000, prevention: 2900, appraisal: 5200, internal: 4100, external: 420 },
    { name: 'Q4', sales: 61075, prevention: 2932, appraisal: 6253, internal: 4519, external: 328 }
  ];

  var st = { tab: 'sum', products: null, periods: null, opt: { p: null, f: null, e: 0.5 } };

  function f(v, d) { return M.fmt(v, d); }
  function money(v, d) { return M.fmt(v, d === undefined ? 0 : d); }
  function items() {
    var out = [];
    for (var i = 0; i < 32; i++) { var el = q('[data-cq-i="' + i + '"]'); out.push(el ? el.value : 0); }
    return out;
  }
  function params() {
    var g = function (k) { var el = q('[data-cq="' + k + '"]'); return el ? el.value : ''; };
    return { sales: g('sales'), units: g('units'), goodUnits: g('goodUnits'), factor: g('factor'), reduce: g('reduce') };
  }
  function readProducts() {
    var rows = [];
    for (var r = 0; r < 3; r++) {
      var nm = q('[data-cq-p="' + r + '-name"]');
      rows.push({
        name: nm ? nm.value : '',
        sales: (q('[data-cq-p="' + r + '-sales"]') || {}).value,
        prevention: (q('[data-cq-p="' + r + '-prevention"]') || {}).value,
        appraisal: (q('[data-cq-p="' + r + '-appraisal"]') || {}).value,
        internal: (q('[data-cq-p="' + r + '-internal"]') || {}).value,
        external: (q('[data-cq-p="' + r + '-external"]') || {}).value
      });
    }
    return rows;
  }
  function readPeriods() {
    var rows = [];
    for (var r = 0; r < 4; r++) {
      var nm = q('[data-cq-t="' + r + '-name"]');
      rows.push({
        name: nm ? nm.value : '',
        sales: (q('[data-cq-t="' + r + '-sales"]') || {}).value,
        prevention: (q('[data-cq-t="' + r + '-prevention"]') || {}).value,
        appraisal: (q('[data-cq-t="' + r + '-appraisal"]') || {}).value,
        internal: (q('[data-cq-t="' + r + '-internal"]') || {}).value,
        external: (q('[data-cq-t="' + r + '-external"]') || {}).value
      });
    }
    return rows;
  }

  /* ---------------- charts ---------------- */
  function drawGroups(r) {
    var host = q('[data-cq-groups]');
    if (!host) return;
    var labels = r.groups.map(function (g) { return M.isEn() ? g.en : g.ar; });
    M.plot(host, {
      title: T('توزيع تكلفة الجودة على المجموعات الأربع', 'Cost of quality across the four groups'),
      type: 'bar', labels: labels,
      datasets: [
        { label: T('القيمة', 'Value'), data: r.groups.map(function (g) { return g.total; }), color: '#1f7ae0', fillColor: '#8fc0ee',
          pointColors: null }
      ],
      yMin: 0,
      yTick: function (v) { return v >= 1000 ? (v / 1000).toFixed(0) + 'k' : String(Math.round(v)); },
      tipTitle: function (i) { return labels[i]; },
      tipLabel: function (i, name, c) {
        return [T('القيمة: ', 'Value: ') + money(r.groups[i].total),
          T('النسبة: ', 'Share: ') + f(r.shares[i] * 100, 1) + '%'];
      },
      foot: function () {
        return '<span>' + T('استثمار', 'Invest') + ' <b>' + money(r.invest) + '</b></span><span>' + T('فشل', 'Failure') + ' <b>' + money(r.failure) + '</b></span>' +
          '<span>' + T('النسبة', 'Ratio') + ' <b>' + (r.pf !== null ? f(r.pf, 2) : '—') + ' : 1</b></span>';
      }
    });
  }
  function drawPareto(p) {
    var host = q('[data-cq-pareto]');
    if (!host) return;
    if (!p.rows.length) { host.innerHTML = '<div class="mt-empty">' + T('أدخل بنود التكلفة لعرض باريتو', 'Enter cost lines to see the Pareto') + '</div>'; return; }
    var top = p.rows.slice(0, 10);
    var labels = top.map(function (r, i) { return String(i + 1); });
    M.plot(host, {
      title: T('باريتو: أكبر 10 بنود في تكلفة الجودة', 'Pareto: the ten largest cost lines'),
      type: 'bar', labels: labels,
      datasets: [
        { label: T('القيمة', 'Value'), type: 'bar', data: top.map(function (r) { return r.value; }), color: '#1f7ae0', fillColor: '#8fc0ee', order: 2 },
        { label: T('التراكمي %', 'Cumulative %'), type: 'line', data: top.map(function (r) { return r.cum * 100; }), color: '#d92b2b', width: 1.8, radius: 2.4, y2: true, order: 1 }
      ],
      y2: { min: 0, max: 100, tick: function (v) { return f(v, 0) + '%'; } },
      yTick: function (v) { return v >= 1000 ? (v / 1000).toFixed(0) + 'k' : String(Math.round(v)); },
      tipTitle: function (i) { return top[i] ? (M.isEn() ? top[i].en : top[i].ar) : ''; },
      tipLabel: function (i, name) {
        if (!top[i]) return null;
        return [T('القيمة: ', 'Value: ') + money(top[i].value), T('النسبة: ', 'Share: ') + f(top[i].share * 100, 1) + '%',
          T('التراكمي: ', 'Cumulative: ') + f(top[i].cum * 100, 1) + '%'];
      },
      foot: function () {
        var first80 = 0;
        p.rows.forEach(function (r) { if (r.cum <= 0.8 + 1e-9) first80++; });
        return '<span>' + T('عدد البنود حتى 80%', 'lines to reach 80%') + ' <b>' + first80 + '</b></span><span>' + T('إجمالي البنود', 'lines with cost') + ' <b>' + p.rows.length + '</b></span>';
      }
    });
  }
  function drawProducts(pl) {
    var host = q('[data-cq-prod-chart]');
    if (!host) return;
    if (!pl.rows.length) { host.innerHTML = '<div class="mt-empty">' + T('أدخل بيانات المنتجات أو الخطوط', 'Enter the product or line data') + '</div>'; return; }
    var labels = pl.rows.map(function (r, i) { return r.name || ('#' + (i + 1)); });
    M.plot(host, {
      title: T('تكلفة الجودة كنسبة من مبيعات كل منتج', 'Cost of quality as a share of each product sales'),
      type: 'bar', labels: labels,
      datasets: [
        { label: T('تكلفة الجودة %', 'CoQ %'), type: 'bar', data: pl.rows.map(function (r) { return r.qci === null ? null : r.qci * 100; }), color: '#1f7ae0', fillColor: '#8fc0ee', order: 2 },
        { label: T('الفشل %', 'Failure %'), type: 'line', data: pl.rows.map(function (r) { return r.copq === null ? null : r.copq * 100; }), color: '#d92b2b', width: 1.8, radius: 2.6, order: 1 }
      ],
      yMin: 0,
      yTick: function (v) { return f(v, 0) + '%'; },
      tipTitle: function (i) { return labels[i]; },
      tipLabel: function (i, name, c) { return f(c.parsed.y, 2) + '%'; },
      foot: function () {
        return '<span>' + T('إجمالي المبيعات', 'Sales') + ' <b>' + money(pl.totals.sales) + '</b></span>' +
          '<span>' + T('إجمالي التكلفة', 'CoQ') + ' <b>' + money(pl.totals.total) + '</b></span>' +
          '<span>' + T('النسبة', 'Share') + ' <b>' + (pl.totals.qci !== null ? f(pl.totals.qci * 100, 2) + '%' : '—') + '</b></span>';
      }
    });
  }
  function drawTrend(tr) {
    var host = q('[data-cq-trend-chart]');
    if (!host) return;
    if (!tr.rows.length) { host.innerHTML = '<div class="mt-empty">' + T('أدخل فترات لمقارنة الاتجاه', 'Enter periods to see the trend') + '</div>'; return; }
    var labels = tr.rows.map(function (r) { return r.name; });
    M.plot(host, {
      title: T('تكلفة الجودة عبر الفترات', 'Cost of quality across periods'),
      type: 'bar', labels: labels,
      datasets: [
        { label: T('وقاية', 'Prevention'), type: 'bar', data: tr.rows.map(function (r) { return r.prevention; }), color: '#0f9d76', fillColor: '#7fd0b6', order: 4 },
        { label: T('تقييم', 'Appraisal'), type: 'bar', data: tr.rows.map(function (r) { return r.appraisal; }), color: '#1f7ae0', fillColor: '#8fc0ee', order: 4 },
        { label: T('فشل داخلي', 'Internal'), type: 'bar', data: tr.rows.map(function (r) { return r.internal; }), color: '#b45309', fillColor: '#e6b980', order: 4 },
        { label: T('فشل خارجي', 'External'), type: 'bar', data: tr.rows.map(function (r) { return r.external; }), color: '#d92b2b', fillColor: '#f0a3a3', order: 4 },
        { label: T('النسبة %', 'CoQ %'), type: 'line', data: tr.rows.map(function (r) { return r.qci === null ? null : r.qci * 100; }), color: '#0f172a', width: 2, radius: 3, y2: true, order: 1 }
      ],
      y2: { min: 0, beginAtZero: true, tick: function (v) { return f(v, 0) + '%'; } },
      yTick: function (v) { return v >= 1000 ? (v / 1000).toFixed(0) + 'k' : String(Math.round(v)); },
      tipTitle: function (i) { return labels[i]; },
      tipLabel: function (i, name, c) {
        if (name === T('النسبة %', 'CoQ %')) return f(c.parsed.y, 2) + '%';
        return money(c.parsed.y);
      },
      foot: function () {
        return (tr.slope === null ? '' : '<span>' + T('ميل النسبة', 'slope') + ' <b>' + f(tr.slope * 100, 3) + ' ' + T('نقطة/فترة', 'pt/period') + '</b></span><span>R² <b>' + f(tr.r2, 3) + '</b></span>') +
          (tr.first && tr.last ? '<span>' + T('من', 'from') + ' <b>' + (tr.first.qci !== null ? f(tr.first.qci * 100, 2) + '%' : '—') + '</b> ' + T('إلى', 'to') + ' <b>' + (tr.last.qci !== null ? f(tr.last.qci * 100, 2) + '%' : '—') + '</b></span>' : '');
      }
    });
  }
  function drawOptimum(op) {
    var host = q('[data-cq-opt-chart]');
    if (!host) return;
    var pts = op.points;
    var labels = pts.map(function (p) { return f(p.p, 0); });
    M.plot(host, {
      title: T('المستوى الاقتصادي للجودة: وقاية + فشل', 'Economic conformance level: prevention + failure'),
      sub: T('الخط الأسود هو الإجمالي — أدنى نقطة هي المستوى الأمثل', 'the dark line is the total - its lowest point is the optimum'),
      type: 'line', labels: labels,
      datasets: [
        { label: T('الإجمالي', 'Total'), data: pts.map(function (p) { return p.total; }), color: '#0f172a', width: 2.2, order: 1 },
        { label: T('الوقاية + التقييم', 'Prevention + appraisal'), data: pts.map(function (p) { return p.p; }), color: '#0f9d76', width: 1.6, order: 2 },
        { label: T('الفشل', 'Failure'), data: pts.map(function (p) { return p.fail; }), color: '#d92b2b', width: 1.6, dash: [5, 3], order: 2 }
      ],
      yMin: 0,
      yTick: function (v) { return v >= 1000 ? (v / 1000).toFixed(0) + 'k' : String(Math.round(v)); },
      xTick: function (v, i) { return i % 2 ? '' : v; },
      tipTitle: function (i) { return T('استثمار وقاية ', 'Prevention ') + money(pts[i] && pts[i].p); },
      tipLabel: function (i, name, c) {
        if (!pts[i]) return null;
        return [T('الإجمالي: ', 'Total: ') + money(pts[i].total), T('وقاية: ', 'Prevention: ') + money(pts[i].p), T('فشل: ', 'Failure: ') + money(pts[i].fail)];
      },
      foot: function () {
        return '<span>' + T('الأمثل', 'optimum') + ' <b>' + money(op.best.p) + '</b></span><span>' + T('أدنى إجمالي', 'min total') + ' <b>' + money(op.best.total) + '</b></span>' +
          '<span>' + T('الوضع الحالي', 'current') + ' <b>' + money(op.current.total) + '</b></span><span>' + T('الوفر الممكن', 'possible gain') + ' <b>' + money(op.gain) + '</b></span>';
      }
    });
  }

  /* ---------------- reading ---------------- */
  function reading(r, p, pl, tr) {
    var host = q('[data-cq-read]');
    if (!host) return;
    if (!r.total) { host.innerHTML = '<div class="mt-empty">' + T('أدخل بنود التكلفة والمبيعات لعرض القراءة', 'Enter the cost lines and sales to see the reading') + '</div>'; return; }
    var top = p.rows[0];
    var what = T('إجمالي تكلفة الجودة ' + money(r.total) + '، أي ' + (r.qciPct !== null ? f(r.qciPct, 2) + '% من المبيعات' : 'بدون مبيعات محددة') +
      '. منها ' + money(r.failure) + ' تكلفة فشل (' + (r.failureShare !== null ? f(r.failureShare * 100, 1) : '—') + '% من التكلفة) و' + money(r.invest) + ' استثمار في المنع والفحص.',
      'Total cost of quality is ' + money(r.total) + (r.qciPct !== null ? ', or ' + f(r.qciPct, 2) + '% of sales' : '') +
      ': ' + money(r.failure) + ' of failure cost (' + (r.failureShare !== null ? f(r.failureShare * 100, 1) : '—') + '% of the total) and ' + money(r.invest) + ' invested in prevention and appraisal.');
    var level = 'ok', badge = T('تحت السيطرة', 'In hand');
    if (r.qciPct !== null) {
      if (r.qciPct > 15) { level = 'bad'; badge = T('مرتفعة', 'High'); }
      else if (r.qciPct > 8) { level = 'warn'; badge = T('تحت المراقبة', 'Watch'); }
    }
    if (r.failureShare !== null && r.failureShare > 0.5) { if (level === 'ok') { level = 'warn'; badge = T('الفشل غالب', 'Failure-dominated'); } }
    var cause, action;
    if (r.failureShare !== null && r.failureShare > 0.6) {
      cause = T('الفشل بياكل ' + f(r.failureShare * 100, 0) + '% من تكلفة الجودة' + (top ? '، وأكبر بند فيه «' + (M.isEn() ? top.en : top.ar) + '» بـ ' + money(top.value) : '') + '. النسبة دي معناها إن المال بيتصرف بعد ما العيب بيحصل، مش قبلها.',
        'Failure takes ' + f(r.failureShare * 100, 0) + '% of the cost of quality' + (top ? ', and the largest line is "' + (M.isEn() ? top.en : top.ar) + '" at ' + money(top.value) : '') + '. That share means the money is spent after defects happen, not before.');
      action = T('ابدأ من أكبر بند فشل: حلّل أسبابه الجذرية، وحوّل جزء من المبلغ المصروف على الفشل إلى منع (تدريب، صيانة وقائية، ضبط عملية). القاعدة العملية: كل جنيه في المنع لازم يوفّر أكتر من جنيه في الفشل داخل نفس السنة.',
        'Start from the largest failure line: root-cause it, then move part of the failure spend into prevention (training, preventive maintenance, process control). The practical rule: every pound of prevention has to save more than a pound of failure within the same year.');
    } else if (r.failureShare !== null && r.failureShare < 0.3) {
      cause = T('الفشل ' + f(r.failureShare * 100, 0) + '% بس من التكلفة، والاستثمار في المنع والفحص هو الأكبر. النظام ناضج، لكن راجع هل الفحص نفسه بيضيف قيمة ولا بيغطي على مشكلة مش محلولة.',
        'Failure is only ' + f(r.failureShare * 100, 0) + '% of the cost, and prevention plus appraisal dominates. The system is mature, but check whether the appraisal work adds value or is covering an unsolved problem.');
      action = T('راجع بنود الفحص والتقييم: أي بند مش بيمنع عيبًا ولا بيكشفه قبل الخروج، فهو تكلفة بلا عائد. حوّل جزءًا منه إلى منع، وأعد قياس النسبة بعد ربع سنة.',
        'Review the appraisal lines: any line that neither prevents a defect nor catches one before it leaves is cost without return. Move part of it to prevention and re-measure the ratio after a quarter.');
    } else {
      cause = T('النسبة بين الفشل والاستثمار ' + (r.pf !== null ? f(r.pf, 2) : '—') + ' : 1، أي أن كل وحدة استثمار في المنع والفحص يقابلها ' + (r.pf !== null ? f(r.pf, 2) : '—') + ' في الفشل. التوازن ده هو اللي بيحدد هل تزود المنع ولا تقلل الفحص.',
        'Failure to investment is ' + (r.pf !== null ? f(r.pf, 2) : '—') + ' : 1: every unit spent on prevention and appraisal meets ' + (r.pf !== null ? f(r.pf, 2) : '—') + ' of failure. That balance decides whether to raise prevention or cut appraisal.');
      action = T('استخدم تبويب «المستوى الأمثل»: حرّك استثمار المنع وشوف أين تصل التكلفة الكلية لأقل قيمة، ثم اختبر التغيير على بند واحد قبل تعميمه.',
        'Use the economic conformance tab: move the prevention spend and see where the total cost is lowest, then test the change on one line before rolling it out.');
    }
    var note = T('التكلفة الخفية المقدّرة (بمضاعف ' + r.hiddenFactor + '×) ' + money(r.hidden) + ' إضافية على الفشل المسجّل. ولو انخفض الفشل ' + f(r.reducePct, 0) + '% بالاستثمار في المنع، الوفر السنوي المتوقع ' + money(r.reduction) + '.',
      'Estimated hidden cost at a ' + r.hiddenFactor + 'x multiplier is a further ' + money(r.hidden) + ' on top of recorded failure. If failure drops ' + f(r.reducePct, 0) + '% through prevention, the expected annual saving is ' + money(r.reduction) + '.');
    if (tr && tr.slope !== null && tr.rows.length >= 3) {
      note += ' ' + T('اتجاه النسبة ' + (tr.slope < 0 ? 'نازل' : 'صاعد') + ' بمقدار ' + f(Math.abs(tr.slope * 100), 3) + ' نقطة في الفترة (R² = ' + f(tr.r2, 2) + ').',
        'The ratio trend is ' + (tr.slope < 0 ? 'falling' : 'rising') + ' by ' + f(Math.abs(tr.slope * 100), 3) + ' points per period (R² = ' + f(tr.r2, 2) + ').');
    }
    host.innerHTML = M.reading({ level: level, badge: badge, head: r.qciPct !== null ? 'CoQ ' + f(r.qciPct, 1) + '%' : money(r.total), what: what, cause: cause, action: action, note: note });
  }

  function sessionText(r, p, pl, tr, op) {
    function pad(s, n) { s = String(s); while (s.length < n) s += ' '; return s; }
    var s = 'Cost of Quality — PAF Summary\n' + '='.repeat(44) + '\n\n';
    s += '  ' + pad('Line', 34) + pad('Cost', 12) + '% of CoQ\n';
    r.groups.forEach(function (g, i) {
      s += '  ' + pad((M.isEn() ? g.en : g.ar), 34) + pad(money(g.total), 12) + f(r.shares[i] * 100, 2) + '%\n';
    });
    s += '  ' + pad('Total cost of quality', 34) + pad(money(r.total), 12) + '100.00%\n';
    s += '  ' + pad('Cost of poor quality (COPQ)', 34) + pad(money(r.failure), 12) + (r.total ? f(r.failure / r.total * 100, 2) : '-') + '%\n\n';
    if (r.sales) s += '  ' + pad('Net sales', 34) + money(r.sales) + '\n' + '  ' + pad('CoQ as % of sales', 34) + f(r.qciPct, 2) + '%\n';
    if (r.units) s += '  ' + pad('Units produced', 34) + money(r.units) + '\n' + '  ' + pad('CoQ per unit', 34) + f(r.costPerUnit, 3) + '\n';
    if (r.costPerGoodUnit) s += '  ' + pad('CoQ per good unit', 34) + f(r.costPerGoodUnit, 3) + '\n';
    s += '  ' + pad('Prevention + appraisal', 34) + money(r.invest) + '\n' + '  ' + pad('Failure / investment ratio', 34) + (r.pf !== null ? f(r.pf, 2) : '-') + '\n';
    s += '  ' + pad('Hidden cost estimate (' + r.hiddenFactor + 'x)', 34) + money(r.hidden) + '\n';
    if (p.rows.length) {
      s += '\n  Pareto (top 8)\n';
      p.rows.slice(0, 8).forEach(function (row, i) {
        s += '  ' + pad((i + 1) + '. ' + (M.isEn() ? row.en : row.ar), 40) + pad(money(row.value), 12) + f(row.cum * 100, 1) + '% cum\n';
      });
    }
    if (pl.rows.length) {
      s += '\n  By product / line\n';
      pl.rows.forEach(function (row) {
        s += '  ' + pad(row.name || '-', 26) + pad(money(row.total), 12) + (row.qci !== null ? f(row.qci * 100, 2) + '% of sales' : '-') + '\n';
      });
    }
    if (tr.rows.length) {
      s += '\n  Trend\n';
      tr.rows.forEach(function (row) {
        s += '  ' + pad(row.name, 10) + pad(money(row.total), 12) + (row.qci !== null ? f(row.qci * 100, 2) + '%' : '-') + '\n';
      });
      if (tr.slope !== null) s += '  slope ' + f(tr.slope * 100, 4) + ' points/period, R2 ' + f(tr.r2, 3) + '\n';
    }
    if (op) s += '\n  Economic conformance level\n  current ' + money(op.current.total) + ' -> optimum ' + money(op.best.total) + ' at prevention ' + money(op.best.p) + '\n';
    return s;
  }

  /* the 32 cost lines come from the core so every label has an Arabic and an
     English form; the values already typed are carried across a language change */
  function buildGrid() {
    var host = q('[data-cq-grid]');
    if (!host) return;
    var cur = {};
    M.qa('[data-cq-i]', host).forEach(function (el) { cur[el.getAttribute('data-cq-i')] = el.value; });
    var idx = 0;
    host.innerHTML = (C.GROUPS || []).map(function (g) {
      var fields = g.items.map(function (it) {
        var i = idx++;
        var name = T(it.ar, it.en);
        return '<div class="mt-field" style="margin-block-end:4px"><span style="font-size:11px;font-weight:500">' + M.esc(name) +
          '</span><input class="mt-inp" inputmode="decimal" data-cq-i="' + i + '" placeholder="0" aria-label="' + M.esc(name) + '"' +
          (cur[i] !== undefined && cur[i] !== '' ? ' value="' + M.esc(cur[i]) + '"' : '') + '></div>';
      }).join('');
      return '<fieldset class="cq__group cq__group--' + g.key + '" style="border:1px solid var(--mt-line);border-radius:12px;padding:10px 12px;background:#fff;margin:0">' +
        '<legend style="font-size:12px;font-weight:800;color:#0f172a;padding:0 6px">' + M.esc(T(g.ar, g.en)) + '</legend>' + fields + '</fieldset>';
    }).join('');
  }

  function render() {
    M.localize(q('#coq'));
    var pa = params();
    var r = C.summarize(items(), pa);
    var p = C.pareto(items());
    var pl = C.lines(readProducts());
    var tr = C.trend(readPeriods());
    var pEl = q('[data-cqopt="p"]'), fEl = q('[data-cqopt="f"]'), eEl = q('[data-cqopt="e"]');
    if (pEl && !pEl.value) pEl.value = Math.round(r.invest);
    if (fEl && !fEl.value) fEl.value = Math.round(r.failure);
    var op = C.optimum({ p: parseFloat(pEl && pEl.value) || r.invest || 1, f: parseFloat(fEl && fEl.value) || r.failure || 0, e: parseFloat(eEl && eEl.value) || 0.5 });

    var kp = q('[data-cq-kpis]');
    if (kp) {
      kp.innerHTML = M.kpis([
        [T('تكلفة الجودة', 'CoQ'), money(r.total), T('كل البنود', 'all lines')],
        [T('من المبيعات', '% of sales'), r.qciPct !== null ? f(r.qciPct, 2) + '%' : '—', '', r.qciPct > 15 ? 'is-bad' : r.qciPct > 8 ? 'is-warn' : 'is-ok'],
        ['COPQ', money(r.failure), T('فشل داخلي + خارجي', 'internal + external')],
        [T('نسبة الفشل', 'Failure share'), r.failureShare !== null ? f(r.failureShare * 100, 1) + '%' : '—', '', r.failureShare > 0.6 ? 'is-bad' : r.failureShare < 0.3 ? 'is-ok' : ''],
        [T('استثمار', 'Invest'), money(r.invest), T('منع + فحص', 'prevention + appraisal')],
        [T('فشل : استثمار', 'Failure : invest'), r.pf !== null ? f(r.pf, 2) : '—', ''],
        [T('تكلفة الوحدة', 'Per unit'), r.costPerUnit !== null ? f(r.costPerUnit, 2) : '—', ''],
        [T('خفية مقدّرة', 'Hidden'), money(r.hidden), '× ' + r.hiddenFactor]
      ]);
    }
    drawGroups(r); drawPareto(p); drawProducts(pl); drawTrend(tr); drawOptimum(op);
    reading(r, p, pl, tr);

    var pt = q('[data-cq-prod-table]');
    if (pt) {
      pt.innerHTML = pl.rows.length ? M.table([T('المنتج/الخط', 'Product'), T('المبيعات', 'Sales'), T('تكلفة الجودة', 'CoQ'), T('CoQ %', 'CoQ %'), T('الفشل %', 'Failure %')],
        pl.rows.map(function (row) {
          return [row.name || '—', money(row.sales), money(row.total), row.qci !== null ? f(row.qci * 100, 2) + '%' : '—', row.copq !== null ? f(row.copq * 100, 2) + '%' : '—'];
        }).concat([[T('الإجمالي', 'Total'), money(pl.totals.sales), money(pl.totals.total), pl.totals.qci !== null ? f(pl.totals.qci * 100, 2) + '%' : '—', pl.totals.copq !== null ? f(pl.totals.copq * 100, 2) + '%' : '—']]),
        { caption: T('مقارنة المنتجات تكشف اللي بيولّد الفشل: منتج بنسبة فشل أعلى من المتوسط هو أول مكان للتحسين، ومش بالضرورة أكبر منتج.', 'Comparing products exposes where failure comes from: a product above the average failure share is the first place to improve, and not necessarily the largest one.') }) : '';
    }
    var ot = q('[data-cq-opt-out]');
    if (ot) {
      ot.innerHTML = M.kpis([
        [T('الوضع الحالي', 'Current'), money(op.current.total), T('وقاية + فشل', 'prevention + failure')],
        [T('الأمثل', 'Optimum'), money(op.best.total), T('عند وقاية ', 'at prevention ') + money(op.best.p), 'is-ok'],
        [T('الوفر الممكن', 'Possible gain'), money(op.gain), op.gainPct !== null ? f(op.gainPct * 100, 1) + '%' : ''],
        [T('نسبة الوقاية للفشل', 'Prevention : failure'), op.bestRatio !== null ? f(op.bestRatio, 2) : '—', T('عند المستوى الأمثل', 'at the optimum')]
      ]) + '<p class="mt-note" style="margin-block-start:8px">' + T('الموديل: الفشل = الفشل الحالي × (الاستثمار الحالي ÷ الاستثمار الجديد)^المرونة. المرونة 0.5 معناها أن مضاعفة الاستثمار في المنع تنصّف الفشل تقريبًا. ده تقدير بافتراض صريح، مش وعد — غيّر المرونة وشوف القرار بيتغير ولا لأ.',
        'Model: failure = current failure x (current prevention / new prevention)^elasticity. An elasticity of 0.5 means doubling prevention roughly halves failure. It is an estimate on an explicit assumption, not a promise: change the elasticity and see whether the decision changes.') + '</p>';
    }
    var sess = q('[data-cq-session]');
    if (sess) sess.innerHTML = r.total ? M.session(sessionText(r, p, pl, tr, op)) : '<div class="mt-empty">' + T('لا توجد نتيجة بعد', 'No result yet') + '</div>';
    var card = q('#coq');
    if (card) card.setAttribute('data-result', r.total ? sessionText(r, p, pl, tr, op) : '');
    save();
  }

  function save() {
    try {
      var vals = {};
      for (var i = 0; i < 32; i++) { var el = q('[data-cq-i="' + i + '"]'); if (el) vals[i] = el.value; }
      localStorage.setItem(KEY, JSON.stringify({ v: vals, p: params() }));
    } catch (e) {}
  }
  function load() {
    try {
      var o = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!o) return false;
      if (o.v) Object.keys(o.v).forEach(function (k) { var el = q('[data-cq-i="' + k + '"]'); if (el) el.value = o.v[k]; });
      if (o.p) Object.keys(o.p).forEach(function (k) { var el = q('[data-cq="' + k + '"]'); if (el && o.p[k] !== '') el.value = o.p[k]; });
      return true;
    } catch (e) { return false; }
  }

  function bind() {
    var card = q('#coq');
    if (!card || card.getAttribute('data-mt-bound')) return;
    card.setAttribute('data-mt-bound', '1');
    M.langSwitch(q('[data-mt-lang]'));
    buildGrid();
    M.onLang(function () { M.keepInputs(q('#coq'), function () { buildGrid(); render(); }); render(); });
    var had = load();
    M.mountTabs(q('[data-cq-tabs]'), [
      { key: 'sum', label: T('ملخص PAF', 'PAF summary') },
      { key: 'prod', label: T('بالمنتج / الخط', 'By product') },
      { key: 'trend', label: T('الاتجاه', 'Trend') },
      { key: 'opt', label: T('المستوى الأمثل', 'Economic level') },
      { key: 'session', label: T('الجلسة', 'Session') }
    ]);
    card.addEventListener('input', function (e) {
      if (e.target.matches && e.target.matches('[data-cq],[data-cq-i],[data-cq-p],[data-cq-t],[data-cqopt]')) render();
    });
    M.on(q('[data-cq-example]'), 'click', function () {
      qa('[data-cq-i]').forEach(function (el) { el.value = ''; });
      Object.keys(EXAMPLE.lines).forEach(function (k) { var el = q('[data-cq-i="' + k + '"]'); if (el) el.value = String(EXAMPLE.lines[k]); });
      ['sales', 'units', 'goodUnits', 'factor', 'reduce'].forEach(function (k) { var el = q('[data-cq="' + k + '"]'); if (el) el.value = String(EXAMPLE[k]); });
      fillProducts(PRODUCTS); fillPeriods(PERIODS);
      var pEl = q('[data-cqopt="p"]'), fEl = q('[data-cqopt="f"]');
      if (pEl) pEl.value = '9185';
      if (fEl) fEl.value = '4847';
      render();
    });
    M.on(q('[data-cq-clear]'), 'click', function () {
      qa('[data-cq-i]').forEach(function (el) { el.value = ''; });
      qa('[data-cq]').forEach(function (el) { el.value = ''; });
      qa('[data-cqopt]').forEach(function (el) { el.value = ''; });
      qa('[data-cq-p],[data-cq-t]').forEach(function (el) { el.value = ''; });
      render();
    });
    M.on(q('[data-copy]'), 'click', function () {
      var txt = card.getAttribute('data-result') || '';
      if (navigator.clipboard) navigator.clipboard.writeText(txt);
      var self = this, old = self.innerHTML;
      self.textContent = T('اتنسخ', 'Copied');
      setTimeout(function () { self.innerHTML = old; }, 1600);
    });
    M.on(q('[data-print]'), 'click', function () { window.print(); });
    document.addEventListener('langchange', render);
    if (!had) {
      Object.keys(EXAMPLE.lines).forEach(function (k) { var el = q('[data-cq-i="' + k + '"]'); if (el) el.value = String(EXAMPLE.lines[k]); });
      ['sales', 'units', 'goodUnits', 'factor', 'reduce'].forEach(function (k) { var el = q('[data-cq="' + k + '"]'); if (el) el.value = String(EXAMPLE[k]); });
      fillProducts(PRODUCTS); fillPeriods(PERIODS);
      var pEl = q('[data-cqopt="p"]'), fEl = q('[data-cqopt="f"]');
      if (pEl) pEl.value = '9185';
      if (fEl) fEl.value = '4847';
    } else {
      fillProducts(PRODUCTS); fillPeriods(PERIODS);
    }
    render();
  }
  function fillProducts(rows) {
    rows.forEach(function (row, i) {
      ['name', 'sales', 'prevention', 'appraisal', 'internal', 'external'].forEach(function (k) {
        var el = q('[data-cq-p="' + i + '-' + k + '"]');
        if (el) el.value = k === 'name' ? T(row.name, row.nameEn || row.name) : (row[k] === undefined ? '' : String(row[k]));
      });
    });
  }
  function fillPeriods(rows) {
    rows.forEach(function (row, i) {
      ['name', 'sales', 'prevention', 'appraisal', 'internal', 'external'].forEach(function (k) {
        var el = q('[data-cq-t="' + i + '-' + k + '"]');
        if (el) el.value = k === 'name' ? T(row.name, row.nameEn || row.name) : (row[k] === undefined ? '' : String(row[k]));
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();
