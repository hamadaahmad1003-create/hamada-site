/*!
 * lab-dist.js — distributions and estimators shared by the lab calculators
 * (normal, Student t, chi-square, F; Anderson-Darling; control-chart constants).
 * Pure functions, no DOM. Works in the browser (window.LabDist) and in Node.
 */
(function (root, factory) {
  var api = factory();
  /* One distributions layer for the lab, not two. mt-core.js (MT) already carries
     the Student t, F and chi-square CDFs, and they agree with the ones below to
     better than 1e-14 (tests/lab-verify.mjs checks that on a grid of values), so
     when MT is on the page these route to it. What stays here is what MT does not
     have: the normal CDF and its inverse (MT's erf is accurate to 7e-8, this one
     to 1e-15, and capability work leans on the normal tail), the F and chi-square
     inverses, Anderson-Darling, the estimators and the control-chart constants.
     Resolution is at call time, so the module behaves the same whether mt-core.js
     loaded before it or after it. */
  function shared(name, fallback) {
    return function () {
      var MT = root && root.MT;
      if (MT && typeof MT[name] === 'function') return MT[name].apply(MT, arguments);
      return fallback.apply(null, arguments);
    };
  }
  api.tcdf = shared('tCdf', api.tcdf);
  api.tinv = shared('tInv', api.tinv);
  api.fcdf = shared('fCdf', api.fcdf);
  api.chi2cdf = shared('chiCdf', api.chi2cdf);
  api.fP = function (F, d1, d2) { return 1 - api.fcdf(F, d1, d2); };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.LabDist = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var SQPI = Math.sqrt(Math.PI), SQRT2 = Math.SQRT2;

  function erfSeries(x) {
    var s = 0, fact = 1, n;
    for (n = 0; n < 90; n++) {
      s += ((n % 2) ? -1 : 1) * Math.pow(x, 2 * n + 1) / (fact * (2 * n + 1));
      fact *= (n + 1);
    }
    return 2 / SQPI * s;
  }
  function erfcCF(x) {
    var tiny = 1e-300, f = x, C = f, D = 0, n, a, b = x, delta;
    for (n = 1; n < 400; n++) {
      a = n / 2;
      D = b + a * D; if (D === 0) D = tiny;
      C = b + a / C; if (C === 0) C = tiny;
      D = 1 / D; delta = C * D; f *= delta;
      if (Math.abs(delta - 1) < 1e-16) break;
    }
    return Math.exp(-x * x) / SQPI / f;
  }
  function erfc(x) { return x < 0 ? 2 - erfc(-x) : (x < 2.5 ? 1 - erfSeries(x) : erfcCF(x)); }
  function ncdf(z) { return 0.5 * erfc(-z / SQRT2); }
  function npdf(z) { return Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI); }
  function ninv(p) {
    if (p <= 0) return -Infinity;
    if (p >= 1) return Infinity;
    var a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02,
             1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
    var b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02,
             6.680131188771972e+01, -1.328068155288572e+01];
    var c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00,
             -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
    var d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
    var lo = 0.02425, hi = 1 - lo, q, r, x;
    if (p < lo) {
      q = Math.sqrt(-2 * Math.log(p));
      x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    } else if (p <= hi) {
      q = p - 0.5; r = q * q;
      x = (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
    } else {
      q = Math.sqrt(-2 * Math.log(1 - p));
      x = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    }
    var e = ncdf(x) - p, u = e * Math.sqrt(2 * Math.PI) * Math.exp(x * x / 2);
    return x - u / (1 + x * u / 2);
  }

  function betacf(a, b, x) {
    var MAXIT = 300, EPS = 3e-14, FPMIN = 1e-300;
    var qab = a + b, qap = a + 1, qam = a - 1;
    var c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    d = 1 / d;
    var h = d, m, m2, aa, del;
    for (m = 1; m <= MAXIT; m++) {
      m2 = 2 * m;
      aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d; del = d * c; h *= del;
      if (Math.abs(del - 1) < EPS) break;
    }
    return h;
  }
  function lgamma(x) {
    var cof = [76.18009172947146, -86.50532032941677, 24.01409824083091,
      -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
    var y = x, tmp = x + 5.5, ser = 1.000000000190015, j;
    tmp -= (x + 0.5) * Math.log(tmp);
    for (j = 0; j < 6; j++) { y += 1; ser += cof[j] / y; }
    return -tmp + Math.log(2.5066282746310005 * ser / x);
  }
  function betai(a, b, x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    var bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
  }
  function gammap(a, x) {
    if (x <= 0) return 0;
    var EPS = 3e-14, ITMAX = 400, sum, del, ap, n;
    if (x < a + 1) {
      ap = a; del = sum = 1 / a;
      for (n = 1; n <= ITMAX; n++) {
        ap += 1; del *= x / ap; sum += del;
        if (Math.abs(del) < Math.abs(sum) * EPS) break;
      }
      return sum * Math.exp(-x + a * Math.log(x) - lgamma(a));
    }
    var b = x + 1 - a, c = 1e300, d = 1 / b, h = d, an, i;
    for (i = 1; i <= ITMAX; i++) {
      an = -i * (i - a);
      b += 2; d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300;
      c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300;
      d = 1 / d; del = d * c; h *= del;
      if (Math.abs(del - 1) < EPS) break;
    }
    return 1 - Math.exp(-x + a * Math.log(x) - lgamma(a)) * h;
  }

  function tcdf(t, df) {
    if (!isFinite(t)) return t > 0 ? 1 : 0;
    var p = 0.5 * betai(df / 2, 0.5, df / (df + t * t));
    return t > 0 ? 1 - p : p;
  }
  function tinv(p, df) {
    if (p <= 0) return -Infinity;
    if (p >= 1) return Infinity;
    if (p === 0.5) return 0;
    var sign = p > 0.5 ? 1 : -1, target = p > 0.5 ? p : 1 - p;
    var lo = 0, hi = 1, i;
    while (tcdf(hi, df) < target && hi < 1e6) hi *= 2;
    for (i = 0; i < 200; i++) {
      var mid = (lo + hi) / 2;
      if (tcdf(mid, df) < target) lo = mid; else hi = mid;
    }
    return sign * (lo + hi) / 2;
  }
  function chi2cdf(x, k) { return x <= 0 ? 0 : gammap(k / 2, x / 2); }
  function chi2inv(p, k) {
    if (p <= 0) return 0;
    if (p >= 1) return Infinity;
    var lo = 0, hi = Math.max(10, k * 4), i;
    while (chi2cdf(hi, k) < p) hi *= 2;
    for (i = 0; i < 200; i++) {
      var mid = (lo + hi) / 2;
      if (chi2cdf(mid, k) < p) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }
  function fcdf(f, d1, d2) {
    if (f <= 0) return 0;
    return betai(d1 / 2, d2 / 2, d1 * f / (d1 * f + d2));
  }
  function fP(f, d1, d2) { return 1 - fcdf(f, d1, d2); }

  function sum(a) { var s = 0, i; for (i = 0; i < a.length; i++) s += a[i]; return s; }
  function mean(a) { return a.length ? sum(a) / a.length : NaN; }
  function sd(a, ddof) {
    var k = ddof === undefined ? 1 : ddof;
    if (a.length <= k) return NaN;
    var m = mean(a), s = 0, i;
    for (i = 0; i < a.length; i++) s += (a[i] - m) * (a[i] - m);
    return Math.sqrt(s / (a.length - k));
  }
  function median(a) {
    if (!a.length) return NaN;
    var s = a.slice().sort(function (x, y) { return x - y; }), n = s.length;
    return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
  }
  function quantile(a, p) {
    if (!a.length) return NaN;
    var s = a.slice().sort(function (x, y) { return x - y; }), h = (s.length - 1) * p, lo = Math.floor(h);
    return lo + 1 < s.length ? s[lo] + (h - lo) * (s[lo + 1] - s[lo]) : s[lo];
  }
  function skew(a) {
    var n = a.length; if (n < 3) return NaN;
    var m = mean(a), s = sd(a, 1), s3 = 0, i;
    for (i = 0; i < n; i++) s3 += Math.pow(a[i] - m, 3);
    return n / ((n - 1) * (n - 2)) * s3 / Math.pow(s, 3);
  }
  function kurt(a) {
    var n = a.length; if (n < 4) return NaN;
    var m = mean(a), s = sd(a, 1), s4 = 0, i;
    for (i = 0; i < n; i++) s4 += Math.pow(a[i] - m, 4);
    return (n * (n + 1) / ((n - 1) * (n - 2) * (n - 3))) * s4 / Math.pow(s, 4) -
      3 * (n - 1) * (n - 1) / ((n - 2) * (n - 3));
  }
  function adTest(x) {
    var n = x.length, out = { n: n, ok: false, reason: '' };
    if (n < 8) { out.reason = 'n<8'; return out; }
    var m = mean(x), s = sd(x, 1);
    if (!(s > 0)) { out.reason = 'sd=0'; return out; }
    var xs = x.slice().sort(function (a, b) { return a - b; }), i, z1, z2, S = 0;
    for (i = 1; i <= n; i++) {
      z1 = ncdf((xs[i - 1] - m) / s);
      z2 = ncdf((xs[n - i] - m) / s);
      S += (2 * i - 1) * (Math.log(Math.max(z1, 1e-300)) + Math.log(Math.max(1 - z2, 1e-300)));
    }
    var A2 = -n - S / n;
    var A2s = A2 * (1 + 4 / n - 25 / (n * n));
    var p;
    if (A2s >= 0.6) p = Math.exp(1.2937 - 5.709 * A2s + 0.0186 * A2s * A2s);
    else if (A2s >= 0.34) p = Math.exp(0.9177 - 4.279 * A2s - 1.38 * A2s * A2s);
    else if (A2s >= 0.2) p = 1 - Math.exp(-8.318 + 42.796 * A2s - 59.938 * A2s * A2s);
    else p = 1 - Math.exp(-13.436 + 101.14 * A2s - 223.73 * A2s * A2s);
    p = Math.min(1, Math.max(0, p));
    out.ok = true; out.A2 = A2; out.A2adj = A2s; out.p = p; out.normal = p >= 0.05;
    out.mean = m; out.sd = s;
    return out;
  }

  var D2 = { 2: 1.128, 3: 1.693, 4: 2.059, 5: 2.326, 6: 2.534, 7: 2.704, 8: 2.847, 9: 2.970, 10: 3.078,
    11: 3.173, 12: 3.258, 13: 3.336, 14: 3.407, 15: 3.472, 16: 3.532, 17: 3.588, 18: 3.640, 19: 3.689,
    20: 3.735, 21: 3.778, 22: 3.819, 23: 3.858, 24: 3.895, 25: 3.931 };
  var D3 = { 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0.076, 8: 0.136, 9: 0.184, 10: 0.223, 11: 0.256, 12: 0.283,
    13: 0.307, 14: 0.328, 15: 0.347, 16: 0.363, 17: 0.378, 18: 0.391, 19: 0.403, 20: 0.415, 21: 0.425,
    22: 0.434, 23: 0.443, 24: 0.451, 25: 0.459 };
  var D4 = { 2: 3.267, 3: 2.574, 4: 2.282, 5: 2.114, 6: 2.004, 7: 1.924, 8: 1.864, 9: 1.816, 10: 1.777,
    11: 1.744, 12: 1.717, 13: 1.693, 14: 1.672, 15: 1.653, 16: 1.637, 17: 1.622, 18: 1.608, 19: 1.597,
    20: 1.585, 21: 1.575, 22: 1.566, 23: 1.557, 24: 1.548, 25: 1.541 };
  var A2 = { 2: 1.880, 3: 1.023, 4: 0.729, 5: 0.577, 6: 0.483, 7: 0.419, 8: 0.373, 9: 0.337, 10: 0.308,
    11: 0.285, 12: 0.266, 13: 0.249, 14: 0.235, 15: 0.223, 16: 0.212, 17: 0.203, 18: 0.194, 19: 0.187,
    20: 0.180, 21: 0.173, 22: 0.167, 23: 0.162, 24: 0.157, 25: 0.153 };
  var C4 = { 2: 0.7979, 3: 0.8862, 4: 0.9213, 5: 0.9400, 6: 0.9515, 7: 0.9594, 8: 0.9650, 9: 0.9693,
    10: 0.9727, 11: 0.9754, 12: 0.9776, 13: 0.9794, 14: 0.9810, 15: 0.9823, 16: 0.9835, 17: 0.9845,
    18: 0.9854, 19: 0.9862, 20: 0.9869, 21: 0.9876, 22: 0.9882, 23: 0.9887, 24: 0.9892, 25: 0.9896 };
  function consts(n) {
    n = Math.round(n);
    if (n < 2 || n > 25) return null;
    return { d2: D2[n], A2: A2[n], D3: D3[n], D4: D4[n], c4: C4[n] };
  }
  function d2(n) { n = Math.round(n); return D2[n] || null; }

  return {
    ncdf: ncdf, npdf: npdf, ninv: ninv, tcdf: tcdf, tinv: tinv, chi2cdf: chi2cdf, chi2inv: chi2inv,
    fcdf: fcdf, fP: fP, betai: betai, gammap: gammap, lgamma: lgamma,
    mean: mean, sd: sd, median: median, quantile: quantile, skew: skew, kurt: kurt, sum: sum,
    adTest: adTest, consts: consts, d2: d2, K: { D2: D2, D3: D3, D4: D4, A2: A2, C4: C4 }
  };
});
