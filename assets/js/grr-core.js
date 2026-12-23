/*!
 * grr-core.js — measurement systems analysis engine
 * Models: two-way ANOVA (with or without the part x appraiser interaction),
 * AIAG average-and-range method, component-variance method, number of distinct
 * categories, %Tolerance, and attribute agreement analysis (within appraiser,
 * between appraisers, against a standard, with Cohen's and Fleiss' kappa).
 * Pure functions (window.HAGR, module.exports in Node).
 */
(function (root, factory) {
  var L = (typeof require === 'function' && typeof module !== 'undefined') ? require('./lab-dist.js') : root.LabDist;
  var api = factory(L);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.HAGR = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (L) {
  'use strict';
  var K1 = { 2: 0.8862, 3: 0.5908, 4: 0.4857, 5: 0.4299 };
  var K2 = { 2: 0.7071, 3: 0.5231 };
  var K3 = { 2: 0.7071, 3: 0.5231, 4: 0.4467, 5: 0.4030, 6: 0.3742, 7: 0.3534, 8: 0.3375, 9: 0.3249, 10: 0.3146 };
  var A2 = { 2: 1.88, 3: 1.023, 4: 0.729, 5: 0.577 };
  var D3 = { 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 };
  var D4 = { 2: 3.27, 3: 2.58, 4: 2.28, 5: 2.11 };
  var D2S = { 1: { 2: 1.41, 3: 1.91, 4: 2.24, 5: 2.48, 6: 2.67, 7: 2.83, 8: 2.96, 9: 3.08, 10: 3.18 },
    2: { 2: 1.28, 3: 1.81, 4: 2.15, 5: 2.40, 6: 2.60, 7: 2.77, 8: 2.91, 9: 3.02, 10: 3.13 },
    3: { 2: 1.23, 3: 1.77, 4: 2.12, 5: 2.38, 6: 2.58, 7: 2.75, 8: 2.89, 9: 3.01, 10: 3.11 },
    4: { 2: 1.21, 3: 1.75, 4: 2.11, 5: 2.37, 6: 2.57, 7: 2.74, 8: 2.88, 9: 3.00, 10: 3.10 },
    5: { 2: 1.19, 3: 1.74, 4: 2.10, 5: 2.36, 6: 2.56, 7: 2.73, 8: 2.87, 9: 2.99, 10: 3.10 },
    6: { 2: 1.18, 3: 1.73, 4: 2.09, 5: 2.35, 6: 2.56, 7: 2.73, 8: 2.87, 9: 2.99, 10: 3.10 },
    7: { 2: 1.17, 3: 1.73, 4: 2.09, 5: 2.35, 6: 2.55, 7: 2.72, 8: 2.87, 9: 2.99, 10: 3.10 },
    8: { 2: 1.17, 3: 1.72, 4: 2.08, 5: 2.35, 6: 2.55, 7: 2.72, 8: 2.87, 9: 2.98, 10: 3.09 },
    9: { 2: 1.16, 3: 1.72, 4: 2.08, 5: 2.34, 6: 2.55, 7: 2.72, 8: 2.86, 9: 2.98, 10: 3.09 },
    10: { 2: 1.16, 3: 1.72, 4: 2.08, 5: 2.34, 6: 2.55, 7: 2.72, 8: 2.86, 9: 2.98, 10: 3.09 },
    big: { 2: 1.128, 3: 1.693, 4: 2.059, 5: 2.326, 6: 2.534, 7: 2.704, 8: 2.847, 9: 2.970, 10: 3.078 } };
  var D2_RANGE = { 1: 1.41, 2: 1.28, 3: 1.23, 4: 1.21, 5: 1.19, 6: 1.18, 7: 1.17, 8: 1.17, 9: 1.16, 10: 1.16, 11: 1.16, 12: 1.15, 13: 1.15, 14: 1.15, 15: 1.15 };

  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : NaN; }
  function mean(a) { return L.mean(a); }
  function range(a) {
    var mn = Infinity, mx = -Infinity, i;
    for (i = 0; i < a.length; i++) { if (isNaN(a[i])) continue; if (a[i] < mn) mn = a[i]; if (a[i] > mx) mx = a[i]; }
    return mx === -Infinity ? NaN : mx - mn;
  }
  function sd(a) { return L.sd(a, 1); }
  function d2star(g, m) {
    m = Math.round(m); if (m < 2) m = 2; if (m > 10) m = 10;
    var row = g > 10 ? D2S.big : (D2S[g] || D2S.big);
    return row[m];
  }
  function dims(data) {
    var a = data ? data.length : 0;
    var n = a && data[0] ? data[0].length : 0;
    var p = n && data[0][0] ? data[0][0].length : 0;
    return { a: a, n: n, p: p };
  }

  /* ---------------- two-way ANOVA ---------------- */
  function anova(data, opt) {
    opt = opt || {};
    var withInt = opt.interaction !== false;
    var d = dims(data), a = d.a, n = d.n, p = d.p;
    var out = { a: a, n: n, p: p, interaction: withInt, ok: a >= 2 && n >= 2 && p >= 2 };
    if (!out.ok) return out;
    var i, j, k, sum = 0, cnt = 0;
    var appMean = [], partMean = [], cellMean = [], cellRange = [], partAll = [];
    var partSums = [], partCnts = [];
    for (k = 0; k < p; k++) { partSums.push(0); partCnts.push(0); }
    for (i = 0; i < a; i++) {
      var appSum = 0, appCnt = 0;
      for (j = 0; j < n; j++) {
        var rowSum = 0;
        for (k = 0; k < p; k++) {
          var v = num(data[i][j][k]);
          if (!isFinite(v)) continue;
          sum += v; cnt++;
          rowSum += v; appSum += v; appCnt++;
          partSums[k] += v; partCnts[k]++;
        }
      }
      appMean.push(appSum / (appCnt || 1));
    }
    var grand = sum / (cnt || 1);
    for (k = 0; k < p; k++) partMean.push(partSums[k] / (partCnts[k] || 1));
    /* cell = (appraiser, part): the trials are the replicates */
    for (i = 0; i < a; i++) {
      cellMean.push([]); cellRange.push([]);
      for (k = 0; k < p; k++) {
        var cellVals = [];
        for (j = 0; j < n; j++) {
          var cv = num(data[i][j][k]);
          if (isFinite(cv)) cellVals.push(cv);
        }
        cellMean[i].push(cellVals.length ? mean(cellVals) : NaN);
        cellRange[i].push(cellVals.length ? range(cellVals) : NaN);
      }
    }
    var SSpart = 0, SSapp = 0, SSint = 0, SSerr = 0;
    for (k = 0; k < p; k++) SSpart += a * n * Math.pow(partMean[k] - grand, 2);
    for (i = 0; i < a; i++) SSapp += p * n * Math.pow(appMean[i] - grand, 2);
    for (i = 0; i < a; i++) {
      for (k = 0; k < p; k++) {
        for (j = 0; j < n; j++) {
          var v3 = num(data[i][j][k]);
          if (!isFinite(v3)) continue;
          SSerr += Math.pow(v3 - cellMean[i][k], 2);
        }
        if (isFinite(cellMean[i][k])) {
          SSint += n * Math.pow(cellMean[i][k] - appMean[i] - partMean[k] + grand, 2);
        }
      }
    }
    SSint = Math.max(0, SSint);
    var dfPart = p - 1, dfApp = a - 1, dfInt = (a - 1) * (p - 1), dfErr = a * p * (n - 1);
    var MSpart = SSpart / dfPart, MSapp = SSapp / dfApp, MSint = dfInt ? SSint / dfInt : 0, MSerr = SSerr / dfErr;
    /* error term for the Part and Appraiser tests: the interaction MS when the interaction is
       kept in the model, the pooled interaction+repeatability MS when it is pooled (df 78). */
    var ssErrP = SSint + SSerr, dfErrP = dfInt + dfErr, msErrP = ssErrP / dfErrP;
    var errMS = withInt ? MSint : msErrP, errDF = withInt ? dfInt : dfErrP;
    var table = [];
    table.push({ src: 'Part', df: dfPart, ss: SSpart, ms: MSpart, f: errMS ? MSpart / errMS : NaN, p: errMS ? L.fP(MSpart / errMS, dfPart, errDF) : NaN });
    table.push({ src: 'Appraiser', df: dfApp, ss: SSapp, ms: MSapp, f: errMS ? MSapp / errMS : NaN, p: errMS ? L.fP(MSapp / errMS, dfApp, errDF) : NaN });
    if (withInt) {
      table.push({ src: 'Appraiser*Part', df: dfInt, ss: SSint, ms: MSint, f: MSerr ? MSint / MSerr : NaN, p: MSerr ? L.fP(MSint / MSerr, dfInt, dfErr) : NaN });
      table.push({ src: 'Repeatability', df: dfErr, ss: SSerr, ms: MSerr, f: NaN, p: NaN });
    } else {
      table.push({ src: 'Repeatability (pooled)', df: dfErrP, ss: ssErrP, ms: msErrP, f: NaN, p: NaN });
    }
    var ssTot = SSpart + SSapp + SSint + SSerr;
    table.push({ src: 'Total', df: dfPart + dfApp + dfInt + dfErr, ss: ssTot, ms: NaN, f: NaN, p: NaN });
    out.table = table;
    out.grand = grand; out.appMean = appMean; out.partMean = partMean; out.cellMean = cellMean; out.cellRange = cellRange;
    out.dfPart = dfPart; out.dfApp = dfApp; out.dfInt = dfInt; out.dfErr = dfErr;

    var comp, pctBase;
    if (withInt) {
      comp = {
        repeat: MSerr,
        app: Math.max(0, (MSapp - MSint) / (p * n)),
        inter: Math.max(0, (MSint - MSerr) / n),
        part: Math.max(0, (MSpart - MSint) / (a * n))
      };
    } else {
      comp = {
        repeat: msErrP,
        app: Math.max(0, (MSapp - msErrP) / (p * n)),
        inter: 0,
        part: Math.max(0, (MSpart - msErrP) / (a * n))
      };
      out.pooledMS = msErrP; out.pooledDF = dfErrP;
    }
    comp.grr = comp.repeat + comp.app + comp.inter;
    comp.total = comp.grr + comp.part;
    out.comp = comp;
    out.sd = {
      repeat: Math.sqrt(comp.repeat), app: Math.sqrt(comp.app), inter: Math.sqrt(comp.inter),
      grr: Math.sqrt(comp.grr), part: Math.sqrt(comp.part), total: Math.sqrt(comp.total)
    };
    var tol = isFinite(opt.tolerance) && opt.tolerance > 0 ? +opt.tolerance : null;
    out.tolerance = tol;
    out.pct = {};
    ['repeat', 'app', 'inter', 'grr', 'part'].forEach(function (key) {
      out.pct[key] = {
        contribution: comp.total > 0 ? comp[key] / comp.total * 100 : NaN,
        studyVar: comp.total > 0 ? Math.sqrt(comp[key]) / Math.sqrt(comp.total) * 100 : NaN,
        tolerance: tol ? 6 * Math.sqrt(comp[key]) / tol * 100 : NaN
      };
    });
    out.ndc = comp.grr > 0 ? Math.floor(1.41 * Math.sqrt(comp.part / comp.grr)) : null;
    out.verdict = judge(out.pct.grr.studyVar, tol ? out.pct.grr.tolerance : null);
    return out;
  }
  function judge(pctStudy, pctTol) {
    var v = isFinite(pctTol) ? Math.max(pctStudy, pctTol) : pctStudy;
    if (!isFinite(v)) return { band: 'unknown', level: 'neutral' };
    if (v < 10) return { band: 'ok', level: 'ok', key: 'ok' };
    if (v <= 30) return { band: 'warn', level: 'warn', key: 'warn' };
    return { band: 'bad', level: 'bad', key: 'bad' };
  }

  /* ---------------- AIAG average and range ---------------- */
  function averageRange(data, tolerance) {
    var d = dims(data), o = d.a, n = d.n, p = d.p;
    var appAvg = [], appRange = [], partAvg = [], partRange = [];
    var i, j, k;
    for (i = 0; i < o; i++) {
      var flat = [], perTrialRanges = [];
      for (j = 0; j < n; j++) {
        var vals = [];
        for (k = 0; k < p; k++) vals.push(num(data[i][j][k]));
        perTrialRanges.push(mean(vals.map(function (v, idx) { return v; })));
        flat = flat.concat(vals);
        if (j === 0) { /* ranges are computed per part across trials below */ }
      }
      appAvg.push(mean(flat));
      // average of the ranges of each part's trials for this appraiser
      var pr = [];
      for (k = 0; k < p; k++) {
        var tv = [];
        for (j = 0; j < n; j++) tv.push(num(data[i][j][k]));
        pr.push(range(tv));
      }
      appRange.push(mean(pr));
    }
    for (k = 0; k < p; k++) {
      var col = [];
      for (i = 0; i < o; i++) for (j = 0; j < n; j++) col.push(num(data[i][j][k]));
      partAvg.push(mean(col));
    }
    var rBar = mean(appRange);
    var xDiff = Math.max.apply(null, appAvg) - Math.min.apply(null, appAvg);
    var EV = K1[n] ? K1[n] * rBar : rBar / d2star(p * o, n);
    var avInside = Math.pow(xDiff * (K2[o] || 0.5231), 2) - (EV * EV) / (p * n);
    var AV = Math.sqrt(Math.max(0, avInside));
    var GRR = Math.sqrt(EV * EV + AV * AV);
    var Rp = Math.max.apply(null, partAvg) - Math.min.apply(null, partAvg);
    var PV = K3[p] ? K3[p] * Rp : Rp / d2star(1, p);
    var TV = Math.sqrt(GRR * GRR + PV * PV);
    var pc = function (x) { return TV ? x / TV * 100 : NaN; };
    return {
      method: 'average-range', appraisers: o, trials: n, parts: p,
      appAvg: appAvg, appRange: appRange, partAvg: partAvg, rBar: rBar, xDiff: xDiff, Rp: Rp,
      EV: EV, AV: AV, GRR: GRR, PV: PV, TV: TV,
      pctEV: pc(EV), pctAV: pc(AV), pctGRR: pc(GRR), pctPV: pc(PV),
      ndc: GRR ? Math.floor(1.41 * PV / GRR) : null,
      pctTolerance: tolerance ? GRR / tolerance * 100 : null,
      judgement: judge(pc(GRR), tolerance ? GRR / tolerance * 100 : null)
    };
  }

  /* ---------------- component variance (d2*) ---------------- */
  function componentVariance(data, tolerance) {
    var d = dims(data), o = d.a, n = d.n, p = d.p;
    var appAvg = [], appRange = [], partAvg = [], i, j, k;
    for (i = 0; i < o; i++) {
      var flat = [], pr = [];
      for (j = 0; j < n; j++) {
        for (k = 0; k < p; k++) flat.push(num(data[i][j][k]));
      }
      for (k = 0; k < p; k++) {
        var tv = [];
        for (j = 0; j < n; j++) tv.push(num(data[i][j][k]));
        pr.push(range(tv));
      }
      appAvg.push(mean(flat));
      appRange.push(mean(pr));
    }
    for (k = 0; k < p; k++) {
      var col = [];
      for (i = 0; i < o; i++) for (j = 0; j < n; j++) col.push(num(data[i][j][k]));
      partAvg.push(mean(col));
    }
    var rBar = mean(appRange);
    var Ro = Math.max.apply(null, appAvg) - Math.min.apply(null, appAvg);
    var Rp = Math.max.apply(null, partAvg) - Math.min.apply(null, partAvg);
    var EV = rBar / d2star(p * o, n);
    var AV = Math.sqrt(Math.max(0, Math.pow(Ro / d2star(1, o), 2) - (EV * EV) / (n * p)));
    var GRR = Math.sqrt(EV * EV + AV * AV);
    var PV = Rp / d2star(1, p);
    var TV = Math.sqrt(EV * EV + AV * AV + PV * PV);
    var share = function (x) { return TV ? (x * x) / (TV * TV) * 100 : NaN; };
    return {
      method: 'component-variance', appraisers: o, trials: n, parts: p,
      appAvg: appAvg, appRange: appRange, partAvg: partAvg, rBar: rBar, Ro: Ro, Rp: Rp,
      EV: EV, AV: AV, GRR: GRR, PV: PV, TV: TV,
      pctEV: share(EV), pctAV: share(AV), pctGRR: share(GRR), pctPV: share(PV),
      ndc: GRR ? Math.floor(1.41 * PV / GRR) : null,
      pctTolerance: tolerance ? GRR / tolerance * 100 : null,
      judgement: judge(share(GRR), tolerance ? GRR / tolerance * 100 : null)
    };
  }

  /* ---------------- range method (two appraisers) ---------------- */
  function rangeMethod(a1, a2) {
    var p = Math.min(a1.length, a2.length), ranges = [], i;
    for (i = 0; i < p; i++) ranges.push(Math.abs(num(a1[i]) - num(a2[i])));
    var rBar = mean(ranges), d2 = D2_RANGE[p] || 1.128;
    var GRR = rBar / d2;
    var all = a1.slice(0, p).concat(a2.slice(0, p)).map(num);
    var s = sd(all);
    return { parts: p, rBar: rBar, d2: d2, GRR: GRR, sd: s, pctGRR: s ? GRR / s * 100 : NaN };
  }

  /* ---------------- charts data ---------------- */
  function charts(data) {
    var d = dims(data), o = d.a, n = d.n, p = d.p;
    var xbar = [], rng = [], rbarList = [], i, j, k;
    for (k = 0; k < p; k++) {
      var cells = [];
      for (i = 0; i < o; i++) for (j = 0; j < n; j++) cells.push(num(data[i][j][k]));
      xbar.push(mean(cells));
      rng.push(range(cells));
    }
    for (i = 0; i < o; i++) {
      var pr = [];
      for (k = 0; k < p; k++) {
        var c2 = [];
        for (j = 0; j < n; j++) c2.push(num(data[i][j][k]));
        pr.push(range(c2));
      }
      rbarList.push(mean(pr));
    }
    var rBar = mean(rbarList);
    var xbb = mean(xbar);
    return {
      xbar: xbar, range: rng, rBar: rBar, xbarbar: xbb,
      /* plotted points are one appraiser's part means/ranges: the subgroup is the
         number of trials (n), so the constants must be indexed by n, not by the
         number of appraisers (o). */
      xUCL: xbb + (A2[n] || 0) * rBar, xLCL: xbb - (A2[n] || 0) * rBar,
      rUCL: (D4[n] || 0) * rBar, rLCL: (D3[n] || 0) * rBar
    };
  }
  /* per-appraiser series for the X-bar and R charts and the interaction plot */
  function byAppraiser(data) {
    var d = dims(data), o = d.a, n = d.n, p = d.p;
    var out = { means: [], ranges: [], parts: [] };
    for (var i = 0; i < o; i++) {
      var m = [], r = [];
      for (var k = 0; k < p; k++) {
        var v = [];
        for (var j = 0; j < n; j++) v.push(num(data[i][j][k]));
        m.push(mean(v)); r.push(range(v));
      }
      out.means.push(m); out.ranges.push(r);
    }
    for (var k2 = 0; k2 < p; k2++) out.parts.push(k2 + 1);
    return out;
  }
  /* all readings flattened for the dot plot */
  function readings(data) {
    var d = dims(data), pts = [];
    for (var i = 0; i < d.a; i++) {
      for (var j = 0; j < d.n; j++) {
        for (var k = 0; k < d.p; k++) {
          var v = num(data[i][j][k]);
          if (isFinite(v)) pts.push({ app: i, part: k + 1, trial: j + 1, v: v });
        }
      }
    }
    return pts;
  }

  /* ---------------- attribute agreement ---------------- */
  /**
   * cfg = { app: [appraiser][trial][part] of 0/1/NaN, standard: [part] of 0/1/NaN (optional) }
   */
  function attribute(cfg) {
    var app = cfg.app || [], standard = cfg.standard || [];
    var a = app.length, n = a && app[0] ? app[0].length : 0, p = n && app[0][0] ? app[0][0].length : 0;
    var out = { a: a, n: n, p: p, ok: a >= 2 && n >= 1 && p >= 2, within: [], vsStandard: [], between: null };
    if (!out.ok) return out;
    var i, j, k, t;
    /* within appraiser: every trial agrees on the part */
    for (i = 0; i < a; i++) {
      var agree = 0, tested = 0;
      for (k = 0; k < p; k++) {
        var vals = [];
        for (j = 0; j < n; j++) { var v = app[i][j][k]; if (v === 0 || v === 1) vals.push(v); }
        if (vals.length < 2) continue;
        tested++;
        var same = vals.every(function (x) { return x === vals[0]; });
        if (same) agree++;
      }
      out.within.push({ app: i, agree: agree, tested: tested, pct: tested ? agree / tested * 100 : NaN });
    }
    var tw = 0, tt = 0;
    out.within.forEach(function (w) { tw += w.agree; tt += w.tested; });
    out.withinPct = tt ? tw / tt * 100 : NaN;
    /* between appraisers: all appraisers agree on the part (all trials) */
    var bAgree = 0, bTested = 0;
    for (k = 0; k < p; k++) {
      var all = [];
      for (i = 0; i < a; i++) {
        for (j = 0; j < n; j++) { var v2 = app[i][j][k]; if (v2 === 0 || v2 === 1) all.push(v2); }
      }
      if (all.length < 2) continue;
      bTested++;
      if (all.every(function (x) { return x === all[0]; })) bAgree++;
    }
    out.between = { agree: bAgree, tested: bTested, pct: bTested ? bAgree / bTested * 100 : NaN };
    /* Fleiss kappa over parts, raters = appraiser x trial (using the first trial of each appraiser if trials > 1) */
    var raters = [];
    for (i = 0; i < a; i++) {
      var row = [];
      for (k = 0; k < p; k++) {
        var v3 = app[i][0][k];
        row.push(v3 === 0 || v3 === 1 ? v3 : NaN);
      }
      raters.push(row);
    }
    out.fleiss = fleiss(raters, p);
    /* against a standard */
    if (standard.length) {
      for (i = 0; i < a; i++) {
        var hit = 0, seen = 0;
        var pairs = [];
        for (k = 0; k < p; k++) {
          var s = standard[k];
          if (s !== 0 && s !== 1) continue;
          for (j = 0; j < n; j++) {
            var v4 = app[i][j][k];
            if (v4 !== 0 && v4 !== 1) continue;
            seen++;
            if (v4 === s) hit++;
            pairs.push([v4, s]);
          }
        }
        out.vsStandard.push({ app: i, hit: hit, seen: seen, pct: seen ? hit / seen * 100 : NaN, kappa: cohen(pairs) });
      }
    }
    /* % effectiveness: within + between + vs standard */
    var vp = out.vsStandard.length ? out.vsStandard.reduce(function (s, x) { return s + (isFinite(x.pct) ? x.pct : 0); }, 0) / out.vsStandard.length : NaN;
    out.effectiveness = isFinite(vp) ? Math.min(out.withinPct, out.between.pct, vp) : Math.min(out.withinPct, out.between.pct);
    out.parts3 = { within: out.withinPct, between: out.between.pct, standard: vp };
    return out;
  }
  function cohen(pairs) {
    var n = pairs.length;
    if (!n) return NaN;
    var po = 0, a1 = 0, b1 = 0, i;
    for (i = 0; i < n; i++) {
      if (pairs[i][0] === pairs[i][1]) po++;
      if (pairs[i][0] === 1) a1++;
      if (pairs[i][1] === 1) b1++;
    }
    po /= n;
    var pa1 = a1 / n, pb1 = b1 / n;
    var pe = pa1 * pb1 + (1 - pa1) * (1 - pb1);
    return pe < 1 ? (po - pe) / (1 - pe) : NaN;
  }
  function fleiss(raters, p) {
    var m = raters.length;
    if (m < 2) return NaN;
    var k, j, Pi = [], pj = [0, 0], used = 0;
    for (k = 0; k < p; k++) {
      var counts = [0, 0], nk = 0;
      for (j = 0; j < m; j++) {
        var v = raters[j][k];
        if (v === 0 || v === 1) { counts[v]++; nk++; }
      }
      if (nk < 2) continue;
      used++;
      pj[0] += counts[0]; pj[1] += counts[1];
      Pi.push((counts[0] * (counts[0] - 1) + counts[1] * (counts[1] - 1)) / (nk * (nk - 1)));
    }
    if (!used) return NaN;
    var pBar = mean(Pi), tot = pj[0] + pj[1];
    var Pe = Math.pow(pj[0] / tot, 2) + Math.pow(pj[1] / tot, 2);
    return Pe < 1 ? (pBar - Pe) / (1 - Pe) : NaN;
  }

  return {
    anova: anova, averageRange: averageRange, componentVariance: componentVariance, rangeMethod: rangeMethod,
    charts: charts, byAppraiser: byAppraiser, readings: readings, attribute: attribute, judge: judge,
    cohen: cohen, fleiss: fleiss, d2star: d2star, dims: dims,
    K1: K1, K2: K2, K3: K3, A2: A2, D3: D3, D4: D4, D2S: D2S
  };
});
