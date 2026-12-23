/*!
 * cba-ui.js — business case workspace
 * One cash-flow model read five ways: cumulative cash, NPV/IRR/payback,
 * one-way sensitivity (tornado), three scenarios, and NPV against the discount
 * rate. The reading says whether the case holds and what would break it.
 */
(function () {
  'use strict';
  var C = window.CbaCore, M = window.LabMT;
  if (!C || !M) return;
  var T = function (ar, en) { return M.T(ar, en); };
  var q = function (s, r) { return (r || document).querySelector(s); };
  var qa = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var KEY = 'ha_cba', KEY2 = 'ha_cba_mt';
  var GROUPS = [
    { key: 'impl', ar: 'تكاليف التطبيق (مرة واحدة)', en: 'Implementation (one time)', kind: 'cost' },
    { key: 'ongoing', ar: 'التكاليف المستمرة (شهريًا)', en: 'Ongoing (monthly)', kind: 'cost' },
    { key: 'monthly', ar: 'الوفر الشهري', en: 'Monthly savings', kind: 'save' },
    { key: 'once', ar: 'وفر لمرة واحدة', en: 'One-time savings', kind: 'save' }
  ];
  /* The default example is a plant case that reads like one: 67,000 spent once,
     8,000 a month saved, 4,700 a month in running cost, so 3,300 net a month,
     payback in 1.9 years and an IRR near 39%. Everything is consistent with the
     engine: 36 months, 12% a year, three-month ramp. */
  var DEFAULTS = {
    impl: [42000, 9000, 12000, 4000],
    ongoing: [1700, 2300, 700, 0],
    monthly: [3500, 2000, 1500, 1000],
    once: [0, 0, 0, 0]
  };
  var st = { rows: {}, months: 36, rate: 12, ramp: 3, soft: 1 };

  function f(v, d) { return M.fmt(v, d); }
  function money(v, d) { return M.fmt(v, d === undefined ? 0 : d); }

  function buildForm() {
    var host = q('[data-cb-form]');
    if (!host) return;
    var h = '';
    GROUPS.forEach(function (g) {
      var lines = C.LINES[g.key];
      h += '<div class="mt-plot" style="margin-block-end:10px"><div class="mt-plot__head"><span class="mt-plot__t">' + T(g.ar, g.en) + '</span>' +
        '<span class="mt-tools"><button type="button" class="mt-btn" data-cb-add="' + g.key + '">+ ' + T('بند', 'line') + '</button></span></div><div class="mt-cb-rows">';
      lines.forEach(function (ln, i) {
        var v = st.rows[g.key] && st.rows[g.key][i] !== undefined ? st.rows[g.key][i] : '';
        h += '<div class="mt-cb-row"><input class="mt-inp" style="direction:' + (M.isEn() ? 'ltr' : 'rtl') + ';font-family:Cairo" data-cb="' + g.key + '.' + i + '.label" value="' + M.esc(T(ln.ar, ln.en)) + '">' +
          '<input class="mt-inp" inputmode="decimal" data-cb="' + g.key + '.' + i + '.value" value="' + v + '" placeholder="0"></div>';
      });
      h += '</div></div>';
    });
    host.innerHTML = h;
  }
  function readRows() {
    var out = { impl: [], ongoing: [], monthly: [], once: [], monthlyKind: [] };
    GROUPS.forEach(function (g) {
      var i = 0;
      while (q('[data-cb="' + g.key + '.' + i + '.value"]')) {
        var el = q('[data-cb="' + g.key + '.' + i + '.value"]');
        out[g.key].push(C.num(el.value));
        if (g.key === 'monthly') out.monthlyKind.push(i === 3 ? 'soft' : 'hard');
        i++;
      }
    });
    return out;
  }
  function cfgFrom(rows) {
    return {
      impl: rows.impl, ongoing: rows.ongoing, monthly: rows.monthly, monthlyKind: rows.monthlyKind, once: rows.once,
      months: st.months, rate: st.rate, rampMonths: st.ramp, softFactor: st.soft
    };
  }
  function calc() {
    var rows = readRows();
    var a = C.analyze(cfgFrom(rows));
    a.implArr = rows.impl; a.ongoingArr = rows.ongoing; a.monthlyArr = rows.monthly; a.onceArr = rows.once; a.monthlyKind = rows.monthlyKind;
    return a;
  }

  /* ---------------- charts ---------------- */
  function drawCash(a) {
    var host = q('[data-cb-cash]');
    if (!host) return;
    var labels = a.flows.map(function (_, i) { return String(i); });
    var pb = a.payback;
    var cumColors = a.cum.map(function (v) { return v >= 0 ? '#0f9d76' : '#d92b2b'; });
    M.plot(host, {
      title: T('التدفق النقدي التراكمي', 'Cumulative cash flow'),
      sub: pb !== null ? T('الاسترداد عند الشهر ' + f(pb, 1), 'payback at month ' + f(pb, 1)) : T('مفيش استرداد داخل الأفق', 'no payback inside the horizon'),
      type: 'bar', labels: labels,
      datasets: [
        { label: T('الصافي الشهري', 'Monthly net'), type: 'bar', data: a.flows, color: '#9dc4ec', fillColor: '#dbe9f8', order: 3, y2: true },
        { label: T('التراكمي', 'Cumulative'), type: 'line', data: a.cum, color: '#0f172a', width: 2.2, radius: 0, pointColors: cumColors, order: 1 }
      ],
      y2: { beginAtZero: true, tick: function (v) { return Math.abs(v) >= 1000 ? (v / 1000).toFixed(0) + 'k' : String(Math.round(v)); } },
      yTick: function (v) { return Math.abs(v) >= 1000 ? (v / 1000).toFixed(0) + 'k' : String(Math.round(v)); },
      xTitle: T('الشهر', 'Month'),
      tipTitle: function (i) { return T('الشهر ', 'Month ') + i; },
      tipLabel: function (i, name, c) { return money(c.parsed.y); },
      foot: function () {
        return '<span>' + T('صافي الشهر الأول', 'first month net') + ' <b>' + money(a.flows[0]) + '</b></span>' +
          '<span>' + T('السنة الأولى', 'first year') + ' <b>' + money(a.firstYearNet) + '</b></span>' +
          '<span>' + T('نهاية الأفق', 'end of horizon') + ' <b>' + money(a.totalUndiscounted) + '</b></span>';
      }
    });
  }
  function drawTornado(sens) {
    var host = q('[data-cb-tornado]');
    if (!host) return;
    var rows = sens.rows.slice().sort(function (a, b) { return Math.abs(a.delta) - Math.abs(b.delta); });
    var names = rows.map(function (r) { return r.name; });
    M.plot(host, {
      title: T('تحليل الحساسية: تغيّر صافي القيمة الحالية', 'Sensitivity: change in NPV'),
      sub: T('كل بند بيتحرك ' + f(sens.delta * 100, 0) + '% في الاتجاه الأصعب', 'each driver moves ' + f(sens.delta * 100, 0) + '% the hard way'),
      type: 'bar', indexAxis: 'y', labels: names,
      datasets: [
        { label: T('التغير', 'Change'), type: 'bar', data: rows.map(function (r) { return r.delta; }), color: '#1f7ae0',
          fillColor: '#8fc0ee', order: 2 }
      ],
      linearX: true, yMin: 0, yMax: names.length,
      xTick: function (v) { return Math.abs(v) >= 1000 ? (v / 1000).toFixed(0) + 'k' : String(Math.round(v)); },
      tipTitle: function (i) { return rows[i] ? rows[i].name : ''; },
      tipLabel: function (i) { return rows[i] ? [T('NPV بعد التغيير: ', 'NPV after: ') + money(rows[i].npv), T('الفرق: ', 'Change: ') + money(rows[i].delta)] : null; },
      foot: function () { return '<span>' + T('الأساس', 'base NPV') + ' <b>' + money(sens.base) + '</b></span>'; }
    });
  }
  function drawScenarios(sc) {
    var host = q('[data-cb-scen]');
    if (!host) return;
    var names = sc.map(function (s) { return T(s.name === 'pessimistic' ? 'متشائم' : s.name === 'base' ? 'الأساس' : 'متفائل', s.name); });
    M.plot(host, {
      title: T('السيناريوهات', 'Scenarios'),
      type: 'bar', labels: names,
      datasets: [{ label: 'NPV', data: sc.map(function (s) { return s.r.npv; }), color: '#1f7ae0',
        fillColor: '#8fc0ee', pointColors: sc.map(function (s) { return s.r.npv >= 0 ? '#0f9d76' : '#d92b2b'; }) }],
      yTick: function (v) { return Math.abs(v) >= 1000 ? (v / 1000).toFixed(0) + 'k' : String(Math.round(v)); },
      tipTitle: function (i) { return names[i]; },
      tipLabel: function (i) { return [T('NPV: ', 'NPV: ') + money(sc[i].r.npv), T('الاسترداد: ', 'payback: ') + (sc[i].r.payback !== null ? f(sc[i].r.payback, 1) + T(' شهر', ' mo') : T('لا يوجد', 'none'))]; },
      foot: function () { return '<span>' + T('المتشائم', 'pessimistic') + ' <b>' + money(sc[0].r.npv) + '</b></span><span>' + T('المتفائل', 'optimistic') + ' <b>' + money(sc[2].r.npv) + '</b></span>'; }
    });
  }
  function drawCurve(a) {
    var host = q('[data-cb-curve]');
    if (!host) return;
    var pts = C.npvCurve(a, Math.max(0.3, (a.irrY || 0.3) * 1.6));
    M.plot(host, {
      title: T('صافي القيمة الحالية أمام معدل الخصم', 'NPV against the discount rate'),
      sub: a.irrY !== null ? T('معدل العائد الداخلي ' + f(a.irrY * 100, 2) + '%', 'IRR ' + f(a.irrY * 100, 2) + '%') : '',
      type: 'line', labels: pts.map(function (p) { return f(p.rate * 100, 0) + '%'; }),
      datasets: [{ label: 'NPV', data: pts.map(function (p) { return p.npv; }), color: '#1f7ae0', width: 2.2, radius: 0, fill: true }],
      vLines: [{ value: a.annualRate, color: '#b45309', label: T('المعدل المستخدم', 'rate used'), dash: [4, 3] }],
      vDomain: { lo: 0, hi: pts[pts.length - 1].rate },
      yTick: function (v) { return Math.abs(v) >= 1000 ? (v / 1000).toFixed(0) + 'k' : String(Math.round(v)); },
      xTitle: T('معدل الخصم السنوي', 'Annual discount rate'),
      tipTitle: function (i) { return f(pts[i] && pts[i].rate * 100, 1) + '%'; },
      tipLabel: function (i) { return ['NPV ' + money(pts[i] && pts[i].npv)]; },
      foot: function () { return '<span>NPV <b>' + money(a.npv) + '</b></span><span>IRR <b>' + (a.irrY !== null ? f(a.irrY * 100, 2) + '%' : '—') + '</b></span><span>' + T('المعدل', 'rate') + ' <b>' + f(a.annualRate * 100, 1) + '%</b></span>'; }
    });
  }

  /* ---------------- reading ---------------- */
  function reading(a, sens) {
    var host = q('[data-cb-read]');
    if (!host) return;
    var v = a.verdict;
    var what = T('صافي القيمة الحالية ' + money(a.npv) + ' على ' + a.months + ' شهر بمعدل خصم ' + f(a.annualRate * 100, 1) + '%' +
      (a.irrY !== null ? '، ومعدل العائد الداخلي ' + f(a.irrY * 100, 1) + '%' : '') +
      (a.payback !== null ? '، والاسترداد في الشهر ' + f(a.payback, 1) : '، ومفيش استرداد داخل الأفق') + '.',
      'NPV is ' + money(a.npv) + ' over ' + a.months + ' months at a ' + f(a.annualRate * 100, 1) + '% discount rate' +
      (a.irrY !== null ? ', with an IRR of ' + f(a.irrY * 100, 1) + '%' : '') +
      (a.payback !== null ? ' and payback in month ' + f(a.payback, 1) : ' and no payback inside the horizon') + '.');
    var cause, action;
    if (a.npv <= 0) {
      cause = T('المنافع المخصومة أقل من التكاليف: صافي الوفر الشهري ' + money(a.netMonthlyFull) + ' مش كافي لاسترداد ' + money(a.impl) + ' خلال ' + a.months + ' شهر. ' +
        (a.breakEvenMonthly !== null ? 'لازم الوفر الشهري يوصل ' + money(a.breakEvenMonthly) + ' عشان NPV يبقى صفر.' : ''),
        'Discounted benefits are below costs: a net monthly saving of ' + money(a.netMonthlyFull) + ' does not repay ' + money(a.impl) + ' inside ' + a.months + ' months. ' +
        (a.breakEvenMonthly !== null ? 'The monthly saving has to reach ' + money(a.breakEvenMonthly) + ' for NPV to be zero.' : ''));
      action = T('قبل ما ترفض الحل، جرّب ثلاث حركات بالترتيب: قلّل تكلفة التطبيق (تطبيق على مرحلة واحدة بدل الخط)، أو مدّ الأفق، أو ابدأ بالوفورات الصلبة فقط. ولو لسه NPV سالب، القرار سليم بالرفض.',
        'Before rejecting it, try three moves in order: cut the implementation cost (one stage instead of the whole line), extend the horizon, or start with hard savings only. If NPV stays negative, rejecting is the right call.');
    } else if (a.soft > 0 && a.hard === 0) {
      cause = T('كل الوفورات مرنة (soft): مش ظاهرة في الميزانية كبند مباشر، ومحتاجة اتفاق على طريقة قياسها قبل ما تُحسب في القرار.',
        'All savings are soft: they do not appear as a direct budget line, and they need an agreed measurement method before they count in the decision.');
      action = T('اتفق مع المالية على بند قياس للوفر المرن (ساعات، شكاوى، مرتجعات)، وحوّل جزءًا منه إلى وفر صلب قابل للتحصيل قبل الاعتماد.',
        'Agree a measurement line for the soft saving with finance (hours, complaints, returns) and convert part of it into collectible hard savings before approval.');
    } else if (a.payback === null || a.payback > a.months * 0.6) {
      cause = T('الحل مربح على الأفق كله، لكن الاسترداد بطيء (' + (a.payback !== null ? f(a.payback, 1) + ' شهر' : 'أطول من الأفق') + ') مقابل عمر الحل. ده يخلي القرار حساس لتغيير بسيط في الوفورات.',
        'The case is profitable across the horizon, but payback is slow (' + (a.payback !== null ? f(a.payback, 1) + ' months' : 'beyond the horizon') + ') against the life of the solution, which makes it sensitive to a small change in savings.');
      action = T('قصّر الاسترداد: قدّم جزءًا من التطبيق (خط واحد أو منتج واحد) عشان التكلفة الأولى تقل، أو اتفق على دفعة مقابل تحقيق نتيجة سريعة. راجع الحساسية تحت: أكبر بند بيحرّك القرار هو اللي يستاهل تفاوض.',
        'Shorten the payback: stage part of the implementation (one line or one product) to cut the upfront cost, or agree a payment tied to an early result. Check the sensitivity below: the driver that moves the decision most is the one worth negotiating.');
    } else {
      cause = T('المنافع المخصومة أكبر من التكاليف، والاسترداد في ' + (a.payback !== null ? f(a.payback, 1) + ' شهر' : '—') + '، ومعدل العائد الداخلي ' + (a.irrY !== null ? f(a.irrY * 100, 1) + '%' : '—') + ' أعلى من معدل الخصم ' + f(a.annualRate * 100, 1) + '%.',
        'Discounted benefits exceed costs, payback is ' + (a.payback !== null ? f(a.payback, 1) + ' months' : '—') + ', and the IRR of ' + (a.irrY !== null ? f(a.irrY * 100, 1) + '%' : '—') + ' is above the ' + f(a.annualRate * 100, 1) + '% discount rate.');
      action = T('الملف جاهز للاعتماد. اكتب في الملف: الأفق، معدل الخصم، مصدر كل رقم وفر، والبند اللي الحساسية بتقوله أخطر. ده اللي بيمنع الجدل بعد الاعتماد.',
        'The case is ready for approval. Put in the file: the horizon, the discount rate, the source of every saving figure, and the driver the sensitivity flags as riskiest. That is what prevents the argument after approval.');
    }
    var note = '';
    if (sens && sens.rows.length) {
      var worst = sens.rows[0];
      note = T('أخطر بند: «' + worst.name + '» — تغييره ' + f(sens.delta * 100, 0) + '% بيحرّك NPV بمقدار ' + money(worst.delta) + '. ' +
        (a.breakEvenMonthly !== null ? 'الوفر الشهري المطلوب للتعادل ' + money(a.breakEvenMonthly) + '.' : ''),
        'Riskiest driver: "' + worst.name + '" - a ' + f(sens.delta * 100, 0) + '% move shifts NPV by ' + money(worst.delta) + '. ' +
        (a.breakEvenMonthly !== null ? 'Break-even monthly saving is ' + money(a.breakEvenMonthly) + '.' : ''));
    }
    host.innerHTML = M.reading({
      level: v.level, badge: v.level === 'ok' ? T('مجدي', 'Viable') : v.level === 'warn' ? T('مشروط', 'Conditional') : T('غير مجدي', 'Not viable'),
      head: 'NPV ' + money(a.npv) + (a.irrY !== null ? ' · IRR ' + f(a.irrY * 100, 1) + '%' : ''),
      what: what, cause: cause, action: action, note: note
    });
  }

  function sessionText(a, sens, sc) {
    function pad(s, n) { s = String(s); while (s.length < n) s += ' '; return s; }
    var s = 'Business Case - Monthly Model\n' + '='.repeat(40) + '\n\n';
    s += '  ' + pad('Horizon (months)', 26) + a.months + '\n';
    s += '  ' + pad('Discount rate (annual)', 26) + f(a.annualRate * 100, 2) + '%\n';
    s += '  ' + pad('Ramp (months)', 26) + a.ramp + '\n';
    s += '  ' + pad('Implementation cost', 26) + money(a.impl) + '\n';
    s += '  ' + pad('One-time savings', 26) + money(a.once) + '\n';
    s += '  ' + pad('Monthly savings (full)', 26) + money(a.fullMonthly) + '\n';
    s += '  ' + pad('  hard / soft', 26) + money(a.hard) + ' / ' + money(a.soft) + '\n';
    s += '  ' + pad('Ongoing monthly cost', 26) + money(a.ongoing) + '\n';
    s += '  ' + pad('Net monthly (full)', 26) + money(a.netMonthlyFull) + '\n\n';
    s += '  ' + pad('NPV', 26) + money(a.npv) + '\n';
    s += '  ' + pad('IRR (annual)', 26) + (a.irrY !== null ? f(a.irrY * 100, 2) + '%' : '-') + '\n';
    s += '  ' + pad('MIRR (annual)', 26) + (a.mirrY !== null ? f(a.mirrY * 100, 2) + '%' : '-') + '\n';
    s += '  ' + pad('Profitability index', 26) + f(a.pi, 3) + '\n';
    s += '  ' + pad('Payback (months)', 26) + (a.payback !== null ? f(a.payback, 1) : 'none') + '\n';
    s += '  ' + pad('Discounted payback', 26) + (a.discPayback !== null ? f(a.discPayback, 1) : 'none') + '\n';
    s += '  ' + pad('Break-even monthly saving', 26) + (a.breakEvenMonthly !== null ? money(a.breakEvenMonthly) : '-') + '\n';
    s += '  ' + pad('First-year net', 26) + money(a.firstYearNet) + '\n';
    if (sens && sens.rows.length) {
      s += '\n  Sensitivity (+/-' + f(sens.delta * 100, 0) + '%)\n';
      sens.rows.forEach(function (r) { s += '  ' + pad(r.name, 26) + pad(money(r.delta), 14) + money(r.npv) + '\n'; });
    }
    if (sc) {
      s += '\n  Scenarios\n';
      sc.forEach(function (x) { s += '  ' + pad(x.name, 14) + pad(money(x.r.npv), 14) + (x.r.payback !== null ? f(x.r.payback, 1) + ' mo' : 'no payback') + '\n'; });
    }
    return s;
  }

  function render() {
    M.localize(q('#cba'));
    st.rows = readRows();
    var a = calc();
    var sens = C.sensitivity(a, 0.2);
    var sc = C.scenarios(a);
    var kp = q('[data-cb-kpis]');
    if (kp) {
      kp.innerHTML = M.kpis([
        ['NPV', money(a.npv), T('على ' + a.months + ' شهر', 'over ' + a.months + ' months'), a.npv >= 0 ? 'is-ok' : 'is-bad'],
        ['IRR', a.irrY !== null ? f(a.irrY * 100, 1) + '%' : '—', T('سنوي', 'annual'), a.irrY !== null && a.irrY > a.annualRate ? 'is-ok' : 'is-bad'],
        [T('الاسترداد', 'Payback'), a.payback !== null ? f(a.payback, 1) : '—', T('شهر', 'months'), a.payback !== null && a.payback <= a.months * 0.6 ? 'is-ok' : 'is-warn'],
        ['PI', a.pi !== null ? f(a.pi, 2) : '—', T('منافع ÷ تكاليف', 'benefits / costs'), a.pi !== null && a.pi > 1 ? 'is-ok' : 'is-bad'],
        [T('صافي شهري', 'Net monthly'), money(a.netMonthlyFull), T('بعد التكاليف المستمرة', 'after ongoing')],
        [T('السنة الأولى', 'First year'), money(a.firstYearNet), ''],
        [T('تكلفة التطبيق', 'Implementation'), money(a.impl), ''],
        [T('التعادل الشهري', 'Break-even'), a.breakEvenMonthly !== null ? money(a.breakEvenMonthly) : '—', T('وفر شهري مطلوب', 'saving needed')]
      ]);
    }
    drawCash(a); drawTornado(sens); drawScenarios(sc); drawCurve(a);
    reading(a, sens);
    var st2 = q('[data-cb-scen-table]');
    if (st2) {
      st2.innerHTML = M.table([T('السيناريو', 'Scenario'), 'NPV', 'IRR', T('الاسترداد', 'Payback'), 'PI'],
        sc.map(function (x) {
          return [T(x.name === 'pessimistic' ? 'متشائم (تكلفة +20%، وفر −20%)' : x.name === 'base' ? 'الأساس' : 'متفائل (تكلفة −10%، وفر +10%)', x.name),
            money(x.r.npv), x.r.irrY !== null ? f(x.r.irrY * 100, 1) + '%' : '—',
            x.r.payback !== null ? f(x.r.payback, 1) + T(' شهر', ' mo') : T('لا يوجد', 'none'), x.r.pi !== null ? f(x.r.pi, 2) : '—'];
        }));
    }
    var st3 = q('[data-cb-sens-table]');
    if (st3) {
      st3.innerHTML = M.table([T('البند', 'Driver'), T('NPV بعد التغيير', 'NPV after'), T('الفرق', 'Change')],
        sens.rows.map(function (r) { return [r.name, money(r.npv), money(r.delta)]; }),
        { caption: T('كل بند بيتحرك 20% في الاتجاه الأصعب: التكلفة أعلى، الوفر أقل، معدل الخصم أعلى. الترتيب من الأخطر للأقل.', 'Each driver moves 20% the hard way: cost up, savings down, discount rate up. Sorted from the riskiest down.') });
    }
    var sess = q('[data-cb-session]');
    if (sess) sess.innerHTML = M.session(sessionText(a, sens, sc));
    var card = q('#cba');
    if (card) card.setAttribute('data-result', sessionText(a, sens, sc));
    save();
  }

  function save() {
    try {
      var vals = {};
      qa('[data-cb$=".value"]').forEach(function (el) { vals[el.getAttribute('data-cb')] = el.value; });
      localStorage.setItem(KEY, JSON.stringify({ v: vals, months: st.months, rate: st.rate, ramp: st.ramp, soft: st.soft }));
    } catch (e) {}
  }
  function load() {
    try {
      var o = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!o) return false;
      if (o.months) st.months = o.months;
      if (o.rate) st.rate = o.rate;
      if (o.ramp !== undefined) st.ramp = o.ramp;
      if (o.soft !== undefined) st.soft = o.soft;
      if (o.v) {
        Object.keys(o.v).forEach(function (k) { var el = q('[data-cb="' + k + '"]'); if (el) el.value = o.v[k]; });
      }
      return true;
    } catch (e) { return false; }
  }
  function fillDefaults() {
    GROUPS.forEach(function (g) {
      if (!st.rows[g.key]) st.rows[g.key] = [];
      DEFAULTS[g.key].forEach(function (v, i) {
        st.rows[g.key][i] = v ? String(v) : '';
        var el = q('[data-cb="' + g.key + '.' + i + '.value"]');
        if (el) el.value = v ? String(v) : '';
      });
    });
  }

  function bind() {
    var card = q('#cba');
    if (!card || card.getAttribute('data-mt-bound')) return;
    card.setAttribute('data-mt-bound', '1');
    M.langSwitch(q('[data-mt-lang]'));
    M.onLang(function () { M.keepInputs(q('#cba'), render); render(); });
    buildForm();
    var had = load();
    if (!had) fillDefaults();
    /* a first visit with no saved state still has to open on a working example */
    var amounts = M.qa('[data-cb$=".value"]', card);
    if (amounts.length && amounts.every(function (el) { return String(el.value).trim() === ''; })) fillDefaults();
    var monthsEl = q('[data-cb="months"]'), rateEl = q('[data-cb="rate"]'), rampEl = q('[data-cb="ramp"]'), softEl = q('[data-cb="soft"]');
    if (monthsEl) monthsEl.value = String(st.months);
    if (rateEl) rateEl.value = String(st.rate);
    if (rampEl) rampEl.value = String(st.ramp);
    if (softEl) softEl.value = String(st.soft);
    M.mountTabs(q('[data-cb-tabs]'), [
      { key: 'sum', label: T('الملخص', 'Summary') },
      { key: 'sens', label: T('الحساسية', 'Sensitivity') },
      { key: 'scen', label: T('السيناريوهات', 'Scenarios') },
      { key: 'rate', label: T('معدل الخصم', 'Discount rate') },
      { key: 'session', label: T('الجلسة', 'Session') }
    ]);
    card.addEventListener('input', function (e) {
      if (e.target.matches && (e.target.matches('[data-cb]') || e.target.matches('[data-cbmonths],[data-cbrate],[data-cbramp],[data-cbsoft]'))) {
        if (monthsEl && e.target === monthsEl) st.months = Math.max(1, parseInt(monthsEl.value, 10) || 36);
        if (rateEl && e.target === rateEl) st.rate = parseFloat(rateEl.value) || 0;
        if (rampEl && e.target === rampEl) st.ramp = Math.max(0, parseInt(rampEl.value, 10) || 0);
        if (softEl && e.target === softEl) st.soft = parseFloat(softEl.value);
        render();
      }
    });
    card.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-cb-add]') : null;
      if (!b) return;
      var key = b.getAttribute('data-cb-add');
      var n = 0;
      while (q('[data-cb="' + key + '.' + n + '.value"]')) n++;
      var host = b.closest('.mt-plot').querySelector('.mt-cb-rows');
      var div = document.createElement('div');
      div.className = 'mt-cb-row';
      div.innerHTML = '<input class="mt-inp" style="direction:' + (M.isEn() ? 'ltr' : 'rtl') + ';font-family:Cairo" data-cb="' + key + '.' + n + '.label" value="' + T('بند إضافي', 'extra line') + '">' +
        '<input class="mt-inp" inputmode="decimal" data-cb="' + key + '.' + n + '.value" value="" placeholder="0">';
      host.appendChild(div);
      render();
    });
    M.on(q('[data-cb-example]'), 'click', function () { fillDefaults(); render(); });
    M.on(q('[data-cb-clear]'), 'click', function () { qa('[data-cb$=".value"]').forEach(function (el) { el.value = ''; }); render(); });
    M.on(q('[data-copy]'), 'click', function () {
      var txt = card.getAttribute('data-result') || '';
      if (navigator.clipboard) navigator.clipboard.writeText(txt);
      var self = this, old = self.innerHTML;
      self.textContent = T('اتنسخ', 'Copied');
      setTimeout(function () { self.innerHTML = old; }, 1600);
    });
    M.on(q('[data-print]'), 'click', function () { window.print(); });
    document.addEventListener('langchange', function () { buildForm(); render(); });
    render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();
