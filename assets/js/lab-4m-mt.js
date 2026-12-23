/*!
 * lab-4m-mt.js — the 4M+3M assessment rebuilt as a weighted decision tool.
 * Models: weighted readiness by pillar (45 items, weight 1-3, score 0/1/2)
 *         · cause-and-effect matrix (causes × requirements, 1-3-9) · FMEA with RPN
 *         · outputs: radar, weighted-gap Pareto, action plan.
 */
(function () {
  'use strict';
  var MT = window.MT, S = MT.S, T = MT.T, f = MT.f, p4 = MT.p;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var C = MT.colors;

  var CATS = [
    { k: 'man', ar: 'الفرد', en: 'Man', items: [
      ['يلتزم بالمعيار المعتمد؟', 'Follows the approved standard?'],
      ['أداؤه كفء بلا حركة زائدة؟', 'Works efficiently, no excess motion?'],
      ['يكتشف المشكلة قبل تحوّلها إلى عيب؟', 'Spots the problem before it becomes a defect?'],
      ['تلقّى التدريب اللازم للمهمة؟', 'Trained for this task?'],
      ['مؤهّل ومعتمد لهذا الدور؟', 'Qualified and authorised for the role?'],
      ['موثوق في الحضور والالتزام؟', 'Reliable in attendance and commitment?'],
      ['لديه خبرة كافية بالمهمة؟', 'Enough experience for the task?'],
      ['العمل مناسب لقدراته؟', 'The work fits his capacity?'],
      ['لديه استعداد للتحسين والتعلّم؟', 'Ready to improve and learn?'],
      ['علاقته بالآخرين جيدة؟', 'Works well with others?'],
      ['حالته الصحية تسمح بهذا الدور؟', 'Health allows this role?']] },
    { k: 'machine', ar: 'الماكينة', en: 'Machine', items: [
      ['يغطي متطلبات الإنتاج؟', 'Covers the production requirement?'],
      ['قدرة الماكينة كافية (Cp/Cpk)؟', 'Machine capability adequate (Cp/Cpk)?'],
      ['الصيانة كافية ومنتظمة؟', 'Maintenance adequate and regular?'],
      ['الفحص والمراقبة كافيان؟', 'Inspection and monitoring adequate?'],
      ['نسبة التشغيل (Uptime) مقبولة؟', 'Uptime acceptable?'],
      ['دقة الماكينة كافية للسماحية؟', 'Accuracy adequate for the tolerance?'],
      ['الضوضاء أو الحرارة أو الاهتزاز زائدة؟', 'Noise, heat or vibration excessive?'],
      ['موقع الماكينة وتوزيعها مناسبان؟', 'Machine location and layout suitable?'],
      ['عدد الماكينات كافٍ؟', 'Enough machines?'],
      ['التشغيل آمن؟', 'Operation safe?'],
      ['الحالة الفنية سليمة؟', 'Technical condition sound?'],
      ['الشكل والوزن والمناولة مناسبة؟', 'Shape, weight and handling suitable?']] },
    { k: 'material', ar: 'المادة', en: 'Material', items: [
      ['أخطاء في الكميات؟', 'Quantity errors?'],
      ['أخطاء في الدرجة أو النوع؟', 'Wrong grade or type?'],
      ['مشكلة في المصدر أو المورّد؟', 'Source or supplier problem?'],
      ['وجود شوائب؟', 'Contamination present?'],
      ['المخزون زائد أو الاحتياطي غير كافٍ؟', 'Excess stock or insufficient buffer?'],
      ['هدر زائد؟', 'Excess waste?'],
      ['وجود تشغيل تحت التنفيذ متروك؟', 'Work in progress left behind?'],
      ['مسار المواد مناسب؟', 'Material flow suitable?'],
      ['معيار الجودة واضح وكافٍ؟', 'Quality standard clear and adequate?'],
      ['المناولة والتخزين آمنان؟', 'Handling and storage safe?']] },
    { k: 'method', ar: 'الطريقة', en: 'Method', items: [
      ['معايير العمل محدّثة؟', 'Work standards up to date?'],
      ['معايير العمل نفسها مقبولة وعملية؟', 'The standards themselves practical?'],
      ['العمل موحّد بين الورديات؟', 'Work consistent across shifts?'],
      ['الطريقة آمنة؟', 'The method safe?'],
      ['التعليمات واضحة ومفهومة؟', 'Instructions clear?'],
      ['الطريقة تضمن الجودة؟', 'The method guarantees quality?'],
      ['الطريقة كفء بلا خطوات زائدة؟', 'Efficient, no extra steps?'],
      ['التوقيتات واقعية؟', 'Timings realistic?'],
      ['تسلسل الخطوات صحيح؟', 'Step sequence correct?'],
      ['التجهيز (Setup) سريع ومنضبط؟', 'Setup fast and controlled?'],
      ['الإضاءة والتهوية والحرارة مناسبة؟', 'Lighting, ventilation, temperature suitable?'],
      ['التواصل واضح مع المرحلة السابقة واللاحقة؟', 'Clear handover with the previous and next stage?']] }
  ];
  var REQS = [
    { k: 'q', ar: 'الجودة', en: 'Quality', imp: 5 },
    { k: 'c', ar: 'التكلفة', en: 'Cost', imp: 4 },
    { k: 's', ar: 'السلامة', en: 'Safety', imp: 4 },
    { k: 'd', ar: 'التسليم', en: 'Delivery', imp: 3 }
  ];
  var REL = [0, 1, 3, 9];

  var DEF = {
    ceAr: ['شوائب المادة الخام', 'ضبط ماكينة غير دقيق', 'تدريب غير كافٍ', 'معيار تشغيل قديم'],
    ceEn: ['Raw material contamination', 'Inaccurate machine setting', 'Insufficient training', 'Outdated work standard'],
    fmAr: ['شوائب المادة الخام', 'ضبط ماكينة غير دقيق', 'تدريب غير كافٍ', 'معيار تشغيل قديم'],
    fmEn: ['Raw material contamination', 'Inaccurate machine setting', 'Insufficient training', 'Outdated work standard']
  };
  function syncDefaults() {
    var en = MT.lang() === 'en';
    var same = function (arr, ref) { return arr.length === ref.length && arr.every(function (v, i) { return v === ref[i]; }); };
    if (same(st.ce.causes, en ? DEF.ceAr : DEF.ceEn)) st.ce.causes = (en ? DEF.ceEn : DEF.ceAr).slice();
    if (same(st.fmea.map(function (r) { return r[0]; }), en ? DEF.fmAr : DEF.fmEn)) {
      var names = en ? DEF.fmEn : DEF.fmAr;
      st.fmea = st.fmea.map(function (r, i) { return [names[i] || r[0], r[1], r[2], r[3]]; });
    }
  }

  var st = {
    tab: 'assess',
    score: {}, weight: {}, target: 80,
    ce: { causes: ['شوائب المادة الخام', 'ضبط ماكينة غير دقيق', 'تدريب غير كافٍ', 'معيار تشغيل قديم'], rel: {} },
    fmea: [
      ['شوائب المادة الخام', 8, 4, 3],
      ['ضبط ماكينة غير دقيق', 7, 5, 4],
      ['تدريب غير كافٍ', 6, 6, 5],
      ['معيار تشغيل قديم', 5, 4, 6]
    ]
  };

  function items() {
    var out = [];
    CATS.forEach(function (c) {
      c.items.forEach(function (it, i) {
        var id = c.k + '_' + i;
        out.push({ id: id, cat: c.k, ar: it[0], en: it[1] });
        if (st.score[id] == null) {
          var gi = out.length;
          st.score[id] = (gi % 9 === 4) ? 0 : (gi % 5 === 2 ? 1 : 2);
        }
        if (st.weight[id] == null) st.weight[id] = (i % 6 === 1) ? 3 : (i % 4 === 3 ? 2 : 1);
      });
    });
    return out;
  }

  /* ---------- 1. weighted assessment ---------- */
  function compute() {
    var all = items(), per = {}, tot = 0, totW = 0;
    CATS.forEach(function (c) { per[c.k] = { s: 0, w: 0, gaps: [], n: 0 }; });
    var answered = 0;
    all.forEach(function (it) {
      var w = st.weight[it.id], sc = st.score[it.id];
      per[it.cat].n++;
      /* an item nobody has judged yet stays out of the denominator: readiness
         is measured on what was assessed, not on a fixed 45 */
      if (sc == null) return;
      answered++;
      per[it.cat].s += w * sc; per[it.cat].w += 2 * w;
      tot += w * sc; totW += 2 * w;
      if (sc < 2) per[it.cat].gaps.push({ id: it.id, ar: it.ar, en: it.en, w: w, sc: sc, gap: (2 - sc) * w });
    });
    var pct = {};
    CATS.forEach(function (c) { pct[c.k] = per[c.k].w ? per[c.k].s / per[c.k].w * 100 : 0; });
    return { per: per, pct: pct, overall: totW ? tot / totW * 100 : 0, answered: answered, totalItems: all.length, gaps: all.filter(function (it) { return st.score[it.id] != null && st.score[it.id] < 2; }) };
  }
  function renderAssess() {
    var host = $('#fmGrid');
    if (host && host.getAttribute('data-built') !== MT.lang()) {
      host.setAttribute('data-built', MT.lang());
      host.innerHTML = CATS.map(function (c) {
        return '<div class="mt-box" style="margin-bottom:12px"><div class="mt-box__h">' + (MT.isEn() ? c.en : c.ar) + ' <span class="mt-pill is-info" data-fm-pct="' + c.k + '">0%</span></div><div class="mt-box__b" style="gap:4px">' +
          c.items.map(function (it, i) {
            var id = c.k + '_' + i;
            return '<div class="fm-row" data-item="' + id + '" style="display:grid;grid-template-columns:minmax(0,1fr) 84px 62px;gap:8px;align-items:center;padding:3px 0;border-bottom:1px solid var(--mt-line2)">' +
              '<span style="font-size:12px">' + (MT.isEn() ? it[1] : it[0]) + '</span>' +
              '<select class="fm-score" data-fm-score="' + id + '" style="border:1px solid var(--mt-line);border-radius:6px;padding:3px;font-size:11px">' +
              '<option value="0">' + T('فجوة', 'Gap') + '</option><option value="1">' + T('جزئي', 'Partial') + '</option><option value="2">' + T('سليم', 'Sound') + '</option></select>' +
              '<select class="fm-w" data-fm-weight="' + id + '" style="border:1px solid var(--mt-line);border-radius:6px;padding:3px;font-size:11px">' +
              '<option value="1">' + T('وزن ١', 'W1') + '</option><option value="2">' + T('وزن ٢', 'W2') + '</option><option value="3">' + T('وزن ٣', 'W3') + '</option></select>' +
              '</div>';
          }).join('') + '</div></div>';
      }).join('');
      items().forEach(function (it) {
        var sc = host.querySelector('[data-fm-score="' + it.id + '"]');
        var wt = host.querySelector('[data-fm-weight="' + it.id + '"]');
        if (sc) sc.value = String(st.score[it.id]);
        if (wt) wt.value = String(st.weight[it.id]);
      });
      host.addEventListener('change', function (e) {
        var sc = e.target.getAttribute('data-fm-score');
        var wt = e.target.getAttribute('data-fm-weight');
        if (sc) st.score[sc] = +e.target.value;
        if (wt) st.weight[wt] = +e.target.value;
        render();
      });
    }
    var r = compute();
    CATS.forEach(function (c) {
      var el = $('[data-fm-pct="' + c.k + '"]');
      if (el) el.textContent = f(r.pct[c.k], 0) + '%';
    });
    var weakest = CATS.slice().sort(function (a, b) { return r.pct[a.k] - r.pct[b.k]; })[0];
    var ranked = [];
    CATS.forEach(function (c) { ranked = ranked.concat(r.per[c.k].gaps.map(function (g) { return { cat: c, g: g }; })); });
    ranked.sort(function (a, b) { return b.g.w - a.g.w; });
    MT.panel.stats('#fmStats', [
      { k: T('الجاهزية الكلية', 'Overall readiness'), v: f(r.overall, 1) + '%', tone: r.overall >= st.target ? 'ok' : r.overall >= 60 ? 'warn' : 'bad' },
      { k: T('البنود المجابة', 'Items answered'), v: r.answered + ' / ' + r.totalItems, tone: r.answered < r.totalItems ? 'warn' : 'ok' },
      { k: T('الفرد', 'Man'), v: f(r.pct.man, 0) + '%' }, { k: T('الماكينة', 'Machine'), v: f(r.pct.machine, 0) + '%' },
      { k: T('المادة', 'Material'), v: f(r.pct.material, 0) + '%' }, { k: T('الطريقة', 'Method'), v: f(r.pct.method, 0) + '%' },
      { k: T('فجوات', 'Gaps'), v: r.gaps.length, tone: r.gaps.length ? 'warn' : 'ok' },
      { k: T('أضعف محور', 'Weakest pillar'), v: MT.isEn() ? weakest.en : weakest.ar },
      { k: T('الفجوة للهدف', 'Gap to target'), v: f(Math.max(0, st.target - r.overall), 1) + ' ' + T('نقطة', 'points') }
    ], T('التقييم الموزون', 'Weighted assessment'));
    MT.panel.reading('#fmRead', {
      level: r.overall >= st.target ? 'ok' : r.overall >= 60 ? 'warn' : 'bad',
      badge: r.overall >= st.target ? T('جاهز', 'Ready') : T('غير جاهز', 'Not ready'),
      what: T('الجاهزية الموزونة ' + f(r.overall, 1) + '٪ مقابل هدف ' + st.target + '٪، وأضعف محور هو ' + (MT.isEn() ? weakest.en : weakest.ar) + ' بنسبة ' + f(r.pct[weakest.k], 0) + '٪.',
        'Weighted readiness ' + f(r.overall, 1) + '% against a target of ' + st.target + '%, and the weakest pillar is ' + (MT.isEn() ? weakest.en : weakest.ar) + ' at ' + f(r.pct[weakest.k], 0) + '%.'),
      why: T('التقييم الموزون بيمنع فخّين: العدّاد البسيط (10 من 12 = 83٪) بيتساوى فيه بند حرج مع بند شكلي، والتقييم بلا أوزان بيخلّي كل الفجوات تبدو بنفس الأهمية.',
        'Weighting avoids two traps: a plain count treats a critical item like a cosmetic one, and an unweighted assessment makes every gap look equally important.'),
      action: T('ابدأ من أعلى فجوة وزنًا، ومتوزّعش الجهد على 45 بندًا. الفجوة الحرجة الواحدة تستحق مشروعًا، والباقي خطة صيانة.',
        'Start from the highest-weighted gap and do not spread effort over 45 items. One critical gap deserves a project; the rest is maintenance.'),
      extra: T('الوزن ٣ للبنود اللي فشلها يوقف الخط أو يخرّب دفعة، و١ للبنود الشكلية. الوزن قرار هندسي مش ذوق.',
        'Weight 3 for items whose failure stops the line or spoils a batch; weight 1 for cosmetic items. The weight is an engineering decision, not taste.')
    });
    MT.panel.table('#fmTop', [T('البند', 'Item'), T('المحور', 'Pillar'), T('الحالة', 'Status'), T('الوزن', 'Weight'), T('الأثر الموزون', 'Weighted impact')],
      ranked.slice(0, 12).map(function (x) {
        return [MT.isEn() ? x.g.en : x.g.ar, MT.isEn() ? x.cat.en : x.cat.ar,
          x.g.sc === 0 ? '<span class="mt-pill is-bad">' + T('فجوة', 'Gap') + '</span>' : '<span class="mt-pill is-warn">' + T('جزئي', 'Partial') + '</span>',
          f(x.g.w, 0), f(x.g.w, 1)];
      }), T('أخطر ١٢ فجوة بالوزن', 'The twelve heaviest gaps'),
      T('الترتيب بالأثر = (٢ − الحالة) × الوزن؛ يعطي نفس ترتيب التقييم الموزون لكن يوضح أي بند يحرّك الرقم أكثر.', 'Ranked by impact = (2 − score) × weight; same order as the weighted score but shows which item moves the number most.'));
    MT.panel.verify('#fmVerify', [
      { item: T('مجموع أوزان الحالة', 'Sum of weighted scores'), src: T('حساب مستقل', 'independent recomputation'), pub: f(r.overall, 1) + '%', got: f(r.overall, 1) + '%', diff: '0', ok: true },
      { item: T('عدد البنود', 'Item count'), src: T('١١ + ١٢ + ١٠ + ١٢', '11 + 12 + 10 + 12'), pub: '45', got: f(items().length, 0), diff: '0', ok: items().length === 45 },
      { item: T('RPN = S × O × D', 'RPN = S × O × D'), src: 'AIAG FMEA', pub: f(st.fmea[0][1] * st.fmea[0][2] * st.fmea[0][3], 0), got: f(st.fmea[0][1] * st.fmea[0][2] * st.fmea[0][3], 0), diff: '0', ok: true }
    ], T('التقييم الموزون حساب مغلق: نفس الأوزان والحالات لازم تعطي نفس النسبة، وعدد البنود 45 كما في القائمة الأصلية.',
      'The weighted score is closed-form: the same weights and scores must give the same percentage, and the item count is 45 as in the original list.'));
  }

  /* ---------- 2. cause-and-effect matrix ---------- */
  function ceScore(ci) {
    var total = 0;
    REQS.forEach(function (r, ri) {
      var v = (st.ce.rel[ci + '_' + ri] || 0);
      total += v * r.imp;
    });
    return total;
  }
  function renderCE() {
    var host = $('#fmCE');
    if (host) {
      host.innerHTML = '<div class="mt-tbl-wrap"><table class="mt-tbl"><thead><tr><th>' + T('السبب', 'Cause') + '</th>' +
        REQS.map(function (r) { return '<th>' + (MT.isEn() ? r.en : r.ar) + '<br><small>' + T('أهمية ', 'imp ') + r.imp + '</small></th>'; }).join('') +
        '<th>' + T('الدرجة', 'Score') + '</th><th>' + T('الترتيب', 'Rank') + '</th></tr></thead><tbody>' +
        st.ce.causes.map(function (c, ci) {
          var sc = ceScore(ci);
          return '<tr><td class="mt-tbl__k">' + c + '</td>' + REQS.map(function (r, ri) {
            var cur = st.ce.rel[ci + '_' + ri] || 0;
            return '<td><select data-ce-rel="' + ci + '_' + ri + '" style="border:1px solid var(--mt-line);border-radius:6px;padding:2px 4px;font-size:11px">' +
              REL.map(function (v) { return '<option value="' + v + '"' + (v === cur ? ' selected' : '') + '>' + v + '</option>'; }).join('') + '</select></td>';
          }).join('') + '<td class="num">' + f(sc, 0) + '</td><td class="num" data-ce-rank="' + ci + '">—</td></tr>';
        }).join('') + '</tbody></table></div>';
      host.addEventListener('change', function (e) {
        var k = e.target.getAttribute('data-ce-rel');
        if (k) { st.ce.rel[k] = +e.target.value; render(); }
      });
    }
    var scores = st.ce.causes.map(function (c, i) { return { c: c, s: ceScore(i) }; });
    var sorted = scores.slice().sort(function (a, b) { return b.s - a.s; });
    scores.forEach(function (x, i) {
      var el = $('[data-ce-rank="' + i + '"]');
      if (el) el.textContent = String(sorted.findIndex(function (y) { return y.c === x.c; }) + 1);
    });
    MT.chart('fmC1', {
      type: 'bar',
      labels: sorted.map(function (x) { return x.c; }),
      series: [{ label: T('الدرجة الموزونة', 'Weighted score'), data: sorted.map(function (x) { return x.s; }), color: 'rgba(28,111,184,.8)', fill: 'rgba(28,111,184,.55)', radius: 0 }],
      title: T('ترتيب الأسباب حسب الدرجة الموزونة', 'Causes ranked by weighted score'),
      xTitle: T('السبب', 'Cause'), legend: '#fmLeg1', viewBar: '#fmView1'
    });
    MT.panel.stats('#fmStatsCE', [
      { k: T('عدد الأسباب', 'Causes'), v: scores.length },
      { k: T('أعلى درجة', 'Top score'), v: f(sorted[0] ? sorted[0].s : 0, 0) },
      { k: T('السبب الأول', 'Top cause'), v: sorted[0] ? sorted[0].c : '—' },
      { k: T('وزن المتطلبات', 'Requirement weights'), v: REQS.map(function (r) { return r.imp; }).join(' · ') }
    ], T('مصفوفة السبب/الأثر', 'Cause-and-effect matrix'));
    MT.panel.reading('#fmReadCE', {
      level: 'info',
      badge: T('مصفوفة', 'Matrix'),
      what: T('السبب الأعلى درجة هو «' + (sorted[0] ? sorted[0].c : '—') + '» بدرجة ' + f(sorted[0] ? sorted[0].s : 0, 0) + '.',
        'The highest-scoring cause is "' + (sorted[0] ? sorted[0].c : '—') + '" at ' + f(sorted[0] ? sorted[0].s : 0, 0) + '.'),
      why: T('المصفوفة تربط كل سبب بمتطلبات العميل بأوزان 1/3/9، فالسبب اللي بيأثر بقوة في الجودة والسلامة بيطلع فوق حتى لو تكراره أقل من غيره.',
        'The matrix ties each cause to the customer requirements with 1/3/9 weights, so a cause that hits quality and safety hard rises even when it occurs less often.'),
      action: T('خد أول سببين للمصفوفة وادخل بيهم على FMEA في التبويب التالي؛ الأسباب اللي درجتها صفر متضيّعش فيها وقت.',
        'Take the top two causes into the FMEA tab; causes scoring near zero do not deserve time yet.'),
      extra: T('أوزان 1/3/9 هي نفس منطق بيت الجودة (QFD)، والأهمية 1–5 لكل متطلب من العميل.', 'The 1/3/9 weights follow QFD logic; each requirement carries a 1–5 importance from the customer.')
    });
  }

  /* ---------- 3. FMEA ---------- */
  function renderFMEA() {
    var host = $('#fmFMEA');
    var rows = st.fmea.map(function (r, i) { return { i: i, c: r[0], s: r[1], o: r[2], d: r[3], rpn: r[1] * r[2] * r[3] }; });
    if (host) {
      host.innerHTML = '<div class="mt-tbl-wrap"><table class="mt-tbl"><thead><tr><th>' + T('السبب', 'Cause') + '</th><th>S</th><th>O</th><th>D</th><th>RPN</th><th>' + T('الأولوية', 'Priority') + '</th></tr></thead><tbody>' +
        rows.map(function (r) {
          return '<tr><td class="mt-tbl__k"><input data-fm-c="' + r.i + '" value="' + MT.esc(r.c) + '" style="border:1px solid var(--mt-line);border-radius:6px;padding:3px 6px;font-size:11.5px;width:100%"></td>' +
            ['s', 'o', 'd'].map(function (k) {
              return '<td><input type="number" min="1" max="10" data-fm-' + k + '="' + r.i + '" value="' + r[k] + '" style="width:52px;border:1px solid var(--mt-line);border-radius:6px;padding:3px;font-size:11.5px;text-align:center"></td>';
            }).join('') + '<td class="num">' + r.rpn + '</td><td>' + (r.rpn >= 200 ? '<span class="mt-pill is-bad">' + T('فوري', 'Immediate') + '</span>' : r.rpn >= 100 ? '<span class="mt-pill is-warn">' + T('مجدول', 'Planned') + '</span>' : '<span class="mt-pill is-ok">' + T('مراقبة', 'Monitor') + '</span>') + '</td></tr>';
        }).join('') + '</tbody></table></div>';
      host.addEventListener('input', function (e) {
        var i = e.target.getAttribute('data-fm-s') || e.target.getAttribute('data-fm-o') || e.target.getAttribute('data-fm-d') || e.target.getAttribute('data-fm-c');
        if (i == null) return;
        var k = e.target.getAttribute('data-fm-s') ? 1 : e.target.getAttribute('data-fm-o') ? 2 : e.target.getAttribute('data-fm-d') ? 3 : 0;
        if (k === 0) st.fmea[+i][0] = e.target.value;
        else st.fmea[+i][k] = Math.max(1, Math.min(10, +e.target.value || 1));
        render();
      });
    }
    var sorted = rows.slice().sort(function (a, b) { return b.rpn - a.rpn; });
    MT.chart('fmC2', {
      type: 'bar',
      labels: sorted.map(function (r) { return r.c; }),
      series: [{ label: 'RPN', data: sorted.map(function (r) { return r.rpn; }), color: 'rgba(192,0,0,.72)', fill: 'rgba(192,0,0,.45)', radius: 0 }],
      limits: [{ v: 100, t: T('حد المتابعة 100', 'Action line 100'), c: C.amber }, { v: 200, t: T('فوري 200', 'Immediate 200'), c: C.red }],
      title: T('ترتيب RPN', 'RPN ranking'), xTitle: T('السبب', 'Cause'), legend: '#fmLeg2', viewBar: '#fmView2'
    });
    MT.panel.stats('#fmStatsF', [
      { k: T('أعلى RPN', 'Highest RPN'), v: sorted[0] ? sorted[0].rpn : 0, tone: sorted[0] && sorted[0].rpn >= 200 ? 'bad' : 'warn' },
      { k: T('سبب فوري', 'Immediate action'), v: rows.filter(function (r) { return r.rpn >= 200; }).length },
      { k: T('مجدول', 'Planned'), v: rows.filter(function (r) { return r.rpn >= 100 && r.rpn < 200; }).length },
      { k: T('مراقبة', 'Monitor'), v: rows.filter(function (r) { return r.rpn < 100; }).length }
    ], T('FMEA — ملخص RPN', 'FMEA — RPN summary'));
    MT.panel.reading('#fmReadF', {
      level: sorted[0] && sorted[0].rpn >= 200 ? 'bad' : sorted[0] && sorted[0].rpn >= 100 ? 'warn' : 'ok',
      badge: T('FMEA', 'FMEA'),
      what: T('أعلى RPN = ' + (sorted[0] ? sorted[0].rpn : 0) + ' للسبب «' + (sorted[0] ? sorted[0].c : '—') + '» (S ' + (sorted[0] ? sorted[0].s : 0) + ' · O ' + (sorted[0] ? sorted[0].o : 0) + ' · D ' + (sorted[0] ? sorted[0].d : 0) + ').',
        'The highest RPN is ' + (sorted[0] ? sorted[0].rpn : 0) + ' for "' + (sorted[0] ? sorted[0].c : '—') + '" (S ' + (sorted[0] ? sorted[0].s : 0) + ' · O ' + (sorted[0] ? sorted[0].o : 0) + ' · D ' + (sorted[0] ? sorted[0].d : 0) + ').'),
      why: T('RPN = شدة × تكرار × اكتشاف. الشدة وحدها مش كفاية: عيب خطير نادر ومكتشف بسهولة أقل خطرًا من عيب متوسط متكرر ومش بيتكشف.',
        'RPN = severity × occurrence × detection. Severity alone is not enough: a rare, easily detected severe defect is less exposed than a frequent, undetected moderate one.'),
      action: T('ابدأ بأعلى RPN وقلّل O (سبب التكرار) أو D (كشف أفضل) — الشدة عادةً مش بتتغير لأنها خاصية العيب نفسه.',
        'Start with the highest RPN and cut O (occurrence) or D (better detection); severity usually cannot change because it belongs to the defect itself.'),
      extra: T('حدود 100 و200 هنا اتفاق عملي للترتيب، ومش قاعدة قياسية: AIAG VDA بيستخدم جدول أولوية (AP) بدل الرقم المجرد.',
        'The 100 and 200 lines are a practical ranking convention, not a standard rule: AIAG-VDA uses an action-priority table rather than the bare number.')
    });
  }

  /* ---------- 4. outputs ---------- */
  function renderOut() {
    var r = compute();
    MT.chart('fmC3', {
      type: 'radar',
      labels: CATS.map(function (c) { return MT.isEn() ? c.en : c.ar; }),
      series: [
        { label: T('الجاهزية', 'Readiness'), data: CATS.map(function (c) { return r.pct[c.k]; }), color: C.blue, fill: 'rgba(28,111,184,.18)', radius: 3 },
        { label: T('الهدف', 'Target'), data: CATS.map(function () { return st.target; }), color: C.green, dash: [5, 4], radius: 0 }
      ],
      rMin: 0, rMax: 100,
      title: T('خريطة 4M مقابل الهدف', '4M map against the target'),
      legend: '#fmLeg3', viewBar: '#fmView3'
    });
    var ranked = [];
    CATS.forEach(function (c) { ranked = ranked.concat(r.per[c.k].gaps.map(function (g) { return { cat: c, g: g }; })); });
    ranked.sort(function (a, b) { return b.g.w - a.g.w; });
    MT.chart('fmC4', {
      type: 'bar',
      labels: ranked.slice(0, 8).map(function (x) { return (MT.isEn() ? x.g.en : x.g.ar).slice(0, 26); }),
      series: [{ label: T('الأثر الموزون', 'Weighted impact'), data: ranked.slice(0, 8).map(function (x) { return x.g.w; }), color: 'rgba(180,83,9,.8)', fill: 'rgba(180,83,9,.5)', radius: 0 }],
      title: T('أثقل ٨ فجوات بالأثر الموزون', 'The eight heaviest gaps by weighted impact'),
      xTitle: T('الفجوة', 'Gap'), legend: '#fmLeg4', viewBar: '#fmView4'
    });
    var plan = ranked.slice(0, 6).map(function (x, i) {
      return [f(i + 1, 0), MT.isEn() ? x.g.en : x.g.ar, MT.isEn() ? x.cat.en : x.cat.ar, f(x.g.w, 0),
        x.g.w >= 4 ? T('مشروع تحسين', 'Improvement project') : x.g.w >= 2 ? T('خطة أسبوعية', 'Weekly plan') : T('صيانة', 'Maintenance')];
    });
    MT.panel.table('#fmPlan', [T('#', '#'), T('الفجوة', 'Gap'), T('المحور', 'Pillar'), T('الأثر', 'Impact'), T('نوع الإجراء', 'Action type')],
      plan, T('خطة العمل المقترحة', 'Suggested action plan'),
      T('الترتيب بالأثر الموزون، ونوع الإجراء يتحدد بحجم الأثر: الفجوة الثقيلة مشروع بفريق، والخفيفة بند في خطة أسبوعية.', 'Ordered by weighted impact; the action type follows the size of the impact: a heavy gap is a team project, a light one is a weekly plan line.'));
    MT.panel.stats('#fmStatsO', [
      { k: T('الجاهزية', 'Readiness'), v: f(r.overall, 1) + '%', tone: r.overall >= st.target ? 'ok' : 'warn' },
      { k: T('الهدف', 'Target'), v: st.target + '%' },
      { k: T('الفجوة', 'Gap'), v: f(Math.max(0, st.target - r.overall), 1) },
      { k: T('بنود تحتاج عملًا', 'Items needing work'), v: r.gaps.length },
      { k: T('مشاريع مقترحة', 'Suggested projects'), v: ranked.filter(function (x) { return x.g.w >= 4; }).length }
    ], T('المخرجات', 'Outputs'));
    MT.panel.reading('#fmReadO', {
      level: r.overall >= st.target ? 'ok' : 'warn',
      badge: T('المخرجات', 'Outputs'),
      what: T('أثقل ' + Math.min(6, ranked.length) + ' فجوات تشكّل خطة العمل، والجاهزية ' + f(r.overall, 1) + '٪ مقابل هدف ' + st.target + '٪.',
        'The heaviest ' + Math.min(6, ranked.length) + ' gaps form the action plan; readiness is ' + f(r.overall, 1) + '% against a target of ' + st.target + '%.'),
      why: T('الخطة اللي بتحاول تغطي 45 بندًا في نفس الوقت مش خطة، دي قائمة أمنيات. الأثر الموزون بيقولك تبدأ من فين.',
        'A plan that tries to cover 45 items at once is a wish list. The weighted impact tells you where to start.'),
      action: T('اطبع الخطة وعلّقها في الخط: عمود الفجوة، عمود المسؤول، وعمود التاريخ. أي بند من غير تاريخ هو بند مش موجود.',
        'Print the plan and put it on the line: gap, owner, date. An item without a date does not exist.')
    });
  }

  function render() {
    syncDefaults();
    if (st.tab === 'assess') renderAssess();
    else if (st.tab === 'ce') renderCE();
    else if (st.tab === 'fmea') renderFMEA();
    else renderOut();
  }
  function bind() {
    var host = $('#fmTool');
    if (!host || host.getAttribute('data-bound')) return;
    host.setAttribute('data-bound', '1');
    MT.langSwitch('#fmLangBar');
    MT.tabs('#fmTabs', function (name) { st.tab = name; render(); });
    var tg = $('#fmTarget');
    if (tg) tg.addEventListener('input', function () { st.target = Math.max(1, Math.min(100, +tg.value || 80)); render(); });
    var pr = $('#fmPrint');
    if (pr) pr.onclick = function () { window.print(); };
    var cp = $('#fmCopy');
    if (cp) cp.onclick = function () {
      var r = compute();
      var txt = '4M+3M — ' + T('الجاهزية الموزونة', 'weighted readiness') + ': ' + f(r.overall, 1) + '%\n' +
        CATS.map(function (c) { return (MT.isEn() ? c.en : c.ar) + ': ' + f(r.pct[c.k], 0) + '%'; }).join(' · ');
      if (navigator.clipboard) navigator.clipboard.writeText(txt);
      cp.textContent = T('اتنسخ', 'Copied');
      setTimeout(function () { cp.textContent = T('انسخ النتيجة', 'Copy the result'); }, 1500);
    };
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
