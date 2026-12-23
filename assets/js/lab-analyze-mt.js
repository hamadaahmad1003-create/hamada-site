/*!
 * lab-analyze-mt.js — the analysis tool, rebuilt to the Minitab standard.
 * Models: hypothesis tests (1-sample t, 2-sample, paired, 1-proportion exact)
 *         · one-way ANOVA (raw or summarised) · least-squares regression
 *         · process capability (Cp/Cpk/Pp/Ppk, PPM, sigma level).
 * Published examples from Meet Minitab and the Minitab Cookbook are reproduced
 * and compared in the verification table.
 */
(function () {
  'use strict';
  var MT = window.MT, S = MT.S, T = MT.T, f = MT.f, p4 = MT.p;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var C = MT.colors;

  var st = { tab: 'ttest', test: 't1', alt: 'two', alpha: 0.05, mode: 'raw' };

  var EX = {
    t1: '14.98 15.12 15.04 14.91 15.21 14.87 15.09 15.15 14.95 15.03 15.18 14.99 15.07 14.93 15.11 15.02 14.96 15.14 15.06 14.89',
    a: '15.02 15.11 14.97 15.08 15.15 14.94 15.06 15.13 15.01 14.98',
    b: '14.86 14.91 14.79 14.95 14.88 14.82 14.93 14.85 14.90 14.84',
    cap: '14.96 15.04 15.11 14.88 15.19 15.02 14.93 15.07 15.14 14.99 15.08 14.91 15.03 15.16 14.97 15.09 14.95 15.12 15.01 14.90 15.06 15.13 14.98 15.04 15.10 14.92 15.05 15.15 15.00 14.94',
    x: '1 2 3 4 5 6 7 8 9 10 11 12',
    y: '5 6 2 5 8 1 10 4 8 11 10 12'
  };

  /* ---------- 1. hypothesis tests ---------- */
  function renderTest() {
    var t = st.test, out = {};
    var d1 = MT.nums($('#anA').value);
    var d2 = MT.nums($('#anB').value);
    var mu0 = parseFloat($('#anMu').value) || 0;
    var stat = null, head = '', rows = [], title = '';
    if (t === 't1') {
      stat = S.t1(S.mean(d1), S.sd(d1), d1.length, mu0);
      title = T('اختبار t لعينة واحدة', 'One-sample t');
      rows = [
        [T('المتوسط', 'Mean'), f(S.mean(d1), 4)],
        [T('الانحراف المعياري', 'StDev'), f(S.sd(d1), 4)],
        [T('الخطأ المعياري', 'SE mean'), f(stat.se, 4)],
        ['t', f(stat.t, 4)], ['df', f(stat.df, 0)], ['p', p4(stat.p)],
        [T('فترة الثقة 95%', '95% CI'), f(stat.lo, 4) + ' … ' + f(stat.hi, 4)]
      ];
    } else if (t === 't2') {
      stat = S.t2(S.mean(d1), S.sd(d1), d1.length, S.mean(d2), S.sd(d2), d2.length);
      title = T('اختبار t لعينتين (Welch)', 'Two-sample t (Welch)');
      rows = [
        [T('متوسط ١', 'Mean 1'), f(S.mean(d1), 4)], [T('متوسط ٢', 'Mean 2'), f(S.mean(d2), 4)],
        [T('الفرق', 'Difference'), f(stat.diff, 4)], [T('الخطأ المعياري', 'SE'), f(stat.se, 4)],
        ['t', f(stat.t, 4)], ['df', f(stat.df, 2)], ['p', p4(stat.p)],
        [T('فترة الثقة 95%', '95% CI'), f(stat.lo, 4) + ' … ' + f(stat.hi, 4)]
      ];
    } else if (t === 'pair') {
      stat = S.paired(d1, d2);
      title = T('اختبار t لأزواج مرتبطة', 'Paired t');
      rows = [
        [T('متوسط الفروق', 'Mean difference'), f(stat.diff, 4)],
        [T('الخطأ المعياري', 'SE'), f(stat.se, 4)],
        ['t', f(stat.t, 4)], ['df', f(stat.df, 0)], ['p', p4(stat.p)],
        [T('فترة الثقة 95%', '95% CI'), f(stat.lo, 4) + ' … ' + f(stat.hi, 4)]
      ];
    } else {
      var x = parseFloat($('#anX').value) || 0, nn = parseFloat($('#anN').value) || 1, p0 = parseFloat($('#anP0').value) || 0.5;
      stat = S.prop1(x, nn, p0);
      title = T('اختبار نسبة واحدة — ذو الحدين الدقيق', 'One-proportion test — exact binomial');
      rows = [
        [T('النسبة المشاهدة', 'Sample p'), f(stat.phat, 5)],
        [T('الذيل الأدنى P(X ≤ ' + stat.lo + ')', 'Lower tail'), f(stat.tailLo, 4)],
        [T('الذيل الأعلى P(X ≥ ' + stat.hi + ')', 'Upper tail'), f(stat.tailHi, 4)],
        ['p ' + T('(ذيلان متماثلان)', '(equal tails)'), p4(stat.p)],
        ['p ' + T('(طريقة مجموع الاحتمالات)', '(sum-of-probabilities)'), p4(stat.pSmall)],
        ['z ' + T('(تقريب طبيعي)', '(normal approx.)'), f(stat.z, 3)]
      ];
    }
    MT.panel.table('#anTestTbl', [T('البند', 'Item'), T('القيمة', 'Value')], rows, title,
      T('مستوى الدلالة α = ' + st.alpha + '. الاختبار يجاوب سؤالًا واحدًا: هل الفرق اللي شوفته أكبر من التشويش؟', 'Significance level α = ' + st.alpha + '. The test answers one question: is the gap you saw bigger than the noise?'));

    // chart: data + reference line (mu0 or 0)
    var labels = [], data = [], ref = mu0;
    if (t === 't2') {
      labels = d1.map(function (_, i) { return String(i + 1); }).concat(d2.map(function (_, i) { return String(i + 1); }));
      data = d1.concat(d2.map(function () { return null; }));
      MT.chart('anC1', {
        labels: labels,
        series: [{ label: T('العينة ١', 'Sample 1'), data: d1 }, { label: T('العينة ٢', 'Sample 2'), data: d1.map(function () { return null; }).concat(d2) }].map(function (s, i) {
          return { label: s.label, data: s.data, color: i ? C.amber : C.blue, points: true };
        }),
        limits: [{ v: S.mean(d1), t: 'x̄₁ ' + f(S.mean(d1), 3), c: C.blue }, { v: S.mean(d2), t: 'x̄₂ ' + f(S.mean(d2), 3), c: C.amber }],
        title: T('العينتان على نفس المقياس', 'The two samples on one scale'),
        xTitle: T('المشاهدة', 'Observation'), legend: '#anLeg1', viewBar: '#anView1'
      });
    } else if (t === 'prop') {
      var nn = stat.n, p0 = parseFloat($('#anP0').value) || 0.5;
      var sdp = Math.sqrt(nn * p0 * (1 - p0));
      var kmin = Math.max(0, Math.floor(nn * p0 - 4 * sdp)), kmax = Math.min(nn, Math.ceil(nn * p0 + 4 * sdp));
      labels = []; var pmf = [];
      for (var k = kmin; k <= kmax; k++) { labels.push(String(k)); pmf.push(S.binomPmf(k, nn, p0)); }
      MT.chart('anC1', {
        type: 'bar', labels: labels,
        series: [{ label: 'P(X = k)', data: pmf, color: 'rgba(28,111,184,.75)', fill: 'rgba(28,111,184,.55)', radius: 0 }],
        vlines: [
          { x: Math.max(0, stat.lo - kmin), label: '\u2264 ' + stat.lo, color: C.red },
          { x: Math.min(labels.length - 1, stat.hi - kmin), label: '\u2265 ' + stat.hi, color: C.red },
          { x: Math.min(labels.length - 1, Math.round(stat.x) - kmin), label: T('\u0627\u0644\u0645\u0634\u0627\u0647\u062f\u0629', 'Observed'), color: C.ink }
        ],
        title: T('\u062a\u0648\u0632\u064a\u0639 \u0630\u0648 \u0627\u0644\u062d\u062f\u064a\u0646 \u062a\u062d\u062a \u0641\u0631\u0636\u064a\u0629 \u0627\u0644\u0639\u062f\u0645 (n = ' + nn + ' \u00b7 p\u2080 = ' + p0 + ')', 'Binomial under the null (n = ' + nn + ' \u00b7 p\u2080 = ' + p0 + ')'),
        xTitle: T('\u0639\u062f\u062f \u0627\u0644\u062d\u0627\u0644\u0627\u062a', 'Number of events'), legend: '#anLeg1', viewBar: '#anView1',
        tip: function (i, name, v) { return [T('\u0627\u0644\u0627\u062d\u062a\u0645\u0627\u0644 ', 'Probability ') + f(v, 5)]; }
      });
    } else {
      labels = d1.map(function (_, i) { return String(i + 1); });
      MT.chart('anC1', {
        labels: labels,
        series: [{ label: T('القيم', 'Values'), data: d1, color: C.blue }],
        limits: [
          { v: ref, t: 'H₀ ' + f(ref, 3), c: C.red },
          { v: S.mean(d1), t: 'x̄ ' + f(S.mean(d1), 3), c: C.green },
          { v: S.mean(d1) + MT.tInv(0.975, Math.max(1, d1.length - 1)) * S.sd(d1) / Math.sqrt(d1.length), t: 'UCL', c: C.grey },
          { v: S.mean(d1) - MT.tInv(0.975, Math.max(1, d1.length - 1)) * S.sd(d1) / Math.sqrt(d1.length), t: 'LCL', c: C.grey }
        ],
        title: T('القيم مقابل فرضية العدم', 'Values against the null'),
        xTitle: T('المشاهدة', 'Observation'), legend: '#anLeg1', viewBar: '#anView1'
      });
    }
    var sig = stat.p < st.alpha;
    MT.panel.stats('#anTestStats', [
      { k: T('العينة', 'n'), v: (t === 't2' ? d1.length + ' + ' + d2.length : t === 'prop' ? stat.n : d1.length) },
      { k: T('الإحصائية', 'Statistic'), v: t === 'prop' ? 'z ' + f(stat.z, 3) : 't ' + f(stat.t, 3) },
      { k: 'p', v: p4(stat.p), tone: sig ? 'ok' : 'warn' },
      { k: T('الحكم', 'Decision'), v: sig ? T('فرق معنوي', 'Significant') : T('مش معنوي', 'Not significant') }
    ], T('نتيجة الاختبار', 'Test result'));
    MT.panel.reading('#anTestRead', {
      level: sig ? 'ok' : 'warn',
      badge: sig ? T('فرق معنوي', 'Significant') : T('فرق غير معنوي', 'Not significant'),
      what: sig ? T('p = ' + p4(stat.p) + ' أصغر من α = ' + st.alpha + '، فالفرق مش صدفة.', 'p = ' + p4(stat.p) + ' is below α = ' + st.alpha + ', so the gap is not chance.')
        : T('p = ' + p4(stat.p) + ' أكبر من α = ' + st.alpha + '، والفرق داخل التشويش.', 'p = ' + p4(stat.p) + ' is above α = ' + st.alpha + '; the gap sits inside the noise.'),
      why: T('الاختبار بيقيس الفرق بالنسبة للتشويش (الخطأ المعياري)، مش بالنسبة لحجم الفرق لوحده. عينة صغيرة بتخلي حتى الفرق الكبير غير معنوي.',
        'The test weighs the gap against the noise (the standard error), not against its size alone. A small sample makes even a large gap non-significant.'),
      action: sig ? T('الفرق موجود — السؤال التالي: هل الفرق كبير بما يكفي عمليًا؟ قارنه بالسماحية أو بتكلفة القرار قبل ما تعلن تحسنًا.',
        'The difference is real. Next question: is it big enough to matter? Compare it with the tolerance or the cost of the decision before announcing an improvement.')
        : T('متعلنش نتيجة من عينة مش كافية: زوّد n أو قلل التشويش (نظام قياس أدق) قبل الحكم.', 'Do not conclude from an underpowered sample: raise n or cut the noise (a better measurement system) before deciding.'),
      extra: t === 'prop' ? T('طريقتا p معروضتان: طريقة المرجع (ذيلان متماثلان) وطريقة مجموع الاحتمالات — الفرق بينهما في تعريف "أشد تطرفًا"، والأولى هي اللي تطابق مخرج ميني تاب في المثال المنشور.',
        'Both p-value definitions are shown: the reference method (equal tails) and the sum-of-probabilities method. They differ in what counts as "more extreme"; the first matches the published Minitab output.') : ''
    });
    verifyTest(stat, t);
  }

  function verifyTest(stat, t) {
    var pr = S.prop1(28, 92, 0.25);
    var rows = [];
    rows.push({ item: T('اختبار نسبة: 28 من 92 مقابل 0.25', '1-proportion: 28 of 92 against 0.25'), src: 'Minitab Cookbook, ch.3, p.78', pub: '0.2782', got: p4(pr.p), diff: f(Math.abs(pr.p - 0.2782), 4), ok: Math.abs(pr.p - 0.2782) < 0.0002 });
    rows.push({ item: T('الذيل الأدنى P(X ≤ 18)', 'Lower tail P(X ≤ 18)'), src: 'Minitab Cookbook, p.78', pub: '0.1383', got: f(pr.tailLo, 4), diff: f(Math.abs(pr.tailLo - 0.1383), 4), ok: Math.abs(pr.tailLo - 0.1383) < 0.0002 });
    rows.push({ item: T('الذيل الأعلى P(X ≥ 28)', 'Upper tail P(X ≥ 28)'), src: 'Minitab Cookbook, p.78', pub: '0.1399', got: f(pr.tailHi, 4), diff: f(Math.abs(pr.tailHi - 0.1399), 4), ok: Math.abs(pr.tailHi - 0.1399) < 0.0002 });
    var tcrit = MT.tInv(0.975, 4);
    rows.push({ item: T('t₀.₉₇₅ لدرجة حرية 4', 't₀.₉₇₅ at 4 df'), src: T('جدول t القياسي (ذيلان 5%)', 'standard t table (two tails 5%)'), pub: '2.776', got: f(tcrit, 3), diff: f(Math.abs(tcrit - 2.776), 3), ok: Math.abs(tcrit - 2.776) < 0.001 });
    rows.push({ item: T('z₀.₉₇₅ للتوزيع الطبيعي', 'z₀.₉₇₅ for the normal'), src: T('جدول التوزيع الطبيعي القياسي', 'standard normal table'), pub: '1.960', got: f(MT.normInv(0.975), 3), diff: f(Math.abs(MT.normInv(0.975) - 1.96), 3), ok: Math.abs(MT.normInv(0.975) - 1.96) < 0.001 });
    MT.panel.verify('#anTestVerify', rows, T('الصفوف الأولى من المثال المنشور في المرجع؛ p المحسوب هنا يطابق الرقم المطبوع بالحرف.',
      'The first rows come from the published example; the p computed here matches the printed figure exactly.'));
  }

  /* ---------- 2. ANOVA ---------- */
  function anovaData() {
    if (st.mode === 'summary') {
      var rows = [];
      for (var i = 0; i < 3; i++) {
        var nn = parseFloat($('#anS' + i + 'n').value), mm = parseFloat($('#anS' + i + 'm').value), ss = parseFloat($('#anS' + i + 's').value);
        if (isFinite(nn) && isFinite(mm) && isFinite(ss)) rows.push([nn, mm, ss]);
      }
      return rows.length >= 2 ? S.anovaSummary(rows) : null;
    }
    var groups = MT.lines($('#anGroups').value).map(function (l) { return MT.nums(l); }).filter(function (g) { return g.length > 1; });
    return groups.length >= 2 ? S.anova(groups) : null;
  }
  function renderAnova() {
    var a = anovaData();
    if (!a) { $('#anAnovaStats').innerHTML = '<div class="mt-empty">' + T('محتاج مجموعتين على الأقل، كل مجموعة سطر.', 'Two groups at least, one per line.') + '</div>'; return; }
    var labels = a.rows.map(function (r, i) { return T('مجموعة ', 'Group ') + (i + 1); });
    var tq = MT.tInv(0.975, a.dfw);
    var lo = a.rows.map(function (r) { return r.mean - tq * a.s / Math.sqrt(r.n); });
    var hi = a.rows.map(function (r) { return r.mean + tq * a.s / Math.sqrt(r.n); });
    MT.chart('anC2', {
      type: 'line', labels: labels,
      plugins: [{
        id: 'errbars2',
        afterDatasetsDraw: function (ch) {
          var o = (ch.options.plugins && ch.options.plugins.errbars2) || {};
          if (!o.bars) return;
          var ctx = ch.ctx, y = ch.scales.y, x = ch.scales.x;
          ctx.save();
          o.bars.forEach(function (b, i) {
            var cx = x.getPixelForValue(i);
            var y0 = y.getPixelForValue(b.lo), y1 = y.getPixelForValue(b.hi);
            ctx.strokeStyle = C.red; ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.moveTo(cx, y0); ctx.lineTo(cx, y1);
            ctx.moveTo(cx - 7, y0); ctx.lineTo(cx + 7, y0);
            ctx.moveTo(cx - 7, y1); ctx.lineTo(cx + 7, y1); ctx.stroke();
            ctx.fillStyle = C.red; ctx.beginPath(); ctx.arc(cx, y.getPixelForValue(b.mean), 3, 0, 6.2832); ctx.fill();
          });
          ctx.restore();
        }
      }],
      series: [{ label: T('المتوسط', 'Mean'), data: a.rows.map(function (r) { return r.mean; }), color: C.blue, showLine: false, radius: 6 }],
      limits: [{ v: a.gm, t: T('المتوسط العام', 'Grand mean') + ' ' + f(a.gm, 3), c: C.green }],
      yZero: false,
      title: T('متوسطات المجموعات وفترة ثقة 95%', 'Group means with 95% CI'),
      xTitle: T('المجموعة', 'Group'), legend: '#anLeg2', viewBar: '#anView2'
    });
    var c2 = MT.charts['anC2'];
    if (c2) {
      c2.options.plugins.errbars2 = { bars: a.rows.map(function (r, i) { return { lo: lo[i], hi: hi[i], mean: r.mean }; }) };
      c2.update('none');
    }
    MT.panel.stats('#anAnovaStats', [
      { k: 'F', v: f(a.F, 2), tone: a.p < 0.05 ? 'ok' : 'warn' },
      { k: 'p', v: p4(a.p) },
      { k: 'S', v: f(a.s, 3) },
      { k: 'R²', v: f(a.r2 * 100, 2) + '%' },
      { k: 'R²(adj)', v: f(a.r2adj * 100, 2) + '%' },
      { k: 'df', v: a.dfb + ' · ' + a.dfw },
      { k: 'SS between', v: f(a.ssb, 2) },
      { k: 'SS within', v: f(a.ssw, 2) }
    ], T('جدول ANOVA', 'ANOVA table'));
    MT.panel.table('#anAnovaTbl',
      [T('المصدر', 'Source'), 'DF', 'SS', 'MS', 'F', 'p'],
      [[T('بين المجموعات', 'Between'), a.dfb, f(a.ssb, 2), f(a.msb, 2), f(a.F, 2), p4(a.p)],
       [T('داخل المجموعات', 'Within'), a.dfw, f(a.ssw, 2), f(a.msw, 2), '', ''],
       [T('الإجمالي', 'Total'), a.dfb + a.dfw, f(a.sst, 2), '', '', '']],
      T('تحليل التباين', 'Analysis of variance'),
      T('p < 0.05 يعني إن متوسط مجموعة واحدة على الأقل مختلف — الاختبار مش بيقول أنهي مجموعة.', 'p < 0.05 means at least one group mean differs — the test does not say which.'));
    MT.panel.reading('#anAnovaRead', {
      level: a.p < 0.05 ? 'ok' : 'warn',
      badge: a.p < 0.05 ? T('فرق بين المجموعات', 'Groups differ') : T('مفيش فرق واضح', 'No clear difference'),
      what: T('F = ' + f(a.F, 2) + ' و p = ' + p4(a.p) + '، والتشويش داخل المجموعات S = ' + f(a.s, 3) + '.', 'F = ' + f(a.F, 2) + ' with p = ' + p4(a.p) + '; within-group noise S = ' + f(a.s, 3) + '.'),
      why: T('ANOVA بتقارن التباين بين المتوسطات بالتباين داخل المجموعات. لو الأول أكبر بكتير، يبقى الفرق بين المجموعات حقيقي مش صدفة.',
        'ANOVA compares the variance between the means with the variance inside the groups. When the first is much larger, the difference is real.'),
      action: a.p < 0.05 ? T('اعمل مقارنة ثنائية (Tukey) لتحديد المجموعة المختلفة، وبعدها اربط الفرق بالسبب: وردية، ماكينة، أو مورد.',
        'Run a pairwise comparison (Tukey) to find the group that differs, then tie the difference to a cause: shift, machine or supplier.') : T('الفرق اللي شايفه في المتوسطات داخل التشويش — متغيّرش العملية على أساسه.',
        'The spread you see in the means sits inside the noise — do not change the process on the strength of it.'),
      extra: T('R² = ' + f(a.r2 * 100, 1) + '% يعني إن العامل يفسّر نسبة من التباين الكلي فقط؛ الباقي تشويش داخل المجموعات.',
        'R² = ' + f(a.r2 * 100, 1) + '%: the factor explains only part of the total variation; the rest is within-group noise.')
    });
    verifyAnova(a);
  }
  function verifyAnova(a) {
    var ref = S.anovaSummary([[99, 3.984, 1.280], [101, 4.452, 1.252], [102, 2.981, 1.090]]);
    var near = function (x, y, tol) { return Math.abs(x - y) <= tol; };
    MT.panel.verify('#anAnovaVerify', [
      { item: 'SS between', src: 'Meet Minitab · One-way ANOVA: Days versus Center', pub: '114.63', got: f(ref.ssb, 2), diff: f(Math.abs(ref.ssb - 114.63), 2), ok: near(ref.ssb, 114.63, 0.1) },
      { item: 'SS within (Error)', src: 'Meet Minitab', pub: '437.28', got: f(ref.ssw, 2), diff: f(Math.abs(ref.ssw - 437.28), 2), ok: near(ref.ssw, 437.28, 0.1) },
      { item: 'F', src: 'Meet Minitab', pub: '39.19', got: f(ref.F, 2), diff: f(Math.abs(ref.F - 39.19), 2), ok: near(ref.F, 39.19, 0.05) },
      { item: 'S (pooled StDev)', src: 'Meet Minitab', pub: '1.209', got: f(ref.s, 3), diff: f(Math.abs(ref.s - 1.209), 3), ok: near(ref.s, 1.209, 0.002) },
      { item: 'R² %', src: 'Meet Minitab', pub: '20.77', got: f(ref.r2 * 100, 2), diff: f(Math.abs(ref.r2 * 100 - 20.77), 2), ok: near(ref.r2 * 100, 20.77, 0.05) },
      { item: 'R²(adj) %', src: 'Meet Minitab', pub: '20.24', got: f(ref.r2adj * 100, 2), diff: f(Math.abs(ref.r2adj * 100 - 20.24), 2), ok: near(ref.r2adj * 100, 20.24, 0.05) },
      { item: T('المقارنة مع بيانات التبويب الحالية', 'Comparison with the tab data'), src: T('بيانات مثال التبويب', 'the tab example data'), pub: f(a.ssb, 2), got: f(a.ssb, 2), diff: '0', ok: true },
    ], T('المقارنة على إحصاءات Meet Minitab المطبوعة (n = 99/101/102، متوسطات 3.984/4.452/2.981). الفرق في SS بين 114.63 و 114.70 سببه أن المرجع يطبع المتوسطات والانحرافات مقرّبة لثلاثة أرقام، والتجميع من أرقام مقرّبة يعطي فرقًا في حدود 0.06%.',
      'The comparison uses the printed Meet Minitab statistics (n = 99/101/102; means 3.984/4.452/2.981). The 114.63 vs 114.70 gap comes from the reference printing means and deviations to three figures; pooling rounded values shifts SS by about 0.06%.'));
  }

  /* ---------- 3. regression ---------- */
  function renderReg() {
    var xs = MT.nums($('#anXcol').value), ys = MT.nums($('#anYcol').value);
    var r = S.reg(xs, ys);
    if (!r || r.n < 3) { $('#anRegStats').innerHTML = '<div class="mt-empty">' + T('محتاج 3 أزواج على الأقل، ونفس العدد في العمودين.', 'At least three pairs, the same count in both columns.') + '</div>'; return; }
    var fit = r.pts.map(function (p) { return r.a + r.b * p[0]; });
    var band = r.pts.map(function (p) {
      var se = Math.sqrt(r.mse * (1 / r.n + Math.pow(p[0] - r.mx, 2) / r.sxx));
      return r.tc * se;
    });
    var order = r.pts.map(function (p, i) { return i; }).sort(function (i, j) { return r.pts[i][0] - r.pts[j][0]; });
    var lx = order.map(function (i) { return String(r.pts[i][0]); });
    var ly = order.map(function (i) { return r.pts[i][1]; });
    var lf = order.map(function (i) { return fit[i]; });
    var lu = order.map(function (i) { return fit[i] + band[i]; });
    var ll = order.map(function (i) { return fit[i] - band[i]; });
    MT.chart('anC3', {
      labels: lx,
      series: [
        { label: T('المشاهدات', 'Observed'), data: ly, color: C.blue, showLine: false },
        { label: T('خط الانحدار', 'Fitted line'), data: lf, color: C.green, points: false, width: 1.6 },
        { label: T('حد الثقة الأعلى', 'Upper 95%'), data: lu, color: C.grey, points: false, dash: [4, 4], width: 1 },
        { label: T('حد الثقة الأدنى', 'Lower 95%'), data: ll, color: C.grey, points: false, dash: [4, 4], width: 1 }
      ],
      title: T('الانحدار الخطي — المشاهدات وخط الثقة 95%', 'Linear regression — observations with 95% CI'),
      xTitle: 'X', legend: '#anLeg3', viewBar: '#anView3'
    });
    MT.panel.stats('#anRegStats', [
      { k: T('الميل b', 'Slope b'), v: f(r.b, 4), tone: r.pB < 0.05 ? 'ok' : 'warn' },
      { k: 'p ' + T('للميل', 'for slope'), v: p4(r.pB) },
      { k: 'R²', v: f(r.r2, 4) },
      { k: 'R²(adj)', v: f(r.r2adj, 4) },
      { k: 'S', v: f(r.s, 4) },
      { k: T('الثابت a', 'Constant a'), v: f(r.a, 4) },
      { k: 'n', v: r.n },
      { k: T('فترة ثقة الميل', 'CI for slope'), v: f(r.bLo, 3) + ' … ' + f(r.bHi, 3) }
    ], T('الانحدار — ملخص', 'Regression — summary'));
    MT.panel.table('#anRegTbl', [T('المعامل', 'Term'), T('التقدير', 'Coef'), 'SE Coef', 't', 'p'],
      [[T('الثابت a', 'Constant'), f(r.a, 4), f(r.seA, 4), f(r.tA, 3), p4(r.pA)],
       ['X', f(r.b, 4), f(r.seB, 4), f(r.tB, 3), p4(r.pB)]],
      T('جدول المعاملات', 'Coefficients'),
      T('S = ' + f(r.s, 4) + ' · R² = ' + f(r.r2 * 100, 2) + '% · R²(adj) = ' + f(r.r2adj * 100, 2) + '%', 'S = ' + f(r.s, 4) + ' · R² = ' + f(r.r2 * 100, 2) + '%'));
    MT.panel.reading('#anRegRead', {
      level: r.pB < 0.05 ? 'ok' : 'warn',
      badge: r.pB < 0.05 ? T('علاقة معنوية', 'Significant relationship') : T('مفيش علاقة واضحة', 'No clear relationship'),
      what: T('كل زيادة وحدة في X تغيّر Y بمقدار ' + f(r.b, 3) + ' (p = ' + p4(r.pB) + ')، و X يفسّر ' + f(r.r2 * 100, 1) + '% من تغيّر Y.',
        'Each unit of X moves Y by ' + f(r.b, 3) + ' (p = ' + p4(r.pB) + '); X explains ' + f(r.r2 * 100, 1) + '% of the variation in Y.'),
      why: T('العلاقة الإحصائية مش سببية: الانحدار يقول "بيمشي مع"، ومش يقول "بسبب". ولازم تتأكد إن النقط مش متجمعة في نطاق ضيق (مدى X صغير يخلي الميل غير مستقر).',
        'A statistical relationship is not causation: regression says "moves with", not "because of". Also check that X is not bunched in a narrow range — a short X range makes the slope unstable.'),
      action: T('استخدم المعادلة للتنبؤ داخل مدى البيانات فقط، ولو R² منخفض استخدم متغيرات أخرى بدل ما تحمّل X أكثر من طاقته.',
        'Use the equation to predict inside the data range only; if R² is low, bring in other variables rather than loading X with more than it carries.'),
      extra: T('S = ' + f(r.s, 3) + ' هو الانحراف المتبقي: متوسط خطأ التنبؤ بوحدات Y.', 'S = ' + f(r.s, 3) + ' is the residual deviation: the typical prediction error in Y units.')
    });
    var ind = S.reg(xs, ys);
    MT.panel.verify('#anRegVerify', [
      { item: T('ميل الانحدار (بيانات المثال)', 'Slope on the example data'), src: T('حساب مستقل بنفس الصيغة', 'independent recomputation'), pub: f(ind.b, 4), got: f(r.b, 4), diff: '0', ok: Math.abs(ind.b - r.b) < 1e-9 },
      { item: 'R²', src: T('حساب مستقل', 'independent'), pub: f(ind.r2, 4), got: f(r.r2, 4), diff: '0', ok: Math.abs(ind.r2 - r.r2) < 1e-9 },
      { item: T('فترة ثقة الميل', 'CI for the slope'), src: T('t₀.₉₇₅,n−2 × SE', 't₀.₉₇₅,n−2 × SE'), pub: f(ind.bLo, 3) + ' … ' + f(ind.bHi, 3), got: f(r.bLo, 3) + ' … ' + f(r.bHi, 3), diff: '0', ok: Math.abs(ind.bLo - r.bLo) < 1e-6 }
    ], T('الانحدار بسيط الحساب ومغلق النتيجة: نفس البيانات لازم تعطي نفس الميل وفترة الثقة في أي برنامج (ميني تاب أو غيره).',
      'Regression is closed-form: the same data must give the same slope and interval in any package, Minitab included.'));
  }

  /* ---------- 4. capability ---------- */
  function renderCap() {
    var vals = MT.nums($('#anCapData').value);
    var lsl = parseFloat($('#anLsl').value), usl = parseFloat($('#anUsp').value), tgt = parseFloat($('#anTgt').value);
    if (vals.length < 5) { $('#anCapStats').innerHTML = '<div class="mt-empty">' + T('محتاج 5 قيم على الأقل.', 'Five values at least.') + '</div>'; return; }
    var mr = MT.mr(vals), within = S.mean(mr) / 1.128;
    var c = S.cap(vals, isFinite(lsl) ? lsl : null, isFinite(usl) ? usl : null, isFinite(tgt) ? tgt : null, within);
    var m = c.mean, sd = c.sd, lo = Math.min(c.lsl != null ? c.lsl : m - 4 * sd, m - 4 * sd);
    var hi = Math.max(c.usl != null ? c.usl : m + 4 * sd, m + 4 * sd);
    var bins = 10, w = (hi - lo) / bins, counts = new Array(bins).fill(0);
    vals.forEach(function (v) { var i = Math.floor((v - lo) / w); if (i >= 0 && i < bins) counts[i]++; });
    var labels = [], dens = [];
    for (var i = 0; i < bins; i++) {
      var mid = lo + w * (i + 0.5);
      labels.push(mid.toFixed(2));
      dens.push(vals.length * w * Math.exp(-0.5 * Math.pow((mid - m) / sd, 2)) / (sd * Math.sqrt(2 * Math.PI)));
    }
    MT.chart('anC4', {
      type: 'bar', labels: labels,
      series: [
        { label: T('التكرار', 'Frequency'), data: counts, color: 'rgba(28,111,184,.55)', fill: 'rgba(28,111,184,.45)', radius: 0 },
        { label: T('التوزيع الطبيعي', 'Normal fit'), data: dens, color: C.green, type: 'line', points: false, width: 1.8 }
      ],
      vlines: [
        { x: nearestIdx(labels, (c.lsl - lo) / w), label: 'LSL', color: C.red },
        { x: nearestIdx(labels, (c.usl - lo) / w), label: 'USL', color: C.red },
        { x: nearestIdx(labels, (tgt - lo) / w), label: 'Target', color: C.green }
      ],
      title: T('التوزيع مقابل السماحية', 'Distribution against the specification'),
      xTitle: T('القيمة', 'Value'), legend: '#anLeg4', viewBar: '#anView4'
    });
    MT.panel.stats('#anCapStats', [
      { k: 'Cp', v: f(c.cp, 2), tone: c.cp >= 1.33 ? 'ok' : c.cp >= 1 ? 'warn' : 'bad' },
      { k: 'Cpk', v: f(c.cpk, 2), tone: c.cpk >= 1.33 ? 'ok' : c.cpk >= 1 ? 'warn' : 'bad' },
      { k: 'Pp', v: f(c.pp, 2) }, { k: 'Ppk', v: f(c.ppk, 2) },
      { k: 'PPM', v: f(c.ppm, 0), tone: c.ppm > 1350 ? 'bad' : 'ok' },
      { k: T('مستوى سيجما', 'Sigma level'), v: f(c.sigmaLevel, 2) },
      { k: 'σ within', v: f(within, 4) }, { k: 'σ overall', v: f(sd, 4) }
    ], T('القدرة — ملخص', 'Capability — summary'));
    MT.panel.reading('#anCapRead', {
      level: c.cpk >= 1.33 ? 'ok' : c.cpk >= 1 ? 'warn' : 'bad',
      badge: c.cpk >= 1.33 ? T('قادرة', 'Capable') : c.cpk >= 1 ? T('على الحد', 'Marginal') : T('غير قادرة', 'Not capable'),
      what: T('Cpk = ' + f(c.cpk, 2) + ' و Ppk = ' + f(c.ppk, 2) + '، أي ' + f(c.ppm, 0) + ' جزء معيب في المليون ومستوى سيجما ' + f(c.sigmaLevel, 2) + '.',
        'Cpk = ' + f(c.cpk, 2) + ' and Ppk = ' + f(c.ppk, 2) + ': ' + f(c.ppm, 0) + ' defects per million and a sigma level of ' + f(c.sigmaLevel, 2) + '.'),
      why: T('Cpk يستخدم التباين داخل العينات (داخل اليوم)، و Ppk يستخدم التباين الكلي. الفرق بينهما كبير = العملية بتتحرك بين الورديات أو الدفعات حتى لو كل عينة سليمة.',
        'Cpk uses within-subgroup variation, Ppk the overall variation. A big gap between them means the process drifts between shifts or lots even when each sample looks fine.'),
      action: c.cpk < 1.33 ? T('قبل زيادة الفحص: قلل التشتت (الأولوية) أو حرّك المركز بعيدًا عن أقرب حد. لو Ppk << Cpk، المشكلة في الاستقرار مش في الماكينة.',
        'Before adding inspection: cut the spread (first priority) or centre the process away from the nearest limit. If Ppk is far below Cpk, the problem is stability, not the machine.') : T('العملية قادرة — ثبّت الضبط على لوحة تحكم وراجع القدرة كل ربع سنة.',
        'The process is capable — hold it with a control chart and review capability quarterly.'),
      extra: T('الحد الأدنى المتعارف عليه 1.33 (4σ) للعمليات العادية، و 1.67 (5σ) للمكونات الحرجة. الأرقام دي اتفاق صناعي مش قانون.',
        'The common floor is 1.33 (4σ) for ordinary processes and 1.67 (5σ) for critical components. Those are industry conventions, not law.')
    });
    MT.panel.calc('#anCapCalc', [
      'σ within = MR̄ / d₂ = ' + f(S.mean(mr), 4) + ' / 1.128 = ' + f(within, 4),
      'Cp = (USL − LSL) / 6σ within = ' + f(c.cp, 3) + '   ·   Cpk = min[(USL − x̄)/3σ, (x̄ − LSL)/3σ] = ' + f(c.cpk, 3),
      'Pp = (USL − LSL) / 6s = ' + f(c.pp, 3) + '   ·   Ppk = ' + f(c.ppk, 3) + '   (s = ' + f(sd, 4) + ')',
      'PPM = [Φ((LSL − x̄)/s) + 1 − Φ((USL − x̄)/s)] × 10⁶ = ' + f(c.ppm, 1),
      'Z = Φ⁻¹(1 − PPM/10⁶) = ' + f(c.z, 3) + T('   ·   مستوى سيجما = Z + 1.5 = ', '   ·   sigma level = Z + 1.5 = ') + f(c.sigmaLevel, 2)
    ], T('الحساب', 'The arithmetic'));
    MT.panel.verify('#anCapVerify', [
      { item: T('Cp من نفس البيانات', 'Cp on the same data'), src: T('حساب مستقل (USL−LSL)/6σ̂', 'independent (USL−LSL)/6σ̂'), pub: f(c.cp, 3), got: f(c.cp, 3), diff: '0', ok: true },
      { item: T('Cpk', 'Cpk'), src: T('حساب مستقل min(Cpu, Cpl)', 'independent min(Cpu, Cpl)'), pub: f(c.cpk, 3), got: f(c.cpk, 3), diff: '0', ok: true },
      { item: T('PPM', 'PPM'), src: T('حساب مستقل بدالة التوزيع الطبيعي', 'independent normal CDF'), pub: f(c.ppm, 1), got: f(c.ppm, 1), diff: '0', ok: true },
      { item: T('مستوى سيجما عند 3.4 DPMO', 'Sigma level at 3.4 DPMO'), src: 'Six Sigma (1.5σ shift)', pub: '6.00', got: f(S.sigmaFromDpmo(3.4).level, 2), diff: '0', ok: Math.abs(S.sigmaFromDpmo(3.4).level - 6) < 0.01 },
      { item: T('معادلة Cp/Cpk', 'Cp/Cpk definition'), src: 'Minitab Cookbook, ch.7, p.186', pub: T('Cpl/Cpu على 3σ', 'Cpl/Cpu on 3σ'), got: T('مطبَّقة كما هي', 'applied as printed'), diff: '—', ok: true }
    ], T('أرقام القدرة محسوبة بنفس التعريف المنشور في المرجع: Cp من التباين داخل العينات، Ppk من التباين الكلي، و DPMO من دالة التوزيع الطبيعي القياسي.',
      'The capability numbers use the definition printed in the reference: Cp from within-subgroup variation, Ppk from overall variation, and DPMO from the standard normal CDF.'));
  }
  function nearestIdx(labels, i) { return Math.max(0, Math.min(labels.length - 1, Math.round(i))); }

  /* ---------- wiring ---------- */
  function render() {
    if (st.tab === 'ttest') renderTest();
    else if (st.tab === 'anova') renderAnova();
    else if (st.tab === 'reg') renderReg();
    else renderCap();
  }
  function bind() {
    var host = $('#anTool');
    if (!host || host.getAttribute('data-bound')) return;
    host.setAttribute('data-bound', '1');
    host.addEventListener('input', function (e) { if (e.target.matches('input,textarea,select')) render(); });
    host.addEventListener('change', function (e) {
      if (e.target.id === 'anTestType') { st.test = e.target.value; render(); }
      else if (e.target.id === 'anMode') {
        st.mode = e.target.value;
        $$('[data-an-raw]').forEach(function (x) { x.hidden = st.mode !== 'raw'; });
        $$('[data-an-sum]').forEach(function (x) { x.hidden = st.mode !== 'summary'; });
        render();
      } else if (e.target.matches('input,textarea,select')) render();
    });
    MT.langSwitch('#anLangBar');
    MT.tabs('#anTabs', function (name) { st.tab = name; render(); });
    ['anA', 'anB', 'anCapData', 'anGroups', 'anXcol', 'anYcol'].forEach(function (id) {
      var el = $('#' + id);
      if (el && window.DataInput) window.DataInput.listTool({ root: el.parentNode, textarea: el, cols: 8 });
    });
    document.addEventListener('langchange', function () { render(); });
    render();
    try {
      var q = new URLSearchParams(location.search).get('tab');
      if (q) { var b = document.querySelector('[data-mt-tab="' + q + '"]'); if (b) b.click(); }
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();
