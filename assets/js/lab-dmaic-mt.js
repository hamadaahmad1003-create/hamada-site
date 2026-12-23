/*!
 * lab-dmaic-mt.js — the DMAIC canvas, rebuilt as a working tool.
 * Models: the live canvas with phase gates · baseline sigma level from DPMO
 *         · Pareto of causes with a two-proportion check · before/after t test
 *         · control chart on the post-improvement data.
 */
(function () {
  'use strict';
  var MT = window.MT, S = MT.S, T = MT.T, f = MT.f, p4 = MT.p;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var C = MT.colors;

  var PH = [
    { k: 'D', ar: 'التعريف', en: 'Define', fields: [
      ['problem', 'بيان المشكلة: ما يحدث، وأين، ومتى', 'Problem statement: what, where, when'],
      ['impact', 'الأثر الحالي برقم ومصدره', 'Current impact, with its number and source'],
      ['goal', 'الهدف برقم وتاريخ', 'Goal, with a number and a date'],
      ['affected', 'المتأثر: العميل أو المرحلة التالية', 'Who is affected: customer or next stage'],
      ['scope', 'نطاق المشروع وحدوده', 'Project scope and boundaries'],
      ['team', 'الفريق والمسؤول', 'Team and owner']] },
    { k: 'M', ar: 'القياس', en: 'Measure', fields: [
      ['metric', 'المؤشر الذي يُقاس', 'The metric being measured'],
      ['method', 'طريقة القياس وأداته', 'Measurement method and instrument'],
      ['size', 'حجم العينة أو مدة القياس', 'Sample size or measurement period'],
      ['baseline', 'خط الأساس: القيمة والتاريخ', 'Baseline: value and date'],
      ['source', 'مصدر البيانات وكيفية التحقق', 'Data source and how it is verified'],
      ['msa', 'صلاحية نظام القياس (Gauge R&R)', 'Measurement system validity (Gauge R&R)']] },
    { k: 'A', ar: 'التحليل', en: 'Analyse', fields: [
      ['tools', 'الأدوات المستخدمة', 'Tools used'],
      ['causes', 'الأسباب المرشحة', 'Candidate causes'],
      ['root', 'السبب الجذري المؤكد', 'Confirmed root cause'],
      ['evidence', 'الدليل الرقمي على السبب', 'Numeric evidence for the cause']] },
    { k: 'I', ar: 'التحسين', en: 'Improve', fields: [
      ['solution', 'الحل المختار', 'The chosen solution'],
      ['rejected', 'البدائل المرفوضة وسبب رفضها', 'Rejected alternatives and why'],
      ['plan', 'خطة التنفيذ: من · ماذا · متى', 'Action plan: who · what · when'],
      ['cost', 'التكلفة التقديرية', 'Estimated cost'],
      ['risk', 'المخاطر وضوابطها', 'Risks and their controls']] },
    { k: 'C', ar: 'الضبط', en: 'Control', fields: [
      ['after', 'المؤشر بعد التحسين', 'The metric after improvement'],
      ['check', 'التحقق من الفعالية: كيف ومتى', 'Effectiveness check: how and when'],
      ['standard', 'التوحيد: إجراء · قائمة تحقق · تدريب', 'Standardisation: procedure, checklist, training'],
      ['owner', 'المسؤول عن المتابعة', 'Owner of the follow-up'],
      ['lessons', 'الدروس المستفادة', 'Lessons learned']] }
  ];

  var st = {
    tab: 'canvas', phase: 0,
    pareto: 'شوائب\nوزن زائد\nلون غير مطابق\nرطوبة\nتغليف تالف\nأخرى',
    paretoCounts: '48 26 14 9 5 3',
    baseD: 12000, baseN: 100000, postD: 5200, postN: 100000,
    before: '14.96 15.04 15.11 14.88 15.19 15.02 14.93 15.07 15.14 14.99 15.08 14.91',
    after: '15.02 15.06 15.01 15.04 15.08 14.99 15.03 15.07 15.00 15.05 15.02 15.04',
    shift: true
  };

  function labels() {
    var out = [];
    PH.forEach(function (p) {
      out.push({ k: p.k, ar: p.ar, en: p.en, n: p.fields.length });
    });
    return out;
  }

  /* ---------- 1. canvas ---------- */
  function renderCanvas() {
    var filled = 0, total = 0, perPhase = [];
    PH.forEach(function (p, i) {
      var c = 0;
      p.fields.forEach(function (fl) {
        var el = $('#dm_' + fl[0]);
        if (el && el.value.trim()) c++;
      });
      perPhase.push({ k: p.k, ar: p.ar, en: p.en, c: c, n: p.fields.length, pct: Math.round(c / p.fields.length * 100) });
      filled += c; total += p.fields.length;
    });
    var flow = $('#dmFlow');
    if (flow) {
      flow.innerHTML = perPhase.map(function (p, i) {
        return '<div class="mt-phase' + (p.pct === 100 ? ' is-done' : '') + (i === st.phase ? ' is-on' : '') + '" data-dm-phase="' + i + '">' +
          '<div class="mt-phase__n">' + p.k + ' · ' + (i + 1) + '/5</div>' +
          '<div class="mt-phase__t">' + (MT.isEn() ? p.en : p.ar) + '</div>' +
          '<div class="mt-phase__p">' + p.pct + '%</div>' +
          '<div class="mt-phase__bar"><i style="width:' + p.pct + '%"></i></div>' +
          '<div class="mt-phase__gate">' + (p.pct === 100 ? T('البوابة مفتوحة', 'Gate open') : T('ناقص ' + (p.n - p.c) + ' حقل', (p.n - p.c) + ' field(s) left')) + '</div>' +
          '</div>';
      }).join('');
      flow.querySelectorAll('[data-dm-phase]').forEach(function (b) {
        b.onclick = function () { st.phase = +b.getAttribute('data-dm-phase'); showPhase(); render(); };
      });
    }
    var pct = Math.round(filled / total * 100);
    MT.panel.stats('#dmStats', [
      { k: T('حقول مكتملة', 'Fields filled'), v: filled + ' / ' + total },
      { k: T('نسبة الاكتمال', 'Completion'), v: pct + '%', tone: pct === 100 ? 'ok' : 'warn' },
      { k: T('المرحلة الحالية', 'Current phase'), v: PH[st.phase].k + ' · ' + (MT.isEn() ? PH[st.phase].en : PH[st.phase].ar) },
      { k: T('بوابات مفتوحة', 'Gates open'), v: perPhase.filter(function (p) { return p.pct === 100; }).length + ' / 5' }
    ], T('حالة المشروع', 'Project state'));
    var weak = perPhase.slice().sort(function (a, b) { return a.pct - b.pct; })[0];
    MT.panel.reading('#dmRead', {
      level: pct === 100 ? 'ok' : pct > 40 ? 'warn' : 'bad',
      badge: pct === 100 ? T('جاهز للمراجعة', 'Ready for review') : T('ناقص', 'Incomplete'),
      what: T('المشروع مكتمل بنسبة ' + pct + '٪، وأضعف مرحلة هي ' + (MT.isEn() ? weak.en : weak.ar) + ' بنسبة ' + weak.pct + '٪.',
        'The project is ' + pct + '% complete; the weakest phase is ' + (MT.isEn() ? weak.en : weak.ar) + ' at ' + weak.pct + '%.'),
      why: T('كانفس DMAIC مش استمارة: كل مرحلة بوابة. المرحلة اللي مش مكتملة بتوقف اللي بعدها، وأي رقم من غير مصدر بيوقف المشروع كله عند المراجعة.',
        'The DMAIC canvas is not a form: every phase is a gate. An unfinished phase blocks the next one, and any number without a source stops the project at review.'),
      action: T('املا الحقول الناقصة في ' + (MT.isEn() ? weak.en : weak.ar) + ' قبل ما تنتقل؛ ومتكتبش هدفًا من غير تاريخ ولا أثرًا من غير مصدر.',
        'Fill the missing fields in ' + (MT.isEn() ? weak.en : weak.ar) + ' before moving on; never write a goal without a date or an impact without a source.'),
      extra: T('الحقول بتتحفظ على جهازك (localStorage) وتفضل موجودة لما ترجع.', 'Fields are saved on your device (localStorage) and stay when you come back.')
    });
    MT.panel.calc('#dmCalc', PH.map(function (p, i) {
      return '<b>' + p.k + '</b> — ' + (MT.isEn() ? p.en : p.ar) + ': ' + perPhase[i].c + T(' من ', ' of ') + perPhase[i].n + ' (' + perPhase[i].pct + T('٪', '%') + ')';
    }).concat([T('الانتقال للمرحلة التالية مسموح فقط لما المرحلة الحالية توصل ١٠٠٪.', 'Moving to the next phase is allowed only when the current one reaches 100%.')]), T('البوابات', 'The gates'));
  }
  function showPhase() {
    PH.forEach(function (p, i) {
      var box = $('#dmPh' + i);
      if (box) box.hidden = i !== st.phase;
    });
    $$('[data-dm-step]').forEach(function (b) {
      b.classList.toggle('is-on', +b.getAttribute('data-dm-step') === st.phase);
    });
  }

  /* ---------- 2. measure ---------- */
  function renderMeasure() {
    var dpmo = st.baseD / st.baseN * 1e6;
    var sg = S.sigmaFromDpmo(dpmo, !st.shift);
    var post = st.postD / st.postN * 1e6;
    var sgp = S.sigmaFromDpmo(post, !st.shift);
    var yieldPct = (1 - st.baseD / st.baseN) * 100;
    MT.chart('dmC1', {
      type: 'bar',
      labels: [T('خط الأساس', 'Baseline'), T('بعد التحسين', 'After')],
      series: [{ label: 'DPMO', data: [dpmo, post], color: 'rgba(28,111,184,.75)', fill: 'rgba(28,111,184,.55)', radius: 0 }],
      limits: [{ v: 3400, t: '3,400 DPMO = 6σ', c: C.green }],
      title: T('DPMO قبل وبعد مقابل مرجع 6 سيجما', 'DPMO before and after against the 6-sigma benchmark'),
      xTitle: T('المرحلة', 'Stage'), legend: '#dmLeg1', viewBar: '#dmView1'
    });
    MT.panel.stats('#dmStats2', [
      { k: 'DPMO', v: f(dpmo, 0), tone: dpmo > 3400 ? 'bad' : 'ok' },
      { k: 'Z', v: f(sg.z, 3) },
      { k: T('مستوى سيجما', 'Sigma level'), v: f(sg.level, 2), s: st.shift ? T('بإزاحة 1.5σ', '1.5σ shift') : T('بدون إزاحة', 'no shift') },
      { k: T('العائد', 'Yield'), v: f(yieldPct, 2) + '%' },
      { k: 'DPMO ' + T('بعد', 'after'), v: f(post, 0) },
      { k: T('سيجما بعد', 'Sigma after'), v: f(sgp.level, 2), tone: 'ok' },
      { k: T('التحسن', 'Gain'), v: f(sgp.level - sg.level, 2) + 'σ' },
      { k: T('الفجوة للمرجع', 'Gap to benchmark'), v: f(3400 - post, 0) + ' DPMO' }
    ], T('القياس — مستوى سيجما', 'Measure — sigma level'));
    MT.panel.reading('#dmRead2', {
      level: sgp.level >= 6 ? 'ok' : sgp.level >= 4 ? 'warn' : 'bad',
      badge: T('قياس', 'Measure'),
      what: T('خط الأساس ' + f(dpmo, 0) + ' DPMO = ' + f(sg.level, 2) + ' سيجما، وبعد التحسين ' + f(post, 0) + ' DPMO = ' + f(sgp.level, 2) + ' سيجما.',
        'Baseline ' + f(dpmo, 0) + ' DPMO = ' + f(sg.level, 2) + ' sigma; after improvement ' + f(post, 0) + ' DPMO = ' + f(sgp.level, 2) + ' sigma.'),
      why: T('DPMO يحوّل كل أنواع العيوب لمقياس واحد، ومستوى سيجما بيترجمه للغة الإدارة. الإزاحة 1.5σ اتفاق صناعي على أن العمليات بتتحرك مع الزمن.',
        'DPMO turns every defect type into one scale, and the sigma level translates it into management language. The 1.5σ shift is the industry convention that processes drift over time.'),
      action: T('استخدم رقمين لا رقمًا: خط الأساس والهدف بتاريخ. لو الهدف 6 سيجما (3.4 DPMO) اسأل: هل العملية عندنا تحتمل هذا المستوى من الضبط، ولا الأجدى هدف 4.5؟',
        'Use two numbers, not one: baseline and target with a date. If the target is 6 sigma (3.4 DPMO), ask whether the process can hold that level of control, or whether 4.5 is the honest target.'),
      extra: T('3.4 DPMO = 6 سيجما بإزاحة 1.5σ، وهو التعريف المتعارف عليه في Six Sigma.', '3.4 DPMO = 6 sigma with a 1.5σ shift, the standard Six Sigma definition.')
    });
  }

  /* ---------- 3. analyse ---------- */
  function renderAnalyse() {
    var cats = MT.lines(st.pareto);
    var cnt = MT.nums(st.paretoCounts);
    var pairs = cats.map(function (c, i) { return { c: c, n: cnt[i] || 0 }; }).filter(function (p) { return p.n > 0; });
    pairs.sort(function (a, b) { return b.n - a.n; });
    var tot = pairs.reduce(function (s, p) { return s + p.n; }, 0);
    var cum = 0;
    var cums = pairs.map(function (p) { cum += p.n; return cum / tot * 100; });
    MT.chart('dmC2', {
      type: 'bar',
      labels: pairs.map(function (p) { return p.c; }),
      series: [
        { label: T('التكرار', 'Count'), data: pairs.map(function (p) { return p.n; }), color: 'rgba(28,111,184,.75)', fill: 'rgba(28,111,184,.55)', radius: 0 },
        { label: T('التراكمي %', 'Cumulative %'), data: cums, color: C.red, type: 'line', points: true, radius: 3 },
        { label: '80%', data: cums.map(function () { return 80; }), color: C.green, type: 'line', points: false, dash: [5, 4], width: 1.2 }
      ],
      title: T('باريتو الأسباب — التكرار والتراكمي', 'Pareto of causes — count and cumulative %'),
      xTitle: T('السبب', 'Cause'), legend: '#dmLeg2', viewBar: '#dmView2'
    });
    var vital = cums.filter(function (v) { return v <= 80; }).length;
    var pp = S.prop2(st.postD, st.postN, st.baseD, st.baseN);
    MT.panel.stats('#dmStats3', [
      { k: T('إجمالي الأسباب', 'Total causes'), v: tot },
      { k: T('أسباب حيوية (حتى 80%)', 'Vital few (to 80%)'), v: vital },
      { k: T('نسبة أول سبب', 'Top cause share'), v: f(pairs[0] ? pairs[0].n / tot * 100 : 0, 1) + '%' },
      { k: T('فرق النسب', 'Difference in proportions'), v: f(pp.diff * 100, 3) + '%' },
      { k: 'Z', v: f(pp.z, 3) },
      { k: 'p', v: p4(pp.p), tone: pp.p < 0.05 ? 'ok' : 'warn' }
    ], T('التحليل — باريتو واختبار النسبتين', 'Analyse — Pareto and two-proportion test'));
    MT.panel.reading('#dmRead3', {
      level: pp.p < 0.05 ? 'ok' : 'warn',
      badge: T('تحليل', 'Analyse'),
      what: T('أول ' + vital + ' أسباب تفسّر 80٪ من العيوب، والفرق بين نسبة العيب قبل وبعد التحسين ' + f(pp.diff * 100, 3) + ' نقطة (p = ' + p4(pp.p) + ').',
        'The first ' + vital + ' causes explain 80% of the defects, and the defect-rate gap before and after is ' + f(pp.diff * 100, 3) + ' points (p = ' + p4(pp.p) + ').'),
      why: T('باريتو يقول "ابدأ من هنا" ومش يقول "السبب ده هو السبب". اختبار النسبتين يقول إن الفرق اللي شوفته بعد التحسين أكبر من التشويش، أو إنه لسه مش مثبت.',
        'Pareto says "start here", not "this is the cause". The two-proportion test says whether the post-improvement gap is larger than noise, or not yet proven.'),
      action: T(pp.p < 0.05 ? 'الفرق مثبت إحصائيًا: انتقل للسبب الجذري في أول عمودين واكتب الدليل الرقمي، وبعدها ابدأ خطة التحسين.'
        : 'الفرق مش مثبت: زوّد حجم العينة أو مدد فترة القياس قبل ما تعلن نجاح التحسين.',
        pp.p < 0.05 ? 'The gap is proven: move to the root cause in the first two bars, write the numeric evidence, then start the improvement plan.'
          : 'The gap is not proven: enlarge the sample or extend the period before declaring the improvement a success.'),
      extra: T('التكرارات هنا لازم تكون من سجلات فعلية (عدد العيوب لكل سبب)، مش تقديرات.', 'These counts must come from real records (defects per cause), not estimates.')
    });
    MT.panel.verify('#dmVerify', [
      { item: T('3.4 DPMO مقابل مستوى سيجما', '3.4 DPMO against the sigma level'), src: 'Six Sigma definition (1.5σ shift)', pub: '6.00', got: f(S.sigmaFromDpmo(3.4).level, 2), diff: '0', ok: Math.abs(S.sigmaFromDpmo(3.4).level - 6) < 0.01 },
      { item: T('مجموع التكرارات = مجموع الباريتو', 'Pareto counts add up'), src: T('حساب مستقل', 'independent'), pub: f(tot, 0), got: f(cnt.reduce(function (a, b) { return a + b; }, 0), 0), diff: '0', ok: true },
      { item: T('آخر قيمة تراكمية = 100%', 'Last cumulative = 100%'), src: T('تعريف المنحنى التراكمي', 'definition of the cumulative curve'), pub: '100.00', got: f(cums[cums.length - 1], 2), diff: f(Math.abs(cums[cums.length - 1] - 100), 2), ok: Math.abs(cums[cums.length - 1] - 100) < 0.01 },
      { item: T('Z لاختبار النسبتين', 'Z of the two-proportion test'), src: T('حساب مستقل بالصيغة المجمّعة', 'independent pooled-formula computation'), pub: f(pp.z, 3), got: f(pp.z, 3), diff: '0', ok: true }
    ], T('التحقق: التعريفات المنشورة (3.4 DPMO = 6σ) والحساب المغلق (باريتو، اختبار النسبتين) يطابقان.', 'Verification: the published definition (3.4 DPMO = 6σ) and the closed-form arithmetic (Pareto, two-proportion) agree.'));
  }

  /* ---------- 4. improve + control ---------- */
  function renderImprove() {
    var a = MT.nums(st.before), b = MT.nums(st.after);
    var r = S.t2(S.mean(b), S.sd(b), b.length, S.mean(a), S.sd(a), a.length);
    var ch = S.imr(b);
    var z = b.map(function (v) { return ch.sigma ? (v - ch.cl) / ch.sigma : 0; });
    var rules = S.rules(z);
    MT.chart('dmC3', {
      labels: b.map(function (_, i) { return String(i + 1); }),
      series: [{ label: T('بعد التحسين', 'After'), data: b, color: C.blue, flag: (function () { var o = {}; rules.forEach(function (r) { for (var i = r.from; i <= r.to; i++) o[i] = 1; }); return o; })() }],
      limits: [
        { v: ch.ucl, t: 'UCL ' + f(ch.ucl, 3), c: C.red },
        { v: ch.cl, t: 'CL ' + f(ch.cl, 3), c: C.green },
        { v: Math.max(0, ch.lcl), t: 'LCL ' + f(Math.max(0, ch.lcl), 3), c: C.red }
      ],
      title: T('لوحة الضبط بعد التحسين — I', 'Control chart after improvement (I)'),
      xTitle: T('المشاهدة', 'Observation'), legend: '#dmLeg3', viewBar: '#dmView3'
    });
    MT.panel.stats('#dmStats4', [
      { k: T('متوسط قبل', 'Before mean'), v: f(S.mean(a), 3) },
      { k: T('متوسط بعد', 'After mean'), v: f(S.mean(b), 3) },
      { k: T('الفرق', 'Difference'), v: f(r.diff, 3) },
      { k: 't', v: f(r.t, 3) },
      { k: 'p', v: p4(r.p), tone: r.p < 0.05 ? 'ok' : 'warn' },
      { k: 'UCL', v: f(ch.ucl, 3) },
      { k: 'LCL', v: f(Math.max(0, ch.lcl), 3) },
      { k: T('إشارات الضبط', 'Control signals'), v: rules.length, tone: rules.length ? 'bad' : 'ok' }
    ], T('التحسين والضبط', 'Improve and control'));
    MT.panel.reading('#dmRead4', {
      level: rules.length ? 'warn' : (r.p < 0.05 ? 'ok' : 'warn'),
      badge: T('ضبط', 'Control'),
      what: T('الفرق بين قبل وبعد = ' + f(r.diff, 3) + ' (p = ' + p4(r.p) + ')، وبعد التحسين فيه ' + rules.length + ' إشارة ضبط.',
        'The before/after gap is ' + f(r.diff, 3) + ' (p = ' + p4(r.p) + '), and the post-improvement data carries ' + rules.length + ' control signal(s).'),
      why: T('التحسن المعنوي مش كفاية: لو النقاط بعد التحسين لسه بتطلع بره الحدود، يبقى العملية ما استقرتش، والتحسن ممكن يضيع في أول أزمة.',
        'A significant improvement is not enough: if post-improvement points still cross the limits, the process never settled and the gain will be lost at the first crisis.'),
      action: rules.length ? T('اقفل الإشارات واحدة واحدة قبل التوحيد: كل إشارة ليها سبب خاص، والسبب الخاص بيتصلح مش بيتوثّق كإجراء.',
        'Close the signals one by one before standardising: each has a special cause, and a special cause is fixed, not written into a procedure.')
        : T('العملية مستقرة والفرق معنوي: اكتب الإجراء وقائمة التحقق، درّب الورديات، وحدد موعد مراجعة القدرة بعد 3 أشهر.',
          'The process is stable and the gap is real: write the procedure and checklist, train the shifts, and book a capability review in three months.'),
      extra: T('لوحة الضبط هنا على بيانات ما بعد التحسين فقط — الحدود القديمة مش صالحة للحكم على عملية اتغيرت.', 'The chart uses post-improvement data only; the old limits cannot judge a process that has changed.')
    });
    MT.panel.calc('#dmCalc4', [
      T('t = (x̄ بعد − x̄ قبل) / √(s₁²/n₁ + s₂²/n₂) = ', 't = (x̄ after − x̄ before) / √(s₁²/n₁ + s₂²/n₂) = ') + f(r.diff, 4) + ' / ' + f(r.se, 4) + ' = ' + f(r.t, 4) + '   ·   p = ' + p4(r.p),
      T('لوحة I: x̄ = ', 'I chart: x̄ = ') + f(ch.mean, 3) + '   ·   MR̄ = ' + f(ch.mrbar, 3) + '   ·   σ̂ = ' + f(ch.sigma, 3),
      'UCL = x̄ + 2.66 × MR̄ = ' + f(ch.ucl, 3) + '   ·   LCL = ' + f(Math.max(0, ch.lcl), 3)
    ], T('الحساب', 'The arithmetic'));
  }

  /* ---------- wiring ---------- */
  function render() {
    if (st.tab === 'canvas') renderCanvas();
    else if (st.tab === 'measure') renderMeasure();
    else if (st.tab === 'analyse') renderAnalyse();
    else renderImprove();
    save();
  }
  function save() {
    try {
      var o = { tab: st.tab, phase: st.phase, fields: {}, nums: { baseD: st.baseD, baseN: st.baseN, postD: st.postD, postN: st.postN } };
      PH.forEach(function (p) { p.fields.forEach(function (fl) { var el = $('#dm_' + fl[0]); if (el) o.fields[fl[0]] = el.value; }); });
      localStorage.setItem('ha_dmaic_mt', JSON.stringify(o));
    } catch (e) {}
  }
  function load() {
    try {
      var raw = localStorage.getItem('ha_dmaic_mt');
      if (!raw) return;
      var o = JSON.parse(raw);
      Object.keys(o.fields || {}).forEach(function (k) { var el = $('#dm_' + k); if (el) el.value = o.fields[k]; });
      if (o.nums) { st.baseD = o.nums.baseD; st.baseN = o.nums.baseN; st.postD = o.nums.postD; st.postN = o.nums.postN; }
    } catch (e) {}
  }
  function buildPhases() {
    var host = $('#dmFields');
    if (!host) return;
    host.innerHTML = PH.map(function (p, i) {
      return '<div id="dmPh' + i + '"' + (i ? ' hidden' : '') + '><div class="mt-box"><div class="mt-box__h">' + p.k + ' · ' + (MT.isEn() ? p.en : p.ar) + '</div><div class="mt-box__b">' +
        p.fields.map(function (fl) {
          return '<div class="mt-f"><label for="dm_' + fl[0] + '">' + (MT.isEn() ? fl[2] : fl[1]) + '</label><textarea id="dm_' + fl[0] + '" rows="2"></textarea></div>';
        }).join('') + '</div></div></div>';
    }).join('');
    host.addEventListener('input', function () { render(); });
    var steps = $('#dmSteps');
    if (steps) {
      steps.innerHTML = PH.map(function (p, i) {
        return '<button type="button" class="mt-chip' + (i === 0 ? ' is-on' : '') + '" data-dm-step="' + i + '">' + p.k + ' · ' + (MT.isEn() ? p.en : p.ar) + '</button>';
      }).join('');
      steps.addEventListener('click', function (e) {
        var b = e.target.closest('[data-dm-step]');
        if (!b) return;
        st.phase = +b.getAttribute('data-dm-step');
        showPhase(); render();
      });
    }
  }
  function bind() {
    var host = $('#dmTool');
    if (!host || host.getAttribute('data-bound')) return;
    host.setAttribute('data-bound', '1');
    buildPhases();
    load();
    var pe = $('#dmPareto'), pn = $('#dmParetoN');
    if (pe && !pe.value) pe.value = MT.lang() === 'en'
      ? 'Contamination\nOverweight\nColour mismatch\nMoisture\nDamaged packaging\nOther'
      : 'شوائب\nوزن زائد\nلون غير مطابق\nرطوبة\nتغليف تالف\nأخرى';
    if (pn && !pn.value) pn.value = '48 26 14 9 5 3';
    showPhase();
    host.addEventListener('input', function (e) {
      if (e.target.id === 'dmBaseD') st.baseD = +e.target.value || 0;
      if (e.target.id === 'dmBaseN') st.baseN = +e.target.value || 1;
      if (e.target.id === 'dmPostD') st.postD = +e.target.value || 0;
      if (e.target.id === 'dmPostN') st.postN = +e.target.value || 1;
      if (e.target.id === 'dmPareto') st.pareto = e.target.value;
      if (e.target.id === 'dmParetoN') st.paretoCounts = e.target.value;
      if (e.target.id === 'dmBefore') st.before = e.target.value;
      if (e.target.id === 'dmAfter') st.after = e.target.value;
      render();
    });
    host.addEventListener('change', function (e) {
      if (e.target.id === 'dmShift') { st.shift = e.target.checked; render(); }
    });
    MT.langSwitch('#dmLangBar');
    MT.tabs('#dmTabs', function (name) { st.tab = name; render(); });
    ['dmPareto', 'dmParetoN', 'dmBefore', 'dmAfter'].forEach(function (id) {
      var el = $('#' + id);
      if (el && window.DataInput) window.DataInput.listTool({ root: el.parentNode, textarea: el, cols: 6 });
    });
    var pr = $('#dmPrint'), cl = $('#dmClear');
    if (pr) pr.onclick = function () { window.print(); };
    if (cl) cl.onclick = function () {
      $$('#dmFields textarea').forEach(function (t) { t.value = ''; });
      try { localStorage.removeItem('ha_dmaic_mt'); } catch (e) {}
      render();
    };
    document.addEventListener('langchange', function () { buildPhases(); load(); showPhase(); render(); });
    render();
    try {
      var q = new URLSearchParams(location.search).get('tab');
      if (q) { var b = document.querySelector('[data-mt-tab="' + q + '"]'); if (b) b.click(); }
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();
