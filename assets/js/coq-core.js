/*!
 * coq-core.js — cost of quality engine
 * Models: PAF (prevention / appraisal / internal failure / external failure),
 * COPQ, cost per unit and per good unit, group mix, hidden-cost estimate,
 * Pareto of the lines, cost of quality by product or line, trend by period with
 * a fitted improvement slope, and the economic conformance level (the prevention
 * spend that minimises prevention + failure cost).
 * Pure functions (window.CoqCore, module.exports in Node).
 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.CoqCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var GROUPS = [
    { key: 'prevention', ar: 'الوقاية', en: 'Prevention', kind: 'invest', items: [
      { ar: 'تخطيط وهندسة الجودة', en: 'Quality Planning & Engineering' },
      { ar: 'تقييم واختيار الموردين', en: 'Supplier Evaluation & Selection' },
      { ar: 'تدريب العاملين على الجودة', en: 'Employee Training (Quality Related)' },
      { ar: 'مراجعات التصميم والتحقق منه', en: 'Design Reviews & Verification' },
      { ar: 'الصيانة الوقائية للمعدات', en: 'Preventive Maintenance (Equipment)' },
      { ar: 'دراسات قدرة العمليات', en: 'Process Capability Studies' },
      { ar: 'مشروعات تحسين الجودة', en: 'Quality Improvement Projects' },
      { ar: 'بحوث السوق لاحتياجات العميل', en: 'Market Research (Customer Needs)' }
    ] },
    { key: 'appraisal', ar: 'الفحص والتقييم', en: 'Appraisal', kind: 'invest', items: [
      { ar: 'فحص المواد الواردة', en: 'Incoming Material Inspection' },
      { ar: 'الفحص أثناء التشغيل', en: 'In-Process Inspection' },
      { ar: 'اختبار المنتج النهائي', en: 'Final Product Testing' },
      { ar: 'اختبارات المعمل والمعايرة', en: 'Lab Testing & Calibration Services' },
      { ar: 'مراجعات الجودة الداخلية والخارجية', en: 'Quality Audits (Internal/External)' },
      { ar: 'تجهيزات الاختبار الميداني', en: 'Field Testing Setup' },
      { ar: 'إهلاك أجهزة الفحص', en: 'Inspection Equipment Depreciation' },
      { ar: 'متابعة الموردين', en: 'Supplier Monitoring Costs' }
    ] },
    { key: 'internal', ar: 'الفشل الداخلي', en: 'Internal Failure', kind: 'failure', items: [
      { ar: 'الهوالك (مواد وعمالة وتكاليف غير مباشرة)', en: 'Scrap (Material + Labor + Overhead)' },
      { ar: 'إعادة التشغيل والتصحيح', en: 'Rework & Rectification' },
      { ar: 'إعادة الفحص والاختبار', en: 'Re-Inspection & Re-Testing' },
      { ar: 'توقف الإنتاج بسبب مشكلة جودة', en: 'Downtime Due to Quality Issues' },
      { ar: 'فواقد الإنتاج (هدر العملية)', en: 'Yield Losses (Process Waste)' },
      { ar: 'تخفيض الدرجة (البيع كدرجة تانية)', en: 'Downgrading (Selling as Seconds)' },
      { ar: 'تحليل أسباب الفشل', en: 'Failure Analysis (Root Cause)' },
      { ar: 'وقت العاملين في اجتماعات الفشل', en: 'Employee Time on Failure Meetings' }
    ] },
    { key: 'external', ar: 'الفشل الخارجي', en: 'External Failure', kind: 'failure', items: [
      { ar: 'مرتجعات واستبدال من العملاء', en: 'Customer Returns & Replacements' },
      { ar: 'مطالبات الضمان والإصلاحات', en: 'Warranty Claims & Repairs' },
      { ar: 'معالجة الشكاوى والتحقيق فيها', en: 'Complaint Handling & Investigation' },
      { ar: 'سحب المنتج من السوق ولوجستياته', en: 'Product Recalls & Logistics' },
      { ar: 'غرامات وبنود جزاء التعاقد', en: 'Penalties & SLA Fines' },
      { ar: 'تكاليف قانونية وتعويضات', en: 'Legal Costs & Compensation' },
      { ar: 'فقد عملاء وحصة سوق', en: 'Lost Customers & Market Share' },
      { ar: 'سمعة العلامة وتكلفة استعادتها', en: 'Brand Damage & Recovery' }
    ] }
  ];
  function num(v) {
    if (v === '' || v === null || v === undefined) return 0;
    var n = parseFloat(String(v).replace(/[^\d.\-]/g, ''));
    return isFinite(n) ? n : 0;
  }
  function round(v, d) { if (!isFinite(v)) return null; var p = Math.pow(10, d === undefined ? 2 : d); return Math.round(v * p) / p; }

  /* flat list of 32 items in group order */
  function flat() {
    var out = [];
    GROUPS.forEach(function (g, gi) {
      g.items.forEach(function (it, ii) { out.push({ g: gi, key: g.key, i: ii, ar: it.ar, en: it.en }); });
    });
    return out;
  }

  function summarize(values, opts) {
    opts = opts || {};
    var sales = num(opts.sales), units = num(opts.units);
    var goodUnits = opts.goodUnits === '' || opts.goodUnits === null || opts.goodUnits === undefined ? null : num(opts.goodUnits);
    var factor = opts.factor === undefined ? 3 : num(opts.factor);
    var reduce = opts.reduce === undefined ? 0 : num(opts.reduce);
    var totals = [], i = 0;
    GROUPS.forEach(function (g) {
      var sum = 0, count = 0, peak = 0, lines = [];
      g.items.forEach(function (it) {
        var v = num(values[i]);
        lines.push(v);
        sum += v;
        if (v > 0) count++;
        if (v > peak) peak = v;
        i++;
      });
      totals.push({ key: g.key, ar: g.ar, en: g.en, kind: g.kind, total: sum, count: count, peak: peak, lines: lines });
    });
    var total = totals.reduce(function (s, g) { return s + g.total; }, 0);
    var prevention = totals[0].total, appraisal = totals[1].total, internal = totals[2].total, external = totals[3].total;
    var invest = prevention + appraisal, failure = internal + external;
    var shares = totals.map(function (g) { return total > 0 ? g.total / total : 0; });
    var copqShare = total > 0 ? failure / total : 0;
    var hidden = failure * Math.max(0, factor - 1);
    var reduction = failure * (reduce / 100);
    return {
      total: total, sales: sales, units: units, goodUnits: goodUnits,
      qci: sales > 0 ? total / sales : null,
      qciPct: sales > 0 ? total / sales * 100 : null,
      costPerUnit: units > 0 ? total / units : null,
      costPerGoodUnit: goodUnits && goodUnits > 0 ? total / goodUnits : null,
      groups: totals, shares: shares,
      prevention: prevention, appraisal: appraisal, internal: internal, external: external,
      invest: invest, failure: failure,
      investShare: total > 0 ? invest / total : null,
      failureShare: total > 0 ? failure / total : null,
      copqShare: copqShare,
      pf: invest > 0 ? failure / invest : null,
      hidden: hidden, hiddenFactor: factor,
      reduction: reduction, reducePct: reduce,
      savingsRatio: total > 0 ? reduction / total : null,
      itemsEntered: values.filter(function (v) { return num(v) !== 0; }).length
    };
  }

  /* Pareto of the 32 lines, biggest first */
  function pareto(values) {
    var f = flat(), rows = [];
    f.forEach(function (it, i) {
      var v = num(values[i]);
      if (v > 0) rows.push({ ar: it.ar, en: it.en, key: it.key, value: v });
    });
    rows.sort(function (a, b) { return b.value - a.value; });
    var total = rows.reduce(function (s, r) { return s + r.value; }, 0), cum = 0;
    rows.forEach(function (r) {
      cum += r.value;
      r.share = total > 0 ? r.value / total : 0;
      r.cum = total > 0 ? cum / total : 0;
    });
    return { rows: rows, total: total };
  }

  /* cost of quality by product or line */
  function lines(rows) {
    var out = rows.map(function (r) {
      var sales = num(r.sales), p = num(r.prevention), a = num(r.appraisal), i = num(r.internal), e = num(r.external);
      var total = p + a + i + e, fail = i + e;
      return {
        name: r.name || '', sales: sales, prevention: p, appraisal: a, internal: i, external: e,
        total: total, failure: fail, invest: p + a,
        qci: sales > 0 ? total / sales : null,
        copq: sales > 0 ? fail / sales : null
      };
    }).filter(function (r) { return r.total > 0 || r.sales > 0; });
    var t = { sales: 0, total: 0, failure: 0, prevention: 0, appraisal: 0, internal: 0, external: 0 };
    out.forEach(function (r) {
      t.sales += r.sales; t.total += r.total; t.failure += r.failure;
      t.prevention += r.prevention; t.appraisal += r.appraisal; t.internal += r.internal; t.external += r.external;
    });
    t.qci = t.sales > 0 ? t.total / t.sales : null;
    t.copq = t.sales > 0 ? t.failure / t.sales : null;
    var worst = null;
    out.forEach(function (r) { if (r.qci !== null && (!worst || r.qci > worst.qci)) worst = r; });
    return { rows: out, totals: t, worst: worst };
  }

  /* trend by period, with the fitted slope of the CoQ ratio */
  function trend(periods) {
    var rows = periods.map(function (p, i) {
      var pv = num(p.prevention), ap = num(p.appraisal), inf = num(p.internal), ext = num(p.external), sales = num(p.sales);
      var total = pv + ap + inf + ext;
      return {
        name: p.name || ('P' + (i + 1)), prevention: pv, appraisal: ap, internal: inf, external: ext,
        total: total, failure: inf + ext, sales: sales,
        qci: sales > 0 ? total / sales : null
      };
    }).filter(function (r) { return r.total > 0 || r.sales > 0; });
    var xs = [], ys = [], n = 0;
    rows.forEach(function (r, i) { if (r.qci !== null) { xs.push(i); ys.push(r.qci); n++; } });
    var slope = null, inter = null, r2 = null;
    if (n >= 3) {
      var mx = 0, my = 0, k;
      for (k = 0; k < n; k++) { mx += xs[k]; my += ys[k]; }
      mx /= n; my /= n;
      var sxy = 0, sxx = 0, syy = 0;
      for (k = 0; k < n; k++) {
        sxy += (xs[k] - mx) * (ys[k] - my);
        sxx += (xs[k] - mx) * (xs[k] - mx);
        syy += (ys[k] - my) * (ys[k] - my);
      }
      slope = sxx > 0 ? sxy / sxx : 0;
      inter = my - slope * mx;
      r2 = sxx > 0 && syy > 0 ? (sxy * sxy) / (sxx * syy) : 0;
    }
    return { rows: rows, slope: slope, intercept: inter, r2: r2, first: rows[0] || null, last: rows[rows.length - 1] || null };
  }

  /* economic conformance level: failure = F0 * (P0/P)^e, total = P + failure */
  function optimum(cfg) {
    var p0 = Math.max(1e-9, num(cfg.p)), f0 = Math.max(0, num(cfg.f)), e = Math.max(0.05, num(cfg.e) || 0.5);
    var best = null, pts = [], i;
    var lo = Math.max(p0 * 0.1, 1e-6), hi = p0 * 12;
    for (i = 0; i <= 160; i++) {
      var P = lo * Math.pow(hi / lo, i / 160);
      var F = f0 * Math.pow(p0 / P, e);
      var total = P + F;
      pts.push({ x: P, fail: F, total: total, p: P });
      if (!best || total < best.total) best = { p: P, fail: F, total: total };
    }
    var current = { p: p0, fail: f0, total: p0 + f0 };
    return {
      points: pts, best: best, current: current, elasticity: e,
      gain: current.total - best.total,
      gainPct: current.total > 0 ? (current.total - best.total) / current.total : null,
      bestRatio: best.fail > 0 ? best.p / best.fail : null,
      currentRatio: f0 > 0 ? p0 / f0 : null
    };
  }

  return { GROUPS: GROUPS, flat: flat, summarize: summarize, pareto: pareto, lines: lines, trend: trend, optimum: optimum, num: num, round: round };
});
