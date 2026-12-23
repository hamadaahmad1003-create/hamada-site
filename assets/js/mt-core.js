/*!
 * mt-core.js — Minitab-grade statistics and chart layer for the tools lab.
 * Pure vanilla + the local Chart.js build (assets/vendor/chart.umd.min.js).
 * No network, no external font, no dependency on the site's other scripts.
 *
 *   MT.S      statistics (distributions, tests, capability, control charts)
 *   MT.chart  interactive chart: hover, exclude a point, zoom, hide/show, stats
 *   MT.panel  the session-output blocks (stats, reading, verification, calc)
 */
(function (root) {
  'use strict';
  var MT = root.MT = root.MT || {};
  var C = MT.colors = {
    blue: '#1c6fb8', red: '#c00000', green: '#1a7a1a', amber: '#b45309',
    grid: '#ececec', frame: '#8a8a8a', ink: '#222', mute: '#5f5f5f', grey: '#d9d9d9',
    band: 'rgba(28,111,184,.10)', band2: 'rgba(28,111,184,.16)'
  };
  MT.FONT = 'Arial, Helvetica, "Segoe UI", sans-serif';

  /* ───────────────────────── numbers ───────────────────────── */
  function n(v) { return typeof v === 'number' && isFinite(v); }
  MT.num = n;
  MT.lang = function () { return ((root.document && root.document.documentElement.lang) || 'ar').indexOf('en') === 0 ? 'en' : 'ar'; };
  MT.f = function (v, d) {
    if (!n(v)) return MT.lang() === 'en' ? 'n/a' : '—';
    d = d == null ? 2 : d;
    var en = MT.lang() === 'en';
    var s = Math.abs(v).toFixed(d);
    var parts = s.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, en ? ',' : '\u066C');
    return (v < 0 ? '-' : '') + parts.join(en ? '.' : '\u066B');
  };
  MT.setLang = function (lang) {
    lang = lang === 'en' ? 'en' : 'ar';
    if (root.haLang && root.haLang.set) { root.haLang.set(lang); return; }
    root.document.documentElement.lang = lang;
    root.document.documentElement.dir = lang === 'en' ? 'ltr' : 'rtl';
    try { localStorage.setItem('ha_lang', lang); } catch (e) {}
    root.document.dispatchEvent(new CustomEvent('langchange', { detail: { lang: lang } }));
  };
  MT.langSwitch = function (sel) {
    var el = typeof sel === 'string' ? root.document.querySelector(sel) : sel;
    if (!el) return;
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-lang]');
      if (!b) return;
      MT.setLang(b.getAttribute('data-lang'));
    });
    var sync = function () {
      var cur = MT.lang();
      [].forEach.call(el.querySelectorAll('[data-lang]'), function (b) {
        var on = b.getAttribute('data-lang') === cur;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    };
    sync();
    root.document.addEventListener('langchange', sync);
  };
  MT.p = function (v) { return n(v) ? (v < 0.0001 ? '<0.0001' : v.toFixed(4)) : '—'; };
  MT.sig = function (v, d) { if (!n(v)) return '—'; d = d || 4; return String(parseFloat(v.toPrecision(d))); };

  /* ───────────────────── distributions ───────────────────── */
  function lgamma(x) {
    var c = [76.18009172947146, -86.50532032941677, 24.01409824083091,
      -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
    var y = x, tmp = x + 5.5, ser = 1.000000000190015;
    tmp -= (x + 0.5) * Math.log(tmp);
    for (var j = 0; j < 6; j++) ser += c[j] / ++y;
    return -tmp + Math.log(2.5066282746310005 * ser / x);
  }
  function betacf(a, b, x) {
    var MAXIT = 300, EPS = 3e-16, FPMIN = 1e-300;
    var qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    d = 1 / d; var h = d;
    for (var m = 1; m <= MAXIT; m++) {
      var m2 = 2 * m;
      var aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d; var del = d * c; h *= del;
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
  function gammp(a, x) {
    if (x <= 0) return 0;
    if (x < a + 1) {
      var ap = a, sum = 1 / a, del = sum;
      for (var i = 0; i < 500; i++) { ap++; del *= x / ap; sum += del; if (Math.abs(del) < Math.abs(sum) * 3e-16) break; }
      return sum * Math.exp(-x + a * Math.log(x) - lgamma(a));
    }
    // continued fraction for Q(a,x), then 1-Q
    var b = x + 1 - a, cc = 1e300, d = 1 / b, h = d;
    for (var j = 1; j <= 500; j++) {
      var an = -j * (j - a);
      b += 2;
      d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300;
      cc = b + an / cc; if (Math.abs(cc) < 1e-300) cc = 1e-300;
      d = 1 / d; var del2 = d * cc; h *= del2;
      if (Math.abs(del2 - 1) < 3e-16) break;
    }
    return 1 - Math.exp(-x + a * Math.log(x) - lgamma(a)) * h;
  }
  MT.normCdf = function (z) {
    var t = 1 / (1 + 0.2316419 * Math.abs(z));
    var d = 0.3989422804014327 * Math.exp(-z * z / 2);
    var p = d * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
    return z >= 0 ? 1 - p : p;
  };
  MT.normInv = function (p) {
    if (p <= 0) return -Infinity;
    if (p >= 1) return Infinity;
    var a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
    var b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
    var c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
    var d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
    var pl = 0.02425, q, r;
    if (p < pl) { q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    if (p > 1 - pl) { q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    q = p - 0.5; r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  };
  MT.tCdf = function (t, df) {
    if (!n(t) || !n(df) || df <= 0) return NaN;
    var x = df / (df + t * t), p = 0.5 * betai(df / 2, 0.5, x);
    return t > 0 ? 1 - p : p;
  };
  MT.tInv = function (q, df) {
    var lo = -1e3, hi = 1e3;
    for (var i = 0; i < 200; i++) { var mid = (lo + hi) / 2; if (MT.tCdf(mid, df) < q) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  };
  MT.fCdf = function (F, d1, d2) {
    if (!n(F) || F < 0) return 0;
    return betai(d1 / 2, d2 / 2, d1 * F / (d1 * F + d2));
  };
  MT.chiCdf = function (x, df) { return gammp(df / 2, x / 2); };
  MT.chiP = function (x, df) { return 1 - MT.chiCdf(x, df); };
  MT.binomPmf = function (k, nn, p) {
    if (k < 0 || k > nn) return 0;
    if (p <= 0) return k === 0 ? 1 : 0;
    if (p >= 1) return k === nn ? 1 : 0;
    return Math.exp(lgamma(nn + 1) - lgamma(k + 1) - lgamma(nn - k + 1) + k * Math.log(p) + (nn - k) * Math.log(1 - p));
  };
  MT.binomCdf = function (k, nn, p) {
    if (k < 0) return 0;
    if (k >= nn) return 1;
    var s = 0; for (var i = 0; i <= Math.floor(k); i++) s += MT.binomPmf(i, nn, p);
    return Math.min(1, s);
  };
  MT.binomSf = function (k, nn, p) { return Math.min(1, Math.max(0, 1 - MT.binomCdf(k - 1, nn, p))); };
  MT.poisCdf = function (k, lam) { return k < 0 ? 0 : gammp(Math.floor(k) + 1, lam); };
  MT.hyperPmf = function (d, D, nn, N) {
    if (d < 0 || d > nn || d > D || nn - d > N - D) return 0;
    return Math.exp(lgamma(D + 1) - lgamma(d + 1) - lgamma(D - d + 1)
      + lgamma(N - D + 1) - lgamma(nn - d + 1) - lgamma(N - D - nn + d + 1)
      - (lgamma(N + 1) - lgamma(nn + 1) - lgamma(N - nn + 1)));
  };
  MT.hyperCdf = function (k, D, nn, N) { var s = 0; for (var i = 0; i <= Math.min(k, nn); i++) s += MT.hyperPmf(i, D, nn, N); return Math.min(1, s); };

  /* ───────────────────── descriptive ───────────────────── */
  MT.sum = function (a) { var s = 0; a.forEach(function (v) { if (n(v)) s += v; }); return s; };
  MT.mean = function (a) { var b = a.filter(n); return b.length ? MT.sum(b) / b.length : NaN; };
  MT.var = function (a) {
    var b = a.filter(n); if (b.length < 2) return NaN;
    var m = MT.mean(b), s = 0; b.forEach(function (v) { s += (v - m) * (v - m); });
    return s / (b.length - 1);
  };
  MT.sd = function (a) { return Math.sqrt(MT.var(a)); };
  MT.median = function (a) {
    var b = a.filter(n).slice().sort(function (x, y) { return x - y; });
    if (!b.length) return NaN; var h = Math.floor(b.length / 2);
    return b.length % 2 ? b[h] : (b[h - 1] + b[h]) / 2;
  };
  MT.quant = function (a, q) {
    var b = a.filter(n).slice().sort(function (x, y) { return x - y; });
    if (!b.length) return NaN;
    var pos = (b.length - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos);
    return b[lo] + (b[hi] - b[lo]) * (pos - lo);
  };
  MT.min = function (a) { var b = a.filter(n); return b.length ? Math.min.apply(null, b) : NaN; };
  MT.max = function (a) { var b = a.filter(n); return b.length ? Math.max.apply(null, b) : NaN; };
  MT.range = function (a) { return MT.max(a) - MT.min(a); };
  MT.mr = function (a) {
    var b = a.filter(n), out = [];
    for (var i = 1; i < b.length; i++) out.push(Math.abs(b[i] - b[i - 1]));
    return out;
  };
  MT.skew = function (a) {
    var b = a.filter(n), m = MT.mean(b), s = MT.sd(b), k = b.length;
    if (k < 3 || !s) return NaN;
    var t = 0; b.forEach(function (v) { t += Math.pow((v - m) / s, 3); });
    return k / ((k - 1) * (k - 2)) * t;
  };
  MT.kurt = function (a) {
    var b = a.filter(n), m = MT.mean(b), s = MT.sd(b), k = b.length;
    if (k < 4 || !s) return NaN;
    var t = 0; b.forEach(function (v) { t += Math.pow((v - m) / s, 4); });
    return (k * (k + 1) * t - 3 * (k - 1) * (k - 1) * (k - 1)) / ((k - 1) * (k - 2) * (k - 3)) + 3;
  };

  /* ───────────────────── control chart constants (NIST 6.3.2 table) ───────────────────── */
  MT.CONST = {
    2: { A2: 1.880, D3: 0, D4: 3.267, d2: 1.128 },
    3: { A2: 1.023, D3: 0, D4: 2.575, d2: 1.693 },
    4: { A2: 0.729, D3: 0, D4: 2.282, d2: 2.059 },
    5: { A2: 0.577, D3: 0, D4: 2.115, d2: 2.326 },
    6: { A2: 0.483, D3: 0, D4: 2.004, d2: 2.534 },
    7: { A2: 0.419, D3: 0.076, D4: 1.924, d2: 2.704 },
    8: { A2: 0.373, D3: 0.136, D4: 1.864, d2: 2.847 },
    9: { A2: 0.337, D3: 0.184, D4: 1.816, d2: 2.970 },
    10: { A2: 0.308, D3: 0.223, D4: 1.777, d2: 3.078 }
  };
  MT.E2 = 2.660;   // 3 / d2(n=2) = 3/1.128, the Individuals-chart constant

  /* I-MR chart */
  MT.imr = function (vals) {
    var v = vals.filter(n);
    var mean = MT.mean(v), mr = MT.mr(v), mrbar = MT.mean(mr);
    var sigma = mrbar / 1.128;
    var ucl = mean + MT.E2 * mrbar, lcl = mean - MT.E2 * mrbar;
    var mrucl = 3.267 * mrbar;
    return { values: v, mean: mean, mr: mr, mrbar: mrbar, sigma: sigma,
      ucl: ucl, lcl: lcl, mrucl: mrucl, cl: mean, kind: 'imr' };
  };
  /* Xbar-R chart from a matrix of subgroups */
  MT.xbarR = function (subgroups) {
    var ns = subgroups.map(function (s) { return s.filter(n).length; });
    var k = subgroups.length, nn = Math.round(MT.mean(ns));
    var C = MT.CONST[nn] || MT.CONST[5];
    var xb = subgroups.map(function (s) { return MT.mean(s); });
    var rr = subgroups.map(function (s) { var f = s.filter(n); return MT.max(f) - MT.min(f); });
    var xbb = MT.mean(xb), rbar = MT.mean(rr);
    return { xbar: xb, ranges: rr, xbb: xbb, rbar: rbar, n: nn, consts: C,
      ucl: xbb + C.A2 * rbar, lcl: xbb - C.A2 * rbar, rUcl: C.D4 * rbar, rLcl: Math.max(0, C.D3 * rbar), kind: 'xbar' };
  };
  /* p chart: defectives d[i] of n[i] */
  MT.pChart = function (d, nn) {
    var D = 0, N = 0, ps = [];
    for (var i = 0; i < d.length; i++) { D += d[i]; N += nn[i]; ps.push(nn[i] ? d[i] / nn[i] : null); }
    var pbar = D / N, sd = Math.sqrt(pbar * (1 - pbar));
    var ucl = [], lcl = [];
    for (var j = 0; j < nn.length; j++) {
      var s = sd / Math.sqrt(nn[j]);
      ucl.push(Math.min(1, pbar + 3 * s)); lcl.push(Math.max(0, pbar - 3 * s));
    }
    return { p: ps, pbar: pbar, ucl: ucl, lcl: lcl, cl: pbar, D: D, N: N, kind: 'p' };
  };

  /* Nelson / Minitab tests 1-8 on standardised z values */
  MT.rules = function (z) {
    var out = [], k = z.length, i, j;
    function push(rule, from, to) { out.push({ rule: rule, from: from, to: to }); }
    for (i = 0; i < k; i++) if (Math.abs(z[i]) > 3) push(1, i, i);
    for (i = 0; i + 8 < k; i++) { var same = true; for (j = i; j < i + 9; j++) if (z[j] * z[i] <= 0) same = false; if (same) push(2, i, i + 8); }
    for (i = 0; i + 5 < k; i++) { var up = true, dn = true; for (j = i + 1; j < i + 6; j++) { if (!(z[j] > z[j - 1])) up = false; if (!(z[j] < z[j - 1])) dn = false; } if (up || dn) push(3, i, i + 5); }
    for (i = 0; i + 13 < k; i++) { var alt = true; for (j = i + 1; j < i + 14; j++) { var d = z[j] - z[j - 1], dp = z[j - 1] - z[j - 2]; if (j > i + 1 && d * dp >= 0) alt = false; } if (alt) push(4, i, i + 13); }
    for (i = 0; i + 2 < k; i++) {
      var w = [z[i], z[i + 1], z[i + 2]];
      if (w.filter(function (v) { return v > 2; }).length >= 2) push(5, i, i + 2);
      if (w.filter(function (v) { return v < -2; }).length >= 2) push(5, i, i + 2);
    }
    for (i = 0; i + 4 < k; i++) {
      var w5 = z.slice(i, i + 5);
      if (w5.filter(function (v) { return v > 1; }).length >= 4) push(6, i, i + 4);
      if (w5.filter(function (v) { return v < -1; }).length >= 4) push(6, i, i + 4);
    }
    for (i = 0; i + 14 < k; i++) { var all1 = true; for (j = i; j < i + 15; j++) if (Math.abs(z[j]) >= 1) all1 = false; if (all1) push(7, i, i + 14); }
    for (i = 0; i + 7 < k; i++) { var allOut = true; for (j = i; j < i + 8; j++) if (Math.abs(z[j]) <= 1) allOut = false; if (allOut) push(8, i, i + 7); }
    return out;
  };
  MT.RULE_TEXT = {
    1: 'نقطة أبعد من 3 انحرافات معيارية عن خط المركز.',
    2: '9 نقاط متتالية على نفس الجهة من خط المركز.',
    3: '6 نقاط متتالية صاعدة أو هابطة.',
    4: '14 نقطة متتالية بالتبادل صعودًا وهبوطًا.',
    5: '2 من 3 نقاط أبعد من 2σ على نفس الجهة.',
    6: '4 من 5 نقاط أبعد من 1σ على نفس الجهة.',
    7: '15 نقطة متتالية داخل 1σ (أي جهة).',
    8: '8 نقاط متتالية خارج 1σ (أي جهة).'
  };

  /* ───────────────────── tests ───────────────────── */
  MT.t1 = function (mean, sd, k, mu0) {
    var se = sd / Math.sqrt(k), t = (mean - mu0) / se, df = k - 1, tc = MT.tInv(0.975, df);
    return { t: t, df: df, p: 2 * (1 - MT.tCdf(Math.abs(t), df)),
      diff: mean - mu0, lo: mean - tc * se, hi: mean + tc * se, se: se };
  };
  MT.t2 = function (m1, s1, n1, m2, s2, n2) {
    var v1 = s1 * s1 / n1, v2 = s2 * s2 / n2, se = Math.sqrt(v1 + v2), diff = m1 - m2;
    var df = Math.pow(v1 + v2, 2) / (v1 * v1 / (n1 - 1) + v2 * v2 / (n2 - 1));
    var t = diff / se, tc = MT.tInv(0.975, df);
    return { t: t, df: df, p: 2 * (1 - MT.tCdf(Math.abs(t), df)), diff: diff,
      se: se, lo: diff - tc * se, hi: diff + tc * se, pooledDf: n1 + n2 - 2 };
  };
  MT.paired = function (a, b) {
    var d = [], i;
    for (i = 0; i < Math.min(a.length, b.length); i++) if (n(a[i]) && n(b[i])) d.push(a[i] - b[i]);
    return MT.t1(MT.mean(d), MT.sd(d), d.length, 0);
  };
  /* exact binomial two-sided: equal tails mirrored around the expected count (Minitab's printed example) */
  MT.prop1 = function (x, nn, p0) {
    var e = nn * p0, lo = Math.max(0, Math.floor(2 * e - x)), hi = Math.ceil(x);
    var tailLo = MT.binomCdf(lo, nn, p0), tailHi = MT.binomSf(hi, nn, p0);
    var pEq = Math.min(1, tailLo + tailHi);
    var obs = MT.binomPmf(Math.round(x), nn, p0), pSmall = 0;
    for (var k = 0; k <= nn; k++) { var pm = MT.binomPmf(k, nn, p0); if (pm <= obs * (1 + 1e-7)) pSmall += pm; }
    var ph = x / nn, z = (ph - p0) / Math.sqrt(p0 * (1 - p0) / nn);
    return { phat: ph, p: pEq, pSmall: Math.min(1, pSmall), z: z, lo: lo, hi: hi,
      tailLo: tailLo, tailHi: tailHi, n: nn, x: x };
  };
  MT.prop2 = function (x1, n1, x2, n2) {
    var p1 = x1 / n1, p2 = x2 / n2, pp = (x1 + x2) / (n1 + n2);
    var se = Math.sqrt(pp * (1 - pp) * (1 / n1 + 1 / n2));
    var z = (p1 - p2) / se;
    return { p1: p1, p2: p2, diff: p1 - p2, z: z, p: 2 * (1 - MT.normCdf(Math.abs(z))), pooled: pp };
  };

  /* one-way ANOVA from groups [[..],[..]] */
  MT.anova = function (groups) {
    var g = groups.map(function (a) { return a.filter(n); }).filter(function (a) { return a.length > 1; });
    var k = g.length, N = 0, all = [];
    g.forEach(function (a) { N += a.length; all = all.concat(a); });
    var gm = MT.mean(all), ssb = 0, ssw = 0;
    var rows = g.map(function (a) {
      var m = MT.mean(a), s = MT.sd(a), d = m - gm;
      ssb += a.length * d * d; ssw += (a.length - 1) * s * s;
      return { n: a.length, mean: m, sd: s, ss: a.length * d * d, err: (a.length - 1) * s * s };
    });
    var dfb = k - 1, dfw = N - k, msb = ssb / dfb, msw = ssw / dfw, F = msb / msw;
    var p = 1 - MT.fCdf(F, dfb, dfw);
    return { rows: rows, k: k, N: N, gm: gm, ssb: ssb, ssw: ssw, sst: ssb + ssw,
      dfb: dfb, dfw: dfw, msb: msb, msw: msw, F: F, p: p,
      s: Math.sqrt(msw), r2: ssb / (ssb + ssw), r2adj: 1 - (1 - ssb / (ssb + ssw)) * (N - 1) / dfw,
      pooledSd: Math.sqrt(msw) };
  };
  /* one-way ANOVA from summary stats [[n,mean,sd],..] — same algebra, Minitab's summarised-data path */
  MT.anovaSummary = function (sums) {
    var k = sums.length, N = 0, num = 0;
    sums.forEach(function (s) { N += s[0]; num += s[0] * s[1]; });
    var gm = num / N, ssb = 0, ssw = 0;
    var rows = sums.map(function (s) {
      var d = s[1] - gm; ssb += s[0] * d * d; ssw += (s[0] - 1) * s[2] * s[2];
      return { n: s[0], mean: s[1], sd: s[2] };
    });
    var dfb = k - 1, dfw = N - k, msb = ssb / dfb, msw = ssw / dfw, F = msb / msw;
    return { rows: rows, k: k, N: N, gm: gm, ssb: ssb, ssw: ssw, sst: ssb + ssw, dfb: dfb, dfw: dfw,
      msb: msb, msw: msw, F: F, p: 1 - MT.fCdf(F, dfb, dfw), s: Math.sqrt(msw),
      r2: ssb / (ssb + ssw), r2adj: 1 - (1 - ssb / (ssb + ssw)) * (N - 1) / dfw };
  };

  /* simple linear regression */
  MT.reg = function (x, y) {
    var pts = [];
    for (var i = 0; i < Math.min(x.length, y.length); i++) if (n(x[i]) && n(y[i])) pts.push([x[i], y[i]]);
    var k = pts.length;
    if (k < 3) return { n: k };
    var mx = MT.mean(pts.map(function (p) { return p[0]; })), my = MT.mean(pts.map(function (p) { return p[1]; }));
    var sxx = 0, sxy = 0, syy = 0;
    pts.forEach(function (p) { sxx += (p[0] - mx) * (p[0] - mx); sxy += (p[0] - mx) * (p[1] - my); syy += (p[1] - my) * (p[1] - my); });
    var b = sxy / sxx, a = my - b * mx, sse = 0, res = [];
    pts.forEach(function (p) { var e = p[1] - (a + b * p[0]); sse += e * e; res.push(e); });
    var df = k - 2, mse = sse / df, seB = Math.sqrt(mse / sxx), seA = Math.sqrt(mse * (1 / k + mx * mx / sxx));
    var ssr = syy - sse, r2 = ssr / syy, tc = MT.tInv(0.975, df);
    return { n: k, a: a, b: b, seA: seA, seB: seB, s: Math.sqrt(mse), df: df,
      tA: a / seA, tB: b / seB, pA: 2 * (1 - MT.tCdf(Math.abs(a / seA), df)), pB: 2 * (1 - MT.tCdf(Math.abs(b / seB), df)),
      r2: r2, r2adj: 1 - (1 - r2) * (k - 1) / df, ssr: ssr, sse: sse, sst: syy,
      bLo: b - tc * seB, bHi: b + tc * seB, aLo: a - tc * seA, aHi: a + tc * seA,
      mx: mx, my: my, sxx: sxx, res: res, pts: pts, tc: tc, mse: mse };
  };
  /* 2-level factorial effects from coded runs [[A,B,..,y],..] */
  MT.effects2k = function (runs) {
    var k = runs.length ? runs[0].length - 1 : 0;
    var names = []; for (var i = 0; i < k; i++) names.push(String.fromCharCode(65 + i));
    var terms = [];
    for (var m = 1; m < (1 << k); m++) {
      var t = [], label = '';
      for (var b = 0; b < k; b++) if (m & (1 << b)) { t.push(b); label += names[b]; }
      terms.push({ idx: t, label: label });
    }
    var grand = MT.mean(runs.map(function (r) { return r[k]; }));
    var sst = 0;
    runs.forEach(function (r) { sst += Math.pow(r[k] - grand, 2); });
    var out = terms.map(function (t) {
      var hi = [], lo = [];
      runs.forEach(function (r) {
        var prod = 1; t.idx.forEach(function (b) { prod *= r[b]; });
        (prod > 0 ? hi : lo).push(r[k]);
      });
      var eff = MT.mean(hi) - MT.mean(lo);
      return { label: t.label, eff: eff, coef: eff / 2, ss: runs.length / 4 * eff * eff };
    });
    var ssModel = out.reduce(function (s, t) { return s + t.ss; }, 0);
    var sse = Math.max(0, sst - ssModel), dfm = out.length, dfe = runs.length - dfm - 1;
    var mse = dfe > 0 ? sse / dfe : NaN;
    out.forEach(function (t) {
      t.seCoef = dfe > 0 ? Math.sqrt(mse / (runs.length / 2)) : NaN;
      t.t = t.coef / t.seCoef; t.p = dfe > 0 ? 2 * (1 - MT.tCdf(Math.abs(t.t), dfe)) : NaN;
    });
    return { terms: out, grand: grand, sst: sst, sse: sse, s: Math.sqrt(mse), dfe: dfe,
      r2: 1 - sse / sst, r2adj: 1 - (1 - (1 - sse / sst)) * (runs.length - 1) / Math.max(1, dfe) };
  };

  /* process capability */
  MT.cap = function (vals, lsl, usl, target, withinSigma) {
    var v = vals.filter(n), m = MT.mean(v), s = MT.sd(v), sw = withinSigma || s;
    var out = { n: v.length, mean: m, sd: s, within: sw, lsl: lsl, usl: usl, target: target };
    out.cp = (n(usl) && n(lsl)) ? (usl - lsl) / (6 * sw) : NaN;
    var cpu = n(usl) ? (usl - m) / (3 * sw) : Infinity, cpl = n(lsl) ? (m - lsl) / (3 * sw) : Infinity;
    out.cpu = cpu; out.cpl = cpl; out.cpk = Math.min(cpu, cpl);
    out.pp = (n(usl) && n(lsl)) ? (usl - lsl) / (6 * s) : NaN;
    out.ppu = n(usl) ? (usl - m) / (3 * s) : Infinity; out.ppl = n(lsl) ? (m - lsl) / (3 * s) : Infinity;
    out.ppk = Math.min(out.ppu, out.ppl);
    var pAbove = n(usl) ? 1 - MT.normCdf((usl - m) / s) : 0;
    var pBelow = n(lsl) ? MT.normCdf((lsl - m) / s) : 0;
    out.ppm = (pAbove + pBelow) * 1e6;
    if (out.ppm > 0 && out.ppm < 1e6) {
      out.z = MT.normInv(1 - out.ppm / 1e6);
      out.sigmaLevel = out.z + 1.5;
    } else {
      out.z = 3 * Math.min(cpu, cpl);
      out.sigmaLevel = out.z + 1.5;
      out.capped = true;
    }
    return out;
  };
  MT.sigmaFromDpmo = function (dpmo, shift) {
    var z = MT.normInv(1 - dpmo / 1e6);
    return { z: z, level: z + (shift === false ? 0 : 1.5) };
  };

  /* ───────────────────── chart layer ───────────────────── */
  var charts = MT.charts = {};
  var view = MT.view = {};
  var hover = { i: null };
  var specs = {};

  var mtPlugin = {
    id: 'mtframe',
    afterDraw: function (ch) {
      var o = (ch.options.plugins && ch.options.plugins.mtframe) || {};
      var ctx = ch.ctx, ca = ch.chartArea; if (!ca) return;
      ctx.save();
      ctx.strokeStyle = C.frame; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(ca.left, ca.top); ctx.lineTo(ca.right, ca.top);
      ctx.moveTo(ca.right, ca.top); ctx.lineTo(ca.right, ca.bottom);
      ctx.stroke();
      if (o.title) {
        ctx.fillStyle = C.ink; ctx.font = '600 12.5px ' + MT.FONT;
        ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        ctx.fillText(o.title, (ca.left + ca.right) / 2, ca.top - 9);
      }
      if (o.xTitle) {
        ctx.fillStyle = '#333'; ctx.font = '10.5px ' + MT.FONT;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(o.xTitle, (ca.left + ca.right) / 2, ch.height - 8);
      }
      if (o.limits && o.limits.length) {
        var ys = [];
        o.limits.forEach(function (l) {
          if (!n(l.v)) return;
          ys.push({ y: ch.scales.y.getPixelForValue(l.v), t: l.t || MT.f(l.v, 3), c: l.c || C.red });
        });
        ys.sort(function (a, b) { return a.y - b.y; });
        for (var i = 1; i < ys.length; i++) if (ys[i].y - ys[i - 1].y < 11) ys[i].y = ys[i - 1].y + 11;
        ctx.font = '10px ' + MT.FONT; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ys.forEach(function (l) { ctx.fillStyle = l.c; ctx.fillText(l.t, ca.right + 5, l.y); });
      }
      if (hover.i != null && o.sync) {
        var idx = ch.$idx || [];
        var pos = idx.indexOf(hover.i);
        if (pos >= 0) {
          var hx = ch.scales.x.getPixelForValue(pos);
          ctx.strokeStyle = 'rgba(20,20,20,.38)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
          ctx.beginPath(); ctx.moveTo(hx, ca.top); ctx.lineTo(hx, ca.bottom); ctx.stroke(); ctx.setLineDash([]);
        }
      }
      ctx.restore();
    }
  };

  var mtVline = {
    id: 'mtvline',
    afterDatasetsDraw: function (ch) {
      var o = (ch.options.plugins && ch.options.plugins.mtvline) || {};
      if (!o.lines || !o.lines.length) return;
      var ctx = ch.ctx, ca = ch.chartArea, x = ch.scales.x;
      ctx.save();
      o.lines.forEach(function (l, i) {
        var px = x.getPixelForValue(l.x);
        if (!isFinite(px)) return;
        ctx.strokeStyle = l.color || C.mute; ctx.lineWidth = 1.1; ctx.setLineDash(l.dash || [4, 4]);
        ctx.beginPath(); ctx.moveTo(px, ca.top); ctx.lineTo(px, ca.bottom); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = l.color || C.mute; ctx.font = '600 9.5px ' + MT.FONT;
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillText(l.label || '', px + 3, ca.top + 2 + (i % 2) * 12);
      });
      ctx.restore();
    }
  };

  function decFor(span) {
    if (!n(span) || span === 0) return 2;
    var a = Math.abs(span);
    if (a >= 500) return 0;
    if (a >= 50) return 1;
    if (a >= 5) return 2;
    if (a >= 0.5) return 3;
    return 4;
  }

  function slice(id, k) {
    var v = view[id];
    var i0 = v ? Math.max(0, v.from) : 0, i1 = v ? Math.min(k - 1, v.to) : k - 1;
    var out = []; for (var i = i0; i <= i1; i++) out.push(i);
    return out;
  }

  /**
   * spec = {kind, labels, series:[{label,data,color,dash,fill,points,hollow}], limits:[{v,t,c,dash}],
   *         title, xTitle, xUnit, yUnit, onPick, exclude:Set, legend:'#el', height, yZero, tip:fn}
   */
  MT.chart = function (id, spec) {
    var el = document.getElementById(id);
    if (!el || !root.Chart) return null;
    specs[id] = spec;
    var k = spec.labels.length;
    var idx = slice(id, k);
    var L = idx.map(function (i) { return spec.labels[i]; });
    var ds = [];
    var hidden = spec.hidden || {};
    (spec.series || []).forEach(function (s) {
      var data = idx.map(function (i) { return n(s.data[i]) ? s.data[i] : null; });
      var isEx = spec.exclude || {};
      var bg = s.color, pr = [];
      if (s.points !== false) {
        pr = idx.map(function (i) {
          if (isEx[i]) return 4.6;
          if (s.flag && s.flag[i]) return 4.2;
          return s.radius == null ? 2.8 : s.radius;
        });
      }
      ds.push({
        type: s.type,
        label: s.label, data: data,
        showLine: s.showLine === false ? false : undefined,
        borderColor: s.color, backgroundColor: s.fill ? s.fill : s.color,
        borderWidth: s.showLine === false ? 0 : (s.width == null ? 1.2 : s.width),
        borderDash: s.dash || [],
        pointRadius: s.points === false ? 0 : pr,
        pointStyle: s.points === false ? false : idx.map(function (i) { return (spec.exclude && spec.exclude[i]) ? 'crossRot' : 'circle'; }),
        pointBackgroundColor: s.points === false ? s.color : idx.map(function (i) {
          if (spec.exclude && spec.exclude[i]) return '#fff';
          if (s.flag && s.flag[i]) return s.flagColor || C.red;
          return s.pointColor || s.color;
        }),
        pointBorderColor: s.points === false ? s.color : idx.map(function (i) {
          if (spec.exclude && spec.exclude[i]) return C.mute;
          if (s.flag && s.flag[i]) return s.flagColor || C.red;
          return s.pointColor || s.color;
        }),
        pointBorderWidth: 1.2, pointHoverRadius: 6, pointHoverBorderColor: '#fff', pointHoverBorderWidth: 2,
        fill: s.fill ? 'origin' : false, tension: 0,
        order: s.order == null ? 2 : s.order, hidden: !!hidden[s.label],
        spanGaps: true
      });
    });
    // limit lines as extra datasets so hover and hide work
    (spec.limits || []).forEach(function (l) {
      ds.push({
        type: 'line',
        label: l.t || (MT.T('حد ', 'Limit ') + MT.f(l.v, 3)), data: idx.map(function () { return l.v; }),
        borderColor: l.c || C.red, borderWidth: 1.1, borderDash: l.dash || [5, 3],
        pointRadius: 0, pointStyle: false, fill: false, tension: 0, order: 4,
        _limit: true
      });
    });
    var lim = (spec.limits || []).filter(function (l) { return n(l.v); });
    var yMin, yMax;
    if (view[id] && view[id].yz > 1) {
      var all = [];
      (spec.series || []).forEach(function (s) { idx.forEach(function (i) { if (n(s.data[i])) all.push(s.data[i]); }); });
      lim.forEach(function (l) { all.push(l.v); });
      if (all.length) {
        var mn = Math.min.apply(null, all), mx = Math.max.apply(null, all);
        var mid = (mn + mx) / 2, half = (mx - mn) / 2 / view[id].yz;
        yMin = mid - half; yMax = mid + half;
      }
    }
    if (spec.yMin != null && yMin == null) yMin = spec.yMin;
    if (spec.yMax != null && yMax == null) yMax = spec.yMax;

    var cfg = {
      type: spec.type || 'line',
      data: { labels: L, datasets: ds },
      plugins: [mtPlugin, mtVline].concat(spec.plugins || []),
      options: {
        responsive: true, maintainAspectRatio: false, animation: { duration: 220 },
        layout: { padding: { top: 26, right: 58, bottom: 24, left: 2 } },
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          mtvline: { lines: spec.vlines || [] },
          mtframe: { title: spec.title, xTitle: spec.xTitle, limits: lim.map(function (l) { return { v: l.v, c: l.c, t: l.t }; }), sync: spec.sync !== false },
          tooltip: {
            backgroundColor: 'rgba(255,255,255,.98)', titleColor: '#111', bodyColor: '#333',
            borderColor: '#c9c9c9', borderWidth: 1, padding: 9, displayColors: true, boxWidth: 8, boxHeight: 8,
            rtl: true, textDirection: 'rtl', titleAlign: 'right', bodyAlign: 'right', caretPadding: 8,
            titleFont: { family: MT.FONT, size: 11.5, weight: 'bold' }, bodyFont: { family: MT.FONT, size: 11 },
            callbacks: {
              title: function (it) { return (spec.tipTitle || '') + it[0].label; },
              label: function (c) {
                var d = c.dataset, v = c.parsed.y;
                if (v == null) return null;
                var name = d.label;
                var val = MT.f(v, decFor(c.chart.scales.y.max - c.chart.scales.y.min));
                var out = [name + ': ' + val + (spec.yUnit ? ' ' + spec.yUnit : '')];
                if (spec.tip) { var extra = spec.tip(idx[c.dataIndex], name, v); if (extra) out = out.concat(extra); }
                return out;
              }
            }
          }
        },
        scales: {
          x: { grid: { display: false }, border: { color: C.frame },
            ticks: { color: '#333', font: { family: MT.FONT, size: 10 }, maxTicksLimit: 15, maxRotation: 0, autoSkip: true } },
          y: { position: 'left', grid: { color: C.grid, drawTicks: false }, border: { color: C.frame },
            min: yMin, max: yMax, beginAtZero: spec.yZero == null ? (spec.type === 'bar') : !!spec.yZero,
            ticks: { color: '#333', font: { family: MT.FONT, size: 10 }, padding: 5,
              callback: function (v) { return MT.f(+v, decFor(this.max - this.min)); } } }
        },
        onClick: function (e, items) {
          if (!spec.onPick) return;
          var pts = items && items.length ? items : chart.getElementsAtEventForMode(e, 'nearest', { intersect: true }, false);
          if (!pts.length) return;
          spec.onPick(idx[pts[0].index]);
        }
      }
    };
    if (spec.type === 'radar') {
      cfg.options.layout.padding = { top: 26, right: 18, bottom: 10, left: 18 };
      cfg.options.scales = { r: { beginAtZero: true, min: spec.rMin == null ? 0 : spec.rMin, max: spec.rMax == null ? 5 : spec.rMax,
        grid: { color: C.grid }, angleLines: { color: C.grid },
        pointLabels: { color: '#333', font: { family: MT.FONT, size: 11 } },
        ticks: { color: '#333', backdropColor: 'transparent', font: { family: MT.FONT, size: 9 } } } };
    }
    if (spec.type === 'bar' || spec.type === 'scatter') cfg.options.scales.x.grid = { color: 'transparent' };
    if (charts[id]) { try { charts[id].destroy(); } catch (e) {} }
    var chart = new root.Chart(el.getContext('2d'), cfg);
    chart.$idx = idx;
    charts[id] = chart;
    el.style.cursor = spec.onPick ? 'pointer' : 'crosshair';
    el.onmousemove = function (e) {
      var pts = chart.getElementsAtEventForMode(e, 'index', { intersect: false }, false);
      var j = pts.length ? pts[0].index : null;
      var full = j == null ? null : idx[j];
      if (full !== hover.i) {
        hover.i = full;
        Object.keys(charts).forEach(function (c) { try { charts[c].draw(); } catch (x) {} });
        if (spec.onHover) spec.onHover(full);
      }
    };
    el.onmouseleave = function () {
      if (hover.i != null) {
        hover.i = null;
        Object.keys(charts).forEach(function (c) { try { charts[c].draw(); } catch (x) {} });
        if (spec.onHover) spec.onHover(null);
      }
    };
    el.ondblclick = function () { MT.reset(id); };
    el.addEventListener('wheel', function (e) {
      if (!(e.ctrlKey || e.metaKey || e.shiftKey)) return;
      e.preventDefault();
      if (e.shiftKey) { MT.zoomY(id, e.deltaY < 0 ? 1.35 : 1 / 1.35); return; }
      MT.zoomX(id, e.deltaY < 0 ? 1 / 1.4 : 1.4);
    }, { passive: false });
    if (spec.legend) MT.legend(spec.legend, id, spec);
    MT.viewBar(spec.viewBar, id);
    return chart;
  };

  MT.legend = function (sel, id, spec) {
    var box = typeof sel === 'string' ? document.querySelector(sel) : sel;
    if (!box) return;
    var hidden = spec.hidden || {};
    var items = (spec.series || []).map(function (s) {
      return '<button type="button" class="mt-chip' + (hidden[s.label] ? ' is-off' : '') + '" data-mt-ser="' + s.label + '">' +
        '<i style="background:' + s.color + '"></i>' + s.label + '</button>';
    }).join('');
    if (spec.legendExtra) items += spec.legendExtra;
    box.innerHTML = items;
    box.onclick = function (e) {
      var b = e.target.closest('[data-mt-ser]');
      if (!b) return;
      var lbl = b.getAttribute('data-mt-ser');
      var c = charts[id]; if (!c) return;
      c.data.datasets.forEach(function (d, i) { if (d.label === lbl) c.setDatasetVisibility(i, !c.isDatasetVisible(i)); });
      b.classList.toggle('is-off');
      c.update('none');
    };
  };

  MT.viewBar = function (sel, id) {
    if (!sel) return;
    var el = typeof sel === 'string' ? document.querySelector(sel) : sel;
    if (!el) return;
    var spec = specs[id], v = view[id];
    var k = spec ? spec.labels.length : 0;
    var idx = slice(id, k);
    var txt = idx.length === k ? (MT.T('كل النقاط', 'All points') + ' (' + k + ')')
      : (MT.T('عرض ', 'Showing ') + spec.labels[idx[0]] + ' – ' + spec.labels[idx[idx.length - 1]] + ' (' + idx.length + MT.T(' من ', ' of ') + k + ')');
    if (v && v.yz > 1) txt += MT.T(' · تكبير رأسي ×', ' · vertical zoom ×') + v.yz.toFixed(1);
    el.innerHTML = '<span>' + txt + '</span>' +
      '<button type="button" class="mt-mini" data-mt-zoom="in">' + MT.T('تكبير', 'Zoom in') + ' +</button>' +
      '<button type="button" class="mt-mini" data-mt-zoom="out">' + MT.T('تصغير', 'Zoom out') + ' −</button>' +
      '<button type="button" class="mt-mini" data-mt-zoom="reset"' + ((v && (v.yz > 1 || v.to - v.from < k - 1)) ? '' : ' hidden') + '>' + MT.T('إعادة الضبط', 'Reset') + '</button>';
    el.querySelectorAll('[data-mt-zoom]').forEach(function (b) {
      b.onclick = function () {
        var a = b.getAttribute('data-mt-zoom');
        if (a === 'in') MT.zoomX(id, 1 / 1.6);
        else if (a === 'out') MT.zoomX(id, 1.6);
        else MT.reset(id);
      };
    });
  };

  MT.zoomX = function (id, f) {
    var spec = specs[id]; if (!spec) return;
    var k = spec.labels.length, v = view[id] || { from: 0, to: k - 1 };
    var span = v.to - v.from, ns = Math.round(span / f);
    if (ns >= k - 1) { view[id] = { from: 0, to: k - 1, yz: (v.yz || 1) }; MT.render(id); return; }
    ns = Math.max(3, ns);
    var a = (v.from + v.to) / 2, from = Math.round(a - ns / 2);
    from = Math.max(0, Math.min(k - 1 - ns, from));
    view[id] = { from: from, to: from + ns, yz: (v.yz || 1) };
    MT.render(id);
  };
  MT.zoomY = function (id, f) {
    var v = view[id] || { from: 0, to: (specs[id] ? specs[id].labels.length - 1 : 0), yz: 1 };
    v.yz = Math.max(1, Math.min(8, (v.yz || 1) * f));
    view[id] = v; MT.render(id);
  };
  MT.reset = function (id) {
    var spec = specs[id]; if (!spec) return;
    view[id] = { from: 0, to: spec.labels.length - 1, yz: 1 };
    MT.render(id);
  };
  MT.render = function (id) {
    var spec = specs[id]; if (!spec) return;
    var yz = view[id] ? view[id].yz : 1, from = view[id] ? view[id].from : 0, to = view[id] ? view[id].to : null;
    var keep = { from: from, to: to, yz: yz };
    MT.chart(id, spec);
    view[id] = keep;
    if (keep.to != null && keep.to < spec.labels.length - 1) {
      // re-apply the narrowed window after the redraw
      MT.chart(id, spec);
    }
  };

  /* ───────────────────── session-output panels ───────────────────── */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  MT.esc = esc;

  MT.panel = {};
  MT.panel.stats = function (sel, items, title) {
    var el = typeof sel === 'string' ? document.querySelector(sel) : sel;
    if (!el) return;
    el.innerHTML = (title ? '<div class="mt-stats-h">' + title + '</div>' : '') +
      '<div class="mt-stats-g">' + items.map(function (it) {
        return '<div class="mt-stat' + (it.tone ? ' is-' + it.tone : '') + '"><span class="mt-stat__k">' + it.k + '</span>' +
          '<span class="mt-stat__v">' + it.v + '</span>' + (it.s ? '<span class="mt-stat__s">' + it.s + '</span>' : '') + '</div>';
      }).join('') + '</div>';
  };
  MT.panel.reading = function (sel, r) {
    var el = typeof sel === 'string' ? document.querySelector(sel) : sel;
    if (!el) return;
    el.innerHTML = '<div class="mt-read is-' + (r.level || 'ok') + '">' +
      '<div class="mt-read__h"><span class="mt-read__badge">' + (r.badge || MT.T('قراءة النتيجة', 'Reading the result')) + '</span>' +
      '<b>' + r.what + '</b></div>' +
      '<div class="mt-read__row"><span>' + MT.T('السبب المحتمل', 'Likely cause') + '</span><p>' + r.why + '</p></div>' +
      '<div class="mt-read__row"><span>' + MT.T('الإجراء المقترح', 'Suggested action') + '</span><p>' + r.action + '</p></div>' +
      (r.extra ? '<div class="mt-read__row"><span>' + MT.T('ملاحظة', 'Note') + '</span><p>' + r.extra + '</p></div>' : '') +
      '</div>';
  };
  MT.panel.calc = function (sel, lines, title) {
    var el = typeof sel === 'string' ? document.querySelector(sel) : sel;
    if (!el) return;
    el.innerHTML = '<div class="mt-calc"><div class="mt-calc__h">' + (title || MT.T('الخطوات والحساب', 'Steps and arithmetic')) + '</div>' +
      '<ol>' + lines.map(function (l) { return '<li>' + l + '</li>'; }).join('') + '</ol></div>';
  };
  MT.panel.table = function (sel, head, rows, title, note) {
    var el = typeof sel === 'string' ? document.querySelector(sel) : sel;
    if (!el) return;
    el.innerHTML = '<div class="mt-tbl-wrap">' + (title ? '<div class="mt-calc__h">' + title + '</div>' : '') +
      '<table class="mt-tbl"><thead><tr>' + head.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr>' + r.map(function (c, i) {
          var cls = (i === 0 ? ' class="mt-tbl__k"' : '');
          return '<td' + cls + '>' + c + '</td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody></table>' + (note ? '<p class="mt-tbl__note">' + note + '</p>' : '') + '</div>';
  };
  MT.panel.verify = function (sel, rows, note) {
    function norm(v) {
      if (v == null) return '—';
      var str = String(v);
      if (/^-?\d+(\.\d+)?$/.test(str)) {
        var dec = (str.split('.')[1] || '').length;
        return MT.f(parseFloat(str), dec);
      }
      return str;
    }
    var el = typeof sel === 'string' ? document.querySelector(sel) : sel;
    if (!el) return;
    el.innerHTML = '<div class="mt-verify"><div class="mt-calc__h">' + MT.T('جدول التحقق — الأرقام مقابل المصدر', 'Verification table — the tool against the source') + '</div>' +
      '<div class="mt-tbl-wrap"><table class="mt-tbl mt-tbl--v"><thead><tr>' +
      '<th>' + MT.T('البند', 'Item') + '</th><th>' + MT.T('المصدر', 'Source') + '</th><th>' + MT.T('القيمة المنشورة', 'Published') + '</th><th>' + MT.T('مخرج الأداة', 'Tool output') + '</th><th>' + MT.T('الفرق', 'Difference') + '</th><th>' + MT.T('الحالة', 'Status') + '</th></tr></thead><tbody>' +
      rows.map(function (r) {
        var st = r.ok === true ? '<span class="mt-ok">' + MT.T('مطابق', 'Match') + '</span>' : r.ok === 'near' ? '<span class="mt-near">' + MT.T('داخل التقريب', 'Within rounding') + '</span>' : '<span class="mt-bad">' + MT.T('مراجعة', 'Check') + '</span>';
        return '<tr><td class="mt-tbl__k">' + r.item + '</td><td class="mt-src">' + r.src + '</td><td class="num">' + norm(r.pub) + '</td><td class="num">' + norm(r.got) + '</td><td class="num">' + norm(r.diff) + '</td><td>' + st + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      (note ? '<p class="mt-tbl__note">' + note + '</p>' : '') + '</div>';
  };
  MT.panel.sources = function (sel, items) {
    var el = typeof sel === 'string' ? document.querySelector(sel) : sel;
    if (!el) return;
    el.innerHTML = '<div class="mt-src-box"><b>المصادر</b><ul>' + items.map(function (s) { return '<li>' + s + '</li>'; }).join('') + '</ul></div>';
  };

  /* ───────────────────── tabs + data helpers ───────────────────── */
  MT.tabs = function (rootSel, onChange) {
    var rootEl = typeof rootSel === 'string' ? document.querySelector(rootSel) : rootSel;
    if (!rootEl) return;
    rootEl.addEventListener('click', function (e) {
      var b = e.target.closest('[data-mt-tab]');
      if (!b) return;
      var name = b.getAttribute('data-mt-tab');
      rootEl.querySelectorAll('[data-mt-tab]').forEach(function (x) {
        x.classList.toggle('is-on', x === b);
        x.setAttribute('aria-selected', x === b ? 'true' : 'false');
      });
      document.querySelectorAll('[data-mt-panel]').forEach(function (p) {
        p.hidden = p.getAttribute('data-mt-panel') !== name;
      });
      if (onChange) onChange(name);
    });
    var first = rootEl.querySelector('[data-mt-tab]');
    if (first) first.click();
  };
  MT.nums = function (txt) {
    if (!txt) return [];
    var out = String(txt).replace(/[\u0660-\u0669]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x0660 + 48); })
      .replace(/[\u06F0-\u06F9]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x06F0 + 48); })
      .split(/[\s,;،\n\t]+/);
    return out.map(function (s) { var v = parseFloat(s); return isFinite(v) ? v : null; }).filter(n);
  };
  MT.lines = function (txt) {
    return String(txt || '').split(/\n/).map(function (l) { return l.trim(); }).filter(function (l) { return l; });
  };
  MT.rows = function (txt) {
    return MT.lines(txt).map(function (l) {
      return l.split(/[\s,;\t،]+/).map(function (s) { var v = parseFloat(s); return isFinite(v) ? v : null; });
    });
  };
  MT.alertBox = function (sel, list) {
    var el = typeof sel === 'string' ? document.querySelector(sel) : sel;
    if (!el) return;
    el.innerHTML = list.map(function (a) {
      return '<div class="mt-alert is-' + (a.t || 'info') + '"><div class="mt-alert__h">' + a.h + '</div><div class="mt-alert__b">' + a.m + '</div></div>';
    }).join('');
  };
  MT.S = MT;   /* the statistics namespace, aliased */
  MT.isEn = function () { return (document.documentElement.lang || 'ar').indexOf('en') === 0; };
  MT.T = function (ar, en) { return MT.isEn() ? en : ar; };
})(typeof window !== 'undefined' ? window : globalThis);
