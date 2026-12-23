/*!
 * path-core.js — problem-solving path engine (lab-path)
 * Pure functions, no DOM: window.PathCore / module.exports.
 *
 * Nine steps, each with the fields that make it a step and not a note:
 * capture · define · map · causes · roots · solutions · plan · verify · close.
 * The engine scores completion (weighted), ranks causes by frequency x impact,
 * scores a weighted decision matrix, and runs the before/after comparison
 * (Welch t, mean-difference interval, Cp/Cpk before and after).
 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.PathCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var STEPS = [
    { key: 'capture', w: 8, ar: 'الالتقاط', en: 'Capture', req: ['problem', 'where', 'when'] },
    { key: 'define', w: 12, ar: 'التعريف', en: 'Define', req: ['statement', 'metric', 'target'] },
    { key: 'map', w: 10, ar: 'الخريطة', en: 'Map', req: ['flow'] },
    { key: 'causes', w: 12, ar: 'الأسباب', en: 'Causes', req: ['causes'] },
    { key: 'roots', w: 14, ar: 'الجذور', en: 'Roots', req: ['root', 'evidence'] },
    { key: 'solutions', w: 14, ar: 'الحلول', en: 'Solutions', req: ['solutions'] },
    { key: 'plan', w: 10, ar: 'الخطة', en: 'Plan', req: ['owner', 'due'] },
    { key: 'verify', w: 12, ar: 'التحقق', en: 'Verify', req: ['before', 'after'] },
    { key: 'close', w: 8, ar: 'الإغلاق', en: 'Close', req: ['result'] }
  ];

  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : NaN; }
  function mean(a) { return a.length ? a.reduce(function (s, v) { return s + v; }, 0) / a.length : NaN; }
  function sd(a) {
    if (a.length < 2) return NaN;
    var m = mean(a);
    return Math.sqrt(a.reduce(function (s, v) { return s + (v - m) * (v - m); }, 0) / (a.length - 1));
  }
  function parseList(v) {
    if (Array.isArray(v)) return v.map(num).filter(isFinite);
    return String(v || '').split(/[\s,;]+/).map(num).filter(isFinite);
  }
  function filled(v) {
    if (v === null || v === undefined) return false;
    if (Array.isArray(v)) return v.length > 0;
    return String(v).trim().length > 0;
  }

  function completion(state) {
    state = state || {};
    var total = 0, got = 0;
    var steps = STEPS.map(function (s) {
      var have = s.req.filter(function (k) { return filled(state[k]); }).length;
      total += s.w;
      got += s.w * (have / s.req.length);
      return { key: s.key, ar: s.ar, en: s.en, w: s.w, have: have, need: s.req.length, done: have === s.req.length };
    });
    return { steps: steps, pct: total ? got / total : 0, closed: steps.every(function (s) { return s.done; }) };
  }

  function causes(list) {
    var rows = (list || []).map(function (c, i) {
      var fq = num(c.freq), im = num(c.impact);
      return { i: i, name: String(c.name || '').trim(), freq: isFinite(fq) ? fq : 0, impact: isFinite(im) ? im : 0 };
    }).filter(function (r) { return r.name; });
    rows.forEach(function (r) { r.score = r.freq * r.impact; });
    rows.sort(function (a, b) { return b.score - a.score; });
    var tot = rows.reduce(function (a, r) { return a + r.score; }, 0), cum = 0;
    rows.forEach(function (r) { r.share = tot > 0 ? r.score / tot : 0; cum += r.share; r.cum = cum; });
    return { rows: rows, total: tot, top: rows[0] || null, count80: rows.filter(function (r) { return r.cum <= 0.8; }).length || 1 };
  }

  function matrix(criteria, solutions) {
    var crit = (criteria || []).map(function (c) { return { name: c.name, w: Math.max(0, num(c.w) || 0) }; });
    var wsum = crit.reduce(function (a, c) { return a + c.w; }, 0);
    crit.forEach(function (c) { c.norm = wsum > 0 ? c.w / wsum : 0; });
    var sols = (solutions || []).map(function (s) {
      var scores = crit.map(function (c, i) { return Math.max(0, Math.min(5, num(s.scores && s.scores[i]) || 0)); });
      var total = scores.reduce(function (a, v, i) { return a + v * crit[i].norm; }, 0);
      return { name: String(s.name || '').trim() || '—', scores: scores, total: total };
    });
    var ranked = sols.slice().sort(function (a, b) { return b.total - a.total; });
    ranked.forEach(function (r, i) { r.rank = i + 1; });
    return { criteria: crit, wsum: wsum, rows: ranked, best: ranked[0] || null };
  }

  /* ---------- Welch t and its interval ---------- */
  function lgamma(x) {
    var c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
    var y = x, t = x + 5.5;
    t -= (x + 0.5) * Math.log(t);
    var ser = 1.000000000190015;
    for (var j = 0; j < 6; j++) ser += c[j] / ++y;
    return -t + Math.log(2.5066282746310005 * ser / x);
  }
  function betacf(a, b, x) {
    var MAXIT = 300, EPS = 3e-16, FPMIN = 1e-300;
    var qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    d = 1 / d;
    var h = d;
    for (var m = 1; m <= MAXIT; m++) {
      var m2 = 2 * m;
      var aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d;
      var del = d * c;
      h *= del;
      if (Math.abs(del - 1) < EPS) break;
    }
    return h;
  }
  function betai(a, b, x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    var bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
  }
  function tP(t, df) { return betai(df / 2, 0.5, df / (df + t * t)); }
  function tInv(q, df) {
    var lo = 0, hi = 300;
    for (var i = 0; i < 200; i++) {
      var mid = (lo + hi) / 2;
      if (1 - tP(mid, df) / 2 < q) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }

  function compare(before, after) {
    var b = parseList(before), a = parseList(after);
    if (b.length < 2 || a.length < 2) return { ok: false };
    var mb = mean(b), ma = mean(a), sb = sd(b), sa = sd(a);
    var vb = sb * sb / b.length, va = sa * sa / a.length, se = Math.sqrt(vb + va);
    var t = se > 0 ? (ma - mb) / se : NaN;
    var df = Math.pow(vb + va, 2) / (Math.pow(vb, 2) / (b.length - 1) + Math.pow(va, 2) / (a.length - 1));
    var p = tP(Math.abs(t), df);
    var tc = tInv(0.975, df);
    return {
      ok: true, nb: b.length, na: a.length, meanBefore: mb, meanAfter: ma, sdB: sb, sdA: sa,
      diff: ma - mb, se: se, t: t, df: df, p: p, lo: (ma - mb) - tc * se, hi: (ma - mb) + tc * se,
      significant: p < 0.05
    };
  }

  function capability(x, lsl, usl) {
    var v = parseList(x);
    if (v.length < 2) return { ok: false };
    var m = mean(v), s = sd(v);
    var hasL = isFinite(num(lsl)), hasU = isFinite(num(usl));
    var cpu = hasU ? (num(usl) - m) / (3 * s) : NaN;
    var cpl = hasL ? (m - num(lsl)) / (3 * s) : NaN;
    var cpk = Math.min(isFinite(cpu) ? cpu : Infinity, isFinite(cpl) ? cpl : Infinity);
    return { ok: true, n: v.length, mean: m, sd: s, cp: (hasL && hasU) ? (num(usl) - num(lsl)) / (6 * s) : NaN, cpu: cpu, cpl: cpl, cpk: isFinite(cpk) ? cpk : NaN };
  }

  return { STEPS: STEPS, completion: completion, causes: causes, matrix: matrix, compare: compare,
    capability: capability, mean: mean, sd: sd, num: num, parseList: parseList, tP: tP, tInv: tInv };
});
