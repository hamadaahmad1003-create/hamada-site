/*!
 * variation-ui.js — the variation / capability workspace
 * Tabs: capability, normality, within vs overall, individuals chart,
 * confidence intervals, session output. Every plot zooms, toggles series and
 * (on the individuals chart) excludes a point and recomputes.
 */
(function () {
  'use strict';
  var C = window.VariationCore, M = window.LabMT, D = window.LabDist;
  if (!C || !M) return;
  var KEY = 'ha_var_input', KEY2 = 'ha_var_mt';
  var T = function (ar, en) { return M.T(ar, en); };
  var q = function (s, r) { return (r || document).querySelector(s); };

  var WEIGHTS = [501.5, 500.6, 499.9, 498.2, 498.4, 498.7, 498.7, 499.5, 500.0, 499.0,
    498.5, 498.6, 499.8, 500.3, 499.0, 498.3, 499.6, 501.2, 500.6, 499.7, 500.8, 500.2, 500.7, 501.6,
    501.6, 501.0, 501.2, 500.1, 499.9, 499.3, 499.4, 499.1, 499.3, 499.2, 499.5, 499.7, 500.1, 501.3,
    499.3, 500.7];

  /* Published case: SPC for Excel, "Cpk vs Ppk" (BPI Consulting, 2014), Process 1 data,
     30 subgroups of 4, LSL 65, USL 145. Published: mean 98.98, s 9.89, Rbar 19.65,
     sigma(within) 9.54, Cpk 1.19, Ppk 1.14. */
  var REF = {
    data: [90.2, 113.8, 111.8, 104.4, 105.6, 98.8, 109.3, 113.5, 104, 84.5, 98.9, 97, 112.4, 86.2, 85.5,
      106.5, 96.6, 99.9, 112.9, 96.8, 91.7, 101.3, 107.1, 101.2, 112, 97.9, 109, 95.2, 91.8, 98, 98.1,
      79.2, 94.9, 87.1, 104.3, 112.7, 101.1, 104, 101.1, 102.7, 100.6, 83.3, 96.6, 88.5, 80.5, 95, 98.3,
      113.6, 89.2, 93.9, 98.5, 106.7, 96.7, 96.8, 106.2, 90, 74.2, 104.3, 111.2, 108.7, 100.8, 106, 101.5,
      108.8, 96.7, 101.3, 100.4, 95.1, 105.1, 92, 92.5, 95, 104.5, 94.5, 91.3, 82.7, 110.1, 110.7, 104,
      115.6, 116.9, 86.3, 96.4, 99.3, 78.9, 91.4, 96.5, 109.2, 112.2, 110.5, 98.3, 109.2, 88.8, 105.9,
      86.3, 76, 98.6, 93.5, 106.2, 92.8, 99.1, 99.6, 83.6, 106.5, 90.5, 110, 82.6, 86, 106.7, 107.9, 109.9,
      108.8, 87.4, 95, 108.5, 96.7, 112.7, 78.4, 112.8, 81.1],
    k: 4, lsl: 65, usl: 145, target: 105
  };

  var st = { excluded: {}, tab: 'cap', plots: {} };

  function f(v, d) { return M.fmt(v, d); }
  function field(name) { return q('[data-var="' + name + '"]'); }
  function readSpec() {
    var t = parseFloat(field('target') && field('target').value);
    var tol = parseFloat(field('tol') && field('tol').value);
    var usl = parseFloat(field('usl') && field('usl').value);
    var lsl = parseFloat(field('lsl') && field('lsl').value);
    if (isFinite(usl) && isFinite(lsl)) return { usl: usl, lsl: lsl, target: isFinite(t) ? t : (usl + lsl) / 2, mode: 'direct' };
    if (!isFinite(t)) return { usl: NaN, lsl: NaN, target: NaN, mode: 'none' };
    var w = isFinite(tol) ? Math.abs(tol) : 0;
    return { usl: t + w, lsl: t - w, target: t, mode: 'tol' };
  }
  function allData() { return M.parseList(field('data') ? field('data').value : ''); }
  function settings() {
    return {
      k: parseInt((field('k') || {}).value, 10) || 1,
      conf: parseFloat((field('conf') || {}).value) || .95,
      within: (field('within') || {}).value || ''
    };
  }

  function calc() {
    var sp = readSpec(), s = settings(), all = allData();
    var x = all.filter(function (v, i) { return !st.excluded[i]; });
    var cap = C.capability({ x: x, lsl: sp.lsl, usl: sp.usl, target: sp.target, k: s.k, within: s.within, conf: s.conf });
    cap.spec = sp; cap.all = all; cap.kept = x;
    cap.desc = C.describe(x);
    cap.norm = C.normality(x);
    return cap;
  }

  /* ---------------- charts ---------------- */
  function drawHist(cap) {
    var host = q('[data-var-hist]');
    if (!host) return;
    if (!cap.ok) { host.innerHTML = '<div class="mt-empty">' + T('أدخل القراءات لعرض المخطط', 'Enter readings to see the chart') + '</div>'; return; }
    var h = C.histogram(cap.kept, { lsl: cap.lsl, usl: cap.usl });
    var bw = h.width, n = cap.kept.length;
    var centers = h.bins.map(function (b) { return (b.lo + b.hi) / 2; });
    var counts = h.bins.map(function (b) { return b.c; });
    var dec = M.dec(h.hi - h.lo);
    var maxC = Math.max.apply(null, counts.concat([1]));
    var peakW = D.npdf(0) / (cap.withinSigma || 1) * n * bw;
    var peakO = D.npdf(0) / cap.sd * n * bw;
    var yMax = Math.max(maxC, peakW, peakO) * 1.14;
    var curveW = centers.map(function (x) { return D.npdf((x - cap.mean) / cap.withinSigma) / cap.withinSigma * n * bw; });
    var curveO = centers.map(function (x) { return D.npdf((x - cap.mean) / cap.sd) / cap.sd * n * bw; });
    var vl = [];
    if (isFinite(cap.lsl)) vl.push({ value: cap.lsl, color: '#d92b2b', label: 'LSL ' + f(cap.lsl, dec), dash: [5, 3] });
    if (isFinite(cap.usl)) vl.push({ value: cap.usl, color: '#d92b2b', label: 'USL ' + f(cap.usl, dec), dash: [5, 3] });
    if (isFinite(cap.target)) vl.push({ value: cap.target, color: '#0f9d76', label: 'Target ' + f(cap.target, dec), dash: [6, 3, 2, 3] });
    st.plots.hist = M.plot(host, {
      title: T('القراءات أمام حدود المواصفة', 'Readings against the specification'),
      type: 'bar',
      labels: centers.map(function (c) { return f(c, dec); }),
      datasets: [
        { label: T('قراءات', 'Readings'), type: 'bar', data: counts, color: '#9dc4ec', fillColor: '#dbe9f8', borderWidth: 0, radius: 0, order: 3, maxBarThickness: 40 },
        { label: T('توزيع داخل المجموعة', 'Within fit'), type: 'line', data: curveW, color: '#1f7ae0', width: 2.2, order: 2, short: 'within' },
        { label: T('التوزيع الكلي', 'Overall fit'), type: 'line', data: curveO, color: '#7c3aed', width: 1.8, dash: [5, 4], order: 1, short: 'overall' }
      ],
      vLines: vl, vDomain: { lo: h.lo, hi: h.hi },
      yMin: 0, yMax: yMax,
      xTitle: T('القيمة', 'Measurement'), yTitle: T('التكرار', 'Frequency'),
      yTick: function (v) { return v >= 1000 ? (v / 1000).toFixed(1) + 'k' : String(Math.round(v)); },
      tipTitle: function (i) { return T('فئة ', 'Bin ') + f(h.bins[i] && h.bins[i].lo, dec) + ' – ' + f(h.bins[i] && h.bins[i].hi, dec); },
      tipLabel: function (i, name) {
        if (name === T('قراءات', 'Readings')) return T('التكرار: ', 'Count: ') + counts[i];
        if (name === T('التوزيع داخل المجموعة', 'Within fit')) return T('المتوقع داخل: ', 'Expected within: ') + f(curveW[i], 2);
        if (name === T('التوزيع الكلي', 'Overall fit')) return T('المتوقع كلي: ', 'Expected overall: ') + f(curveO[i], 2);
        return null;
      },
      foot: function () {
        return '<span>n <b>' + n + '</b></span><span>mean <b>' + f(cap.mean, 3) + '</b></span>' +
          '<span>StDev(overall) <b>' + f(cap.sd, 3) + '</b></span><span>StDev(within) <b>' + f(cap.withinSigma, 3) + '</b></span>' +
          '<span>bin <b>' + f(bw, 3) + '</b></span>';
      }
    });
  }

  function drawSpread(cap) {
    var host = q('[data-var-spread]');
    if (!host) return;
    if (!cap.ok) { host.innerHTML = ''; return; }
    var lo = Math.min(isFinite(cap.lsl) ? cap.lsl : Infinity, cap.mean - 3.6 * cap.sd);
    var hi = Math.max(isFinite(cap.usl) ? cap.usl : -Infinity, cap.mean + 3.6 * cap.sd);
    var pad = (hi - lo) * .04 || 1;
    lo -= pad; hi += pad;
    var W = [], O = [], i, xv;
    for (i = 0; i <= 80; i++) {
      xv = lo + (hi - lo) * i / 80;
      W.push({ x: xv, y: D.npdf((xv - cap.mean) / cap.withinSigma) / cap.withinSigma });
      O.push({ x: xv, y: D.npdf((xv - cap.mean) / cap.sd) / cap.sd });
    }
    var yMax = Math.max(Math.max.apply(null, W.map(function (p) { return p.y; })),
      Math.max.apply(null, O.map(function (p) { return p.y; }))) * 1.15;
    var vl = [];
    if (isFinite(cap.lsl)) vl.push({ value: cap.lsl, color: '#d92b2b', label: 'LSL', dash: [5, 3] });
    if (isFinite(cap.usl)) vl.push({ value: cap.usl, color: '#d92b2b', label: 'USL', dash: [5, 3] });
    if (isFinite(cap.target)) vl.push({ value: cap.target, color: '#0f9d76', label: 'T', dash: [2, 3] });
    M.plot(host, {
      title: T('منحنيات القدرة', 'Capability curves'),
      sub: T('التشتت داخل المجموعة أمام الكلي', 'within spread against overall'),
      type: 'line', labels: W.map(function (p) { return f(p.x, 2); }),
      datasets: [
        { label: T('داخل المجموعة', 'Within'), data: W, color: '#1f7ae0', width: 2.2, fill: true, order: 2 },
        { label: T('كلي', 'Overall'), data: O, color: '#7c3aed', width: 1.8, dash: [5, 4], fill: true, order: 1 }
      ],
      linearX: true, xMin: lo, xMax: hi, yMin: 0, yMax: yMax,
      xTick: function (v) { return f(+v, M.dec(hi - lo)); },
      yTick: function (v) { return f(v, 2); },
      xTitle: T('القيمة', 'Measurement'),
      tipTitle: function (i) { return T('عند ', 'At ') + f(W[i] && W[i].x, 3); },
      tipLabel: function (i) {
        return [T('كثافة داخل: ', 'within density: ') + f(W[i] && W[i].y, 4),
          T('كثافة كلي: ', 'overall density: ') + f(O[i] && O[i].y, 4)];
      },
      foot: function () {
        return '<span>6σ within <b>' + f(6 * cap.withinSigma, 3) + '</b></span><span>6σ overall <b>' + f(6 * cap.sd, 3) + '</b></span>' +
          (isFinite(cap.lsl) && isFinite(cap.usl) ? '<span>tolerance <b>' + f(cap.usl - cap.lsl, 3) + '</b></span>' : '');
      }
    });
  }

  function drawProb(cap) {
    var host = q('[data-var-prob]');
    if (!host) return;
    if (!cap.ok || cap.kept.length < 8) {
      host.innerHTML = '<div class="mt-empty">' + T('اختبار الطبيعية يحتاج 8 قراءات على الأقل', 'The normality test needs at least 8 readings') + '</div>';
      return;
    }
    var pp = C.probPlot(cap.kept);
    var zLo = -3.2, zHi = 3.2;
    var fit = [{ x: pp.intercept + pp.slope * zLo, y: zLo }, { x: pp.intercept + pp.slope * zHi, y: zHi }];
    var pts = pp.points.map(function (p) { return { x: p.x, y: p.z }; });
    var xmin = Math.min.apply(null, cap.kept), xmax = Math.max.apply(null, cap.kept);
    var pad = (xmax - xmin) * .06 || 1;
    M.plot(host, {
      title: T('مخطط الاحتمال الطبيعي', 'Normal probability plot'),
      sub: T('الخط = التوزيع الطبيعي المطابق', 'Line = fitted normal'),
      type: 'scatter', labels: pts.map(function (p, i) { return i + 1; }),
      datasets: [
        { label: T('قراءات', 'Readings'), type: 'scatter', data: pts, color: '#1f7ae0', radius: 2.6, order: 1 },
        { label: T('الخط المطابق', 'Fitted line'), type: 'line', data: fit, color: '#7c3aed', width: 1.8, dash: [], order: 2 }
      ],
      linearX: true, xMin: xmin - pad, xMax: xmax + pad, yMin: zLo, yMax: zHi,
      xTitle: T('القيمة', 'Measurement'), yPercent: true,
      xTick: function (v) { return f(+v, M.dec(xmax - xmin)); },
      tipTitle: function (i) { return T('القراءة ', 'Reading ') + f(pts[i] && pts[i].x, 3); },
      tipLabel: function (i, name) {
        if (name === T('قراءات', 'Readings')) {
          return [T('المئين: ', 'Percent: ') + f(100 * (0.5 + 0.5 * M.erf(pts[i].y / Math.SQRT2)), 1) + '%',
            T('الدرجة المعيارية: ', 'z: ') + f(pts[i].y, 2)];
        }
        return null;
      },
      foot: function () {
        return '<span>AD <b>' + f(cap.norm.A2, 4) + '</b></span><span>P-Value <b>' + f(cap.norm.p, 3) + '</b></span>' +
          '<span>n <b>' + cap.kept.length + '</b></span><span>mean <b>' + f(cap.mean, 3) + '</b></span><span>StDev <b>' + f(cap.sd, 3) + '</b></span>';
      }
    });
  }

  function drawIMR(cap) {
    var iHost = q('[data-var-im]'), mHost = q('[data-var-mr]');
    if (!iHost || !mHost) return;
    var all = cap.all, im = C.imr(all);
    var labels = all.map(function (_, i) { return String(i + 1); });
    var flags = all.map(function (v, i) {
      if (st.excluded[i]) return '#b91c1c';
      return (v > im.ucl || v < im.lcl) ? '#d92b2b' : '#1f7ae0';
    });
    st.plots.im = M.plot(iHost, {
      title: T('مخطط الفرديات (I)', 'Individuals chart (I)'),
      sub: T('انقر نقطة لاستبعادها من كل الحسابات', 'Click a point to leave it out of every calculation'),
      type: 'line', labels: labels,
      datasets: [
        { label: T('القراءة', 'Reading'), data: all, color: '#1f7ae0', pointColors: flags, radius: 2.6, width: 1.4, order: 1 },
        { label: 'UCL', data: all.map(function () { return im.ucl; }), color: '#d92b2b', width: 1.1, dash: [5, 3], order: 3 },
        { label: 'CL', data: all.map(function () { return im.cl; }), color: '#0f9d76', width: 1.2, order: 3 },
        { label: 'LCL', data: all.map(function () { return im.lcl; }), color: '#d92b2b', width: 1.1, dash: [5, 3], order: 3 }
      ],
      yTitle: T('القيمة', 'Value'),
      tipTitle: function (i) { return T('قراءة ', 'Reading ') + (i + 1); },
      tipLabel: function (i, name) {
        if (name === T('القراءة', 'Reading')) {
          var out = ['x = ' + f(all[i], 3), T('z = ', 'z = ') + f((all[i] - im.cl) / (im.mrBar / 1.128 || 1), 2)];
          if (st.excluded[i]) out.push(T('مستبعدة', 'excluded'));
          else if (all[i] > im.ucl || all[i] < im.lcl) out.push(T('خارج حدود الضبط', 'beyond the control limits'));
          return out;
        }
        return null;
      },
      onPick: function (i) {
        if (i >= all.length) return;
        st.excluded[i] = !st.excluded[i];
        render();
      },
      foot: function () {
        return '<span>CL <b>' + f(im.cl, 3) + '</b></span><span>UCL <b>' + f(im.ucl, 3) + '</b></span><span>LCL <b>' + f(im.lcl, 3) + '</b></span>' +
          '<span>' + T('خارج الحدود', 'out') + ' <b>' + im.outI.length + '</b></span>';
      }
    });
    var mr = im.mr;
    st.plots.mr = M.plot(mHost, {
      title: T('مخطط المدى المتحرك (MR)', 'Moving range chart (MR)'),
      type: 'line', labels: mr.map(function (_, i) { return String(i + 2); }),
      datasets: [
        { label: 'MR', data: mr, color: '#64748b', radius: 2, width: 1.2, pointColors: mr.map(function (v) { return v > im.mrUCL ? '#d92b2b' : '#64748b'; }) },
        { label: 'UCL', data: mr.map(function () { return im.mrUCL; }), color: '#d92b2b', width: 1.1, dash: [5, 3] },
        { label: 'MRbar', data: mr.map(function () { return im.mrBar; }), color: '#0f9d76', width: 1.2 }
      ],
      short: true,
      tipTitle: function (i) { return 'MR ' + (i + 2); },
      tipLabel: function (i, name) { return name === 'MR' ? ['MR = ' + f(mr[i], 3), T('المتوسط: ', 'MR-bar: ') + f(im.mrBar, 3)] : null; },
      foot: function () { return '<span>MR-bar <b>' + f(im.mrBar, 3) + '</b></span><span>UCL <b>' + f(im.mrUCL, 3) + '</b></span><span>σ = MR/1.128 <b>' + f(im.mrBar / 1.128, 3) + '</b></span>'; }
    });
  }

  function drawCI(cap) {
    var host = q('[data-var-ci]');
    if (!host) return;
    var rows = [], data = [], marks = [];
    function add(name, val, ci) {
      if (!M.fin(val) || !ci) return;
      rows.push(name); data.push([ci[0], ci[1]]); marks.push({ x: val, y: rows.length - 1 });
    }
    add('Cpk', cap.cpk, cap.cpkCI);
    add('Ppk', cap.ppk, cap.ppkCI);
    add('Cp', cap.cp, cap.cpCI);
    add('Pp', cap.pp, cap.ppCI);
    if (!rows.length) { host.innerHTML = '<div class="mt-empty">' + T('لا توجد مؤشرات قدرة كافية لحساب فترات الثقة', 'Not enough capability indices for confidence intervals') + '</div>'; return; }
    var lo = Math.min.apply(null, data.map(function (d) { return d[0]; }));
    var hi = Math.max.apply(null, data.map(function (d) { return d[1]; }));
    var pad = (hi - lo) * .1 || .1;
    M.plot(host, {
      title: T('فترات الثقة ' + Math.round(cap.conf * 100) + '%', Math.round(cap.conf * 100) + '% confidence intervals'),
      type: 'bar', indexAxis: 'y', labels: rows,
      datasets: [
        { label: T('الفترة', 'Interval'), type: 'bar', data: data, color: '#1f7ae0', fillColor: '#cfe2f8', radius: 3, order: 2 },
        { label: T('القيمة', 'Estimate'), type: 'scatter', data: marks, color: '#0f172a', radius: 4, order: 1, pointStyle: 'rectRot' }
      ],
      linearX: true, xMin: lo - pad, xMax: hi + pad, yMin: 0, yMax: rows.length,
      xTick: function (v) { return f(+v, 2); },
      tipTitle: function (i) { return rows[i] || ''; },
      tipLabel: function (i, name) {
        if (name === T('الفترة', 'Interval')) return ['[' + f(data[i][0], 3) + ', ' + f(data[i][1], 3) + ']'];
        return null;
      },
      foot: function () { return '<span>z = <b>' + f(cap.zCrit, 3) + '</b></span><span>n <b>' + cap.n + '</b></span>'; }
    });
  }

  function drawWO(cap) {
    var host = q('[data-var-wo]');
    if (!host) return;
    var ratio = cap.sd > 0 ? cap.withinSigma / cap.sd : NaN;
    var rows = [
      [T('الانحراف داخل المجموعة', 'Within sigma'), f(cap.withinSigma, 4), cap.within === 'mr' ? 'MR-bar / 1.128' : cap.within === 'rbar' ? 'R-bar / d2' : cap.within === 'sbar' ? 'S-bar / c4' : T('انحراف مجمّع', 'pooled StDev')],
      [T('الانحراف الكلي', 'Overall StDev'), f(cap.sd, 4), 's (n−1)'],
      [T('النسبة داخل/كلي', 'Within / overall'), f(ratio, 3), T('أقل من 1 معناها إزاحة بين المجموعات', 'below 1 means shifts between subgroups')],
      ['Cp', f(cap.cp, 3), 'tolerance / 6σ within'],
      ['Pp', f(cap.pp, 3), 'tolerance / 6s'],
      ['Cpk', f(cap.cpk, 3), T('يأخذ مكان المتوسط في الحسبان', 'accounts for where the mean sits')],
      ['Ppk', f(cap.ppk, 3), ''],
      [T('الفارق Cp − Cpk', 'Cp − Cpk'), f(cap.cp - cap.cpk, 3), T('فارق كبير = مشكلة تمركز', 'a large gap = centering')],
      [T('الفارق Cp − Ppk', 'Cp − Ppk'), f(cap.cp - cap.ppk, 3), T('فارق كبير = العملية مش مستقرة', 'a large gap = the process is not stable')]
    ];
    host.innerHTML = M.table([T('البند', 'Item'), T('القيمة', 'Value'), T('من أين جاءت', 'Where it comes from')], rows);
  }

  /* ---------------- reading ---------------- */
  function reading(cap) {
    var host = q('[data-var-read]');
    if (!host) return;
    if (!cap.ok) { host.innerHTML = '<div class="mt-empty">' + T('أدخل القراءات والمواصفة لعرض القراءة', 'Enter the readings and the specification to see the reading') + '</div>'; return; }
    var v = cap.verdict, cpk = cap.cpk, ppk = cap.ppk;
    var what, cause, action, note = '';
    what = T('المتوسط ' + f(cap.mean, 3) + ' والمستهدف ' + f(cap.target, 2) + '، والانحراف داخل المجموعة ' + f(cap.withinSigma, 3) +
      ' أمام انحراف كلي ' + f(cap.sd, 3) + '. Cpk = ' + f(cpk, 2) + ' وPpk = ' + f(ppk, 2) + '.',
      'Mean ' + f(cap.mean, 3) + ' against a target of ' + f(cap.target, 2) + '; within sigma ' + f(cap.withinSigma, 3) +
      ' against an overall ' + f(cap.sd, 3) + '. Cpk = ' + f(cpk, 2) + ' and Ppk = ' + f(ppk, 2) + '.');
    if (!cap.inControl.ok) {
      cause = T('مخطط الفرديات فيه ' + cap.inControl.outI + ' نقطة خارج حدود الضبط و' + cap.inControl.outMR + ' نقطة على مخطط المدى. طالما العملية مش مستقرة، أي مؤشر قدرة هو وصف للحظة اللي اتاخدت فيها البيانات، مش وعد بالمستقبل.',
        'The individuals chart has ' + cap.inControl.outI + ' points beyond the control limits and ' + cap.inControl.outMR + ' on the range chart. While the process is unstable, any capability index describes the moment the data was taken, not the future.');
      action = T('ابدأ بالسبب الخاص: راجع النقاط الخارجة بالترتيب الزمني (وردية، دفعة مواد، تغيير إعداد)، وسجّل السبب. النقطة اللي ليها سبب مؤكد تُستبعد بالضغط عليها هنا، ثم يُعاد الحساب. لو مفيش سبب معروف، متستبعدهاش.',
        'Start with the special cause: look at the out-of-limit points in time order (shift, material lot, setup change) and record the cause. A point with a confirmed cause is excluded by clicking it here, and the numbers recompute. With no known cause, do not exclude it.');
    } else if (v.offCenter) {
      cause = T('التشتت نفسه أقل من السماحية (Cp = ' + f(cap.cp, 2) + ')، لكن المتوسط منزاح ' + f(cap.mean - cap.target, 3) + ' عن المستهدف، فالفاقد جاي من التمركز مش من التشتت.',
        'The spread itself fits inside the tolerance (Cp = ' + f(cap.cp, 2) + '), but the mean sits ' + f(cap.mean - cap.target, 3) + ' away from target, so the loss comes from centering, not spread.');
      action = T('أعد ضبط المتوسط (ضبط الماكينة، المعايرة، تصحيح الإعداد) قبل أي مشروع تقليل تشتت. ده أرخص إجراء وأسرعه، ويُقرأ أثره فورًا في Cpk.',
        'Re-center the mean (machine setting, calibration, setup correction) before any variation-reduction project. It is the cheapest, fastest move and shows up at once in Cpk.');
    } else if (v.spreadProblem) {
      if (cap.cp < 1) {
        cause = T('المتوسط قريب من المستهدف، لكن التشتت أوسع من السماحية: Cp = ' + f(cap.cp, 2) + '، أي أن 6σ (' + f(6 * cap.withinSigma, 3) + ') أكبر من السماحية (' + f(cap.usl - cap.lsl, 3) + ').',
          'The mean is close to target, but the spread is wider than the tolerance: Cp = ' + f(cap.cp, 2) + ', so 6σ (' + f(6 * cap.withinSigma, 3) + ') is larger than the tolerance (' + f(cap.usl - cap.lsl, 3) + ').');
      } else {
        cause = T('التشتت داخل السماحية لكنه مش ضيق كفاية: Cp = ' + f(cap.cp, 2) + ' أقل من 1.33، أي أن 6σ (' + f(6 * cap.withinSigma, 3) + ') بياخد ' + f(6 * cap.withinSigma / (cap.usl - cap.lsl) * 100, 0) + '% من السماحية (' + f(cap.usl - cap.lsl, 3) + '). العملية بتنتج مقبول، لكن الهامش اللي بيفصلها عن الخروج صغير.',
          'The spread fits the tolerance but is not tight enough: Cp = ' + f(cap.cp, 2) + ' is below 1.33, so 6σ (' + f(6 * cap.withinSigma, 3) + ') takes ' + f(6 * cap.withinSigma / (cap.usl - cap.lsl) * 100, 0) + '% of the tolerance (' + f(cap.usl - cap.lsl, 3) + '). The process produces good parts, but the margin between it and the limit is thin.');
      }
      action = T('قلّل التشتت: ابدأ بدراسة نظام القياس (MSA) — هل جزء من التشتت أصله القياس؟ — ثم رتّب مصادر التشتت (مواد، ماكينة، طريقة، بيئة) بمخطط إيشيكاوا وبيانات، وهاجم أكبر مصدر.',
        'Reduce the spread: start with the measurement system (MSA) to see whether part of the spread is the gauge, then rank the sources (material, machine, method, environment) with data and attack the largest.');
    } else {
      cause = T('التشتت داخل السماحية والمتوسط قريب من المستهدف؛ النسبة بين الانحراف داخل المجموعة والكلي ' + f(cap.withinSigma / cap.sd, 2) + '، فمفيش إزاحة كبيرة بين المجموعات.',
        'The spread fits the tolerance and the mean is near target; the within-to-overall ratio is ' + f(cap.withinSigma / cap.sd, 2) + ', so there is no large shift between subgroups.');
      action = T('ثبّت الوضع: خطة ضبط بالإعداد الحالي، ومراقبة Cpk دوريًا، وأي تغيير في المواد أو الماكينة يعيد الدراسة. القيمة الحالية لا تُترك بلا مراقبة.',
        'Lock it in: a control plan with the current settings, periodic Cpk monitoring, and a fresh study after any material or machine change. Do not leave the current value unwatched.');
    }
    if (cap.norm.ok && !cap.norm.normal) {
      note = T('اختبار الطبيعية رفض الفرض (A² = ' + f(cap.norm.A2, 3) + '، p = ' + f(cap.norm.p, 3) + '): مؤشرات Cp/Cpk مبنية على افتراض التوزيع الطبيعي. اقرأ PPM المحسوب كتقدير تقريبي، وراجع شكل التوزيع قبل الاعتماد على الأرقام.',
        'The normality test rejects (A² = ' + f(cap.norm.A2, 3) + ', p = ' + f(cap.norm.p, 3) + '): Cp/Cpk assume a normal distribution. Treat the expected PPM as an approximation and look at the shape before relying on the numbers.');
    } else if (cap.norm.ok) {
      note = T('اختبار الطبيعية مقبول (p = ' + f(cap.norm.p, 3) + ')، فالافتراض الطبيعي سليم والأرقام تُقرأ بثقة.',
        'The normality test passes (p = ' + f(cap.norm.p, 3) + '), so the normal assumption holds and the numbers can be read with confidence.');
    }
    host.innerHTML = M.reading({
      level: v.level, badge: v.level === 'ok' ? T('قادرة', 'Capable') : v.level === 'warn' ? T('تحت المراقبة', 'Watch') : T('غير قادرة', 'Not capable'),
      head: T('Cpk ' + f(cpk, 2) + ' · Ppk ' + f(ppk, 2), 'Cpk ' + f(cpk, 2) + ' · Ppk ' + f(ppk, 2)),
      what: what, cause: cause, action: action, note: note
    });
  }

  /* ---------------- session window ---------------- */
  function sessionText(cap) {
    if (!cap.ok) return '';
    function pad(s, n) { s = String(s); while (s.length < n) s += ' '; return s; }
    function rl(k, v) { return '  ' + pad(k, 24) + v + '\n'; }
    var s = 'Process Capability Report\n' + '='.repeat(46) + '\n\n  Process Data\n';
    s += rl('LSL', f(cap.lsl, 4)) + rl('Target', f(cap.target, 4)) + rl('USL', f(cap.usl, 4));
    s += rl('Sample Mean', f(cap.mean, 6)) + rl('Sample N', String(cap.n));
    s += rl('StDev (Overall)', f(cap.sd, 6)) + rl('StDev (Within)', f(cap.withinSigma, 6));
    if (cap.dropped) s += rl('Rows not in subgroups', String(cap.dropped));
    s += '\n  Process Capability\n';
    s += rl('Cp', f(cap.cp, 4)) + rl('CPL', f(cap.cpl, 4)) + rl('CPU', f(cap.cpu, 4)) + rl('Cpk', f(cap.cpk, 4));
    s += rl('Pp', f(cap.pp, 4)) + rl('PPL', f(cap.ppl, 4)) + rl('PPU', f(cap.ppu, 4)) + rl('Ppk', f(cap.ppk, 4));
    s += rl('Cpm', f(cap.cpm, 4));
    s += rl('Cpk ' + Math.round(cap.conf * 100) + '% CI', cap.cpkCI ? '[' + f(cap.cpkCI[0], 3) + ', ' + f(cap.cpkCI[1], 3) + ']' : '-');
    s += rl('Ppk ' + Math.round(cap.conf * 100) + '% CI', cap.ppkCI ? '[' + f(cap.ppkCI[0], 3) + ', ' + f(cap.ppkCI[1], 3) + ']' : '-');
    s += '\n  Observed Performance\n';
    s += rl('PPM < LSL', f(cap.observed.below / cap.n * 1e6, 2)) + rl('PPM > USL', f(cap.observed.above / cap.n * 1e6, 2)) +
      rl('PPM Total', f(cap.observed.total / cap.n * 1e6, 2));
    s += '\n  Expected Within Performance\n';
    s += rl('PPM < LSL', f(cap.ppmWithin.below, 2)) + rl('PPM > USL', f(cap.ppmWithin.above, 2)) + rl('PPM Total', f(cap.ppmWithin.total, 2));
    s += '\n  Expected Overall Performance\n';
    s += rl('PPM < LSL', f(cap.ppmOverall.below, 2)) + rl('PPM > USL', f(cap.ppmOverall.above, 2)) + rl('PPM Total', f(cap.ppmOverall.total, 2));
    s += '\n  Normality (Anderson-Darling)\n';
    if (cap.norm.ok) s += rl('A-Squared', f(cap.norm.A2, 4)) + rl('P-Value', f(cap.norm.p, 4)) + rl('Verdict', cap.norm.normal ? 'normal (p >= 0.05)' : 'not normal (p < 0.05)');
    else s += rl('Status', 'needs n >= 8');
    s += '\n  Control status (I-MR)\n' + rl('Points beyond limits (I)', String(cap.inControl.outI)) +
      rl('Points beyond limits (MR)', String(cap.inControl.outMR));
    if (Object.keys(st.excluded).length) s += rl('Excluded readings', Object.keys(st.excluded).map(function (k) { return +k + 1; }).sort(function (a, b) { return a - b; }).join(', '));
    return s;
  }

  /* ---------------- render ---------------- */
  function render() {
    M.localize(q('#variation'));
    var cap = calc();
    var kp = q('[data-var-kpis]');
    if (kp) {
      if (!cap.ok) kp.innerHTML = '';
      else {
        kp.innerHTML = M.kpis([
          ['Cpk', f(cap.cpk, 2), T('داخل المجموعة', 'within'), cap.cpk >= 1.33 ? 'is-ok' : cap.cpk >= 1 ? 'is-warn' : 'is-bad'],
          ['Ppk', f(cap.ppk, 2), T('كلي', 'overall'), cap.ppk >= 1.33 ? 'is-ok' : cap.ppk >= 1 ? 'is-warn' : 'is-bad'],
          ['Cp', f(cap.cp, 2), T('التشتت أمام السماحية', 'spread vs tolerance')],
          ['Pp', f(cap.pp, 2), ''],
          [T('المتوسط', 'Mean'), f(cap.mean, 2), T('المستهدف ', 'target ') + f(cap.target, 2)],
          [T('انحراف داخل', 'Within σ'), f(cap.withinSigma, 3), cap.within === 'mr' ? 'MR-bar/1.128' : cap.within === 'rbar' ? 'R-bar/d2' : cap.within === 'sbar' ? 'S-bar/c4' : 'pooled'],
          [T('انحراف كلي', 'Overall s'), f(cap.sd, 3), 'n−1'],
          ['PPM', f(cap.ppmOverall.total, 0), T('متوقع كلي', 'expected, overall'), cap.ppmOverall.total > 1000 ? 'is-bad' : ''],
          [T('Z-bench', 'Z-bench'), f(cap.zBenchOverall, 2), T('كلي', 'overall')],
          [T('مستبعد', 'Excluded'), String(Object.keys(st.excluded).length), '']
        ]);
      }
    }
    drawHist(cap); drawSpread(cap); drawProb(cap); drawIMR(cap); drawCI(cap); drawWO(cap); reading(cap);
    var ad = q('[data-var-normout]');
    if (ad) {
      if (!cap.norm.ok) ad.innerHTML = '<div class="mt-empty">' + T('يحتاج 8 قراءات على الأقل', 'Needs at least 8 readings') + '</div>';
      else ad.innerHTML = M.kpis([
        ['A²', f(cap.norm.A2, 4), T('المعدّل ', 'adjusted ') + f(cap.norm.A2adj, 4)],
        ['P-Value', f(cap.norm.p, 3), cap.norm.normal ? T('طبيعي', 'normal') : T('مرفوض', 'rejected'), cap.norm.normal ? 'is-ok' : 'is-bad'],
        ['n', String(cap.norm.n), ''],
        [T('الانحراف', 'StDev'), f(cap.norm.sd, 3), '']
      ]) + '<p class="mt-note" style="margin-block-start:8px">' + T('اختبار Anderson-Darling: يزن الذيول، وهو الاختبار اللي بيستخدمه ميني تاب في مخطط الاحتمال. p ≥ 0.05 يعني مقدرش نرفض الطبيعية.', 'The Anderson-Darling test weights the tails and is the one Minitab reports on the probability plot. p >= 0.05 means normality cannot be rejected.') + '</p>';
    }
    var nk = q('[data-var-normkpis]');
    if (nk) {
      if (!cap.norm.ok) nk.innerHTML = '';
      else nk.innerHTML = M.kpis([
        ['A²', f(cap.norm.A2, 4), T('المعدّل ', 'adjusted ') + f(cap.norm.A2adj, 4), cap.norm.normal ? 'is-ok' : 'is-bad'],
        ['P-Value', f(cap.norm.p, 3), cap.norm.normal ? T('مقدرناش نرفض الطبيعية', 'normality not rejected') : T('الطبيعية مرفوضة', 'normality rejected'), cap.norm.normal ? 'is-ok' : 'is-bad'],
        ['n', String(cap.norm.n), ''],
        [T('المتوسط', 'Mean'), f(cap.norm.mean, 3), ''],
        [T('الانحراف', 'StDev'), f(cap.norm.sd, 3), '']
      ]);
    }
    var nr = q('[data-var-normread]');
    if (nr) {
      if (!cap.norm.ok) nr.innerHTML = '<div class="mt-empty">' + T('اختبار الطبيعية يحتاج 8 قراءات على الأقل', 'The normality test needs at least 8 readings') + '</div>';
      else {
        var okN = cap.norm.normal;
        nr.innerHTML = M.reading({
          level: okN ? 'ok' : 'warn',
          badge: okN ? T('طبيعي', 'Normal') : T('مش طبيعي', 'Not normal'),
          head: 'A² ' + f(cap.norm.A2, 4) + ' · P ' + f(cap.norm.p, 3),
          what: okN
            ? T('النقاط على مخطط الاحتمال لازقة الخط، وقيمة p = ' + f(cap.norm.p, 3) + ' أكبر من 0.05، فمفيش دليل كافٍ على خروج البيانات عن التوزيع الطبيعي. مؤشرات القدرة المبنية على الافتراض الطبيعي تُقرأ بثقة.',
              'The points hug the fitted line and p = ' + f(cap.norm.p, 3) + ' is above 0.05, so there is not enough evidence against normality. Capability indices that assume normality can be read with confidence.')
            : T('قيمة p = ' + f(cap.norm.p, 3) + ' أقل من 0.05: البيانات خرجت عن التوزيع الطبيعي (عادةً بسبب ذيل طويل، أو خلط أكثر من عملية/وردية في نفس البيانات، أو حدود طبيعية زي الصفر).',
              'p = ' + f(cap.norm.p, 3) + ' is below 0.05: the data is not normal, usually because of a long tail, two processes or shifts mixed in one column, or a natural boundary such as zero.'),
          cause: okN
            ? T('لا يوجد انحناء منهجي في الأطراف. راجع فقط أن البيانات من عملية واحدة مستقرة، لأن اختبار الطبيعية لا يكشف الخلط بين عمليتين إن كان التوزيع الناتج قريبًا من الطبيعي.',
              'There is no systematic curvature at the ends. Just make sure the data comes from one stable process, because the test cannot detect a mix of two processes when the result still looks close to normal.')
            : T('السبب غالبًا واحد من ثلاثة: خلط ورديات أو ماكينات في عمود واحد، أو وجود حد طبيعي (وزن لا يمكن أن يكون سالبًا)، أو عملية غير مستقرة بتغيّر متوسطها.',
              'The cause is usually one of three: shifts or machines mixed in one column, a natural boundary (a weight cannot be negative), or an unstable process whose mean moves.'),
          action: okN
            ? T('كمّل بالقدرة العادية، وراجع مخطط الفرديات للتأكد من الضبط قبل الاعتماد على Cpk.',
              'Continue with normal capability, and check the individuals chart for control before relying on Cpk.')
            : T('افصل البيانات حسب الوردية/الماكينة وأعد الاختبار. لو فضلت غير طبيعية، استخدم توزيعًا مناسبًا أو تحويلًا (Box-Cox) قبل حساب القدرة، واقرأ PPM المحسوب كتقدير لا كرقم نهائي.',
              'Split the data by shift or machine and test again. If it stays non-normal, use a suitable distribution or a transformation (Box-Cox) before computing capability, and read the expected PPM as an estimate, not a final number.'),
          note: T('اختبار Anderson–Darling بمعادلة التعديل (1 + 4/n − 25/n²) وقيمة p من تقريب D\'Agostino–Stephens.', 'Anderson-Darling with the (1 + 4/n - 25/n²) adjustment and the D\'Agostino-Stephens p-value approximation.')
        });
      }
    }
    var cit = q('[data-var-citab]');
    if (cit) {
      if (!cap.ok) cit.innerHTML = '';
      else cit.innerHTML = M.table([T('البند', 'Item'), T('التقدير', 'Estimate'), T('الحد الأدنى', 'Lower'), T('الحد الأعلى', 'Upper')], [
        [T('المتوسط', 'Mean'), f(cap.mean, 4), cap.meanCI ? f(cap.meanCI[0], 4) : '-', cap.meanCI ? f(cap.meanCI[1], 4) : '-'],
        [T('الانحراف الكلي', 'Overall StDev'), f(cap.sd, 4), cap.sdCI ? f(cap.sdCI[0], 4) : '-', cap.sdCI ? f(cap.sdCI[1], 4) : '-'],
        ['Cp', f(cap.cp, 3), cap.cpCI ? f(cap.cpCI[0], 3) : '-', cap.cpCI ? f(cap.cpCI[1], 3) : '-'],
        ['Cpk', f(cap.cpk, 3), cap.cpkCI ? f(cap.cpkCI[0], 3) : '-', cap.cpkCI ? f(cap.cpkCI[1], 3) : '-'],
        ['Pp', f(cap.pp, 3), cap.ppCI ? f(cap.ppCI[0], 3) : '-', cap.ppCI ? f(cap.ppCI[1], 3) : '-'],
        ['Ppk', f(cap.ppk, 3), cap.ppkCI ? f(cap.ppkCI[0], 3) : '-', cap.ppkCI ? f(cap.ppkCI[1], 3) : '-']
      ], { caption: T('فترات الثقة تقديرية: Cp/Pp من توزيع كاي تربيع، وCpk/Ppk بتقريب العينة الكبيرة. اقرأ الحد الأدنى قبل الحد الأعلى — هو اللي بيحكم.', 'The intervals are approximations: Cp/Pp from the chi-square distribution, Cpk/Ppk from the large-sample approximation. Read the lower bound first - it is the one that rules.') });
    }
    var sess = q('[data-var-session]');
    if (sess) sess.innerHTML = cap.ok ? M.session(sessionText(cap)) : '<div class="mt-empty">' + T('لا توجد نتيجة بعد', 'No result yet') + '</div>';
    var ex = q('[data-var-excluded]');
    if (ex) {
      var keys = Object.keys(st.excluded).filter(function (k) { return st.excluded[k]; });
      ex.innerHTML = keys.length ? keys.sort(function (a, b) { return a - b; }).map(function (k) {
        return '<button type="button" class="mt-chip" data-var-restore="' + k + '">#' + (+k + 1) + ' x</button>';
      }).join('') : '';
    }
    var card = q('#variation');
    if (card) card.setAttribute('data-result', sessionText(cap));
    save();
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        t: field('target') ? field('target').value : '', tol: field('tol') ? field('tol').value : '',
        d: field('data') ? field('data').value : ''
      }));
      localStorage.setItem(KEY2, JSON.stringify({
        usl: field('usl') ? field('usl').value : '', lsl: field('lsl') ? field('lsl').value : '',
        k: field('k') ? field('k').value : '1', conf: field('conf') ? field('conf').value : '0.95',
        within: field('within') ? field('within').value : '', ex: st.excluded
      }));
    } catch (e) {}
  }
  function load() {
    try {
      var a = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (a) {
        if (field('target')) field('target').value = a.t;
        if (field('tol')) field('tol').value = a.tol;
        if (field('data')) field('data').value = a.d;
      }
      var b = JSON.parse(localStorage.getItem(KEY2) || 'null');
      if (b) {
        if (field('usl')) field('usl').value = b.usl || '';
        if (field('lsl')) field('lsl').value = b.lsl || '';
        if (field('k')) field('k').value = b.k || '1';
        if (field('conf')) field('conf').value = b.conf || '0.95';
        if (field('within')) field('within').value = b.within || '';
        st.excluded = b.ex || {};
      }
    } catch (e) {}
  }

  function setData(arr, opt) {
    opt = opt || {};
    if (field('data')) {
      field('data').value = arr.join('\n');
      /* let data-input.js refresh its value counter and the tab badge */
      field('data').dispatchEvent(new Event('input', { bubbles: true }));
    }
    if (field('k')) field('k').value = String(opt.k || 1);
    if (field('usl')) field('usl').value = opt.usl === undefined ? '' : String(opt.usl);
    if (field('lsl')) field('lsl').value = opt.lsl === undefined ? '' : String(opt.lsl);
    if (opt.target !== undefined && field('target')) field('target').value = String(opt.target);
    if (opt.tol !== undefined && field('tol')) field('tol').value = String(opt.tol);
    if (opt.within !== undefined && field('within')) field('within').value = opt.within;
    st.excluded = {};
    render();
  }

  function bind() {
    var card = q('#variation');
    if (!card || card.getAttribute('data-mt-bound')) return;
    card.setAttribute('data-mt-bound', '1');
    M.langSwitch(q('[data-mt-lang]'));
    M.onLang(function () { M.keepInputs(q('#variation'), render); render(); });
    load();
    if (field('data') && !String(field('data').value).trim()) {
      field('data').value = WEIGHTS.join('\n');
      if (field('target')) field('target').value = '500';
      if (field('tol')) field('tol').value = '5';
    }
    M.mountTabs(q('[data-var-tabs]'), [
      { key: 'cap', label: T('قدرة العملية', 'Capability') },
      { key: 'norm', label: T('الطبيعية', 'Normality') },
      { key: 'wo', label: T('داخل / كلي', 'Within / overall') },
      { key: 'imr', label: T('مخطط الفرديات', 'I-MR chart') },
      { key: 'ci', label: T('فترات الثقة', 'Confidence intervals') },
      { key: 'session', label: T('الجلسة', 'Session') }
    ]);
    card.addEventListener('input', function (e) {
      if (e.target.matches && e.target.matches('[data-var]')) { st.excluded = {}; render(); }
    });
    card.addEventListener('change', function (e) {
      if (e.target.matches && e.target.matches('[data-var]')) { render(); }
    });
    card.addEventListener('click', function (e) {
      var r = e.target.closest ? e.target.closest('[data-var-restore]') : null;
      if (r) { delete st.excluded[r.getAttribute('data-var-restore')]; render(); }
    });
    M.on(q('[data-var-example]'), 'click', function () { setData(WEIGHTS, { k: 1, target: 500, tol: 5, usl: '', lsl: '' }); });
    M.on(q('[data-var-ref]'), 'click', function () {
      /* the published case estimates sigma(within) as Rbar/d2, so the case loads that method */
      setData(REF.data, { k: REF.k, usl: REF.usl, lsl: REF.lsl, target: REF.target, tol: '', within: 'rbar' });
    });
    M.on(q('[data-var-clear]'), 'click', function () { if (field('data')) field('data').value = ''; st.excluded = {}; render(); });
    M.on(q('[data-copy]'), 'click', function () {
      var txt = sessionText(calc());
      if (navigator.clipboard) navigator.clipboard.writeText(txt);
      var self = this, old = self.innerHTML;
      self.textContent = T('اتنسخ', 'Copied');
      setTimeout(function () { self.innerHTML = old; }, 1600);
    });
    M.on(q('[data-print]'), 'click', function () { window.print(); });
    document.addEventListener('langchange', render);
    document.addEventListener('ha:lang', render);
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();
