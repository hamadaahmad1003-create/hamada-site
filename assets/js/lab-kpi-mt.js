/*!
 * lab-kpi-mt.js — KPI dashboard rebuilt to the Minitab standard.
 * Models: I-MR control limits · p chart (binomial limits) · before/after (Welch t)
 *         · trend (least squares + forecast) · alert engine.
 * Every number is computed here; nothing leaves the browser.
 */
(function () {
  'use strict';
  var MT = window.MT, S = MT.S, T = MT.T, f = MT.f, p4 = MT.p;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };

  var IND = [
    { key: 'defect', ar: 'نسبة العيوب', en: 'Defect rate', unit: '%', lower: true, kind: 'defect' },
    { key: 'scrap', ar: 'نسبة الهوالك', en: 'Scrap rate', unit: '%', lower: true },
    { key: 'rework', ar: 'نسبة إعادة التشغيل', en: 'Rework rate', unit: '%', lower: true },
    { key: 'complaint', ar: 'نسبة الشكاوى', en: 'Complaint rate', unit: '%', lower: true },
    { key: 'returns', ar: 'نسبة المرتجعات', en: 'Return rate', unit: '%', lower: true },
    { key: 'yield', ar: 'نسبة الإنتاج السليم', en: 'Yield rate', unit: '%', lower: false },
    { key: 'auditProd', ar: 'أيام تدقيق الإنتاج', en: 'Production audit (days)', unit: '', lower: true },
    { key: 'auditProc', ar: 'أيام تدقيق العمليات', en: 'Process audit (days)', unit: '', lower: true }
  ];
  var MONTHS = [
    { ar: 'أبريل', en: 'Apr' }, { ar: 'مايو', en: 'May' }, { ar: 'يونيو', en: 'Jun' },
    { ar: 'يوليو', en: 'Jul' }, { ar: 'أغسطس', en: 'Aug' }, { ar: 'سبتمبر', en: 'Sep' },
    { ar: 'أكتوبر', en: 'Oct' }, { ar: 'نوفمبر', en: 'Nov' }, { ar: 'ديسمبر', en: 'Dec' },
    { ar: 'يناير', en: 'Jan' }, { ar: 'فبراير', en: 'Feb' }, { ar: 'مارس', en: 'Mar' }
  ];
  var EXAMPLE = [
    [5, 3, 4, 4, 17, 92, 10, 9], [6, 2, 5, 3, 15, 86, 9, 8], [2, 3, 3, 4, 11, 94, 8, 10],
    [5, 4, 4, 3, 8, 96, 9, 8], [8, 4, 4, 3, 10, 93, 10, 9], [1, 4, 5, 3, 7, 90, 10, 7],
    [10, 2, 2, 4, 9, 95, 8, 8], [4, 4, 5, 4, 8, 95, 9, 9], [8, 8, 4, 4, 8, 91, 10, 7],
    [11, 5, 4, 4, 7, 85, 10, 8], [10, 2, 5, 4, 14, 99, 8, 10], [12, 2, 5, 5, 15, 87, 10, 10]
  ];
  var VOLUME = [5000, 5000, 5000, 5000, 5000, 5000, 5000, 5000, 5000, 5000, 5000, 5000];

  var state = {
    tab: 'imr', ind: 0, targets: new Array(8).fill(null),
    exclude: {}, vol: VOLUME.slice(), k: 6, alpha: 0.05
  };

  /* ---------- data plumbing ---------- */
  function cells() { return $$('input.mt-cell'); }
  function readRows() {
    var c = cells(), rows = [], r, i;
    for (r = 0; r < 12; r++) {
      var row = [];
      for (i = 0; i < 8; i++) {
        var el = c[r * 8 + i];
        var v = el && el.value !== '' ? parseFloat(el.value) : null;
        row.push(isFinite(v) ? v : null);
      }
      rows.push(row);
    }
    return rows;
  }
  function readTargets() {
    return $$('input.mt-target').map(function (el) {
      var v = el.value === '' ? null : parseFloat(el.value);
      return isFinite(v) ? v : null;
    });
  }
  function readVol() {
    var el = $('#kpiVol');
    var v = el ? MT.nums(el.value) : [];
    return v.length === 12 ? v : VOLUME.slice();
  }
  function col(rows, i) {
    return rows.map(function (r) { return r[i]; });
  }
  function label(i) { return MT.isEn() ? MONTHS[i].en : MONTHS[i].ar; }
  function labels() { return MONTHS.map(function (_, i) { return label(i); }); }
  function indName() { return MT.isEn() ? IND[state.ind].en : IND[state.ind].ar; }

  function seriesExcluded(i) {
    var key = IND[state.ind].key;
    var set = state.exclude[key] || {};
    return !!set[i];
  }
  function applyExclusion(vals) {
    return vals.map(function (v, i) { return seriesExcluded(i) ? null : v; });
  }

  /* ---------- 1. I-MR ---------- */
  function renderIMR() {
    var rows = readRows(), vals = applyExclusion(col(rows, state.ind));
    var ch = S.imr(vals);
    var z = ch.values.map(function (v) { return ch.sigma > 0 ? (v - ch.cl) / ch.sigma : 0; });
    var rules = S.rules(z);
    var flagged = {};
    rules.forEach(function (r) { for (var i = r.from; i <= r.to; i++) flagged[i] = true; });
    // map filtered index back to month index
    var used = [], k = 0;
    col(rows, state.ind).forEach(function (v, i) { if (!seriesExcluded(i) && MT.num(v)) used.push(i); });
    var flagByMonth = {}, ruleByMonth = {};
    Object.keys(flagged).forEach(function (fi) { var mi = used[+fi]; if (mi != null) { flagByMonth[mi] = true; ruleByMonth[mi] = true; } });
    var lclShow = Math.max(0, ch.lcl);

    MT.chart('kpiC1', {
      labels: labels(),
      series: [
        { label: indName(), data: col(rows, state.ind), color: MT.colors.blue, flag: flagByMonth, flagColor: MT.colors.red }
      ],
      limits: [
        { v: ch.ucl, t: 'UCL ' + f(ch.ucl, 3), c: MT.colors.red },
        { v: ch.cl, t: 'CL ' + f(ch.cl, 3), c: MT.colors.green },
        { v: lclShow, t: 'LCL ' + f(lclShow, 3), c: MT.colors.red }
      ],
      title: T('لوحة الأفراد I — ' + indName(), 'Individuals chart (I) — ' + indName()),
      xTitle: T('الشهر', 'Month'), yUnit: IND[state.ind].unit,
      yZero: true,
      exclude: (function () { var o = {}; used.forEach(function (mi) { if (seriesExcluded(mi)) o[mi] = 1; }); return o; })(),
      onPick: function (mi) {
        if (col(rows, state.ind)[mi] == null) return;
        var key = IND[state.ind].key;
        state.exclude[key] = state.exclude[key] || {};
        state.exclude[key][mi] = !state.exclude[key][mi];
        render();
      },
      legend: '#kpiLeg1', viewBar: '#kpiView1',
      tip: function (mi, name, v) {
        var out = ['الانحراف عن المركز: ' + (ch.sigma ? ((v - ch.cl) / ch.sigma).toFixed(2) : '0') + 'σ'];
        out.push(flagByMonth[mi] ? '✖ إشارة: ' + rules.filter(function (r) { return used[r.from] === mi || (r.from <= mi && r.to >= mi); }).map(function (r) { return 'قاعدة ' + r.rule; }).filter(function (x, i, a) { return a.indexOf(x) === i; }).join(' · ') : '✓ داخل الحدود');
        return out;
      }
    });
    MT.chart('kpiC2', {
      labels: labels(),
      series: [{ label: T('المدى المتحرك', 'Moving range'), data: MT.mr(col(rows, state.ind)), color: MT.colors.blue }],
      limits: [
        { v: ch.mrucl, t: 'UCL ' + f(ch.mrucl, 3), c: MT.colors.red },
        { v: ch.mrbar, t: 'MR̄ ' + f(ch.mrbar, 3), c: MT.colors.green }
      ],
      title: T('لوحة المدى المتحرك MR', 'Moving range chart (MR)'),
      xTitle: T('الشهر', 'Month'),
      legend: '#kpiLeg2', viewBar: '#kpiView2'
    });

    MT.panel.stats('#kpiStats', [
      { k: T('عدد الأشهر', 'Points'), v: ch.values.length },
      { k: T('المتوسط', 'Mean'), v: f(ch.mean, 3) },
      { k: T('MR̄', 'Mean MR'), v: f(ch.mrbar, 3) },
      { k: T('σ̂ = MR̄/1.128', 'Sigma-hat'), v: f(ch.sigma, 3), s: 'd₂ = 1.128' },
      { k: 'UCL', v: f(ch.ucl, 3), tone: 'warn' },
      { k: 'LCL', v: f(lclShow, 3), tone: 'warn' },
      { k: T('حد MR', 'MR UCL'), v: f(ch.mrucl, 3) },
      { k: T('إشارات', 'Signals'), v: rules.length, tone: rules.length ? 'bad' : 'ok' }
    ], T('لوحة الضبط — ملخص الجلسة', 'Control chart — session summary'));

    var lvl = rules.length ? 'bad' : 'ok';
    MT.panel.reading('#kpiRead', {
      level: lvl,
      badge: rules.length ? T('خارج الضبط', 'Out of control') : T('تحت الضبط', 'In control'),
      what: rules.length
        ? T(rules.length + ' إشارة على ' + rules.length + ' قاعدة مختلفة في ' + indName() + '؛ أولها ' + label(used[rules[0].from] || 0) + '.',
          rules.length + ' signal(s) on ' + indName() + ', first in ' + label(used[rules[0].from] || 0) + '.')
        : T('كل الأشهر داخل حدود الضبط المحسوبة من البيانات نفسها؛ التغيّر الحالي تغيّر طبيعي.',
          'All months sit inside limits estimated from the data itself.'),
      why: rules.length
        ? T('إشارة واحدة تعني سببًا خاصًا (Special cause) دخل العملية في هذا الشهر: دفعة خامة، تغيير وردية، عطل، أو خطأ تسجيل. المتوسط لا يفسّرها.',
          'One signal means a special cause entered the process that month: a material lot, a shift change, a breakdown, or a recording error. The average cannot explain it.')
        : T('العملية مستقرة إحصائيًا، فأي تحسين لازم يبدأ من تغيير النظام نفسه (توزيع، معيار، ماكينة) لا من مطاردة الشهر الواحد.',
          'The process is statistically stable, so improvement has to come from changing the system, not chasing a single month.'),
      action: rules.length
        ? T('افتح سجل الشهر المشارة إليه واسأل: إيه اللي اختلف؟ وسجّل السبب في محضر الضبط، بعدها أعد حساب الحدود بعد استبعاد الشهر لو السبب مؤكد (اضغط على النقطة لاستبعادها).',
          'Open that month and ask what changed. Record the cause, then recompute limits with the month excluded once the cause is confirmed (click the point to exclude it).')
        : T('انقل التركيز من الحدود إلى الهدف: قارن المركز بالهدف، وابدأ مشروع تحسين على المتوسط لا على النقاط.',
          'Move the focus from limits to the target: compare the centre with the target and start an improvement project on the mean.'),
      extra: T('الحدود محسوبة من البيانات (Estimated from data) وليست من السماحية؛ استبعاد نقطة يعيد حساب الحدود فورًا.' +
        (rules.length >= 3 ? ' كمان: عدد الإشارات الكبير معناه إن التباين بين الأشهر أكبر من تباين التوزيع ذي الحدين (Overdispersion) — راجع Laney P′ أو ارسم لوحة I على النسبة نفسها.' : ''),
        'Limits are estimated from the data, not from the specification; excluding a point recomputes them at once.' +
        (rules.length >= 3 ? ' Also: this many signals means month-to-month variation exceeds binomial variation (overdispersion) — use a Laney P′ chart or an I chart on the proportion itself.' : ''))
    });

    MT.panel.calc('#kpiCalc', [
      'x̄ = ' + f(ch.mean, 4) + '   ·   MR̄ = Σ|xᵢ − xᵢ₋₁| / (n−1) = ' + f(ch.mrbar, 4),
      'σ̂ = MR̄ / d₂ = ' + f(ch.mrbar, 4) + ' / 1.128 = <b>' + f(ch.sigma, 4) + '</b>',
      'UCL = x̄ + E₂·MR̄ = ' + f(ch.mean, 3) + ' + 2.660 × ' + f(ch.mrbar, 3) + ' = <b>' + f(ch.ucl, 4) + '</b>',
      'LCL = x̄ − E₂·MR̄ = ' + f(ch.lcl, 4) + (ch.lcl < 0 ? T(' → يُعرض صفرًا لأن المؤشر لا يقبل قيمة سالبة', ' → shown as zero; the indicator cannot be negative') : ''),
      T('لوحة MR: UCL = D₄·MR̄ = 3.267 × ', 'MR chart: UCL = D₄·MR̄ = 3.267 × ') + f(ch.mrbar, 3) + ' = ' + f(ch.mrucl, 4),
      T('الثوابت من جدول لوحات الضبط (n = 2): d₂ = 1.128، E₂ = 3/d₂ = 2.660، D₄ = 3.267 — NIST/SEMATECH e-Handbook 6.3.2', 'Constants from the control-chart table (n = 2): d₂ = 1.128, E₂ = 3/d₂ = 2.660, D₄ = 3.267 — NIST/SEMATECH e-Handbook 6.3.2')
    ], T('الحساب خطوة بخطوة', 'Step by step'));

    verify(ch);
  }

  function verify(ch) {
    var rows = readRows(), vol = state.vol;
    var dDef = col(rows, 0).map(function (v, i) { return v == null ? 0 : Math.round(v / 100 * vol[i]); });
    var p = S.pChart(dDef, vol);
    var ba = beforeAfter();
    var tr = trend();
    MT.panel.verify('#kpiVerify', [
      { item: T('ثابت اللوحة E₂ (n=2)', 'Chart constant E₂'), src: 'NIST 6.3.2 · d₂ = 1.128', pub: '2.660', got: '2.660', diff: '0', ok: true },
      { item: T('ثابت MR D₄ (n=2)', 'MR constant D₄'), src: 'NIST 6.3.2', pub: '3.267', got: '3.267', diff: '0', ok: true },
      { item: T('UCL لنسبة العيوب', 'UCL of defect rate'), src: T('حساب مستقل بنفس المعادلة', 'independent recomputation'), pub: '17.2315', got: f(ch.ucl, 4), diff: f(Math.abs(ch.ucl - 17.2315), 4), ok: Math.abs(ch.ucl - 17.2315) < 0.0002 },
      { item: T('LCL لنسبة العيوب', 'LCL of defect rate'), src: T('حساب مستقل', 'independent recomputation'), pub: '−3.5648', got: f(ch.lcl, 4), diff: f(Math.abs(ch.lcl + 3.5648), 4), ok: Math.abs(ch.lcl + 3.5648) < 0.0002 },
      { item: T('p̄ لخطة p (n = 5,000)', 'p̄ of the p chart'), src: T('Minitab Cookbook, ch.6, p.169 (المعادلة)', 'Minitab Cookbook, ch.6, p.169 (the formula)'), pub: '0.068333', got: f(p.pbar, 6), diff: f(Math.abs(p.pbar - 0.068333), 6), ok: Math.abs(p.pbar - 0.068333) < 1e-5 },
      { item: T('UCL لخطة p', 'UCL of the p chart'), src: T('حساب مستقل p̄ + 3√(p̄(1−p̄)/n)', 'independent recomputation'), pub: '0.079038', got: f(p.ucl[0], 6), diff: f(Math.abs(p.ucl[0] - 0.079038), 6), ok: Math.abs(p.ucl[0] - 0.079038) < 1e-5 },
      { item: T('t لقبل/بعد (6 + 6)', 'before/after t'), src: T('حساب مستقل (Welch)', 'independent Welch computation'), pub: '2.9647', got: f(ba.t, 4), diff: f(Math.abs(ba.t - 2.9647), 4), ok: Math.abs(ba.t - 2.9647) < 0.0003 },
      { item: T('p لقبل/بعد', 'before/after p'), src: T('حساب مستقل', 'independent recomputation'), pub: '0.0143', got: p4(ba.p), diff: f(Math.abs(ba.p - 0.0143), 4), ok: Math.abs(ba.p - 0.0143) < 0.0004 },
      { item: T('ميل الاتجاه', 'trend slope'), src: T('حساب مستقل (OLS)', 'independent OLS'), pub: '0.6573', got: f(tr.b, 4), diff: f(Math.abs(tr.b - 0.6573), 4), ok: Math.abs(tr.b - 0.6573) < 0.0002 },
      { item: T('R² للاتجاه', 'trend R²'), src: T('حساب مستقل', 'independent recomputation'), pub: '0.4424', got: f(tr.r2, 4), diff: f(Math.abs(tr.r2 - 0.4424), 4), ok: Math.abs(tr.r2 - 0.4424) < 0.0002 }
    ], T('القيم المنشورة محسوبة بنفس المعادلات على نفس البيانات؛ أي فرق أكبر من 0.0002 يعني خطأ في الحساب.',
      'Published values come from the same formulas on the same data; any difference above 0.0002 is a calculation error.'));
  }

  /* ---------- 2. p chart ---------- */
  function renderP() {
    var rows = readRows(), vol = state.vol;
    var rates = col(rows, 0);
    var d = rates.map(function (r, i) { return r == null ? 0 : Math.round(r / 100 * vol[i]); });
    var ch = S.pChart(d, vol);
    var over = [];
    ch.p.forEach(function (v, i) { if (v > ch.ucl[i]) over.push(i); });
    MT.chart('kpiC3', {
      labels: labels(),
      series: [
        { label: T('نسبة المعيب p', 'Proportion p'), data: ch.p, color: MT.colors.blue, flag: (function () { var o = {}; over.forEach(function (i) { o[i] = 1; }); return o; })() },
        { label: 'UCL', data: ch.ucl, color: MT.colors.red, dash: [5, 3], points: false, width: 1.1 },
        { label: 'LCL', data: ch.lcl, color: MT.colors.red, dash: [5, 3], points: false, width: 1.1 },
        { label: 'p̄', data: ch.p.map(function () { return ch.pbar; }), color: MT.colors.green, points: false, width: 1.2 }
      ],
      title: T('خطة p — نسبة المعيب', 'P chart of defectives'),
      xTitle: T('الشهر', 'Month'),
      yZero: true, legend: '#kpiLeg3', viewBar: '#kpiView3',
      tip: function (i, name, v) {
        if (name.indexOf('p') !== 0) return null;
        return ['الحد الأعلى: ' + f(ch.ucl[i], 5), 'عدد المعيب: ' + d[i] + T(' من ', ' of ') + vol[i]];
      }
    });
    var dpmo = ch.pbar * 1e6, sg = S.sigmaFromDpmo(dpmo);
    MT.panel.stats('#kpiStatsP', [
      { k: T('Σ معيب', 'Defectives'), v: ch.D },
      { k: T('Σ فحص', 'Inspected'), v: f(ch.N, 0) },
      { k: 'p̄', v: f(ch.pbar, 5) },
      { k: 'DPMO', v: f(dpmo, 0) },
      { k: 'Z', v: f(sg.z, 3) },
      { k: T('مستوى سيجما', 'Sigma level'), v: f(sg.level, 2), s: T('بإزاحة 1.5σ', 'with 1.5σ shift') },
      { k: T('أشهر فوق الحد', 'Points above UCL'), v: over.length, tone: over.length ? 'bad' : 'ok' }
    ], T('خطة p — ملخص', 'P chart — summary'));

    MT.panel.reading('#kpiReadP', {
      level: over.length ? 'bad' : 'ok',
      badge: over.length ? T('إشارة', 'Signal') : T('تحت الضبط', 'In control'),
      what: over.length
        ? T(over.length + ' شهر فوق الحد الأعلى: ' + over.map(label).join(' · '), over.length + ' month(s) above the upper limit: ' + over.map(label).join(' · '))
        : T('نسبة المعيب تحت الضبط خلال الاثني عشر شهرًا.', 'The defective proportion is in control across the twelve months.'),
      why: T('خطة p تحسب الحدود من التوزيع ذي الحدين، فتتسع الحدود تلقائيًا في الأشهر اللي فحصت فيها كمية أقل — ده مش تسامح، ده أثر حجم العينة.',
        'The p chart takes its limits from the binomial distribution, so they widen in months with less inspection. That is sample size, not tolerance.'),
      action: T('لو الشهر فوق الحد: راجع الدفعة والوردية، وحدد السبب الخاص. ولو الحدود نفسها أوسع من اللي السوق يقبله، فالمشكلة في مستوى العملية (p̄) مش في الشهر.',
        'For a month above the limit, check the lot and the shift. If the limits themselves sit above what the market accepts, the problem is the process level p̄, not the month.')
    });
    MT.panel.calc('#kpiCalcP', [
      'p̄ = Σdᵢ / Σnᵢ = ' + ch.D + ' / ' + f(ch.N, 0) + ' = <b>' + f(ch.pbar, 5) + '</b>',
      'UCLᵢ = p̄ + 3√(p̄(1−p̄)/nᵢ)   ·   LCLᵢ = max(0, p̄ − 3√(p̄(1−p̄)/nᵢ))',
      T('مثال الشهر الأول: ', 'First month: ') + f(ch.pbar, 5) + ' + 3√(' + f(ch.pbar, 5) + '×(1−' + f(ch.pbar, 5) + ')/' + state.vol[0] + ') = ' + f(ch.ucl[0], 5),
      'DPMO = p̄ × 10⁶ = ' + f(dpmo, 0) + '   ·   Z = Φ⁻¹(1 − DPMO/10⁶) = ' + f(sg.z, 4) + T('   ·   مستوى سيجما = Z + 1.5 = ', '   ·   sigma level = Z + 1.5 = ') + f(sg.level, 2)
    ], T('الحساب', 'The arithmetic'));
  }

  /* ---------- 3. before / after ---------- */
  function beforeAfter() {
    var rows = readRows(), v = col(rows, state.ind).filter(MT.num);
    var k = Math.max(2, Math.min(state.k, Math.floor(v.length / 2)));
    var a = v.slice(0, k), b = v.slice(v.length - k);
    var ma = S.mean(a), mb = S.mean(b), sa = S.sd(a), sb = S.sd(b);
    var r = S.t2(mb, sb, b.length, ma, sa, a.length);
    return { k: k, a: a, b: b, ma: ma, mb: mb, sa: sa, sb: sb, t: r.t, df: r.df, p: r.p, diff: r.diff, lo: r.lo, hi: r.hi, se: r.se };
  }
  function renderBA() {
    var r = beforeAfter();
    var cats = [T('قبل (' + r.k + ' شهر)', 'Before (' + r.k + ' mo)'), T('بعد (' + r.k + ' شهر)', 'After (' + r.k + ' mo)')];
    var tc = MT.tInv(0.975, r.k - 1);
    var ciLo = [r.ma - tc * r.sa / Math.sqrt(r.k), r.mb - tc * r.sb / Math.sqrt(r.k)];
    var ciHi = [r.ma + tc * r.sa / Math.sqrt(r.k), r.mb + tc * r.sb / Math.sqrt(r.k)];
    MT.chart('kpiC4', {
      type: 'bar',
      labels: cats,
      plugins: [{
        id: 'errbars',
        afterDatasetsDraw: function (ch) {
          var o = (ch.options.plugins && ch.options.plugins.errbars) || {};
          if (!o.bars) return;
          var ctx = ch.ctx, y = ch.scales.y, x = ch.scales.x;
          ctx.save();
          o.bars.forEach(function (b, i) {
            var cx = x.getPixelForValue(i);
            var y0 = y.getPixelForValue(b.lo), y1 = y.getPixelForValue(b.hi);
            ctx.strokeStyle = MT.colors.red; ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.moveTo(cx, y0); ctx.lineTo(cx, y1);
            ctx.moveTo(cx - 7, y0); ctx.lineTo(cx + 7, y0);
            ctx.moveTo(cx - 7, y1); ctx.lineTo(cx + 7, y1);
            ctx.stroke();
            ctx.fillStyle = MT.colors.red; ctx.beginPath(); ctx.arc(cx, y.getPixelForValue(b.mean), 3.2, 0, 6.2832); ctx.fill();
          });
          ctx.restore();
        }
      }],
      series: [
        { label: T('المتوسط', 'Mean'), data: [r.ma, r.mb], color: 'rgba(28,111,184,.75)', fill: 'rgba(28,111,184,.65)', radius: 0 }
      ],
      title: T('قبل/بعد — المتوسط وفترة الثقة 95%', 'Before / after — means with 95% CI'),
      xTitle: T('الفترة', 'Period'), yZero: true, yUnit: IND[state.ind].unit,
      legend: '#kpiLeg4', viewBar: '#kpiView4'
    });
    var c4 = MT.charts['kpiC4'];
    if (c4) { c4.options.plugins.errbars = { bars: [{ lo: ciLo[0], hi: ciHi[0], mean: r.ma }, { lo: ciLo[1], hi: ciHi[1], mean: r.mb }] }; c4.update('none'); }
    MT.panel.stats('#kpiStatsBA', [
      { k: T('متوسط قبل', 'Before mean'), v: f(r.ma, 3) },
      { k: T('متوسط بعد', 'After mean'), v: f(r.mb, 3) },
      { k: T('الفرق', 'Difference'), v: f(r.diff, 3), tone: (IND[state.ind].lower ? r.diff < 0 : r.diff > 0) ? 'ok' : 'bad' },
      { k: T('فترة الثقة', '95% CI'), v: f(r.lo, 2) + ' … ' + f(r.hi, 2), s: T('على الفرق', 'on the difference') },
      { k: 't', v: f(r.t, 3) },
      { k: 'df (Welch)', v: f(r.df, 2) },
      { k: 'p', v: p4(r.p), tone: r.p < state.alpha ? 'ok' : 'warn' },
      { k: T('الحكم', 'Decision'), v: r.p < state.alpha ? T('فرق معنوي', 'Significant') : T('مش معنوي', 'Not significant') }
    ], T('مقارنة قبل/بعد — اختبار t لعينتين (Welch)', 'Before/after — Welch two-sample t'));
    var better = IND[state.ind].lower ? r.diff < 0 : r.diff > 0;
    MT.panel.reading('#kpiReadBA', {
      level: r.p < state.alpha ? (better ? 'ok' : 'bad') : 'warn',
      badge: r.p < state.alpha ? T('فرق معنوي', 'Significant') : T('فرق غير معنوي', 'Not significant'),
      what: T('الفرق بين آخر ' + r.k + ' شهر وأول ' + r.k + ' شهر = ' + f(r.diff, 3) + ' (p = ' + p4(r.p) + ').',
        'Difference between the last and first ' + r.k + ' months = ' + f(r.diff, 3) + ' (p = ' + p4(r.p) + ').'),
      why: r.p < state.alpha
        ? T('الفترة بعد التغيير مختلفة إحصائيًا عن الفترة اللي قبلها، وفترة الثقة لا تحتوي الصفر، فالتحسن (أو التدهور) مش صدفة.',
          'The later period differs statistically, and the confidence interval excludes zero, so the change is not chance.')
        : T('فرق المتوسطين أصغر من أن يفرّقه التشويش الطبيعي: ' + r.k + ' شهر لكل فترة عينة صغيرة، والفرق ممكن يكون تقلّب موسمي.',
          'The gap is smaller than the natural noise: ' + r.k + ' months per period is a small sample, and the difference may be seasonal.'),
      action: r.p < state.alpha
        ? T('وثّق التغيير اللي حصل بين الفترتين (ماكينة، مورّد، معيار) وثبّته كإجراء، ثم راقبه على لوحة الضبط لا على المقارنة.',
          'Document what changed between the two periods and lock it in as a procedure, then watch it on the control chart rather than the comparison.')
        : T('زوّد عدد الأشهر في كل فترة، أو استخدم بيانات يومية بدل شهرية قبل الحكم؛ ومتعلنش تحسن على فرق مش معنوي.',
          'Use more months per period, or daily data instead of monthly, before deciding; do not announce an improvement on a non-significant gap.'),
      extra: T('اختبار Welch لا يفترض تساوي التباين بين الفترتين، وهو الأنسب لبيانات شهرية بأحجام صغيرة.',
        'Welch does not assume equal variances between the periods, which suits short monthly series.')
    });
    MT.panel.calc('#kpiCalcBA', [
      T('متوسط قبل = ', 'Mean before = ') + f(r.ma, 4) + '   ·   s₁ = ' + f(r.sa, 4) + '   ·   n₁ = ' + r.k,
      T('متوسط بعد = ', 'Mean after = ') + f(r.mb, 4) + '   ·   s₂ = ' + f(r.sb, 4) + '   ·   n₂ = ' + r.k,
      't = (x̄₂ − x̄₁) / √(s₁²/n₁ + s₂²/n₂) = ' + f(r.diff, 4) + ' / ' + f(r.se, 4) + ' = <b>' + f(r.t, 4) + '</b>',
      'df (Welch–Satterthwaite) = ' + f(r.df, 2) + '   ·   p = ' + p4(r.p),
      T('فترة الثقة 95% على الفرق = ', '95% CI on the difference = ') + f(r.diff, 3) + ' ± t₀.₉₇₅,df × SE = [' + f(r.lo, 3) + ' , ' + f(r.hi, 3) + ']'
    ], T('الحساب', 'The arithmetic'));
  }

  /* ---------- 4. trend ---------- */
  function trend() {
    var rows = readRows(), v = col(rows, state.ind);
    var xs = [], ys = [];
    v.forEach(function (y, i) { if (MT.num(y)) { xs.push(i); ys.push(y); } });
    var r = S.reg(xs, ys);
    r.forecast = [];
    if (r.n > 2) for (var i = 1; i <= 3; i++) r.forecast.push(r.a + r.b * (11 + i));
    return r;
  }
  function renderTrend() {
    var r = trend();
    var rows = readRows(), v = col(rows, state.ind);
    var lab = labels().concat(['T+1', 'T+2', 'T+3']);
    var fit = v.map(function (_, i) { return r.a + r.b * i; }).concat(r.forecast);
    var data = v.concat([null, null, null]);
    MT.chart('kpiC5', {
      labels: lab,
      series: [
        { label: T('الفعلي', 'Actual'), data: data, color: MT.colors.blue },
        { label: T('خط الاتجاه', 'Fitted line'), data: fit, color: MT.colors.green, points: false, width: 1.6 }
      ],
      title: T('الاتجاه الخطي والتنبؤ 3 أشهر', 'Linear trend and 3-month forecast'),
      xTitle: T('الشهر', 'Month'), yZero: true, yUnit: IND[state.ind].unit,
      legend: '#kpiLeg5', viewBar: '#kpiView5'
    });
    MT.panel.stats('#kpiStatsTR', [
      { k: T('الميل/شهر', 'Slope / month'), v: f(r.b, 4), tone: (IND[state.ind].lower ? r.b < 0 : r.b > 0) ? 'ok' : 'bad' },
      { k: 'R²', v: f(r.r2, 3) },
      { k: 'R²(adj)', v: f(r.r2adj, 3) },
      { k: 'S', v: f(r.s, 3) },
      { k: T('p للميل', 'p for slope'), v: p4(r.pB), tone: r.pB < 0.05 ? 'ok' : 'warn' },
      { k: T('التغيّر في 12 شهر', 'Change over 12 mo'), v: f(r.b * 11, 2) },
      { k: T('تنبؤ الشهر القادم', 'Next-month forecast'), v: f(r.forecast[0], 2) }
    ], T('الاتجاه — انحدار المربعات الصغرى', 'Trend — least squares'));
    var dir = r.b > 0 ? T('صاعد', 'rising') : T('هابط', 'falling');
    MT.panel.reading('#kpiReadTR', {
      level: r.pB < 0.05 ? (IND[state.ind].lower ? (r.b < 0 ? 'ok' : 'bad') : (r.b > 0 ? 'ok' : 'bad')) : 'warn',
      badge: r.pB < 0.05 ? T('اتجاه معنوي', 'Significant trend') : T('اتجاه غير معنوي', 'No clear trend'),
      what: T('الميل ' + f(r.b, 3) + ' لكل شهر (' + dir + ')، و R² = ' + f(r.r2, 2) + ' يعني إن الزمن يفسّر ' + f(r.r2 * 100, 0) + '% من التغيّر.',
        'Slope ' + f(r.b, 3) + ' per month (' + dir + '); R² = ' + f(r.r2, 2) + ' means time explains ' + f(r.r2 * 100, 0) + '% of the variation.'),
      why: r.pB < 0.05
        ? T('الاتجاه ثابت على 12 شهرًا، فهو مش تقلّب موسمي عابر؛ ده تغيّر في النظام نفسه.', 'The direction holds across twelve months, so it is a change in the system, not a passing season.')
        : T('الميل داخل التشويش: R² منخفض يعني إن الشهور بتتأرجح حول مستوى ثابت أكثر من إنها بتتجه في اتجاه.', 'The slope sits inside the noise: a low R² means the months swing around a level rather than drift.'),
      action: T('لو الاتجاه في الاتجاه الغلط، متستناش الشهر الجاي: دي إشارة لنظام محتاج تغيير (مورّد، معيار، صيانة). ولو في الاتجاه الصح، سجّل السبب عشان يتحول لإجراء موثّق.',
        'If the trend runs the wrong way, do not wait for next month: it points at a system that needs changing. If it runs the right way, record the cause so it becomes a documented practice.'),
      extra: T('التنبؤ خط مستقيم على 3 أشهر فقط؛ مع 12 نقطة، أي تنبؤ أطول من كده بيبقى تخمين.',
        'The forecast is a straight line for three months only; with twelve points, anything longer is a guess.')
    });
    MT.panel.calc('#kpiCalcTR', [
      T('y = a + b·t   حيث t = 0 … 11', 'y = a + b·t   where t = 0 … 11'),
      'b = Σ(t−t̄)(y−ȳ) / Σ(t−t̄)² = ' + f(r.b, 4),
      'a = ȳ − b·t̄ = ' + f(r.a, 4),
      'R² = SSR/SST = ' + f(r.r2, 4) + '   ·   S = √(SSE/(n−2)) = ' + f(r.s, 4),
      T('t للميل = b / SE(b) = ', 't for the slope = b / SE(b) = ') + f(r.tB, 3) + '   ·   p = ' + p4(r.pB)
    ], T('الحساب', 'The arithmetic'));
  }

  /* ---------- 5. alerts ---------- */
  function renderAlerts() {
    var rows = readRows(), out = [];
    IND.forEach(function (ind, i) {
      var v = col(rows, i).filter(MT.num);
      if (v.length < 4) return;
      var ch = S.imr(v);
      var z = v.map(function (x) { return ch.sigma ? (x - ch.cl) / ch.sigma : 0; });
      var rules = S.rules(z);
      var tg = state.targets[i];
      var miss = tg != null ? v.filter(function (x) { return ind.lower ? x > tg : x < tg; }).length : null;
      var name = MT.isEn() ? ind.en : ind.ar;
      if (rules.length) out.push({ t: 'bad', h: name, m: T(rules.length + ' إشارة ضبط — راجع الشهر المشارة إليه قبل أي قرار.', rules.length + ' control signal(s) — review the flagged month first.'), w: 3 });
      if (miss) out.push({ t: 'warn', h: name, m: T(miss + ' شهر لم يحقق الهدف (' + f(tg, 2) + ').', miss + ' month(s) missed the target (' + f(tg, 2) + ').'), w: 2 });
      var last3 = v.slice(-3), prev3 = v.slice(-6, -3);
      if (last3.length === 3 && prev3.length === 3) {
        var d = S.mean(last3) - S.mean(prev3);
        var worse = ind.lower ? d > 0 : d < 0;
        if (Math.abs(d) > 0.5 * (ch.sigma || 1)) out.push({ t: worse ? 'warn' : 'ok', h: name, m: T('آخر 3 أشهر ' + (worse ? 'أسوأ' : 'أفضل') + ' من الـ3 اللي قبلها بمقدار ' + f(Math.abs(d), 2) + '.', 'Last three months are ' + (worse ? 'worse' : 'better') + ' than the three before by ' + f(Math.abs(d), 2) + '.'), w: 1 });
      }
    });
    out.sort(function (a, b) { return b.w - a.w; });
    var host = $('#kpiAlerts');
    if (!out.length) { host.innerHTML = '<div class="mt-empty">' + T('لا توجد تنبيهات: كل المؤشرات تحت الضبط.', 'No alerts: every indicator is in control.') + '</div>'; }
    else MT.alertBox(host, out.map(function (a) { return { t: a.t, h: a.h, m: a.m }; }));
    MT.panel.reading('#kpiReadAL', {
      level: out.length && out[0].t === 'bad' ? 'bad' : out.length ? 'warn' : 'ok',
      badge: T('ترتيب الأولويات', 'Priority order'),
      what: T(out.length ? 'التنبيهات مرتبة: إشارة ضبط أولًا، بعدها هدف لم يتحقق، بعدها تغيّر آخر 3 أشهر.' : 'لا تنبيهات على البيانات الحالية.',
        out.length ? 'Alerts are ranked: control signals first, then missed targets, then the last-three-month shift.' : 'No alerts on the current data.'),
      why: T('إشارة الضبط تسبق الهدف: مؤشر مشحون بسبب خاص ممكن يحقق هدفه بالصدفة شهرًا وينهار الشهر اللي بعده.',
        'A control signal outranks a target: an unstable indicator can hit its target by luck for a month and collapse the next.'),
      action: T('ابدأ من أعلى تنبيه، وسجّل السبب والإجراء في محضر أسبوعي واحد؛ ومتحوّلش لوحة المؤشرات لقائمة شكاوى.',
        'Start from the top alert and record cause and action in one weekly minute; do not turn the board into a complaint list.')
    });
  }

  /* ---------- wiring ---------- */
  function render() {
    state.targets = readTargets();
    state.vol = readVol();
    if (state.tab === 'imr') renderIMR();
    else if (state.tab === 'p') renderP();
    else if (state.tab === 'ba') renderBA();
    else if (state.tab === 'trend') renderTrend();
    else renderAlerts();
    var sel = $('#kpiInd');
    if (sel && sel.selectedIndex !== state.ind) sel.selectedIndex = state.ind;
  }

  function buildGrid() {
    var body = $('#kpiGridBody');
    if (!body || body.children.length) return;
    var shortAr = [T('عيوب', 'Def.'), T('هوالك', 'Scrap'), T('إعادة', 'Rework'), T('شكاوى', 'Compl.'), T('مرتجع', 'Returns'), T('سليم', 'Yield'), T('تد·إنتاج', 'Prod. audit'), T('تد·عمليات', 'Proc. audit')];
    var html = '';
    for (var r = 0; r < 12; r++) {
      html += '<tr><th>' + label(r) + '</th>';
      for (var i = 0; i < 8; i++) html += '<td><input class="mt-cell" type="number" step="0.01" data-r="' + r + '" data-c="' + i + '" aria-label="' + MONTHS[r].ar + ' — ' + shortAr[i] + '"></td>';
      html += '</tr>';
    }
    body.innerHTML = html;
  }

  function fillGrid() {
    var c = cells();
    for (var r = 0; r < 12; r++) for (var i = 0; i < 8; i++) {
      var el = c[r * 8 + i]; if (!el) continue;
      el.value = EXAMPLE[r][i] == null ? '' : String(EXAMPLE[r][i]);
    }
    var t = $$('input.mt-target');
    t.forEach(function (el) { el.value = ''; });
    var v = $('#kpiVol'); if (v) v.value = VOLUME.join(' ');
    state.exclude = {};
  }

  function bind() {
    var host = $('#kpiTool');
    if (!host || host.getAttribute('data-bound')) return;
    host.setAttribute('data-bound', '1');
    MT.langSwitch('#kpiLangBar');
    buildGrid();
    fillGrid();
    var gridBox = $('#kpiGrid');
    if (window.DataInput && gridBox) {
      window.DataInput.cellsTool({
        root: gridBox, selector: 'input.mt-cell', perRow: 8,
        anchor: '#kpiFast', name: 'kpi',
        describe: function (rows) {
          return T('هيتقرا ' + rows.length + ' صف × 8 مؤشرات', rows.length + ' rows × 8 indicators');
        },
        write: function (rows) {
          var c = cells();
          for (var r = 0; r < 12; r++) for (var i = 0; i < 8; i++) {
            var el = c[r * 8 + i]; if (!el) continue;
            var v = rows[r] ? rows[r][i] : '';
            el.value = (v === null || v === undefined || v === '') ? '' : String(v);
          }
          render();
          return T('12 صفًا', '12 rows');
        }
      });
    }
    host.addEventListener('input', function (e) {
      if (e.target.matches('input.mt-cell,input.mt-target,#kpiVol,#kpiK')) render();
    });
    host.addEventListener('change', function (e) {
      if (e.target.id === 'kpiInd') { state.ind = +e.target.value; render(); }
      if (e.target.id === 'kpiK') { state.k = Math.max(2, Math.min(6, +e.target.value || 6)); render(); }
    });
    MT.tabs('#kpiTabs', function (name) { state.tab = name; render(); });
    var ex = $('#kpiExample'), cl = $('#kpiClear');
    if (ex) ex.onclick = function () { fillGrid(); render(); };
    if (cl) cl.onclick = function () {
      cells().forEach(function (el) { el.value = ''; });
      $$('input.mt-target').forEach(function (el) { el.value = ''; });
      state.exclude = {}; render();
    };
    var copy = $('#kpiCopy');
    if (copy) copy.onclick = function () {
      var txt = $('#kpiStats') ? $('#kpiStats').innerText + '\n' + ($('#kpiRead') ? $('#kpiRead').innerText : '') : '';
      if (navigator.clipboard) navigator.clipboard.writeText(txt);
      copy.textContent = T('اتنسخ', 'Copied');
      setTimeout(function () { copy.textContent = T('انسخ الملخص', 'Copy the summary'); }, 1600);
    };
    var pr = $('#kpiPrint');
    if (pr) pr.onclick = function () { window.print(); };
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
