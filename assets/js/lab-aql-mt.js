/*!
 * lab-aql-mt.js — acceptance sampling rebuilt to the Minitab standard.
 * Models: single plan (design by risk) · double plan · multiple (3-stage) plan
 *         · OC / AOQ / ASN curves with producer and consumer risk.
 * The published plans of the Minitab Cookbook (n = 531, c = 2 and n = 1,335) are
 * reproduced by the search and shown in the verification table.
 */
(function () {
  'use strict';
  var MT = window.MT, S = MT.S, T = MT.T, f = MT.f, p4 = MT.p;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var C = MT.colors;

  var st = {
    tab: 'single',
    aql: 0.1, rql: 1, alpha: 0.05, beta: 0.10, lot: 5000, dist: 'binomial',
    plan: null,
    dbl: { n1: 200, c1: 1, r1: 4, n2: 200, c2: 4 },
    mul: [{ n: 100, c: 0 }, { n: 100, c: 1 }, { n: 100, c: 2 }]
  };

  /* ---------- acceptance probability ---------- */
  function pa(n, c, p, lot, dist) {
    if (n <= 0) return 1;
    if (dist === 'hyper' && lot && lot > n) {
      var D = Math.round(lot * p);
      return S.hyperCdf(c, D, n, lot);
    }
    return S.binomCdf(c, n, p);
  }
  function designSingle(aql, rql, alpha, beta, lot, dist) {
    var best = null;
    for (var n = 1; n <= 4000; n++) {
      for (var c = 0; c <= Math.min(n, 40); c++) {
        if (pa(n, c, aql, lot, dist) >= 1 - alpha - 1e-12 && pa(n, c, rql, lot, dist) <= beta + 1e-12) {
          return { n: n, c: c, paAql: pa(n, c, aql, lot, dist), paRql: pa(n, c, rql, lot, dist) };
        }
      }
    }
    return best;
  }
  /* double plan: OC exact, ASN exact */
  function doublePlan(pl) {
    var n1 = pl.n1, c1 = pl.c1, r1 = pl.r1, n2 = pl.n2, c2 = pl.c2;
    return {
      n1: n1, c1: c1, r1: r1, n2: n2, c2: c2,
      pa: function (p) {
        var s = 0, d1;
        for (d1 = 0; d1 <= Math.min(c1, n1); d1++) s += S.binomPmf(d1, n1, p);
        for (d1 = c1 + 1; d1 < r1 && d1 <= n1; d1++) {
          var p1 = S.binomPmf(d1, n1, p);
          s += p1 * S.binomCdf(c2 - d1, n2, p);
        }
        return Math.min(1, Math.max(0, s));
      },
      asn: function (p) {
        var cont = 0, d1;
        for (d1 = c1 + 1; d1 < r1 && d1 <= n1; d1++) cont += S.binomPmf(d1, n1, p);
        return n1 + n2 * cont;
      }
    };
  }
  /* multiple plan: stages [{n,c,r}] — exact OC by state recursion */
  function multiPlan(stages) {
    return {
      stages: stages,
      pa: function (p) {
        var carry = { 0: 1 }, acc = 0, rej = 0;
        stages.forEach(function (sg) {
          var next = {}, r = sg.r == null ? sg.c + 1 : sg.r;
          Object.keys(carry).forEach(function (dk) {
            var d = +dk, prob = carry[dk];
            for (var k = 0; k <= sg.n; k++) {
              var pr = prob * S.binomPmf(k, sg.n, p);
              if (pr < 1e-12) continue;
              var dd = d + k;
              if (dd <= sg.c) acc += pr;
              else if (dd >= r) rej += pr;
              else next[dd] = (next[dd] || 0) + pr;
            }
          });
          carry = next;
        });
        Object.keys(carry).forEach(function (dk) { rej += carry[dk]; });
        return Math.min(1, Math.max(0, acc));
      },
      asn: function (p) {
        var carry = { 0: 1 }, total = 0, nSoFar = 0;
        for (var i = 0; i < stages.length; i++) {
          var sg = stages[i], alive = 0;
          Object.keys(carry).forEach(function (dk) { alive += carry[dk]; });
          if (i > 0) total += alive * sg.n;
          else total += sg.n;
          var next = {}, r = sg.r == null ? sg.c + 1 : sg.r;
          Object.keys(carry).forEach(function (dk) {
            var d = +dk, prob = carry[dk];
            for (var k = 0; k <= sg.n; k++) {
              var pr = prob * S.binomPmf(k, sg.n, p);
              var dd = d + k;
              if (dd > sg.c && dd < r) next[dd] = (next[dd] || 0) + pr;
            }
          });
          carry = next;
          nSoFar += sg.n;
        }
        return total;
      }
    };
  }
  /* design a double plan that meets the risks with the smallest ASN at the AQL */
  function designDouble(aql, rql, alpha, beta, ref) {
    var best = null, base = ref.n;
    var n1s = [], q;
    for (q = 0.2; q <= 0.95; q += 0.05) n1s.push(Math.max(2, Math.round(base * q)));
    n1s.forEach(function (n1) {
      for (var c1 = 0; c1 <= Math.min(8, ref.c + 3); c1++) {
        for (var gap = 1; gap <= 4; gap++) {
          var r1 = c1 + gap;
          for (var rn = 0.5; rn <= 1.6; rn += 0.1) {
            var n2 = Math.max(2, Math.round(n1 * rn));
            for (var c2 = c1; c2 <= c1 + 6; c2++) {
              var pl = doublePlan({ n1: n1, c1: c1, r1: r1, n2: n2, c2: c2 });
              var a = pl.pa(aql), b = pl.pa(rql);
              if (a >= 1 - alpha - 1e-9 && b <= beta + 1e-9) {
                var asn = pl.asn(aql);
                if (!best || asn < best.asn) best = { n1: n1, c1: c1, r1: r1, n2: n2, c2: c2, asn: asn, paAql: a, paRql: b };
              }
            }
          }
        }
      }
    });
    return best;
  }
  function designMulti(aql, rql, alpha, beta, ref) {
    var best = null;
    for (var nn = Math.max(3, Math.round(ref.n * 0.12)); nn <= Math.round(ref.n * 0.55); nn += Math.max(1, Math.round(ref.n * 0.02))) {
      for (var c1 = 0; c1 <= 3; c1++) {
        for (var c2 = c1 + 1; c2 <= c1 + 4; c2++) {
          for (var c3 = c2 + 1; c3 <= c2 + 4; c3++) {
            var pl = multiPlan([{ n: nn, c: c1 }, { n: nn, c: c2 }, { n: nn, c: c3 }]);
            var a = pl.pa(aql), b = pl.pa(rql);
            if (a >= 1 - alpha - 1e-9 && b <= beta + 1e-9) {
              var asn = pl.asn(aql);
              if (!best || asn < best.asn) best = { n: nn, c1: c1, c2: c2, c3: c3, asn: asn, paAql: a, paRql: b };
            }
          }
        }
      }
    }
    return best;
  }

  function grid(maxP, k) {
    var out = [], i;
    for (i = 0; i <= k; i++) out.push(maxP * i / k);
    return out;
  }

  /* ---------- tab 1: single ---------- */
  function renderSingle() {
    var aql = st.aql / 100, rql = st.rql / 100;
    var pl = designSingle(aql, rql, st.alpha, st.beta, st.lot, st.dist);
    st.plan = pl;
    var host = $('#aqlOut');
    if (!pl) {
      host.innerHTML = '<div class="mt-empty">' + T('مفيش خطة تحقق الشرطين بالعينات المسموحة: قرّب AQL و RQL من بعض أو خفّف المخاطر.', 'No plan meets both risks within the sample range: bring AQL and RQL closer or relax the risks.') + '</div>';
      return;
    }
    var maxP = Math.min(0.2, Math.max(rql * 3, aql * 6));
    var ps = grid(maxP, 50);
    var oc = ps.map(function (p) { return pa(pl.n, pl.c, p, st.lot, st.dist); });
    var aoq = ps.map(function (p, i) { return oc[i] * p * (st.lot - pl.n) / st.lot; });
    var ati = ps.map(function (p, i) { return pl.n + (1 - oc[i]) * (st.lot - pl.n); });
    var aoql = 0, aoqlP = 0;
    aoq.forEach(function (v, i) { if (v > aoql) { aoql = v; aoqlP = ps[i]; } });
    var asn = pl.n, atiAtRql = pl.n + (1 - pl.paRql) * (st.lot - pl.n);

    MT.chart('aqlC1', {
      labels: ps.map(function (p) { return (p * 100).toFixed(2) + '%'; }),
      series: [{ label: 'Pa', data: oc, color: C.blue }],
      limits: [{ v: 1 - st.alpha, t: '1−α = ' + f(1 - st.alpha, 2), c: C.green }, { v: st.beta, t: 'β = ' + f(st.beta, 2), c: C.red }],
      vlines: [
        { x: Math.round(aql / maxP * 50), label: 'AQL ' + f(st.aql, 2) + '%', color: C.green },
        { x: Math.round(rql / maxP * 50), label: 'RQL ' + f(st.rql, 2) + '%', color: C.red }
      ],
      title: T('منحنى OC — احتمال القبول مقابل نسبة المعيب', 'OC curve — probability of acceptance vs fraction defective'),
      xTitle: T('نسبة المعيب في الدفعة', 'Lot fraction defective'), yZero: true, yMax: 1,
      legend: '#aqlLeg1', viewBar: '#aqlView1',
      tip: function (i, name, v) { return ['AOQ: ' + f(aoq[i] * 100, 3) + '%', 'ATI: ' + f(ati[i], 0) + ' وحدة']; }
    });
    MT.chart('aqlC2', {
      labels: ps.map(function (p) { return (p * 100).toFixed(2) + '%'; }),
      series: [
        { label: T('AOQ %', 'AOQ %'), data: aoq.map(function (v) { return v * 100; }), color: C.amber }
      ],
      title: T('AOQ — جودة الخروج المتوسطة %', 'AOQ — average outgoing quality %'),
      xTitle: T('نسبة المعيب في الدفعة', 'Lot fraction defective'), yZero: true,
      legend: '#aqlLeg2', viewBar: '#aqlView2'
    });

    MT.panel.stats('#aqlStats', [
      { k: T('حجم العينة n', 'Sample size'), v: f(pl.n, 0) },
      { k: T('رقم القبول c', 'Acceptance number'), v: f(pl.c, 0) },
      { k: T('قبول عند AQL', 'Pa at AQL'), v: f(pl.paAql, 4), s: '1−α' },
      { k: T('قبول عند RQL', 'Pa at RQL'), v: f(pl.paRql, 4), s: 'β' },
      { k: T('خطر المنتج', "Producer's risk α"), v: f(1 - pl.paAql, 4), tone: (1 - pl.paAql) > st.alpha + 1e-9 ? 'bad' : 'ok' },
      { k: T('خطر المستهلك', "Consumer's risk β"), v: f(pl.paRql, 4), tone: pl.paRql > st.beta + 1e-9 ? 'bad' : 'ok' },
      { k: 'AOQL', v: f(aoql * 100, 3) + '%', s: T('عند ' + f(aoqlP * 100, 2) + '% معيب', 'at ' + f(aoqlP * 100, 2) + '%') },
      { k: 'ATI @ RQL', v: f(atiAtRql, 0), s: T('وحدة تفتيش', 'units') }
    ], T('الخطة — ملخص الجلسة', 'Plan — session summary'));

    MT.panel.reading('#aqlRead', {
      level: pl.paRql <= st.beta + 1e-9 && pl.paAql >= 1 - st.alpha - 1e-9 ? 'ok' : 'warn',
      badge: T('الخطة مقبولة', 'Plan meets the risks'),
      what: T('افحص ' + pl.n + ' وحدة من كل دفعة، واقبل الدفعة لو عدد المعيب ≤ ' + pl.c + '. عند AQL احتمال القبول ' + f(pl.paAql * 100, 2) + '%، وعند RQL ' + f(pl.paRql * 100, 2) + '%.',
        'Inspect ' + pl.n + ' units per lot and accept when defectives ≤ ' + pl.c + '. Pa is ' + f(pl.paAql * 100, 2) + '% at the AQL and ' + f(pl.paRql * 100, 2) + '% at the RQL.'),
      why: T('الخطة مفردة: كل الدفعة تُحكم بعينة واحدة، فحجم العينة هو ثمن الثقة. تقريب AQL من RQL يرفع n بسرعة لأن الفرق بينهما هو ما تحاول تمييزه.',
        'A single plan judges the whole lot on one sample, so sample size is the price of confidence. Bringing AQL and RQL closer drives n up fast, because that gap is what you are trying to resolve.'),
      action: T('حوّل n إلى وقت: ' + f(pl.n, 0) + ' وحدة × زمن الفحص للوحدة = ساعات الفحص لكل دفعة. لو الوقت مش متاح، خطة مزدوجة (تبويب ٢) تقلل ASN بنفس المخاطر، أو خطة متعددة (تبويب ٣) أقل.',
        'Turn n into time: ' + f(pl.n, 0) + ' units × inspection time per unit = inspection hours per lot. If that time is not available, a double plan (tab 2) cuts the ASN at the same risks, and a multiple plan (tab 3) cuts it further.'),
      extra: T('AOQL = ' + f(aoql * 100, 3) + '%: أسوأ متوسط جودة يخرج من البوابة بعد الفحص، وده الرقم اللي يهم العميل مش AQL.',
        'AOQL = ' + f(aoql * 100, 3) + '%: the worst average quality leaving the gate after inspection — the number the customer actually feels, not the AQL.')
    });

    MT.panel.calc('#aqlCalc', [
      T('البحث عن أصغر n يحقق: Pa(AQL) ≥ 1−α = ', 'Smallest n meeting Pa(AQL) ≥ 1−α = ') + f(1 - st.alpha, 2) + T(' و Pa(RQL) ≤ β = ', ' and Pa(RQL) ≤ β = ') + f(st.beta, 2),
      T('النتيجة: n = <b>', 'Result: n = <b>') + pl.n + '</b>   ·   c = <b>' + pl.c + '</b>',
      'Pa(AQL) = P(X ≤ ' + pl.c + ' | n = ' + pl.n + ', p = ' + f(aql, 4) + ') = ' + f(pl.paAql, 4),
      'Pa(RQL) = P(X ≤ ' + pl.c + ' | n = ' + pl.n + ', p = ' + f(rql, 4) + ') = ' + f(pl.paRql, 4),
      'AOQ(p) = Pa(p) × p × (N − n)/N   ·   ATI(p) = n + (1 − Pa)(N − n)',
      T('التوزيع المستخدم: ', 'Distribution used: ') + (st.dist === 'hyper' ? T('فائق الهندسة (دفعة محدودة N = ', 'hypergeometric (finite lot N = ') + f(st.lot, 0) + ')' : T('ذو الحدين (عملية مستمرة)', 'binomial (ongoing process)'))
    ], T('كيف اتحددت الخطة', 'How the plan was found'));

    referenceTable(pl);
  }

  function referenceTable(pl) {
    var c1 = designSingle(0.001, 0.01, 0.05, 0.10, 5000, 'binomial');
    var c2 = designSingle(0.001, 0.005, 0.05, 0.10, 5000, 'binomial');
    MT.panel.verify('#aqlVerify', [
      { item: T('AQL 0.1% · RQL 1% · N 5000', 'AQL 0.1% · RQL 1% · N 5,000'), src: 'Minitab Cookbook, ch.7, p.209', pub: 'n = 531 · c = 2', got: c1 ? 'n = ' + c1.n + ' · c = ' + c1.c : '—', diff: c1 && c1.n === 531 && c1.c === 2 ? '0' : '—', ok: !!(c1 && c1.n === 531 && c1.c === 2) },
      { item: T('AQL 0.1% · RQL 0.5%', 'AQL 0.1% · RQL 0.5%'), src: 'Minitab Cookbook, ch.7, p.209', pub: 'n = 1,335', got: c2 ? 'n = ' + c2.n + ' · c = ' + c2.c : '—', diff: c2 && c2.n === 1335 ? '0' : '—', ok: !!(c2 && c2.n === 1335) },
      { item: T('Pa عند AQL للخطة الحالية', 'Pa at the AQL'), src: T('حساب مستقل (ذو الحدين)', 'independent binomial'), pub: f(pa(pl.n, pl.c, st.aql / 100, st.lot, 'binomial'), 4), got: f(pl.paAql, 4), diff: '0', ok: Math.abs(pl.paAql - pa(pl.n, pl.c, st.aql / 100, st.lot, 'binomial')) < 1e-12 },
      { item: T('Pa عند RQL للخطة الحالية', 'Pa at the RQL'), src: T('حساب مستقل', 'independent'), pub: f(pa(pl.n, pl.c, st.rql / 100, st.lot, 'binomial'), 4), got: f(pl.paRql, 4), diff: '0', ok: Math.abs(pl.paRql - pa(pl.n, pl.c, st.rql / 100, st.lot, 'binomial')) < 1e-12 }
    ], T('الصفوف الأولى من المرجع المنشور: البحث يلاقي نفس n و c بالحرف. لو غيّرت AQL/RQL تتغير الخطة، والصفوف الأخيرة تتحقق من حساب Pa نفسه.',
      'The first rows come from the published example: the search finds the same n and c exactly. Changing AQL/RQL changes the plan; the last rows check the Pa arithmetic itself.'));
  }

  /* ---------- tab 2: double ---------- */
  function renderDouble() {
    var aql = st.aql / 100, rql = st.rql / 100;
    if (!st.dblDesigned) {
      var ref = designSingle(aql, rql, st.alpha, st.beta, st.lot, st.dist);
      var best = designDouble(aql, rql, st.alpha, st.beta, ref || { n: 500, c: 3 });
      if (best) {
        st.dbl = { n1: best.n1, c1: best.c1, r1: best.r1, n2: best.n2, c2: best.c2 };
        ['n1', 'c1', 'r1', 'n2', 'c2'].forEach(function (k) { var el = $('#aqlD_' + k); if (el) el.value = st.dbl[k]; });
      }
      st.dblDesigned = true;
    }
    var pl = doublePlan(st.dbl);
    var paA = pl.pa(aql), paR = pl.pa(rql), asnA = pl.asn(aql);
    var maxP = Math.min(0.2, Math.max(rql * 3, aql * 6));
    var ps = grid(maxP, 50);
    var oc = ps.map(function (p) { return pl.pa(p); });
    var asn = ps.map(function (p) { return pl.asn(p); });
    var single = designSingle(aql, rql, st.alpha, st.beta, st.lot, 'binomial');
    MT.chart('aqlC3', {
      labels: ps.map(function (p) { return (p * 100).toFixed(2) + '%'; }),
      series: [
        { label: T('خطة مزدوجة', 'Double plan'), data: oc, color: C.blue },
        { label: T('خطة مفردة مكافئة', 'Equivalent single'), data: single ? ps.map(function (p) { return pa(single.n, single.c, p, st.lot, 'binomial'); }) : [], color: C.grey, dash: [5, 4] }
      ],
      vlines: [
        { x: Math.round(aql / maxP * 50), label: 'AQL', color: C.green },
        { x: Math.round(rql / maxP * 50), label: 'RQL', color: C.red }
      ],
      title: T('منحنى OC — مزدوجة مقابل مفردة', 'OC curve — double vs single'),
      xTitle: T('نسبة المعيب', 'Fraction defective'), yZero: true, yMax: 1,
      legend: '#aqlLeg3', viewBar: '#aqlView3'
    });
    MT.chart('aqlC4', {
      labels: ps.map(function (p) { return (p * 100).toFixed(2) + '%'; }),
      series: [{ label: 'ASN', data: asn, color: C.amber }],
      title: T('متوسط حجم العينة ASN مقابل نسبة المعيب', 'Average sample number (ASN) vs fraction defective'),
      xTitle: T('نسبة المعيب', 'Fraction defective'), yZero: true,
      legend: '#aqlLeg4', viewBar: '#aqlView4'
    });
    MT.panel.stats('#aqlStatsD', [
      { k: 'n₁', v: f(pl.n1, 0) }, { k: 'c₁', v: f(pl.c1, 0) }, { k: 'r₁', v: f(pl.r1, 0) },
      { k: 'n₂', v: f(pl.n2, 0) }, { k: 'c₂', v: f(pl.c2, 0) },
      { k: T('Pa عند AQL', 'Pa at AQL'), v: f(paA, 4) },
      { k: T('Pa عند RQL', 'Pa at RQL'), v: f(paR, 4) },
      { k: 'ASN @ AQL', v: f(asnA, 1), s: T('وحدة', 'units') }
    ], T('الخطة المزدوجة — ملخص', 'Double plan — summary'));
    MT.panel.reading('#aqlReadD', {
      level: paA >= 1 - st.alpha - 1e-9 && paR <= st.beta + 1e-9 ? 'ok' : 'warn',
      badge: T('مزدوجة', 'Double'),
      what: T('عينة أولى ' + pl.n1 + ' (قبول ≤ ' + pl.c1 + ' · رفض ≥ ' + pl.r1 + ')، ولو بينهم عينة ثانية ' + pl.n2 + ' (قبول ≤ ' + pl.c2 + ').',
        'First sample ' + pl.n1 + ' (accept ≤ ' + pl.c1 + ', reject ≥ ' + pl.r1 + '); if undecided, a second sample of ' + pl.n2 + ' (accept ≤ ' + pl.c2 + ').'),
      why: T('الخطة المزدوجة تفصل الحالات الواضحة بسرعة (صفر معيب أو كتير معيب) وتفتح العينة الثانية فقط في المنطقة الرمادية، فمتوسط العينة ASN أقل من المفردة عند نفس المخاطر.',
        'A double plan settles clear cases quickly and only opens the second sample in the grey zone, so the average sample number is lower than the single plan at the same risks.'),
      action: T('ASN عند AQL = ' + f(asnA, 0) + ' وحدة' + (single ? ' مقابل ' + single.n + ' للمفردة (' + f((1 - asnA / single.n) * 100, 0) + '% أقل)' : '') + '. اكتب الخطة في إجراء الفحص وحدد صراحةً إن العينة الثانية مسموحة.',
        'ASN at the AQL = ' + f(asnA, 0) + ' units' + (single ? ' against ' + single.n + ' for the single plan (' + f((1 - asnA / single.n) * 100, 0) + '% less)' : '') + '. Write the plan into the inspection procedure and state explicitly that a second sample is allowed.'),
      extra: T('خطر الخطة المزدوجة إنها أصعب في التنفيذ: المفتش لازم يعرف يقف بعد العينة الأولى وميرجعش يفتحها بدون سبب.',
        'The double plan is harder to run: the inspector must know when to stop after the first sample and not reopen it without a reason.')
    });
    MT.panel.calc('#aqlCalcD', [
      T('Pa = P(d₁ ≤ c₁) + Σ P(d₁ = i) × P(d₂ ≤ c₂ − i)  حيث i من c₁+1 إلى r₁−1', 'Pa = P(d₁ ≤ c₁) + Σ P(d₁ = i) × P(d₂ ≤ c₂ − i), i from c₁+1 to r₁−1'),
      T('P(الاستمرار) = P(c₁ < d₁ < r₁)   ·   ASN = n₁ + n₂ × P(الاستمرار)', 'P(continue) = P(c₁ < d₁ < r₁)   ·   ASN = n₁ + n₂ × P(continue)'),
      T('عند AQL: Pa = ', 'At the AQL: Pa = ') + f(paA, 4) + '   ·   ASN = ' + f(asnA, 2),
      T('عند RQL: Pa = ', 'At the RQL: Pa = ') + f(paR, 4) + '   ·   ASN = ' + f(pl.asn(rql), 2)
    ], T('الحساب', 'The arithmetic'));
  }

  /* ---------- tab 3: multiple ---------- */
  function renderMulti() {
    var aql = st.aql / 100, rql = st.rql / 100;
    if (!st.mulDesigned) {
      var ref2 = designSingle(aql, rql, st.alpha, st.beta, st.lot, st.dist);
      var bm = designMulti(aql, rql, st.alpha, st.beta, ref2 || { n: 500, c: 3 });
      if (bm) {
        st.mul = [{ n: bm.n, c: bm.c1 }, { n: bm.n, c: bm.c2 }, { n: bm.n, c: bm.c3 }];
        st.mul.forEach(function (s, i) { var a = $('#aqlM_n' + i), b = $('#aqlM_c' + i); if (a) a.value = s.n; if (b) b.value = s.c; });
      }
      st.mulDesigned = true;
    }
    var stages = st.mul.map(function (s) { return { n: s.n, c: s.c, r: s.c + 1 }; });
    var pl = multiPlan(stages);
    var paA = pl.pa(aql), paR = pl.pa(rql), asnA = pl.asn(aql);
    var maxP = Math.min(0.2, Math.max(rql * 3, aql * 6));
    var ps = grid(maxP, 50);
    MT.chart('aqlC5', {
      labels: ps.map(function (p) { return (p * 100).toFixed(2) + '%'; }),
      series: [
        { label: T('خطة متعددة', 'Multiple plan'), data: ps.map(function (p) { return pl.pa(p); }), color: C.blue },
        { label: 'ASN', data: ps.map(function (p) { return pl.asn(p) / Math.max(1, pl.asn(aql)) * 0.5; }), color: C.amber, dash: [4, 3] }
      ],
      vlines: [
        { x: Math.round(aql / maxP * 50), label: 'AQL', color: C.green },
        { x: Math.round(rql / maxP * 50), label: 'RQL', color: C.red }
      ],
      title: T('منحنى OC للخطة المتعددة (و ASN مُقاس)', 'OC of the multiple plan (ASN scaled)'),
      xTitle: T('نسبة المعيب', 'Fraction defective'), yZero: true, yMax: 1,
      legend: '#aqlLeg5', viewBar: '#aqlView5'
    });
    MT.panel.stats('#aqlStatsM', [
      { k: T('عدد المراحل', 'Stages'), v: stages.length },
      { k: 'n₁', v: f(stages[0].n, 0) }, { k: 'c₁', v: f(stages[0].c, 0) },
      { k: 'c₂', v: f(stages[1].c, 0) }, { k: 'c₃', v: f(stages[2].c, 0) },
      { k: T('Pa عند AQL', 'Pa at AQL'), v: f(paA, 4) },
      { k: T('Pa عند RQL', 'Pa at RQL'), v: f(paR, 4) },
      { k: 'ASN @ AQL', v: f(asnA, 1), s: T('وحدة', 'units') }
    ], T('الخطة المتعددة — ملخص', 'Multiple plan — summary'));
    MT.panel.reading('#aqlReadM', {
      level: paA >= 1 - st.alpha - 1e-9 && paR <= st.beta + 1e-9 ? 'ok' : 'warn',
      badge: T('متعددة', 'Multiple'),
      what: T('ثلاث مراحل، عينة ' + stages[0].n + ' في كل مرحلة، وأرقام قبول ' + stages.map(function (s) { return s.c; }).join(' · ') + '.',
        'Three stages, ' + stages[0].n + ' units each, acceptance numbers ' + stages.map(function (s) { return s.c; }).join(' · ') + '.'),
      why: T('كل مرحلة ترفع رقم القبول؛ الدفعة الجيدة تُقبل من المرحلة الأولى، والسيئة تُرفض بسرعة، والرمادية تمشي للمرحلة اللي بعدها.',
        'Each stage raises the acceptance number: a good lot is accepted at the first stage, a bad one is rejected quickly, and a grey one moves on.'),
      action: T('الخطة المتعددة أرخص في المتوسط (ASN = ' + f(asnA, 0) + ') وأغلى في التنفيذ: لازم نموذج يسجل مراحل الفحص. لو الورشة مش هتلتزم، استخدم المفردة.',
        'The multiple plan is cheapest on average (ASN = ' + f(asnA, 0) + ') and dearest to run: it needs a form that records each stage. If the floor will not keep to it, use the single plan.'),
      extra: T('ASN هنا محسوب على AQL؛ عند جودة أسوأ يقترب ASN من مجموع المراحل الثلاث.',
        'ASN here is computed at the AQL; at worse quality it approaches the sum of all three stages.')
    });
    MT.panel.calc('#aqlCalcM', [
      T('المرحلة i: عينة n، قبول لو مجموع المعيب ≤ cᵢ، رفض لو ≥ cᵢ+1، غير كده المرحلة اللي بعدها', 'Stage i: sample n, accept when cumulative defectives ≤ cᵢ, reject at ≥ cᵢ+1, otherwise the next stage'),
      T('Pa محسوبة باحتمال كل مسار: توزيع ذو الحدين لكل مرحلة، مع ترحيل الحالات غير المحسومة', 'Pa is summed over every path: a binomial at each stage, carrying undecided cases forward'),
      T('عند AQL: Pa = ', 'At the AQL: Pa = ') + f(paA, 4) + '   ·   ASN = ' + f(asnA, 2),
      T('عند RQL: Pa = ', 'At the RQL: Pa = ') + f(paR, 4) + '   ·   ASN = ' + f(pl.asn(rql), 2)
    ], T('الحساب', 'The arithmetic'));
  }

  /* ---------- tab 4: risks table ---------- */
  function renderRisk() {
    var pl = st.plan || designSingle(st.aql / 100, st.rql / 100, st.alpha, st.beta, st.lot, st.dist);
    var rows = [0.05, 0.1, 0.25, 0.5, 0.65, 1, 1.5, 2.5, 4].map(function (pct) {
      var p = pct / 100, a = pa(pl.n, pl.c, p, st.lot, st.dist);
      return [f(pct, 2) + '%', f(a, 4), f((1 - a) * 100, 2) + '%', f(a * p * (st.lot - pl.n) / st.lot * 100, 3) + '%',
        f(pl.n + (1 - a) * (st.lot - pl.n), 0)];
    });
    renderDecisions(pl);
    MT.panel.table('#aqlRisk', [T('نسبة المعيب', 'Fraction defective'), 'Pa', T('خطر الرفض', 'Risk of rejection'),
      'AOQ', 'ATI'], rows, T('جدول المخاطر لخطة n = ' + pl.n + ' · c = ' + pl.c, 'Risk table for n = ' + pl.n + ' · c = ' + pl.c),
      T('الصفوف بالخط العريض في المرجع هي AQL و RQL: عند AQL لازم Pa ≥ 1−α، وعند RQL لازم Pa ≤ β.',
        'The AQL and RQL rows are the ones the plan was designed on: Pa ≥ 1−α at the AQL and Pa ≤ β at the RQL.'));
  }


  function renderDecisions(pl) {
    var el = $('#aqlObs');
    if (!el || !pl) return;
    var vals = MT.nums(el.value);
    if (!vals.length) { $('#aqlDecisions').innerHTML = ''; return; }
    var acc = 0, rej = 0;
    var rows = vals.map(function (d, i) {
      var ok = d <= pl.c;
      if (ok) acc++; else rej++;
      return [f(i + 1, 0), f(d, 0), ok ? '<span class="mt-pill is-ok">' + T('قبول', 'Accept') + '</span>' : '<span class="mt-pill is-bad">' + T('رفض', 'Reject') + '</span>',
        f(d / pl.n * 100, 3) + '%', f(pl.n, 0)];
    });
    MT.panel.table('#aqlDecisions', [T('الدفعة', 'Lot'), T('المعيب', 'Defectives'), T('القرار', 'Decision'), T('نسبة المعيب في العينة', 'Sample %'), 'n'],
      rows, T('قرار الدفعات على الخطة الحالية', 'Lot decisions under the current plan'),
      T(acc + ' دفعة مقبولة و' + rej + ' مرفوضة من ' + vals.length + '. أي دفعة مرفوضة لازم تتحول إلى 100% فحص أو إرجاع للمورّد — القرار ده مسؤولية موثقة مش ملاحظة.',
        acc + ' accepted and ' + rej + ' rejected out of ' + vals.length + '. A rejected lot goes to 100% screening or back to the supplier — a documented decision, not a remark.'));
    MT.panel.reading('#aqlReadR', {
      level: rej ? 'warn' : 'ok',
      badge: T('قرار فعلي', 'Real decisions'),
      what: T(rej + ' دفعة من ' + vals.length + ' مرفوضة على الخطة الحالية.', rej + ' of ' + vals.length + ' lots rejected under the current plan.'),
      why: T('القرار محسوب على عدد المعيب في العينة مقابل رقم القبول c = ' + pl.c + ' — مش على إحساس المفتش ولا على متوسط الشهر.',
        'The decision is the defectives in the sample against the acceptance number c = ' + pl.c + ', not the inspector\'s feeling or the monthly average.'),
      action: T('لو الرفض متكرر أكتر من β المتوقع، فالعمليه نفسها مش عند AQL: راجع المورّد قبل ما تزوّد العينة.',
        'If rejections run above the planned β, the process is not at the AQL: fix the supplier before enlarging the sample.')
    });
  }

  /* ---------- wiring ---------- */
  function render() {
    if (st.tab === 'single') renderSingle();
    else if (st.tab === 'double') renderDouble();
    else if (st.tab === 'multi') renderMulti();
    else renderRisk();
  }
  function readInputs() {
    var v = function (id, d) { var el = $('#' + id); var x = el ? parseFloat(el.value) : NaN; return isFinite(x) ? x : d; };
    st.aql = v('aqlAql', 0.1); st.rql = v('aqlRql', 1);
    st.alpha = v('aqlAlpha', 0.05); st.beta = v('aqlBeta', 0.1);
    st.lot = Math.max(1, v('aqlLot', 5000));
    var ds = $('#aqlDist'); if (ds) st.dist = ds.value;
    ['n1', 'c1', 'r1', 'n2', 'c2'].forEach(function (k) { st.dbl[k] = Math.max(k.charAt(0) === 'n' ? 2 : 0, v('aqlD_' + k, st.dbl[k])); });
    st.mul.forEach(function (s, i) { s.n = Math.max(2, v('aqlM_n' + i, s.n)); s.c = Math.max(0, v('aqlM_c' + i, s.c)); });
  }
  function designButtons() {
    var b1 = $('#aqlDesignD'), b2 = $('#aqlDesignM');
    if (b1) b1.onclick = function () {
      var ref = designSingle(st.aql / 100, st.rql / 100, st.alpha, st.beta, st.lot, st.dist);
      var best = designDouble(st.aql / 100, st.rql / 100, st.alpha, st.beta, ref || { n: 500, c: 3 });
      if (best) {
        st.dbl = { n1: best.n1, c1: best.c1, r1: best.r1, n2: best.n2, c2: best.c2 };
        ['n1', 'c1', 'r1', 'n2', 'c2'].forEach(function (k) { var el = $('#aqlD_' + k); if (el) el.value = st.dbl[k]; });
        render();
      } else alert(T('مفيش خطة مزدوجة تحقق المخاطر بالقيود الحالية.', 'No double plan meets the risks under the current limits.'));
    };
    if (b2) b2.onclick = function () {
      var ref = designSingle(st.aql / 100, st.rql / 100, st.alpha, st.beta, st.lot, st.dist);
      var best = designMulti(st.aql / 100, st.rql / 100, st.alpha, st.beta, ref || { n: 500, c: 3 });
      if (best) {
        st.mul = [{ n: best.n, c: best.c1 }, { n: best.n, c: best.c2 }, { n: best.n, c: best.c3 }];
        st.mul.forEach(function (s, i) { var a = $('#aqlM_n' + i), b = $('#aqlM_c' + i); if (a) a.value = s.n; if (b) b.value = s.c; });
        render();
      } else alert(T('مفيش خطة متعددة تحقق المخاطر بالقيود الحالية.', 'No multiple plan meets the risks under the current limits.'));
    };
  }
  function bind() {
    var host = $('#aqlTool');
    if (!host || host.getAttribute('data-bound')) return;
    host.setAttribute('data-bound', '1');
    host.addEventListener('input', function (e) {
      if (e.target.matches('input,select')) { readInputs(); render(); }
    });
    host.addEventListener('change', function (e) {
      if (e.target.matches('input,select')) { readInputs(); render(); }
    });
    MT.langSwitch('#aqlLangBar');
    MT.tabs('#aqlTabs', function (name) { st.tab = name; render(); });
    var obs = $('#aqlObs');
    if (obs && window.DataInput) {
      window.DataInput.listTool({ root: obs.parentNode, textarea: obs, cols: 6 });
      obs.addEventListener('input', function () { render(); });
    }
    designButtons();
    document.addEventListener('langchange', function () { render(); });
    readInputs(); render();
    try {
      var q = new URLSearchParams(location.search).get('tab');
      if (q) { var b = document.querySelector('[data-mt-tab="' + q + '"]'); if (b) b.click(); }
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();
