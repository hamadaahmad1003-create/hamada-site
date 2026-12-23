/*!
 * stats-core.js — محرك الحساب لصفحة lab-stats
 * الإحصاء الوصفي · فترات الثقة · اختبارات الطبيعية · الشواذ · الاتجاه
 *
 * كل دالة هنا نقية: مدخلات أرقام ومخرجات كائنات، من غير أي DOM، فتُختبر
 * في Node على مجموعات مرجعية منشورة قبل ما تُستخدم في الصفحة.
 *
 * المصادر (مكتوبة تحت كل نموذج في الصفحة كذلك):
 *   - Minitab, "Methods and formulas for Display Descriptive Statistics"
 *   - Minitab, "Methods and formulas for Graphical Summary"
 *   - Minitab, "Methods and formulas for Normality Test"
 *   - NIST/SEMATECH e-Handbook 1.3.5.13 (runs test) و 1.3.5.17.1 (Grubbs)
 *   - D'Agostino & Stephens (1986), Goodness-of-Fit Techniques, Table 4.9
 *   - Royston (1993), JRSS C 42(1) — تقريب Shapiro-Francia المستخدم لقيمة p
 *   - Hettmansperger & Sheather (1986) مذكورة كبديل لفترة الوسيط في Minitab
 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.StatsLab = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var SQRT2 = Math.SQRT2;

  /* ====================================================================
   * 1. الدوال الخاصة — بتقريب يتفق مع SciPy لأكثر من 12 خانة
   * ================================================================== */

  /* erfc: متسلسلة لـ |x| < 2.5، وكسر مستمر بعدها (دقة الآلة) */
  function erfSeries(x) {
    var s = 0, fact = 1, n;
    for (n = 0; n < 80; n++) {
      s += ((n % 2) ? -1 : 1) * Math.pow(x, 2 * n + 1) / (fact * (2 * n + 1));
      fact *= (n + 1);
    }
    return 2 / Math.sqrt(Math.PI) * s;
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
    return Math.exp(-x * x) / Math.sqrt(Math.PI) / f;
  }
  function erfc(x) {
    if (x < 0) return 2 - erfc(-x);
    return x < 2.5 ? 1 - erfSeries(x) : erfcCF(x);
  }
  function ncdf(z) { return 0.5 * erfc(-z / SQRT2); }
  function npdf(z) { return Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI); }

  /* inverse normal — Acklam ثم خطوة نيوتن */
  function ninv(p) {
    if (!(p > 0) || !(p < 1)) return p <= 0 ? -Infinity : Infinity;
    var a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02,
             1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
    var b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02,
             6.680131188771972e+01, -1.328068155288572e+01];
    var c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00,
             -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
    var d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00,
             3.754408661907416e+00];
    var lo = 0.02425, hi = 1 - lo, q, r, x;
    if (p < lo) {
      q = Math.sqrt(-2 * Math.log(p));
      x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
          ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    } else if (p <= hi) {
      q = p - 0.5; r = q * q;
      x = (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
          (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
    } else {
      q = Math.sqrt(-2 * Math.log(1 - p));
      x = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
           ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    }
    var e = ncdf(x) - p, u = e * Math.sqrt(2 * Math.PI) * Math.exp(x * x / 2);
    return x - u / (1 + x * u / 2);
  }

  /* log gamma — Lanczos g=7, n=9 */
  var LG = [0.99999999999980993, 676.5203681218851, -1259.1392167224028,
            771.32342877765313, -176.61502916214059, 12.507343278686905,
            -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  function lgamma(z) {
    if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - lgamma(1 - z);
    z -= 1;
    var x = LG[0], i;
    for (i = 1; i < 9; i++) x += LG[i] / (z + i);
    var t = z + 7.5;
    return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
  }

  /* beta غير المكتملة المنتظمة I_x(a,b) */
  function betacf(a, b, x) {
    var MAXIT = 300, EPS = 3e-16, FPMIN = 1e-300;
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
  function betai(a, b, x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    var bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    if (x < (a + 1) / (a + b + 2)) return bt * betacf(a, b, x) / a;
    return 1 - bt * betacf(b, a, 1 - x) / b;
  }

  /* t distribution */
  function tcdf(t, df) {
    if (!isFinite(t)) return t > 0 ? 1 : 0;
    var tail = 0.5 * betai(df / 2, 0.5, df / (df + t * t));
    return t > 0 ? 1 - tail : tail;
  }
  function tinv(p, df) {
    if (p <= 0) return -Infinity;
    if (p >= 1) return Infinity;
    if (p === 0.5) return 0;
    if (p < 0.5) return -tinv(1 - p, df);
    var lo = 0, hi = 1e3, mid, i;
    for (i = 0; i < 200; i++) {
      mid = (lo + hi) / 2;
      if (tcdf(mid, df) < p) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }

  /* gamma غير المكتملة المنتظمة P(a,x) */
  function gammaincP(a, x) {
    if (x <= 0) return 0;
    if (x < a + 1) {
      var ap = a, sum = 1 / a, del = sum, n;
      for (n = 1; n < 1000; n++) {
        ap += 1; del *= x / ap; sum += del;
        if (Math.abs(del) < Math.abs(sum) * 1e-16) break;
      }
      return sum * Math.exp(-x + a * Math.log(x) - lgamma(a));
    }
    /* كسر مستمر لـ Q(a,x) */
    var b = x + 1 - a, c = 1e300, d = 1 / b, h = d, i, an, del2;
    for (i = 1; i < 1000; i++) {
      an = -i * (i - a);
      b += 2;
      d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300;
      c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300;
      d = 1 / d; del2 = d * c; h *= del2;
      if (Math.abs(del2 - 1) < 1e-16) break;
    }
    return 1 - Math.exp(-x + a * Math.log(x) - lgamma(a)) * h;
  }
  function chi2cdf(x, df) { return gammaincP(df / 2, x / 2); }
  function chi2inv(p, df) {
    if (p <= 0) return 0;
    if (p >= 1) return Infinity;
    var lo = 0, hi = 1e7, mid, i;
    for (i = 0; i < 200; i++) {
      mid = (lo + hi) / 2;
      if (chi2cdf(mid, df) < p) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }

  /* ====================================================================
   * 2. أدوات صغيرة
   * ================================================================== */
  function num(v) { return typeof v === 'number' && isFinite(v); }
  function clean(list) {
    var out = [], i;
    for (i = 0; i < (list || []).length; i++) {
      var v = typeof list[i] === 'number' ? list[i] : parseFloat(list[i]);
      if (isFinite(v)) out.push(v);
    }
    return out;
  }
  function sum(a) { var s = 0, i; for (i = 0; i < a.length; i++) s += a[i]; return s; }
  function mean(a) { return a.length ? sum(a) / a.length : NaN; }
  function asc(x, y) { return x - y; }

  /* ====================================================================
   * 3. الإحصاء الوصفي
   *    طريقة الربيعيات: minitab = w = (n+1)p مع استقراء خطي (Minitab methods)
   *                     excel   = r = (n−1)p (Excel QUARTILE.INC / numpy linear)
   * ================================================================== */
  function percentile(sorted, p, method) {
    var n = sorted.length;
    if (!n) return null;
    if (n === 1) return sorted[0];
    if (method === 'excel') {
      var r = p * (n - 1), lo = Math.floor(r), hi = Math.ceil(r);
      if (lo === hi) return sorted[lo];
      return sorted[lo] + (sorted[hi] - sorted[lo]) * (r - lo);
    }
    var w = (n + 1) * p;
    if (w <= 1) return sorted[0];
    if (w >= n) return sorted[n - 1];
    var y = Math.floor(w), z = w - y;
    return sorted[y - 1] + z * (sorted[y] - sorted[y - 1]);
  }

  function modes(a) {
    var map = Object.create(null), best = 0, i, k;
    for (i = 0; i < a.length; i++) {
      k = String(a[i]);
      map[k] = (map[k] || 0) + 1;
      if (map[k] > best) best = map[k];
    }
    if (best < 2) return { values: [], count: best };
    var vals = [];
    for (k in map) if (map[k] === best) vals.push(parseFloat(k));
    vals.sort(asc);
    return { values: vals.slice(0, 4), count: best, total: vals.length };
  }

  function trimmedMean(sorted, share) {
    var n = sorted.length, k = Math.round((share === undefined ? 0.05 : share) * n);
    if (n - 2 * k < 1) return null;
    return mean(sorted.slice(k, n - k));
  }

  /* الالتواء والتفرطح — معاملات العزوم المعدّلة (Fisher-Pearson)،
     نفس تعريف Minitab و Excel SKEW/KURT، ومطابقة لـ SciPy bias=False */
  function skewness(a, m, s) {
    var n = a.length, i, acc = 0;
    if (n < 3 || !(s > 0)) return null;
    for (i = 0; i < n; i++) acc += Math.pow((a[i] - m) / s, 3);
    return (n / ((n - 1) * (n - 2))) * acc;
  }
  function kurtosis(a, m, s) {
    var n = a.length, i, acc = 0;
    if (n < 4 || !(s > 0)) return null;
    for (i = 0; i < n; i++) acc += Math.pow((a[i] - m) / s, 4);
    return (n * (n + 1) / ((n - 1) * (n - 2) * (n - 3))) * acc -
           (3 * (n - 1) * (n - 1)) / ((n - 2) * (n - 3));
  }

  function describe(values, opt) {
    opt = opt || {};
    var method = opt.quartile === 'excel' ? 'excel' : 'minitab';
    var a = clean(values);
    var n = a.length;
    var sorted = a.slice().sort(asc);
    var out = {
      n: n, method: method, sorted: sorted,
      sum: n ? sum(a) : null,
      sumSq: null, mean: null, seMean: null, sd: null, variance: null, cv: null,
      min: null, max: null, range: null,
      q1: null, median: null, q3: null, iqr: null,
      skew: null, kurt: null, trMean: null, mode: { values: [], count: 0 }
    };
    if (!n) return out;
    var ss = 0, i;
    for (i = 0; i < n; i++) ss += a[i] * a[i];
    out.sumSq = ss;
    out.mean = out.sum / n;
    out.min = sorted[0];
    out.max = sorted[n - 1];
    out.range = out.max - out.min;
    out.median = percentile(sorted, 0.5, method);
    out.q1 = percentile(sorted, 0.25, method);
    out.q3 = percentile(sorted, 0.75, method);
    out.iqr = out.q3 - out.q1;
    if (n > 1) {
      var dev = 0;
      for (i = 0; i < n; i++) dev += (a[i] - out.mean) * (a[i] - out.mean);
      out.variance = dev / (n - 1);
      out.sd = Math.sqrt(out.variance);
      out.seMean = out.sd / Math.sqrt(n);
      out.cv = out.mean !== 0 ? out.sd / Math.abs(out.mean) : null;
      out.skew = skewness(a, out.mean, out.sd);
      out.kurt = kurtosis(a, out.mean, out.sd);
      out.trMean = trimmedMean(sorted, 0.05);
    }
    out.mode = modes(a);
    return out;
  }

  /* ====================================================================
   * 4. فترات الثقة
   * ================================================================== */
  function ciMean(d, conf) {
    if (!d || d.n < 2) return null;
    var level = conf || 0.95, alpha = 1 - level, df = d.n - 1;
    var t = tinv(1 - alpha / 2, df);
    var half = t * d.seMean;
    return { lo: d.mean - half, hi: d.mean + half, t: t, df: df, level: level, half: half };
  }
  function ciSd(d, conf) {
    if (!d || d.n < 2) return null;
    var level = conf || 0.95, alpha = 1 - level, df = d.n - 1;
    var chiLo = chi2inv(alpha / 2, df);
    var chiHi = chi2inv(1 - alpha / 2, df);
    var v = d.variance;
    return {
      lo: Math.sqrt(df * v / chiHi), hi: Math.sqrt(df * v / chiLo),
      chiLo: chiLo, chiHi: chiHi, df: df, level: level
    };
  }
  /* فترة الوسيط بطريقة الرتب (توزيع ثنائي الحدين) — تُعرض الدقة الفعلية */
  function binomCdf(k, n, p) {
    if (k < 0) return 0;
    if (k >= n) return 1;
    var s = 0, i;
    for (i = 0; i <= k; i++) {
      s += Math.exp(lgamma(n + 1) - lgamma(i + 1) - lgamma(n - i + 1) + i * Math.log(p) + (n - i) * Math.log(1 - p));
    }
    return Math.min(1, s);
  }
  function ciMedian(d, conf) {
    if (!d || d.n < 2) return null;
    var level = conf || 0.95, alpha = 1 - level, n = d.n, x = d.sorted;
    var k = 1, best = 0, i;
    for (i = 1; i <= Math.floor(n / 2); i++) {
      var p = binomCdf(i - 1, n, 0.5);
      if (p <= alpha / 2 + 1e-12) { k = i; best = p; }
    }
    var achieved = 1 - 2 * best;
    return {
      lo: x[k - 1], hi: x[n - k], k: k, n: n, achieved: achieved, level: level,
      achievable: achieved >= level - 1e-9
    };
  }

  /* ====================================================================
   * 5. اختبارات الطبيعية
   * ================================================================== */
  /* قيمة p لاختبار Anderson-Darling من الإحصاءة المصححة A'²
     (أربعة فروع Minitab / D'Agostino & Stephens 1986) */
  function adP(A2s) {
    var p;
    if (A2s >= 0.6) p = Math.exp(1.2937 - 5.709 * A2s + 0.0186 * A2s * A2s);
    else if (A2s >= 0.34) p = Math.exp(0.9177 - 4.279 * A2s - 1.38 * A2s * A2s);
    else if (A2s >= 0.2) p = 1 - Math.exp(-8.318 + 42.796 * A2s - 59.938 * A2s * A2s);
    else p = 1 - Math.exp(-13.436 + 101.14 * A2s - 223.73 * A2s * A2s);
    return Math.min(1, Math.max(0, p));
  }

  function adTest(values) {
    var a = clean(values), n = a.length, out = { ok: false, n: n, reason: '' };
    if (n < 8) { out.reason = 'needs8'; return out; }
    var d = describe(a), m = d.mean, s = d.sd, i;
    if (!(s > 0)) { out.reason = 'zeroSpread'; return out; }
    var x = d.sorted, S = 0, z1, z2;
    for (i = 1; i <= n; i++) {
      z1 = ncdf((x[i - 1] - m) / s);
      z2 = ncdf((x[n - i] - m) / s);
      S += (2 * i - 1) * (Math.log(Math.max(z1, 1e-300)) + Math.log(Math.max(1 - z2, 1e-300)));
    }
    var A2 = -n - S / n;
    var A2s = A2 * (1 + 0.75 / n + 2.25 / (n * n));   /* تصحيح العينة الصغيرة */
    out.ok = true;
    out.A2 = A2; out.A2s = A2s;
    out.p = adP(A2s);
    out.normal = out.p >= 0.05;
    return out;
  }

  /* درجات الطبيعية للرتب — (i − 0.375) / (n + 0.25) (Blom)، نفس موقع Minitab */
  function normalScores(n) {
    var b = [], i;
    for (i = 1; i <= n; i++) b.push(ninv((i - 0.375) / (n + 0.25)));
    return b;
  }

  /* Ryan-Joiner: معامل ارتباط البيانات مع درجات الطبيعية */
  function rjTest(values) {
    var a = clean(values), n = a.length, out = { ok: false, n: n, reason: '' };
    if (n < 8) { out.reason = 'needs8'; return out; }
    var d = describe(a);
    if (!(d.sd > 0)) { out.reason = 'zeroSpread'; return out; }
    var x = d.sorted, b = normalScores(n), i;
    var mb = mean(b), sb = 0, sx = 0, cov = 0;
    for (i = 0; i < n; i++) sb += (b[i] - mb) * (b[i] - mb);
    for (i = 0; i < n; i++) { sx += (x[i] - d.mean) * (x[i] - d.mean); cov += (x[i] - d.mean) * (b[i] - mb); }
    var r = cov / Math.sqrt(sx * sb);
    /* قيمة p: تقريب Royston (1993) لدالة Shapiro-Francia W = r² */
    var W = r * r, p = null;
    if (n > 5) {
      var u = Math.log(n), v = Math.log(u);
      var mu = -1.2725 + 1.0521 * (v - u);
      var sigma = 1.0308 - 0.26758 * (v + 2 / u);
      var z = (Math.log(1 - W) - mu) / sigma;
      p = 1 - ncdf(z);
    }
    out.ok = true; out.r = r; out.W = W; out.p = p === null ? null : Math.min(1, Math.max(0, p));
    out.normal = out.p === null ? null : out.p >= 0.05;
    return out;
  }

  /* ====================================================================
   * 6. الشواذ
   * ================================================================== */
  function outliers(d) {
    var q1 = d.q1, q3 = d.q3, iqr = d.iqr, x = d.sorted;
    var f1lo = q1 - 1.5 * iqr, f1hi = q3 + 1.5 * iqr;
    var f3lo = q1 - 3 * iqr, f3hi = q3 + 3 * iqr;
    function pick(lo, hi) {
      var out = [];
      x.forEach(function (v) { if (v < lo || v > hi) out.push(v); });
      return out;
    }
    return {
      f1lo: f1lo, f1hi: f1hi, f3lo: f3lo, f3hi: f3hi,
      low15: pick(f1lo, f1hi), high15: pick(f3lo, f3hi),
      low3: x.filter(function (v) { return v < f3lo; }),
      high3: x.filter(function (v) { return v > f3hi; }),
      mild: pick(f1lo, f1hi), extreme: pick(f3lo, f3hi)
    };
  }

  /* Grubbs — NIST/SEMATECH 1.3.5.17.1 */
  function grubbs(values, alpha) {
    var a = clean(values), n = a.length, out = { ok: false, n: n };
    if (n < 3) return out;
    var d = describe(a);
    if (!(d.sd > 0)) return out;
    var i, idx = 0, best = -1;
    for (i = 0; i < n; i++) {
      var dev = Math.abs(a[i] - d.mean);
      if (dev > best) { best = dev; idx = i; }
    }
    var G = best / d.sd;
    var al = alpha || 0.05;
    var df = n - 2;
    var t = tinv(1 - al / (2 * n), df);
    var crit = ((n - 1) / Math.sqrt(n)) * Math.sqrt(t * t / (n - 2 + t * t));
    var tStat = Math.sqrt(n * (n - 2) * G * G / ((n - 1) * (n - 1) - n * G * G));
    var p = 2 * n * (1 - tcdf(tStat, df));
    out.ok = true;
    out.G = G; out.crit = crit; out.p = Math.min(1, Math.max(0, p));
    out.index = idx; out.value = a[idx]; out.alpha = al;
    out.outlier = G > crit;
    return out;
  }

  /* ====================================================================
   * 7. الاتجاه في مخطط التشغيل
   * ================================================================== */
  function runsTest(values) {
    var a = clean(values), n = a.length, out = { ok: false, n: n };
    if (n < 8) return out;
    var d = describe(a), med = d.median;
    var signs = [], ties = 0, i;
    for (i = 0; i < n; i++) {
      if (a[i] > med) signs.push(1);
      else if (a[i] < med) signs.push(-1);
      else { signs.push(0); ties++; }
    }
    var seq = signs.filter(function (s) { return s !== 0; });
    var n1 = 0, n2 = 0, runs = 0, longest = 0, cur = 0, prev = 0;
    for (i = 0; i < seq.length; i++) {
      if (seq[i] > 0) n1++; else n2++;
      if (seq[i] !== prev) { runs++; cur = 1; } else cur++;
      if (cur > longest) longest = cur;
      prev = seq[i];
    }
    var N = n1 + n2;
    if (n1 < 1 || n2 < 1) { out.reason = 'oneSide'; return out; }
    var exp = (2 * n1 * n2) / N + 1;
    var varr = (2 * n1 * n2 * (2 * n1 * n2 - N)) / (N * N * (N - 1));
    var sd = Math.sqrt(varr);
    var z = (runs - exp) / sd;
    out.ok = true;
    out.median = med; out.n1 = n1; out.n2 = n2; out.ties = ties;
    out.runs = runs; out.expected = exp; out.sd = sd; out.z = z;
    out.p = 2 * (1 - ncdf(Math.abs(z)));
    out.longest = longest;
    return out;
  }

  /* اختبار الإشارة: عدد القيم فوق الوسيط مقابل تحته (ثنائي الحدين) */
  function signTest(values) {
    var a = clean(values), n = a.length, out = { ok: false, n: n };
    if (n < 8) return out;
    var d = describe(a), med = d.median;
    var above = 0, below = 0, i;
    for (i = 0; i < n; i++) { if (a[i] > med) above++; else if (a[i] < med) below++; }
    var N = above + below;
    if (!N) return out;
    var k = Math.min(above, below);
    var c = 0, j;
    for (j = 0; j <= k; j++) {
      c += Math.exp(lgamma(N + 1) - lgamma(j + 1) - lgamma(N - j + 1) + N * Math.log(0.5));
    }
    out.ok = true; out.above = above; out.below = below; out.median = med;
    out.p = Math.min(1, 2 * c);
    return out;
  }

  /* ====================================================================
   * 8. الهيستوجرام ومخطط الاحتمال
   * ================================================================== */
  /* عرض فئة «مريح» (1 · 2 · 2.5 · 5 ×10^e) اللي عدده أقرب للعدد المطلوب */
  function niceWidth(raw, lo, hi, targetK) {
    if (!(raw > 0)) return 1;
    var exp = Math.floor(Math.log(raw) / Math.LN10);
    var cands = [], ms = [1, 2, 2.5, 5, 10], es = [exp - 1, exp, exp + 1], i, j;
    for (i = 0; i < ms.length; i++) for (j = 0; j < es.length; j++) cands.push(ms[i] * Math.pow(10, es[j]));
    var best = null, bestScore = Infinity;
    for (i = 0; i < cands.length; i++) {
      var w = cands[i];
      if (!(w > 0)) continue;
      var start = Math.floor(lo / w) * w, end = Math.ceil(hi / w) * w;
      var k = Math.round((end - start) / w);
      if (k < 3 || k > 40) continue;
      var score = Math.abs(Math.log(k / (targetK || 8)));
      if (score < bestScore) { bestScore = score; best = w; }
    }
    return best || raw;
  }
  function histogram(values, opt) {
    opt = opt || {};
    var a = clean(values), n = a.length, out = { bins: [], n: n };
    if (!n) return out;
    var d = describe(a), lo = d.min, hi = d.max;
    if (lo === hi) { out.bins = [{ lo: lo, hi: hi, count: n }]; out.width = 0; out.k = 1; return out; }
    var k;
    if (opt.bins && opt.bins > 0) k = Math.round(opt.bins);
    else if (opt.rule === 'sturges') k = Math.ceil(Math.log(n) / Math.LN2) + 1;
    else if (opt.rule === 'fd') {
      var iqr = d.iqr, w = 2 * iqr / Math.cbrt(n);
      k = w > 0 ? Math.ceil((hi - lo) / w) : Math.ceil(Math.log(n) / Math.LN2) + 1;
    } else k = Math.ceil(Math.log(n) / Math.LN2) + 1;   /* Sturges كافتراضي عند غياب قرار */
    k = Math.max(3, Math.min(40, k));
    var width = niceWidth((hi - lo) / k, lo, hi, k);
    var start = Math.floor(lo / width) * width;
    var end = Math.ceil(hi / width) * width;
    if (end === hi) end += width;
    var count = Math.round((end - start) / width);
    while (count > 60) { width *= 2; count = Math.round((end - start) / width); }
    var bins = [], i;
    for (i = 0; i < count; i++) bins.push({ lo: start + i * width, hi: start + (i + 1) * width, count: 0 });
    for (i = 0; i < n; i++) {
      var idx = Math.floor((a[i] - start) / width);
      if (idx < 0) idx = 0;
      if (idx >= bins.length) idx = bins.length - 1;
      bins[idx].count++;
    }
    out.bins = bins; out.width = width; out.k = bins.length; out.start = start; out.end = end;
    return out;
  }

  /* نقط مخطط الاحتمال: (القيمة المرتبة، z) — موقع الرتبة نفس موقع Minitab */
  function probPoints(values) {
    var a = clean(values).sort(asc), n = a.length;
    var b = normalScores(n), pts = [], i;
    for (i = 0; i < n; i++) pts.push({ x: a[i], z: b[i], p: ncdf(b[i]), rank: i + 1 });
    return pts;
  }

  /* ====================================================================
   * 9. واجهة
   * ================================================================== */
  var api = {
    version: '2.0.0',
    ncdf: ncdf, npdf: npdf, ninv: ninv, tcdf: tcdf, tinv: tinv,
    chi2cdf: chi2cdf, chi2inv: chi2inv, lgamma: lgamma, betai: betai,
    clean: clean, sum: sum, mean: mean,
    percentile: percentile, describe: describe,
    ciMean: ciMean, ciSd: ciSd, ciMedian: ciMedian, binomCdf: binomCdf,
    adTest: adTest, adP: adP, rjTest: rjTest, normalScores: normalScores,
    outliers: outliers, grubbs: grubbs,
    runsTest: runsTest, signTest: signTest,
    histogram: histogram, probPoints: probPoints
  };
  return api;
});
