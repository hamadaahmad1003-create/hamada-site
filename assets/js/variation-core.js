/*!
 * variation-core.js — variation, normality and capability engine
 * Models: descriptive statistics, Anderson-Darling normality, process capability
 * (within and overall), confidence intervals, individuals / moving-range chart,
 * histogram with normal overlay, normal probability plot.
 * Pure functions (window.VariationCore, module.exports in Node).
 * The legacy API analyze(target, tol, list) is kept for older pages.
 */
(function (root, factory) {
  var L = (typeof require === 'function' && typeof module !== 'undefined') ? require('./lab-dist.js') : root.LabDist;
  var api = factory(L);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.VariationCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (L) {
  'use strict';
  function clean(list) {
    return (list || []).map(function (v) { return typeof v === 'number' ? v : parseFloat(v); })
      .filter(function (v) { return isFinite(v); });
  }
  function mean(a) { return L.mean(a); }
  function stdev(a) { return L.sd(a, 1); }

  /* ---------------- descriptive statistics ---------------- */
  function describe(x) {
    var n = x.length;
    if (!n) return { n: 0 };
    var s = L.sd(x, 1), mn = Math.min.apply(null, x), mx = Math.max.apply(null, x);
    var q1 = L.quantile(x, .25), md = L.median(x), q3 = L.quantile(x, .75);
    return {
      n: n, mean: L.mean(x), sd: s, se: n > 1 ? s / Math.sqrt(n) : NaN,
      min: mn, q1: q1, median: md, q3: q3, max: mx, range: mx - mn, iqr: q3 - q1,
      skew: L.skew(x), kurt: L.kurt(x),
      cv: L.mean(x) ? s / Math.abs(L.mean(x)) : NaN
    };
  }

  /* ---------------- normality ---------------- */
  function normality(x) { return L.adTest(x); }

  /* probability plot points: value vs normal score, with the fitted line */
  function probPlot(x) {
    var xs = x.slice().sort(function (a, b) { return a - b; }), n = xs.length;
    var pts = xs.map(function (v, i) {
      var p = (i + 1 - 0.375) / (n + 0.25);
      return { x: v, z: L.ninv(p), p: p };
    });
    var mz = 0, mx = 0, i;
    for (i = 0; i < n; i++) { mz += pts[i].z; mx += pts[i].x; }
    mz /= n; mx /= n;
    var sxy = 0, szz = 0;
    for (i = 0; i < n; i++) { sxy += (pts[i].z - mz) * (pts[i].x - mx); szz += (pts[i].z - mz) * (pts[i].z - mz); }
    var slope = szz > 0 ? sxy / szz : NaN, inter = mx - slope * mz;
    return { points: pts, slope: slope, intercept: inter, n: n };
  }

  /* ---------------- histogram ---------------- */
  function histogram(x, opt) {
    opt = opt || {};
    var n = x.length;
    if (!n) return { bins: [], width: 0, lo: 0, hi: 0 };
    var dlo = Math.min.apply(null, x), dhi = Math.max.apply(null, x);
    var lo = dlo, hi = dhi;
    if (opt.lsl !== undefined && isFinite(opt.lsl)) lo = Math.min(lo, opt.lsl);
    if (opt.usl !== undefined && isFinite(opt.usl)) hi = Math.max(hi, opt.usl);
    var span = dhi - dlo;
    if (!(span > 0)) span = Math.abs(dhi) * 0.1 || 1;
    var targetBins = opt.bins || 12;
    var w = niceWidth(span / targetBins);
    var start = Math.floor(lo / w) * w;
    var nb = Math.ceil((hi - start) / w);
    while (nb > 44) { w = w * 2; start = Math.floor(lo / w) * w; nb = Math.ceil((hi - start) / w); }
    var counts = new Array(nb).fill(0), i, b;
    for (i = 0; i < n; i++) {
      b = Math.floor((x[i] - start) / w);
      if (b < 0) b = 0; if (b >= nb) b = nb - 1;
      counts[b]++;
    }
    var bins = counts.map(function (c, j) { return { lo: start + j * w, hi: start + (j + 1) * w, c: c }; });
    return { bins: bins, width: w, lo: start, hi: start + nb * w };
  }
  function niceWidth(w) {
    if (!(w > 0)) return 1;
    var e = Math.pow(10, Math.floor(Math.log(w) / Math.LN10)), f = w / e;
    var m = f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10;
    return m * e;
  }

  /* ---------------- capability ---------------- */
  /**
   * opts = {x:[numbers], lsl, usl, target, k:subgroup size, within:'pooled'|'rbar'|'sbar'|'mr', conf:0.95}
   * Subgroups are taken in entry order (as Minitab does for a column + subgroup size).
   */
  function capability(opts) {
    var x = clean(opts.x), k = Math.max(1, Math.round(opts.k || 1));
    var n = x.length;
    var lsl = isFinite(opts.lsl) ? +opts.lsl : null;
    var usl = isFinite(opts.usl) ? +opts.usl : null;
    var target = isFinite(opts.target) ? +opts.target : (lsl !== null && usl !== null ? (lsl + usl) / 2 : null);
    var conf = opts.conf || 0.95;
    var out = { n: n, k: k, lsl: lsl, usl: usl, target: target, conf: conf, ok: n >= 2 };
    if (!out.ok) return out;

    var groups = [], i;
    if (k > 1) {
      for (i = 0; i + k <= n; i += k) groups.push(x.slice(i, i + k));
    } else {
      groups = x.map(function (v) { return [v]; });
    }
    var grand = L.mean(x), sOverall = L.sd(x, 1);
    out.mean = grand; out.sd = sOverall; out.groups = groups.length;
    out.usedN = k > 1 ? groups.length * k : n;
    if (k > 1 && out.usedN !== n) out.dropped = n - out.usedN;

    /* within sigma */
    var method = opts.within || (k > 1 ? 'pooled' : 'mr');
    var sigmaW = NaN, dfW = NaN, extra = {};
    var ranges = groups.map(function (g) { return Math.max.apply(null, g) - Math.min.apply(null, g); });
    var sds = groups.map(function (g) { return L.sd(g, 1); });
    var rBar = L.mean(ranges), sBar = L.mean(sds);
    var c = L.consts(k);
    if (k === 1) {
      var mr = [], j;
      for (j = 1; j < n; j++) mr.push(Math.abs(x[j] - x[j - 1]));
      var mrBar = L.mean(mr);
      sigmaW = mrBar / 1.128;                 // d2 for n = 2
      dfW = n - 1;
      extra.mrBar = mrBar;
      method = 'mr';
    } else if (method === 'rbar') {
      sigmaW = c ? rBar / c.d2 : NaN; dfW = groups.length * (k - 1) * 0.9;
    } else if (method === 'sbar') {
      sigmaW = c ? sBar / c.c4 : NaN; dfW = groups.length * (k - 1) * 0.9;
    } else {
      var ss = 0, df = 0;
      groups.forEach(function (g) { ss += (g.length - 1) * Math.pow(L.sd(g, 1), 2); df += g.length - 1; });
      sigmaW = Math.sqrt(ss / df); dfW = df; method = 'pooled';
    }
    out.within = method; out.withinSigma = sigmaW; out.withinDf = dfW;
    out.rBar = rBar; out.sBar = sBar; out.rBarSigma = c && k > 1 ? rBar / c.d2 : null;

    /* indices */
    function idx(sig) {
      var o = {};
      if (!(sig > 0)) return o;
      if (lsl !== null && usl !== null) o.cp = (usl - lsl) / (6 * sig);
      if (usl !== null) o.cpu = (usl - grand) / (3 * sig);
      if (lsl !== null) o.cpl = (grand - lsl) / (3 * sig);
      o.cpk = minDef(o.cpu, o.cpl);
      return o;
    }
    function minDef(a, b) {
      if (isFinite(a) && isFinite(b)) return Math.min(a, b);
      if (isFinite(a)) return a;
      if (isFinite(b)) return b;
      return null;
    }
    var W = idx(sigmaW), O = idx(sOverall);
    out.cp = W.cp; out.cpu = W.cpu; out.cpl = W.cpl; out.cpk = W.cpk;
    out.pp = O.cp; out.ppu = O.cpu; out.ppl = O.cpl; out.ppk = O.cpk;
    if (lsl !== null && usl !== null && sOverall > 0) {
      out.cpm = (usl - lsl) / (6 * Math.sqrt(sOverall * sOverall + Math.pow(grand - target, 2)));
    }

    /* ppm and Z */
    function ppm(sig) {
      if (!(sig > 0)) return { below: 0, above: 0, total: 0 };
      var below = lsl !== null ? L.ncdf((lsl - grand) / sig) * 1e6 : 0;
      var above = usl !== null ? L.ncdf((grand - usl) / sig) * 1e6 : 0;
      return { below: below, above: above, total: below + above };
    }
    out.ppmWithin = ppm(sigmaW); out.ppmOverall = ppm(sOverall);
    var obs = { below: 0, above: 0, total: 0 };
    x.forEach(function (v) { if (lsl !== null && v < lsl) obs.below++; if (usl !== null && v > usl) obs.above++; });
    obs.total = obs.below + obs.above;
    obs.belowPct = n ? obs.below / n : 0; obs.abovePct = n ? obs.above / n : 0; obs.totalPct = n ? obs.total / n : 0;
    out.observed = obs;
    out.zWithin = { usl: usl !== null && sigmaW > 0 ? (usl - grand) / sigmaW : null, lsl: lsl !== null && sigmaW > 0 ? (grand - lsl) / sigmaW : null };
    out.zOverall = { usl: usl !== null && sOverall > 0 ? (usl - grand) / sOverall : null, lsl: lsl !== null && sOverall > 0 ? (grand - lsl) / sOverall : null };
    out.zBenchWithin = minDef(out.zWithin.usl, out.zWithin.lsl);
    out.zBenchOverall = minDef(out.zOverall.usl, out.zOverall.lsl);

    /* confidence intervals */
    var z = L.ninv(1 - (1 - conf) / 2);
    out.zCrit = z;
    if (isFinite(out.cp) && out.cp > 0 && dfW > 1) {
      out.cpCI = [out.cp * Math.sqrt(L.chi2inv((1 - conf) / 2, dfW) / dfW),
                  out.cp * Math.sqrt(L.chi2inv(1 - (1 - conf) / 2, dfW) / dfW)];
    }
    function approxCI(val, nn) {
      if (!isFinite(val) || !(nn > 2) || !(val > 0)) return null;
      var se = Math.sqrt(1 / (9 * nn) + val * val / (2 * (nn - 1)));
      return [val - z * se, val + z * se];
    }
    out.cpkCI = approxCI(out.cpk, n);
    out.ppCI = out.pp ? [out.pp * Math.sqrt(L.chi2inv((1 - conf) / 2, n - 1) / (n - 1)),
                         out.pp * Math.sqrt(L.chi2inv(1 - (1 - conf) / 2, n - 1) / (n - 1))] : null;
    out.ppkCI = approxCI(out.ppk, n);
    out.meanCI = n > 1 ? [grand - L.tinv(1 - (1 - conf) / 2, n - 1) * sOverall / Math.sqrt(n),
                          grand + L.tinv(1 - (1 - conf) / 2, n - 1) * sOverall / Math.sqrt(n)] : null;
    out.sdCI = n > 1 ? [Math.sqrt((n - 1) * sOverall * sOverall / L.chi2inv(1 - (1 - conf) / 2, n - 1)),
                       Math.sqrt((n - 1) * sOverall * sOverall / L.chi2inv((1 - conf) / 2, n - 1))] : null;
    out.tCrit = n > 1 ? L.tinv(1 - (1 - conf) / 2, n - 1) : null;

    /* stability from the individuals chart */
    var im = imr(k === 1 ? x : flatten(groups));
    out.inControl = { outI: im.outI.length, outMR: im.outMR.length, ok: im.outI.length === 0 && im.outMR.length === 0 };

    /* verdict */
    out.verdict = verdict(out);
    return out;
  }
  function flatten(groups) {
    var o = [];
    groups.forEach(function (g) { o = o.concat(g); });
    return o;
  }
  function verdict(r) {
    if (!r.ok) return { level: 'neutral', key: 'empty' };
    var cpk = r.cpk, ppk = r.ppk;
    var cap = isFinite(cpk) ? (cpk >= 1.67 ? 'excellent' : cpk >= 1.33 ? 'capable' : cpk >= 1 ? 'marginal' : 'not') : null;
    var centered = isFinite(r.cp) && isFinite(cpk) ? (r.cp - cpk) : null;
    var gap = isFinite(r.cp) && isFinite(ppk) && r.cp > 0 ? (r.cp - r.ppk) / r.cp : null;
    var level = 'ok';
    if (cap === 'not' || (isFinite(ppk) && ppk < 1)) level = 'bad';
    else if (cap === 'marginal' || (centered !== null && centered > 0.33) || !r.inControl.ok) level = 'warn';
    return {
      level: level, cap: cap, centered: centered, gap: gap,
      shifted: centered !== null && centered > 0.2,
      spreadProblem: isFinite(r.cp) && r.cp < 1.33,
      widerThanTol: isFinite(r.cp) && r.cp < 1,
      tight: isFinite(r.cp) && r.cp >= 1.33,
      offCenter: isFinite(cpk) && isFinite(r.cp) && r.cp > 0 && (r.cp - cpk) / r.cp > 0.2
    };
  }

  /* ---------------- individuals / moving range ---------------- */
  function imr(x) {
    var n = x.length, mr = [], i;
    for (i = 1; i < n; i++) mr.push(Math.abs(x[i] - x[i - 1]));
    var mrBar = mr.length ? L.mean(mr) : 0;
    var cl = L.mean(x);
    var ucl = cl + 2.66 * mrBar, lcl = cl - 2.66 * mrBar;
    var mrUCL = 3.267 * mrBar, mrLCL = 0;
    var outI = [], outMR = [];
    for (i = 0; i < n; i++) if (x[i] > ucl || x[i] < lcl) outI.push(i);
    for (i = 0; i < mr.length; i++) if (mr[i] > mrUCL) outMR.push(i);
    /* runs: 9 points on one side (Nelson rule 2) */
    var runs = [], side = 0, len = 0;
    for (i = 0; i < n; i++) {
      var s = x[i] > cl ? 1 : x[i] < cl ? -1 : 0;
      if (s !== 0 && s === side) len++; else { side = s; len = s === 0 ? 0 : 1; }
      if (len >= 9) { runs.push({ end: i, len: len }); }
    }
    return { mr: mr, mrBar: mrBar, cl: cl, ucl: ucl, lcl: lcl, mrUCL: mrUCL, mrLCL: mrLCL,
      outI: outI, outMR: outMR, runs: runs, n: n };
  }

  /* ---------------- legacy API (older pages) ---------------- */
  function analyze(target, tol, list) {
    var a = clean(list), n = a.length;
    var t = isFinite(target) ? +target : 0, tl = isFinite(tol) ? Math.abs(+tol) : 0;
    var usl = t + tl, lsl = t - tl;
    var m = mean(a), sdv = stdev(a);
    var max = n ? Math.max.apply(null, a) : 0, min = n ? Math.min.apply(null, a) : 0;
    var over = 0, under = 0, i;
    for (i = 0; i < n; i++) { if (a[i] > usl) over++; else if (a[i] < lsl) under++; }
    var cp = sdv > 0 ? (usl - lsl) / (6 * sdv) : null;
    var cpk = sdv > 0 ? Math.min(usl - m, m - lsl) / (3 * sdv) : null;
    return {
      n: n, target: t, tol: tl, usl: usl, lsl: lsl, mean: m, stdev: sdv, max: max, min: min,
      range: n ? max - min : 0, over: over, under: under, defects: over + under,
      pctOver: n ? over / n : 0, pctUnder: n ? under / n : 0, pctDefect: n ? (over + under) / n : 0,
      cp: cp, cpk: cpk, meanGap: m - t, meanInside: n ? (m <= usl && m >= lsl) : false,
      stable: n > 0 && (over + under) === 0,
      verdict: n === 0 ? 'empty' : ((over + under) === 0 ? 'stable' : 'risk')
    };
  }

  return {
    describe: describe, normality: normality, capability: capability, probPlot: probPlot,
    histogram: histogram, imr: imr, analyze: analyze, mean: mean, stdev: stdev, clean: clean,
    niceWidth: niceWidth
  };
});
