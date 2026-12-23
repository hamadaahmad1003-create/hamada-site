/*!
 * path-ui.js — the problem-solving path workspace (lab-path)
 * Tabs: the nine steps · causes · solutions · verification of the change ·
 * the arithmetic check · session.
 */
(function () {
  'use strict';
  var C = window.PathCore, M = window.LabMT;
  if (!C || !M) return;
  var T = function (ar, en) { return M.T(ar, en); };
  var q = function (s, r) { return (r || document).querySelector(s); };
  var KEY = 'ha_path_state';
  var f = function (v, d) { return M.fmt(v, d); };

  var FIELDS = [
    { k: 'problem', step: 'capture', ar: 'المشكلة كما تُرى', en: 'The problem as seen', ph: ['ما الذي حدث؟', 'what happened?'] },
    { k: 'where', step: 'capture', ar: 'أين', en: 'Where', ph: ['الخط/المكان', 'line / place'] },
    { k: 'when', step: 'capture', ar: 'متى', en: 'When', ph: ['من إمتى وبأي تكرار', 'since when, how often'] },
    { k: 'statement', step: 'define', ar: 'صياغة المشكلة بالرقم', en: 'Problem statement with the number', ph: ['من 3.2% إلى …', 'from 3.2% to ...'] },
    { k: 'metric', step: 'define', ar: 'المؤشر', en: 'The metric', ph: ['نسبة المرتجعات', 'return rate'] },
    { k: 'target', step: 'define', ar: 'الهدف', en: 'Target', ph: ['أقل من 0.5%', 'below 0.5%'] },
    { k: 'flow', step: 'map', ar: 'خطوات العملية', en: 'The process steps', ph: ['استلام ← ملء ← سيل ← فحص', 'receive > fill > seal > inspect'] },
    { k: 'root', step: 'roots', ar: 'السبب الجذري', en: 'The root cause', ph: ['ما الذي لو تغيّر تختفي المشكلة', 'what would remove the problem'] },
    { k: 'evidence', step: 'roots', ar: 'الدليل', en: 'The evidence', ph: ['قياس/سجل يثبت السبب', 'a measurement or record'] },
    { k: 'owner', step: 'plan', ar: 'مسؤول التنفيذ', en: 'Owner', ph: ['الاسم', 'the name'] },
    { k: 'due', step: 'plan', ar: 'تاريخ التنفيذ', en: 'Due date', ph: ['2026-12-15', '2026-12-15'] },
    { k: 'result', step: 'close', ar: 'النتيجة بعد التنفيذ', en: 'The result after the change', ph: ['الرقم بعد التحسين', 'the number after'] }
  ];

  var DEMO = {
    problem: { ar: 'عبوات 500 مل توصل للعميل بسيل مش مضبوط', en: '500 ml packs reach the customer with a bad seal' },
    where: { ar: 'خط التعبئة 2 — ماكينة السيل', en: 'Packing line 2 - the sealing machine' },
    when: { ar: 'الوردية الليلية، من أول نوفمبر', en: 'Night shift, since 1 November' },
    statement: { ar: 'مرتجعات السيل 3.4% من الشحنة', en: 'Seal returns are 3.4% of the shipment' },
    metric: { ar: 'نسبة المرتجعات', en: 'Return rate' },
    target: { ar: 'أقل من 0.5%', en: 'below 0.5%' },
    flow: { ar: 'تغذية ← ملء ← ضبط السيل ← فحص نهائي', en: 'feed > fill > set the seal > final inspection' },
    root: { ar: 'مفتاح ضبط السيل يفك مع الاهتزاز ومفيش معايرة دورية', en: 'the seal adjuster loosens with vibration and nothing is calibrated' },
    evidence: { ar: 'فحص 12 ماكينة: 9 فيهم نفس المشكلة', en: 'a check of 12 machines: 9 show the same fault' },
    owner: { ar: 'الصيانة', en: 'Maintenance' },
    due: { ar: '2026-12-15', en: '2026-12-15' },
    result: { ar: '18 عبوة في الشهر بدل 240', en: '18 packs a month instead of 240' },
    causes: [
      { name: { ar: 'مفتاح ضبط يفك مع الاهتزاز', en: 'adjuster loosens under vibration' }, freq: 9, impact: 5 },
      { name: { ar: 'إجراء قديم لسيل مختلف', en: 'procedure written for another seal' }, freq: 6, impact: 3 },
      { name: { ar: 'نقص فني في الوردية الليلية', en: 'one technician short on nights' }, freq: 4, impact: 4 },
      { name: { ar: 'حرارة الليل تغيّر اللاصق', en: 'night temperature changes the adhesive' }, freq: 3, impact: 2 }
    ],
    criteria: [{ name: { ar: 'الأثر', en: 'Impact' }, w: 40 }, { name: { ar: 'السرعة', en: 'Speed' }, w: 20 }, { name: { ar: 'التكلفة', en: 'Cost' }, w: 20 }, { name: { ar: 'المخاطرة', en: 'Risk' }, w: 20 }],
    solutions: [
      { name: { ar: 'مفتاح عزم + معايرة شهرية', en: 'torque wrench + monthly calibration' }, scores: [5, 4, 5, 5] },
      { name: { ar: 'قائمة تحقق بعد كل ضبط', en: 'checklist after every adjustment' }, scores: [4, 5, 5, 4] },
      { name: { ar: 'تدريب فنيي الليل', en: 'train the night technicians' }, scores: [3, 3, 4, 4] }
    ],
    before: '4.1 3.9 4.3 4.0 4.2 3.8 4.4', after: '1.4 1.1 1.6 1.2 1.0 1.5 1.3',
    lsl: '0', usl: '6'
  };

  /* a demo value can carry both languages; anything the user types is kept as typed */
  function pick(v) {
    if (v && typeof v === 'object') return T(v.ar, v.en);
    return v === undefined || v === null ? '' : v;
  }
  function sameAsDemo(k, val) {
    var d = DEMO[k];
    if (!d || typeof d !== 'object' || Array.isArray(d)) return false;
    if (val && typeof val === 'object') return true;      /* the demo itself, still untouched */
    return val === d.ar || val === d.en || val === undefined || val === '';
  }

  var st = { s: {}, tab: 'steps' };

  function read() {
    var o = {};
    M.qa('[data-pa]', q('#path')).forEach(function (el) { o[el.getAttribute('data-pa')] = el.value; });
    o.causes = [];
    M.qa('[data-pa-c]', q('#path')).forEach(function (el) {
      var p = el.getAttribute('data-pa-c').split('-'), i = +p[0], k = p[1];
      if (!o.causes[i]) o.causes[i] = {};
      o.causes[i][k] = el.value;
    });
    o.causes = o.causes.filter(function (c) { return c && (c.name || c.freq); });
    o.criteria = [];
    M.qa('[data-pa-w]', q('#path')).forEach(function (el) {
      var i = +el.getAttribute('data-pa-w');
      if (!o.criteria[i]) o.criteria[i] = {};
      o.criteria[i].name = el.getAttribute('data-name') || '';
      o.criteria[i].w = el.value;
    });
    o.solutions = [];
    M.qa('[data-pa-s]', q('#path')).forEach(function (el) {
      var p = el.getAttribute('data-pa-s').split('-'), i = +p[0], k = +p[1];
      if (!o.solutions[i]) o.solutions[i] = { name: '', scores: [] };
      if (k === -1) o.solutions[i].name = el.value; else o.solutions[i].scores[k] = el.value;
    });
    o.solutions = o.solutions.filter(function (s) { return s && (s.name || (s.scores || []).length); });
    return o;
  }

  function buildForm() {
    var host = q('[data-pa-form]');
    if (!host) return;
    var cur = st.s || {};
    var byStep = {};
    FIELDS.forEach(function (fd) { (byStep[fd.step] = byStep[fd.step] || []).push(fd); });
    host.innerHTML = C.STEPS.map(function (s) {
      var list = byStep[s.key];
      if (!list) return '';
      return '<fieldset class="mt-fieldset"><legend>' + T(s.ar, s.en) + '</legend>' +
        list.map(function (fd) {
          var v = sameAsDemo(fd.k, cur[fd.k]) ? pick(DEMO[fd.k]) : (cur[fd.k] === undefined ? '' : cur[fd.k]);
          return '<label class="mt-field" style="margin-block-end:6px"><span style="font-size:11px;font-weight:600">' + T(fd.ar, fd.en) +
            '</span><input class="mt-inp" data-pa="' + fd.k + '" value="' + M.esc(v) + '" placeholder="' + M.esc(T(fd.ph[0], fd.ph[1])) + '"></label>';
        }).join('') + '</fieldset>';
    }).join('');
  }

  function buildCauseGrid() {
    var host = q('[data-pa-causes]');
    if (!host) return;
    var src = (st.s.causes && st.s.causes.length ? st.s.causes : DEMO.causes);
    var rows = src.map(function (c, i) {
      var d = DEMO.causes[i];
      var nm = (d && (c.name === d.name.ar || c.name === d.name.en)) ? pick(d.name) : pick(c.name);
      return { name: nm, freq: c.freq, impact: c.impact };
    });
    host.innerHTML = '<div class="mt-scroll"><table class="mt-grid-in"><thead><tr><th>' + T('السبب المحتمل', 'Possible cause') +
      '</th><th>' + T('مرات الظهور', 'Times seen') + '</th><th>' + T('الأثر 1-5', 'Impact 1-5') + '</th><th></th></tr></thead><tbody>' +
      rows.map(function (c, i) {
        return '<tr><td><input data-pa-c="' + i + '-name" value="' + M.esc(c.name || '') + '" style="min-width:220px;text-align:start"></td>' +
          '<td><input inputmode="decimal" data-pa-c="' + i + '-freq" value="' + M.esc(c.freq || '') + '"></td>' +
          '<td><input inputmode="decimal" data-pa-c="' + i + '-impact" value="' + M.esc(c.impact || '') + '"></td>' +
          '<td><button type="button" class="mt-btn" data-pa-cdel="' + i + '">×</button></td></tr>';
      }).join('') + '</tbody></table></div><button type="button" class="btn btn--ghost btn--sm" style="margin-block-start:8px" data-pa-cadd>' +
      T('أضف سببًا', 'Add a cause') + '</button>';
  }

  function buildMatrix() {
    var host = q('[data-pa-matrix]');
    if (!host) return;
    var crit = (st.s.criteria && st.s.criteria.length ? st.s.criteria : DEMO.criteria).map(function (c, i) {
      var d = DEMO.criteria[i];
      return { name: (d && (c.name === d.name.ar || c.name === d.name.en)) ? pick(d.name) : pick(c.name), w: c.w };
    });
    var sols = (st.s.solutions && st.s.solutions.length ? st.s.solutions : DEMO.solutions).map(function (x, i) {
      var d = DEMO.solutions[i];
      return { name: (d && (x.name === d.name.ar || x.name === d.name.en)) ? pick(d.name) : pick(x.name), scores: x.scores };
    });
    host.innerHTML = '<div class="mt-scroll"><table class="mt-grid-in"><thead><tr><th>' + T('الحل', 'Solution') + '</th>' +
      crit.map(function (c, i) { return '<th>' + M.esc(c.name) + '<br><input inputmode="decimal" data-pa-w="' + i + '" data-name="' + M.esc(c.name) + '" value="' + M.esc(c.w) + '" style="width:64px;text-align:center"></th>'; }).join('') +
      '</tr></thead><tbody>' + sols.map(function (s, i) {
        return '<tr><td><input data-pa-s="' + i + '--1" value="' + M.esc(s.name || '') + '" style="min-width:190px;text-align:start"></td>' +
          crit.map(function (c, k) { return '<td><input inputmode="decimal" data-pa-s="' + i + '-' + k + '" value="' + M.esc((s.scores && s.scores[k]) || '') + '"></td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }

  function drawSteps(s, cmp) {
    var comp = C.completion(s);
    var kp = q('[data-pa-kpis]');
    if (kp) kp.innerHTML = M.kpis([
      [T('إنجاز المسار', 'Path complete'), M.pct(comp.pct, 0), T('مرجّح بأهمية الخطوة', 'weighted by step')],
      [T('خطوات مكتملة', 'Steps done'), comp.steps.filter(function (x) { return x.done; }).length + ' / 9', ''],
      [T('حالة مقفولة', 'Closed case'), comp.closed ? T('نعم', 'yes') : T('لسه', 'not yet'), comp.closed ? T('كل خطوة بدليلها', 'every step has its evidence') : T('ناقص خطوة أو دليل', 'a step or its evidence is missing'), comp.closed ? 'is-ok' : 'is-warn'],
      [T('المتوسط بعد التحسين', 'Mean after the change'), cmp && cmp.ok ? f(cmp.meanAfter, 2) : '—', cmp && cmp.ok ? T('قبل ' + f(cmp.meanBefore, 2), 'was ' + f(cmp.meanBefore, 2)) : '']
    ]);
    M.plot(q('[data-pa-steps-chart]'), {
      title: T('إنجاز الخطوات', 'Step completion'),
      type: 'bar', labels: comp.steps.map(function (x) { return T(x.ar, x.en); }),
      datasets: [{ label: T('% مكتمل', '% complete'), data: comp.steps.map(function (x) { return x.have / x.need * 100; }), color: '#1f7ae0', fillColor: '#9dc4ec' }],
      yMin: 0, yMax: 100,
      indexAxis: 'y',
      tipTitle: function (i) { return T(comp.steps[i].ar, comp.steps[i].en); },
      tipLabel: function (i, name, v) { return f(v, 0) + '% (' + comp.steps[i].have + '/' + comp.steps[i].need + ')'; },
      foot: function () { return '<span>' + T('الوزن الكلي', 'total weight') + ' <b>100</b></span><span>' + T('المكتمل', 'done') + ' <b>' + M.pct(comp.pct, 0) + '</b></span>'; }
    });
    var host = q('[data-pa-read]');
    if (host) {
      var missing = comp.steps.filter(function (x) { return !x.done; }).map(function (x) { return T(x.ar, x.en); });
      host.innerHTML = M.reading({
        level: comp.closed ? 'ok' : (comp.pct > 0.6 ? 'warn' : 'neutral'),
        badge: comp.closed ? T('مقفولة بدليل', 'Closed with evidence') : T('مفتوحة', 'Still open'),
        head: T('إنجاز ' + M.pct(comp.pct, 0) + ' من المسار', M.pct(comp.pct, 0) + ' of the path'),
        what: missing.length ? T('ناقص: ' + missing.join(' · '), 'Missing: ' + missing.join(' · ')) : T('كل الخطوات التسع مكتملة.',
          'All nine steps are complete.'),
        cause: missing.length ? T('الخطوة الناقصة عادةً هي اللي بتخلي الحالة ترجع تاني: من غير سبب جذري بدليل، الحل بيبقى تخمين.',
          'The missing step is usually the reason a case comes back: without a root cause and its evidence, the fix is a guess.') : T('المسار مكتمل، والقرار مبني على دليل مش على رأي.',
          'The path is complete, and the decision rests on evidence rather than opinion.'),
        action: missing.length ? T('كمّل الخطوة الأولى الناقصة بس، وارجع للتحليل بعدها. المسار خطوة ورا خطوة مش تقرير نهائي.',
          'Complete the first missing step only, then come back to the analysis. The path moves one step at a time, not in one report.') : T('اقفل الحالة وثبّت الحل في إجراء أو قائمة تحقق، وسجّل الدرس المستفاد.',
          'Close the case, lock the fix into a procedure or checklist, and record the lesson.')
      });
    }
    return comp;
  }

  function drawCauses(s) {
    var c = C.causes(s.causes);
    M.plot(q('[data-pa-pareto]'), {
      title: T('ترتيب الأسباب: التكرار × الأثر', 'Causes ranked: frequency x impact'),
      type: 'bar', labels: c.rows.map(function (r) { return r.name; }),
      datasets: [
        { label: T('الدرجة', 'Score'), data: c.rows.map(function (r) { return r.score; }), color: '#1f7ae0', fillColor: '#9dc4ec' },
        { label: T('تراكمي %', 'Cumulative %'), data: c.rows.map(function (r) { return r.cum * 100; }), type: 'line', color: '#c0392b', width: 1.6 }
      ],
      yMin: 0,
      tipTitle: function (i) { return c.rows[i].name; },
      tipLabel: function (i, name, v) { return /%/.test(name) ? f(v, 1) + '%' : f(v, 0) + ' = ' + c.rows[i].freq + ' × ' + c.rows[i].impact; },
      foot: function () { return '<span>' + T('أسباب', 'causes') + ' <b>' + c.rows.length + '</b></span><span>' + T('تغطي 80%', 'cover 80%') + ' <b>' + c.count80 + '</b></span>'; }
    });
    var host = q('[data-pa-causeread]');
    if (host && c.top) {
      host.innerHTML = M.reading({
        level: 'warn',
        badge: T('السبب الأول', 'Top cause'),
        head: c.top.name + ' · ' + f(c.top.score, 0),
        what: T('أعلى سبب بدرجة ' + f(c.top.score, 0) + ' (' + c.top.freq + ' مرة × أثر ' + c.top.impact + ')، وبيمثل ' + M.pct(c.top.share, 0) + ' من مجموع الدرجات.',
          'The top cause scores ' + f(c.top.score, 0) + ' (' + c.top.freq + ' times x impact ' + c.top.impact + '), which is ' + M.pct(c.top.share, 0) + ' of the total.'),
        cause: T('الدرجة العالية معناها إن السبب متكرر ومؤثر مع بعض، مش إنه صحيح. الدرجة بترتب البحث، مش بتثبته.',
          'A high score means the cause is frequent and serious at once, not that it is true. The score orders the investigation; it does not settle it.'),
        action: T('خد السبب الأول واختبره بدليل واحد: قياس قبل وبعد، أو سجل يبين إنه موجود في كل حالة. لو الدليل مش موجود، انزل للسبب اللي بعده.',
          'Take the top cause and test it with one piece of evidence: a before-and-after measurement, or a record showing it in every case. Without that evidence, move to the next cause.')
      });
    }
    return c;
  }

  function drawMatrix(s) {
    var m = C.matrix(s.criteria, s.solutions);
    M.plot(q('[data-pa-matrix-chart]'), {
      title: T('الدرجة المرجّحة لكل حل', 'Weighted score per solution'),
      type: 'bar', labels: m.rows.map(function (r) { return r.name; }),
      datasets: [{ label: T('الدرجة', 'Score'), data: m.rows.map(function (r) { return r.total; }), color: '#0f9d76', fillColor: '#a7dcc9' }],
      yMin: 0,
      tipTitle: function (i) { return m.rows[i].name; },
      tipLabel: function (i, name, v) { return f(v, 2) + ' / 5'; },
      foot: function () { return '<span>' + T('مجموع الأوزان', 'weight total') + ' <b>' + f(m.wsum, 0) + '</b></span>' + (m.best ? '<span>' + T('الأفضل', 'best') + ' <b>' + m.best.name + '</b></span>' : ''); }
    });
    var host = q('[data-pa-matrixread]');
    if (host && m.best) {
      host.innerHTML = M.reading({
        level: 'ok', badge: T('الحل المختار', 'Chosen solution'),
        head: m.best.name + ' · ' + f(m.best.total, 2) + '/5',
        what: T('أعلى درجة مرجّحة ' + f(m.best.total, 2) + ' من 5، والفارق عن التالي ' + (m.rows[1] ? f(m.best.total - m.rows[1].total, 2) : '—') + '.',
          'Top weighted score ' + f(m.best.total, 2) + ' out of 5, ahead of the next by ' + (m.rows[1] ? f(m.best.total - m.rows[1].total, 2) : '—') + '.'),
        cause: T('لو الفارق أقل من 0.2، الاختيار مش حاسم: الأوزان هي اللي بتحكم. جرّب تغيير وزن واحد وشوف الترتيب بيتقلب ولا لأ.',
          'If the gap is under 0.2 the choice is not decisive: the weights are deciding. Change one weight and see whether the order flips.'),
        action: T('نفّذ الحل الأول، وخد الحل التاني كخطة بديلة لو التنفيذ اتأخر.',
          'Run the top solution, and keep the second as the fallback if execution slips.')
      });
    }
    return m;
  }

  function drawVerify(s) {
    var cmp = C.compare(s.before, s.after);
    var cb = C.capability(s.before, s.lsl, s.usl), ca = C.capability(s.after, s.lsl, s.usl);
    var kp = q('[data-pa-verifykpis]');
    if (kp) kp.innerHTML = M.kpis([
      [T('قبل', 'Before'), cmp.ok ? f(cmp.meanBefore, 2) : '—', T('n = ' + (cmp.nb || 0), 'n = ' + (cmp.nb || 0))],
      [T('بعد', 'After'), cmp.ok ? f(cmp.meanAfter, 2) : '—', T('n = ' + (cmp.na || 0), 'n = ' + (cmp.na || 0))],
      [T('الفرق', 'Difference'), cmp.ok ? f(cmp.diff, 2) : '—', cmp.ok ? '(' + f(cmp.lo, 2) + ' … ' + f(cmp.hi, 2) + ')' : ''],
      ['t', cmp.ok ? f(cmp.t, 2) : '—', cmp.ok ? T('df ' + f(cmp.df, 1), 'df ' + f(cmp.df, 1)) : ''],
      ['p', cmp.ok ? (cmp.p < 0.001 ? '< 0.001' : f(cmp.p, 3)) : '—', cmp.ok && cmp.significant ? T('معنوي', 'significant') : T('مش معنوي', 'not significant'), cmp.ok && cmp.significant ? 'is-ok' : 'is-warn'],
      ['Cpk', ca.ok ? f(ca.cpk, 2) : '—', cb.ok ? T('قبل ' + f(cb.cpk, 2), 'was ' + f(cb.cpk, 2)) : '']
    ]);
    M.plot(q('[data-pa-beforeafter]'), {
      title: T('قبل وبعد', 'Before and after'),
      type: 'line', labels: Array.from({ length: Math.max(cmp.nb || 0, cmp.na || 0) }, function (_, i) { return String(i + 1); }),
      datasets: [
        { label: T('قبل', 'Before'), data: C.parseList(s.before), color: '#8a94a6', points: true, width: 1 },
        { label: T('بعد', 'After'), data: C.parseList(s.after), color: '#0f9d76', points: true, width: 1.4 }
      ],
      xTitle: T('قراءة', 'Reading'), yTitle: T('القيمة', 'Value'),
      tipTitle: function (i) { return T('قراءة ', 'reading ') + (i + 1); },
      tipLabel: function (i, name, v) { return name + ': ' + f(v, 2); },
      foot: function () {
        return '<span>' + T('الفرق', 'difference') + ' <b>' + (cmp.ok ? f(cmp.diff, 2) : '—') + '</b></span>' +
          '<span>' + T('فاصل 95%', '95% interval') + ' <b>' + (cmp.ok ? f(cmp.lo, 2) + ' … ' + f(cmp.hi, 2) : '—') + '</b></span>' +
          '<span>p <b>' + (cmp.ok ? (cmp.p < 0.001 ? '< 0.001' : f(cmp.p, 3)) : '—') + '</b></span>';
      }
    });
    var host = q('[data-pa-verifyread]');
    if (host) {
      host.innerHTML = M.reading({
        level: !cmp.ok ? 'neutral' : (cmp.significant ? 'ok' : 'warn'),
        badge: !cmp.ok ? T('بيانات ناقصة', 'Not enough data') : (cmp.significant ? T('تحسّن معنوي', 'Significant change') : T('مش معنوي', 'Not significant')),
        head: cmp.ok ? T('الفرق ' + f(cmp.diff, 2) + ' · p ' + (cmp.p < 0.001 ? '< 0.001' : f(cmp.p, 3)), 'difference ' + f(cmp.diff, 2) + ' · p ' + (cmp.p < 0.001 ? '< 0.001' : f(cmp.p, 3))) : T('اكتب قراءات قبل وبعد', 'Enter before and after readings'),
        what: cmp.ok ? T('المتوسط قبل ' + f(cmp.meanBefore, 2) + ' وبعد ' + f(cmp.meanAfter, 2) + '، والفرق ' + f(cmp.diff, 2) + ' بفاصل ثقة من ' + f(cmp.lo, 2) + ' إلى ' + f(cmp.hi, 2) + '.',
          'The mean went from ' + f(cmp.meanBefore, 2) + ' to ' + f(cmp.meanAfter, 2) + ', a difference of ' + f(cmp.diff, 2) + ' with an interval from ' + f(cmp.lo, 2) + ' to ' + f(cmp.hi, 2) + '.') : T('—', '—'),
        cause: cmp.ok && cmp.significant ? T('الفاصل كله في اتجاه واحد ومش شامل الصفر، يعني الفرق مش تقلب عينة صغيرة.',
          'The whole interval sits on one side of zero, so the difference is not small-sample noise.')
          : T('الفرق مش مثبت إحصائيًا: إما الفرق صغير، أو العينة صغيرة، أو التقلب الطبيعي بيغطي عليه.',
            'The difference is not statistically settled: it is small, the sample is small, or the normal variation covers it.'),
        action: cmp.ok && cmp.significant ? T('ثبّت التغيير في إجراء أو قائمة تحقق، وراقب المؤشر شهريًا عشان تتأكد إنه ما رجعش.',
          'Lock the change into a procedure or checklist, and watch the metric monthly to confirm it does not drift back.')
          : T('كمّل قراءات أكتر قبل وبعد، أو كبّر أثر التغيير، قبل ما تعلن نجاح الحل.',
            'Collect more before and after readings, or make the change larger, before declaring the fix a success.'),
        note: T('اختبار t لعينتين مستقلتين (Welch) مش بيفترض تساوي التباين، وهو الأنسب هنا لأن العينة قبل وبعد مش من نفس الظرف.',
          'Welch two-sample t-test does not assume equal variance, which is the right choice here because the before and after samples come from different conditions.')
      });
    }
    return cmp;
  }

  var VERIF = [
    ['Weighted matrix: 40/20/20/20, scores 5,4,5,5', '0.4×5 + 0.2×4 + 0.2×5 + 0.2×5 = 4.80', '4.80', T('حساب يدوي', 'hand')],
    ['Welch t, n = 7 + 7 (example data)', 't = −24.2487, df = 12.0, p = 1.46e−11', '−24.2487', 'scipy.stats.ttest_ind'],
    ['Cp with LSL 0, USL 6 (before, sd 0.216)', '(6 − 0) / (6 × 0.216) = 4.629', '4.629', T('حساب يدوي', 'hand')],
    ['Two-sided p from t = 4.233, df = 4.93', '0.00847', '0.00847', 'SciPy / scipy.stats']
  ];
  function drawVerif() {
    var host = q('[data-pa-verif]');
    if (host) host.innerHTML = M.table([T('البند', 'Item'), T('المرجع', 'Reference'), T('الأداة', 'Tool'), T('المصدر', 'Source')], VERIF,
      { caption: T('كل بند محسوب بالمعادلة المنشورة أو مقارن بـSciPy. الأرقام الحقيقية لبياناتك في تبويب الجلسة.',
        'Each row is the published formula worked by hand or a SciPy value. Your own numbers are in the session tab.') });
  }

  function sessionText(s, comp, c, m, cmp) {
    var L = [];
    L.push('Problem-solving path — session');
    L.push('================================================');
    L.push('');
    L.push('Problem      ' + (s.problem || '-'));
    L.push('Where / when ' + (s.where || '-') + ' / ' + (s.when || '-'));
    L.push('Statement    ' + (s.statement || '-'));
    L.push('Metric       ' + (s.metric || '-') + '   target ' + (s.target || '-'));
    L.push('Root cause   ' + (s.root || '-'));
    L.push('Evidence     ' + (s.evidence || '-'));
    L.push('');
    L.push('Path completion ' + M.pct(comp.pct, 0) + '   closed ' + (comp.closed ? 'yes' : 'no'));
    comp.steps.forEach(function (x) { L.push('  ' + (x.en || x.ar).padEnd(12) + x.have + '/' + x.need); });
    L.push('');
    L.push('Causes (frequency x impact)');
    c.rows.forEach(function (r) { L.push('  ' + r.name.slice(0, 40).padEnd(42) + f(r.score, 0).padStart(6) + '  cum ' + M.pct(r.cum, 0)); });
    L.push('');
    L.push('Solutions (weighted score out of 5)');
    m.rows.forEach(function (r) { L.push('  ' + r.name.slice(0, 40).padEnd(42) + f(r.total, 2).padStart(6)); });
    L.push('');
    if (cmp.ok) {
      L.push('Before  mean ' + f(cmp.meanBefore, 3) + '  sd ' + f(cmp.sdB, 3) + '  n ' + cmp.nb);
      L.push('After   mean ' + f(cmp.meanAfter, 3) + '  sd ' + f(cmp.sdA, 3) + '  n ' + cmp.na);
      L.push('Welch t ' + f(cmp.t, 3) + '  df ' + f(cmp.df, 2) + '  p ' + (cmp.p < 0.001 ? '< 0.001' : f(cmp.p, 4)));
      L.push('Difference ' + f(cmp.diff, 3) + '  95% CI ' + f(cmp.lo, 3) + ' .. ' + f(cmp.hi, 3));
    } else {
      L.push('Verification: not enough before/after readings');
    }
    return L.join('\n');
  }

  function render() {
    var card = q('#path');
    if (card) M.localize(card);
    var s = read();
    st.s = s;
    var c = drawCauses(s);
    var m = drawMatrix(s);
    var cmp = drawVerify(s);
    var comp = drawSteps(s, cmp);
    drawVerif();
    var sess = q('[data-pa-session]');
    if (sess) sess.innerHTML = M.session(sessionText(s, comp, c, m, cmp));
    save();
  }

  function save() { try { localStorage.setItem(KEY, JSON.stringify(read())); } catch (e) {} }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return false;
      st.s = JSON.parse(raw) || {};
      return true;
    } catch (e) { return false; }
  }

  function bind() {
    var card = q('#path');
    if (!card || card.getAttribute('data-mt-bound')) return;
    card.setAttribute('data-mt-bound', '1');
    M.langSwitch(q('[data-mt-lang]'));
    if (!load()) st.s = JSON.parse(JSON.stringify(DEMO));
    buildForm(); buildCauseGrid(); buildMatrix();
    /* the before/after readings and the limits live in the verify tab, not in the form */
    ['before', 'after', 'lsl', 'usl'].forEach(function (k) {
      var el = q('[data-pa="' + k + '"]');
      if (el && st.s[k] !== undefined) el.value = pick(st.s[k]);
    });
    M.mountTabs(q('[data-pa-tabs]'), [
      { key: 'steps', label: T('المسار', 'The path') },
      { key: 'causes', label: T('الأسباب', 'Causes') },
      { key: 'solutions', label: T('الحلول', 'Solutions') },
      { key: 'verify', label: T('التحقق من الأثر', 'Verify the change') },
      { key: 'verif', label: T('حساب التحقق', 'The arithmetic') },
      { key: 'session', label: T('الجلسة', 'Session') }
    ]);
    card.addEventListener('input', function () { render(); });
    card.addEventListener('click', function (e) {
      if (e.target.closest('[data-pa-cadd]')) {
        st.s = read(); st.s.causes = (st.s.causes || []).concat([{ name: '', freq: '', impact: '' }]); buildCauseGrid(); render(); return;
      }
      var del = e.target.closest('[data-pa-cdel]');
      if (del) { st.s = read(); st.s.causes.splice(+del.getAttribute('data-pa-cdel'), 1); buildCauseGrid(); render(); }
    });
    M.onLang(function () { M.keepInputs(card, function () { buildForm(); buildCauseGrid(); buildMatrix(); render(); }); render(); });
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();
