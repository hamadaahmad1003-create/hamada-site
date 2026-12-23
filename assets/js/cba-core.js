/*!
 * cba-core.js — business case engine
 * Models: monthly cash-flow model with an adoption ramp, NPV, IRR, MIRR,
 * profitability index, simple and discounted payback, break-even saving,
 * one-way sensitivity (tornado) and three scenarios.
 * Pure functions (window.CbaCore, module.exports in Node).
 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.CbaCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var LINES = {
    impl: [{ ar: 'معدات وأجهزة', en: 'Equipment and hardware' }, { ar: 'تدريب', en: 'Training' },
      { ar: 'استشاري أو جهة خارجية', en: 'Outside professional' }, { ar: 'فقد إنتاج أثناء التطبيق', en: 'Lost productivity during implementation' }],
    ongoing: [{ ar: 'صيانة دورية', en: 'Ongoing maintenance' }, { ar: 'عمالة تشغيل', en: 'Operational labour' },
      { ar: 'مستهلكات ومواد', en: 'Expendables and materials' }, { ar: 'اشتراكات وتراخيص', en: 'Subscriptions and licences' }],
    monthly: [{ ar: 'خفض الهوالك', en: 'Scrap reduction', kind: 'hard' }, { ar: 'توفير وقت وعمالة', en: 'Time and labour savings', kind: 'hard' },
      { ar: 'خفض إعادة التشغيل', en: 'Rework reduction', kind: 'hard' }, { ar: 'خفض المرتجعات والشكاوى', en: 'Returns and complaints reduction', kind: 'soft' }],
    once: [{ ar: 'تخفيض المخزون', en: 'Inventory reduction' }, { ar: 'بيع أصول غير مستغلة', en: 'Sale of unneeded assets' },
      { ar: 'استرداد أو تعويضات', en: 'Recoveries and credits' }, { ar: 'إلغاء تعاقد أو التزام', en: 'Contract or obligation removed' }]
  };
  function num(v) {
    if (v === '' || v === null || v === undefined) return 0;
    var n = parseFloat(String(v).replace(/[^\d.\-]/g, ''));
    return isFinite(n) ? n : 0;
  }
  function round(v, d) { if (!isFinite(v)) return null; var p = Math.pow(10, d === undefined ? 2 : d); return Math.round(v * p) / p; }

  /* ---------------- primitives ---------------- */
  function npv(rate, flows) {
    var s = 0;
    for (var t = 0; t < flows.length; t++) s += flows[t] / Math.pow(1 + rate, t);
    return s;
  }
  function irr(flows) {
    var lo = -0.9999, hi = 10, i, f;
    function g(r) { return npv(r, flows); }
    var flo = g(lo), fhi = g(hi);
    if (!(flo * fhi < 0)) return null;
    for (i = 0; i < 200; i++) {
      var mid = (lo + hi) / 2;
      f = g(mid);
      if (Math.abs(f) < 1e-9) return mid;
      if (f * flo < 0) { hi = mid; fhi = f; } else { lo = mid; flo = f; }
    }
    return (lo + hi) / 2;
  }
  function mirr(flows, financeRate, reinvestRate) {
    var n = flows.length - 1, pvNeg = 0, fvPos = 0;
    for (var t = 0; t < flows.length; t++) {
      if (flows[t] < 0) pvNeg += flows[t] / Math.pow(1 + financeRate, t);
      else fvPos += flows[t] * Math.pow(1 + reinvestRate, n - t);
    }
    if (pvNeg === 0 || fvPos === 0) return null;
    return Math.pow(-fvPos / pvNeg, 1 / n) - 1;
  }
  function pi(rate, flows) {
    var pvPos = 0, pvNeg = 0;
    for (var t = 0; t < flows.length; t++) {
      if (flows[t] >= 0) pvPos += flows[t] / Math.pow(1 + rate, t);
      else pvNeg += -flows[t] / Math.pow(1 + rate, t);
    }
    return pvNeg > 0 ? pvPos / pvNeg : null;
  }
  function payback(flows) {
    var cum = 0;
    for (var t = 0; t < flows.length; t++) {
      var prev = cum;
      cum += flows[t];
      if (t > 0 && prev < 0 && cum >= 0) return t - 1 + (-prev) / flows[t];
    }
    return null;
  }
  function discountedPayback(rate, flows) {
    var cum = 0;
    for (var t = 0; t < flows.length; t++) {
      var d = flows[t] / Math.pow(1 + rate, t), prev = cum;
      cum += d;
      if (t > 0 && prev < 0 && cum >= 0) return t - 1 + (-prev) / d;
    }
    return null;
  }

  /* ---------------- the monthly model ---------------- */
  /**
   * cfg = { impl:[], ongoing:[], monthly:[], once:[], months, rate (annual %), rampMonths, softFactor }
   * impl/ongoing/once: arrays of numbers. monthly: array of numbers (saving per month).
   */
  function analyze(cfg) {
    var months = Math.max(1, Math.round(num(cfg.months) || 36));
    var annual = num(cfg.rate) / 100;
    var rm = Math.max(0, Math.round(num(cfg.rampMonths) || 0));
    var softFactor = cfg.softFactor === undefined ? 1 : Math.max(0, Math.min(1, num(cfg.softFactor)));
    var impl = (cfg.impl || []).reduce(function (s, v) { return s + num(v); }, 0);
    var ongoing = (cfg.ongoing || []).reduce(function (s, v) { return s + num(v); }, 0);
    var once = (cfg.once || []).reduce(function (s, v) { return s + num(v); }, 0);
    var hard = 0, soft = 0;
    (cfg.monthly || []).forEach(function (v, i) {
      var kind = cfg.monthlyKind && cfg.monthlyKind[i] ? cfg.monthlyKind[i] : 'hard';
      if (kind === 'soft') soft += num(v); else hard += num(v);
    });
    var full = hard + soft * softFactor;
    var flows = [], cum = [], dcum = [], netMonthly = [], rateM = Math.pow(1 + annual, 1 / 12) - 1, t, d;
    var first = -impl + once;
    flows.push(first);
    cum.push(first);
    dcum.push(first);
    for (t = 1; t <= months; t++) {
      var factor = rm > 0 ? Math.min(1, t / rm) : 1;
      var net = full * factor - ongoing;
      netMonthly.push(net);
      flows.push(net);
      cum.push(cum[cum.length - 1] + net);
      dcum.push(dcum[dcum.length - 1] + net / Math.pow(1 + rateM, t));
    }
    var v = npv(rateM, flows);
    var irrM = irr(flows);
    var out = {
      months: months, annualRate: annual, rateM: rateM, ramp: rm, softFactor: softFactor,
      impl: impl, ongoing: ongoing, once: once, hard: hard, soft: soft, fullMonthly: full,
      netMonthlyFull: full - ongoing, flows: flows, cum: cum, dcum: dcum, netMonthly: netMonthly,
      npv: v, irrM: irrM, irrY: irrM === null ? null : Math.pow(1 + irrM, 12) - 1,
      mirrY: (function () { var m = mirr(flows, rateM, rateM); return m === null ? null : Math.pow(1 + m, 12) - 1; })(),
      pi: pi(rateM, flows),
      payback: payback(flows), discPayback: discountedPayback(rateM, flows),
      firstYearNet: cum[Math.min(12, months)],
      totalUndiscounted: cum[cum.length - 1],
      bcr: null,
      breakEvenMonthly: null
    };
    out.bcr = out.pi;
    /* break-even: the monthly saving that makes NPV zero */
    var need = -first;
    var pvAnnuity = 0;
    for (t = 1; t <= months; t++) pvAnnuity += 1 / Math.pow(1 + rateM, t);
    if (pvAnnuity > 0) out.breakEvenMonthly = (need / pvAnnuity) + ongoing;
    out.verdict = verdict(out);
    return out;
  }
  function verdict(r) {
    var ok = r.npv > 0 && (r.payback !== null) && (r.irrY === null || r.irrY > r.annualRate);
    var level = 'ok', key = 'ok';
    if (!(r.npv > 0)) { level = 'bad'; key = 'npv'; }
    else if (r.payback === null || r.payback > r.months * 0.6) { level = 'warn'; key = 'payback'; }
    else if (r.soft > 0 && r.hard === 0) { level = 'warn'; key = 'soft'; }
    return { level: level, key: key, ok: ok };
  }

  /* ---------------- sensitivity and scenarios ---------------- */
  function sensitivity(base, delta) {
    delta = delta === undefined ? 0.2 : delta;
    var rows = [];
    function push(name, cfg) {
      var r = analyze(cfg);
      rows.push({ name: name, npv: r.npv, delta: r.npv - base.npv });
    }
    function scale(arr, k) { return (arr || []).map(function (v) { return num(v) * k; }); }
    push('implementation cost', { impl: scale(base.implArr, 1 + delta), ongoing: base.ongoingArr, monthly: base.monthlyArr, monthlyKind: base.monthlyKind, once: base.onceArr, months: base.months, rate: base.annualRate * 100, rampMonths: base.ramp, softFactor: base.softFactor });
    push('ongoing cost', { impl: base.implArr, ongoing: scale(base.ongoingArr, 1 + delta), monthly: base.monthlyArr, monthlyKind: base.monthlyKind, once: base.onceArr, months: base.months, rate: base.annualRate * 100, rampMonths: base.ramp, softFactor: base.softFactor });
    push('monthly savings', { impl: base.implArr, ongoing: base.ongoingArr, monthly: scale(base.monthlyArr, 1 - delta), monthlyKind: base.monthlyKind, once: base.onceArr, months: base.months, rate: base.annualRate * 100, rampMonths: base.ramp, softFactor: base.softFactor });
    push('discount rate', { impl: base.implArr, ongoing: base.ongoingArr, monthly: base.monthlyArr, monthlyKind: base.monthlyKind, once: base.onceArr, months: base.months, rate: base.annualRate * 100 * (1 + delta), rampMonths: base.ramp, softFactor: base.softFactor });
    if (base.soft > 0) {
      push('soft savings counted', { impl: base.implArr, ongoing: base.ongoingArr, monthly: base.monthlyArr, monthlyKind: base.monthlyKind, once: base.onceArr, months: base.months, rate: base.annualRate * 100, rampMonths: base.ramp, softFactor: base.softFactor === 1 ? 0 : 1 });
    }
    rows.sort(function (a, b) { return Math.abs(b.delta) - Math.abs(a.delta); });
    return { rows: rows, delta: delta, base: base.npv };
  }
  function scenarios(base) {
    function cfg(implK, savK, rateK) {
      return {
        impl: (base.implArr || []).map(function (v) { return num(v) * implK; }),
        ongoing: (base.ongoingArr || []).map(function (v) { return num(v) * implK; }),
        monthly: (base.monthlyArr || []).map(function (v) { return num(v) * savK; }),
        monthlyKind: base.monthlyKind, once: base.onceArr, months: base.months,
        rate: base.annualRate * 100 * rateK, rampMonths: base.ramp, softFactor: base.softFactor
      };
    }
    return [
      { name: 'pessimistic', cfg: cfg(1.2, 0.8, 1.2), r: analyze(cfg(1.2, 0.8, 1.2)) },
      { name: 'base', cfg: cfg(1, 1, 1), r: analyze(cfg(1, 1, 1)) },
      { name: 'optimistic', cfg: cfg(0.9, 1.1, 0.9), r: analyze(cfg(0.9, 1.1, 0.9)) }
    ];
  }
  function npvCurve(base, maxRate) {
    var pts = [], r, top = maxRate || Math.max(0.3, (base.irrY || 0.3) * 1.6);
    for (var i = 0; i <= 60; i++) {
      var annual = top * i / 60;
      var rateM = Math.pow(1 + annual, 1 / 12) - 1;
      pts.push({ rate: annual, npv: npv(rateM, base.flows) });
    }
    return pts;
  }

  /* ---------------- legacy single-model API ---------------- */
  function caseCalc(rows, opts) {
    opts = opts || {};
    var groups = { impl: [], ongoing: [], monthly: [], once: [] };
    (rows || []).forEach(function (r) {
      if (!groups[r.group]) groups[r.group] = [];
      groups[r.group].push(num(r.value));
    });
    var kinds = (rows || []).filter(function (r) { return r.group === 'monthly'; }).map(function (r) { return r.kind || 'hard'; });
    var a = analyze({
      impl: groups.impl, ongoing: groups.ongoing, monthly: groups.monthly, monthlyKind: kinds, once: groups.once,
      months: opts.months || 36, rate: opts.rate || 12, rampMonths: opts.ramp || 0, softFactor: opts.softFactor === undefined ? 1 : opts.softFactor
    });
    a.implArr = groups.impl; a.ongoingArr = groups.ongoing; a.monthlyArr = groups.monthly; a.onceArr = groups.once;
    return a;
  }

  return {
    LINES: LINES, npv: npv, irr: irr, mirr: mirr, pi: pi, payback: payback, discountedPayback: discountedPayback,
    analyze: analyze, sensitivity: sensitivity, scenarios: scenarios, npvCurve: npvCurve, caseCalc: caseCalc, num: num, round: round
  };
});
