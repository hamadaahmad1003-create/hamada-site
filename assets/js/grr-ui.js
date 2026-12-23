/*!
 * grr-ui.js — Gauge R&R / MSA workspace
 * ANOVA (with or without interaction), AIAG average-and-range, ndc, %Tolerance,
 * and attribute agreement analysis. Plots zoom, toggle series and show detail
 * on hover; the reading says what happened, why, and what to do.
 */
(function () {
  'use strict';
  var G = window.HAGR, M = window.LabMT;
  if (!G || !M) return;
  var T = function (ar, en) { return M.T(ar, en); };
  var q = function (s, r) { return (r || document).querySelector(s); };
  var qa = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var KEY = 'ha_grr', KEY2 = 'ha_grr_mt';

  /* AIAG 4th edition data (10 parts x 3 appraisers x 3 trials), as published in
     BPI Consulting “Three Ways to Analyze a Gage R&R Study”. */
  var AIAG = [
    [[0.29, -0.56, 1.34, 0.47, -0.8, 0.02, 0.59, -0.31, 2.26, -1.36],
     [0.41, -0.68, 1.17, 0.5, -0.92, -0.11, 0.75, -0.2, 1.99, -1.25],
     [0.64, -0.58, 1.27, 0.64, -0.84, -0.21, 0.66, -0.17, 2.01, -1.31]],
    [[0.08, -0.47, 1.19, 0.01, -0.56, -0.2, 0.47, -0.63, 1.8, -1.68],
     [0.25, -1.22, 0.94, 1.03, -1.2, 0.22, 0.55, 0.08, 2.12, -1.62],
     [0.07, -0.68, 1.34, 0.2, -1.28, 0.06, 0.83, -0.34, 2.19, -1.5]],
    [[0.04, -1.38, 0.88, 0.14, -1.46, -0.29, 0.02, -0.46, 1.77, -1.49],
     [-0.11, -1.13, 1.09, 0.2, -1.07, -0.67, 0.01, -0.56, 1.45, -1.77],
     [-0.15, -0.96, 0.67, 0.11, -1.45, -0.49, 0.21, -0.49, 1.87, -2.16]]
  ];
  /* a plain workshop example: 3 appraisers, 5 parts, 2 trials, reading in mm */
  var DEMO = [
    [[9.61, 9.80, 10.01, 10.19, 9.59], [9.60, 9.81, 9.99, 10.21, 9.61]],
    [[9.62, 9.79, 10.02, 10.20, 9.60], [9.59, 9.81, 10.00, 10.18, 9.62]],
    [[9.60, 9.82, 10.01, 10.20, 9.61], [9.61, 9.80, 10.00, 10.19, 9.60]]
  ];
  var ATTR = {
    app: [
      [[1, 1, 0, 1, 1, 0, 1, 1, 0, 1], [1, 1, 0, 1, 1, 0, 1, 1, 0, 1]],
      [[1, 1, 0, 1, 1, 0, 1, 1, 0, 1], [1, 0, 0, 1, 1, 0, 1, 1, 1, 1]],
      [[1, 1, 1, 1, 0, 0, 1, 0, 0, 1], [1, 1, 1, 1, 0, 0, 0, 0, 0, 1]]
    ],
    standard: [1, 1, 0, 1, 1, 0, 1, 1, 0, 1]
  };

  var st = { a: 3, p: 10, n: 3, tol: 6, method: 'anova', data: null, tab: 'rep', attr: null, attrN: 2 };

  function f(v, d) { return M.fmt(v, d); }
  function cellVal(a, tr, p) {
    var el = q('[data-cell="' + a + '-' + tr + '-' + p + '"]');
    if (el) { var v = parseFloat(el.value); return isFinite(v) ? v : NaN; }
    return st.data && st.data[a] && st.data[a][tr] ? st.data[a][tr][p] : NaN;
  }
  function readGrid() {
    var out = [], i, j, k;
    for (i = 0; i < st.a; i++) {
      out.push([]);
      for (j = 0; j < st.n; j++) {
        var row = [];
        for (k = 0; k < st.p; k++) row.push(cellVal(i, j, k));
        out[i].push(row);
      }
    }
    return out;
  }
  function buildGrid() {
    var host = q('[data-grr-grid]');
    if (!host) return;
    var h = '<div class="mt-scroll"><table class="mt-grid-in"><thead><tr><th></th>';
    for (var k = 0; k < st.p; k++) h += '<th>' + T('قطعة ', 'Part ') + (k + 1) + '</th>';
    h += '</tr></thead><tbody>';
    for (var i = 0; i < st.a; i++) {
      for (var j = 0; j < st.n; j++) {
        h += '<tr><th style="text-align:start;white-space:nowrap">' + T('مقيّم ', 'App ') + (i + 1) + ' · ' + T('محاولة ', 'T') + (j + 1) + '</th>';
        for (var p = 0; p < st.p; p++) {
          var v = st.data && st.data[i] && st.data[i][j] ? st.data[i][j][p] : '';
          h += '<td><input inputmode="decimal" data-cell="' + i + '-' + j + '-' + p + '" value="' + (v === undefined || v === null || !isFinite(v) ? '' : v) + '" aria-label="' +
            T('مقيّم ' + (i + 1) + ' محاولة ' + (j + 1) + ' قطعة ' + (p + 1), 'appraiser ' + (i + 1) + ' trial ' + (j + 1) + ' part ' + (p + 1)) + '"></td>';
        }
        h += '</tr>';
      }
    }
    h += '</tbody></table></div>';
    host.innerHTML = h;
  }
  function readAttr() {
    var out = [], i, j, k;
    for (i = 0; i < 3; i++) {
      out.push([]);
      for (j = 0; j < st.attrN; j++) {
        var row = [];
        for (k = 0; k < 10; k++) {
          var el = q('[data-att="' + i + '-' + j + '-' + k + '"]');
          var v = el ? parseInt(el.value, 10) : NaN;
          row.push(v === 0 || v === 1 ? v : NaN);
        }
        out[i].push(row);
      }
    }
    var std = [];
    for (k = 0; k < 10; k++) {
      var s = q('[data-att="std-' + k + '"]');
      var sv = s ? parseInt(s.value, 10) : NaN;
      std.push(sv === 0 || sv === 1 ? sv : NaN);
    }
    return { app: out, standard: std };
  }
  function buildAttrGrid() {
    var host = q('[data-att-grid]');
    if (!host) return;
    var h = '<div class="mt-scroll"><table class="mt-grid-in"><thead><tr><th></th>';
    for (var k = 0; k < 10; k++) h += '<th>' + (k + 1) + '</th>';
    h += '<th>' + T('المرجع', 'Std') + '</th></tr></thead><tbody>';
    for (var i = 0; i < 3; i++) {
      for (var j = 0; j < st.attrN; j++) {
        h += '<tr><th style="text-align:start;white-space:nowrap">' + T('مقيّم ', 'App ') + (i + 1) + ' · ' + T('محاولة ', 'T') + (j + 1) + '</th>';
        for (k = 0; k < 10; k++) {
          var v = st.attr && st.attr.app[i] && st.attr.app[i][j] ? st.attr.app[i][j][k] : '';
          h += '<td><input inputmode="numeric" maxlength="1" data-att="' + i + '-' + j + '-' + k + '" value="' + (v === 0 || v === 1 ? v : '') + '"></td>';
        }
        h += '<td></td></tr>';
      }
    }
    h += '<tr><th style="text-align:start">' + T('المرجع (الحكم الصحيح)', 'Standard (true verdict)') + '</th>';
    for (k = 0; k < 10; k++) {
      var sv = st.attr && st.attr.standard ? st.attr.standard[k] : '';
      h += '<td><input inputmode="numeric" maxlength="1" data-att="std-' + k + '" value="' + (sv === 0 || sv === 1 ? sv : '') + '"></td>';
    }
    h += '<td></td></tr></tbody></table></div>';
    host.innerHTML = h;
  }

  /* ---------------- charts ---------------- */
  function drawComponents(an) {
    var host = q('[data-grr-comp]');
    if (!host) return;
    var cats = ['Gage R&R', 'Repeat', 'Repro', 'Part'];
    var keys = ['grr', 'repeat', 'app', 'part'];
    M.plot(host, {
      title: T('مكونات التباين', 'Components of variation'),
      type: 'bar', labels: cats,
      datasets: [
        { label: T('% المساهمة', '% Contribution'), data: keys.map(function (k) { return an.pct[k].contribution; }), color: '#1f7ae0', fillColor: '#7fb3e8', order: 2 },
        { label: T('% تباين الدراسة', '% Study Var'), data: keys.map(function (k) { return an.pct[k].studyVar; }), color: '#7c3aed', fillColor: '#b9a3ee', order: 1 }
      ],
      yMin: 0, yMax: Math.max(100, Math.max.apply(null, keys.map(function (k) { return an.pct[k].studyVar; })) * 1.1),
      yTick: function (v) { return f(v, 0) + '%'; },
      tipTitle: function (i) { return cats[i]; },
      tipLabel: function (i, name, c) { return f(c.parsed.y, 2) + '%'; },
      foot: function () {
        return '<span>%GRR (study var) <b>' + f(an.pct.grr.studyVar, 2) + '%</b></span><span>ndc <b>' + an.ndc + '</b></span>' +
          (an.tolerance ? '<span>%Tolerance <b>' + f(an.pct.grr.tolerance, 1) + '%</b></span>' : '');
      }
    });
  }
  function drawRChart(ba, ch) {
    var host = q('[data-grr-r]');
    if (!host) return;
    var ds = ba.ranges.map(function (r, i) {
      return { label: T('مقيّم ', 'App ') + (i + 1), data: r, color: ['#1f7ae0', '#0f9d76', '#b45309'][i % 3], radius: 2.4, width: 1.4 };
    });
    ds.push({ label: 'UCL', data: ba.ranges[0].map(function () { return ch.rUCL; }), color: '#d92b2b', dash: [5, 3], width: 1.2 });
    ds.push({ label: 'R-bar', data: ba.ranges[0].map(function () { return ch.rBar; }), color: '#64748b', dash: [2, 3], width: 1.1 });
    M.plot(host, {
      title: T('مخطط المدى لكل مقيّم', 'R chart by appraiser'),
      sub: T('خروج نقطة فوق الحد = تكرار غير ثابت على القطعة دي', 'a point above the limit = a repeatability problem on that part'),
      type: 'line', labels: ba.parts.map(String), datasets: ds,
      yMin: 0,
      tipTitle: function (i) { return T('قطعة ', 'Part ') + (i + 1); },
      tipLabel: function (i, name, c) { return name === 'UCL' || name === 'R-bar' ? null : f(c.parsed.y, 4); },
      foot: function () { return '<span>R-bar <b>' + f(ch.rBar, 4) + '</b></span><span>UCL <b>' + f(ch.rUCL, 4) + '</b></span>'; }
    });
  }
  function drawXChart(ba, ch) {
    var host = q('[data-grr-x]');
    if (!host) return;
    var ds = ba.means.map(function (m, i) {
      return { label: T('مقيّم ', 'App ') + (i + 1), data: m, color: ['#1f7ae0', '#0f9d76', '#b45309'][i % 3], radius: 2.4, width: 1.4 };
    });
    ds.push({ label: 'UCL', data: ba.means[0].map(function () { return ch.xUCL; }), color: '#d92b2b', dash: [5, 3], width: 1.2 });
    ds.push({ label: 'CL', data: ba.means[0].map(function () { return ch.xbarbar; }), color: '#0f9d76', dash: [2, 3], width: 1.1 });
    ds.push({ label: 'LCL', data: ba.means[0].map(function () { return ch.xLCL; }), color: '#d92b2b', dash: [5, 3], width: 1.2 });
    M.plot(host, {
      title: T('مخطط متوسطات القطع لكل مقيّم', 'X-bar chart by appraiser'),
      sub: T('خروج نقطة = المقيّم قرأ القطعة دي بشكل مختلف عن باقي القطع', 'a point outside = the appraiser read that part differently'),
      type: 'line', labels: ba.parts.map(String), datasets: ds,
      tipTitle: function (i) { return T('قطعة ', 'Part ') + (i + 1); },
      tipLabel: function (i, name, c) { return name === 'UCL' || name === 'CL' || name === 'LCL' ? null : f(c.parsed.y, 4); },
      foot: function () { return '<span>X-barbar <b>' + f(ch.xbarbar, 4) + '</b></span><span>UCL <b>' + f(ch.xUCL, 4) + '</b></span><span>LCL <b>' + f(ch.xLCL, 4) + '</b></span>'; }
    });
  }
  function drawInteraction(ba) {
    var host = q('[data-grr-int]');
    if (!host) return;
    var ds = ba.means.map(function (m, i) {
      return { label: T('مقيّم ', 'App ') + (i + 1), data: m, color: ['#1f7ae0', '#0f9d76', '#b45309'][i % 3], radius: 2.6, width: 1.6 };
    });
    M.plot(host, {
      title: T('التفاعل: متوسط كل مقيّم على كل قطعة', 'Interaction: appraiser averages by part'),
      sub: T('الخطوط المتوازية = مفيش تفاعل. التقاطع = المقيّمين بيقروا بعض القطع بشكل مختلف', 'parallel lines = no interaction; crossing lines = they read some parts differently'),
      type: 'line', labels: ba.parts.map(String), datasets: ds,
      tipTitle: function (i) { return T('قطعة ', 'Part ') + (i + 1); },
      tipLabel: function (i, name, c) { return f(c.parsed.y, 4); }
    });
  }
  function drawDot(pts, an) {
    var host = q('[data-grr-dot]');
    if (!host) return;
    var apps = [];
    for (var i = 0; i < an.a; i++) apps.push(i);
    var ds = apps.map(function (a) {
      var data = pts.filter(function (p) { return p.app === a; }).map(function (p) { return { x: p.part, y: p.v }; });
      return { label: T('مقيّم ', 'App ') + (a + 1), type: 'scatter', data: data, color: ['#1f7ae0', '#0f9d76', '#b45309'][a % 3], radius: 2.6 };
    });
    var labels = [];
    for (var k = 1; k <= an.p; k++) labels.push(String(k));
    M.plot(host, {
      title: T('كل القراءات على كل قطعة', 'All readings by part'),
      type: 'scatter', labels: labels, datasets: ds, interaction: 'nearest',
      xTitle: T('القطعة', 'Part'), yTitle: T('القراءة', 'Reading'),
      tipTitle: function (i) { return T('قطعة ', 'Part ') + (i + 1); },
      tipLabel: function (i, name, c) { return f(c.parsed.y, 4); }
    });
  }
  function drawAttr(at) {
    var host = q('[data-grr-attr-chart]');
    if (!host) return;
    if (!at || !at.ok) { host.innerHTML = '<div class="mt-empty">' + T('أكمل شبكة السمات لعرض النتيجة', 'Fill the attribute grid to see the result') + '</div>'; return; }
    var cats = [], within = [], vs = [];
    at.within.forEach(function (w, i) {
      cats.push(T('مقيّم ', 'App ') + (i + 1));
      within.push(w.pct);
      vs.push(at.vsStandard[i] ? at.vsStandard[i].pct : null);
    });
    M.plot(host, {
      title: T('اتفاق المقيّمين', 'Appraiser agreement'),
      type: 'bar', labels: cats,
      datasets: [
        { label: T('مع نفسه (بين المحاولات)', 'Within appraiser'), data: within, color: '#1f7ae0', fillColor: '#7fb3e8' },
        { label: T('مع المرجع', 'vs Standard'), data: vs, color: '#0f9d76', fillColor: '#8fd3bd' }
      ],
      yMin: 0, yMax: 105,
      yTick: function (v) { return f(v, 0) + '%'; },
      tipTitle: function (i) { return cats[i]; },
      tipLabel: function (i, name, c) { return f(c.parsed.y, 1) + '%'; },
      foot: function () {
        return '<span>' + T('اتفاق كلي', 'within overall') + ' <b>' + f(at.withinPct, 1) + '%</b></span>' +
          '<span>' + T('بين المقيّمين', 'between') + ' <b>' + f(at.between.pct, 1) + '%</b></span>' +
          '<span>Fleiss κ <b>' + f(at.fleiss, 3) + '</b></span>';
      }
    });
  }

  /* ---------------- reading ---------------- */
  function reading(an, ar) {
    var host = q('[data-grr-read]');
    if (!host) return;
    if (!an || !an.ok) { host.innerHTML = '<div class="mt-empty">' + T('أكمل الشبكة كلها لعرض النتيجة', 'Fill the whole grid to see the result') + '</div>'; return; }
    var pct = an.pct.grr.studyVar, pctTol = an.tolerance ? an.pct.grr.tolerance : null;
    var band = an.verdict.band;
    var dominant = an.comp.repeat >= Math.max(an.comp.app, an.comp.inter) ? 'repeat' : (an.comp.app >= an.comp.inter ? 'app' : 'inter');
    var what = T('نسبة تباين نظام القياس %GRR = ' + f(pct, 2) + '% من التباين الكلي' + (pctTol ? '، و' + f(pctTol, 1) + '% من السماحية' : '') +
      '. التكرار ' + f(an.pct.repeat.studyVar, 1) + '% والانحياز بين المقيّمين ' + f(an.pct.app.studyVar, 1) + '% والقطع ' + f(an.pct.part.studyVar, 1) + '%. عدد الفئات المميزة ndc = ' + an.ndc + '.',
      'Gage R&R is ' + f(pct, 2) + '% of total variation' + (pctTol ? ' and ' + f(pctTol, 1) + '% of tolerance' : '') +
      '. Repeatability ' + f(an.pct.repeat.studyVar, 1) + '%, appraiser ' + f(an.pct.app.studyVar, 1) + '%, parts ' + f(an.pct.part.studyVar, 1) + '%. ndc = ' + an.ndc + '.');
    var cause, action;
    if (band === 'ok') {
      cause = T('نظام القياس بيضيف ' + f(an.pct.grr.studyVar, 1) + '% بس من التباين الكلي، وأكبر مكوّن فيه ' +
        (dominant === 'repeat' ? 'التكرار' : dominant === 'app' ? 'الانحياز بين المقيّمين' : 'التفاعل') + ' بنسبة ' +
        f(dominant === 'repeat' ? an.pct.repeat.studyVar : dominant === 'app' ? an.pct.app.studyVar : an.pct.inter.studyVar, 1) + '% — نسبة صغيرة، فالنظام يصلح لتمييز القطع عن بعضها.',
        'The gauge adds only ' + f(an.pct.grr.studyVar, 1) + '% of total variation, and its largest part is ' +
        (dominant === 'repeat' ? 'repeatability' : dominant === 'app' ? 'appraiser bias' : 'the interaction') + ' at ' +
        f(dominant === 'repeat' ? an.pct.repeat.studyVar : dominant === 'app' ? an.pct.app.studyVar : an.pct.inter.studyVar, 1) + '%, small enough to tell the parts apart.');
      action = T('اعتمد النظام في خطة الضبط وسجّل رقم الدراسة وتاريخها. أعد الدراسة عند تغيير الأداة أو المعايرة أو إضافة مقيّم جديد، وأعدها أيضًا لو ظهرت شكوى عميل في خاصية بتُقاس بنفس الأداة.',
        'Adopt the system in the control plan and record the study number and date. Rerun the study when the gauge, its calibration or the appraisers change, and also if a customer complaint appears on a characteristic measured with it.');
    } else if (dominant === 'repeat') {
      cause = T('أكبر جزء من التباين تكرار: نفس المقيّم على نفس القطعة بيطلع قراءات مختلفة. يعني المشكلة في ثبات أداة القياس أو طريقة القراءة نفسها، مش في المقيّمين.',
        'Most of the variation is repeatability: the same appraiser on the same part gives different readings. The problem sits in the gauge or the reading method itself, not in the appraisers.');
      action = T('راجع الأداة والطريقة: تثبيت القطعة، نظافة سطح القياس، نقطة القياس محددة، قوة الإمساك، سرعة القراءة، ومعايرة الأداة. لو الأداة دقتها أقل من 1/10 السماحية، مفيش تدريب هينفع.',
        'Fix the gauge and the method: part fixturing, clean measuring surface, a defined measuring point, clamping force, reading speed and calibration. If the gauge resolution is worse than one tenth of the tolerance, training will not help.');
    } else if (dominant === 'app') {
      cause = T('أكبر جزء من التباين انحياز بين المقيّمين: كل واحد بيقرأ بطريقته. ده بيظهر في مخطط المتوسطات كخط لكل مقيّم في مستوى مختلف.',
        'Most of the variation is between appraisers: each one reads their own way, which shows on the X-bar chart as a separate level per appraiser.');
      action = T('وحّد الطريقة: إجراء قياس مكتوب ومصور، تدريب على نفس النقاط المرجعية، ثم أعد الدراسة. راقب هل التحيز ثابت (تدريب) أم متغير (أداة أو إضاءة مختلفة لكل مقيّم).',
        'Standardise the method: a written, pictured measuring procedure, training on the same reference points, then rerun the study. Check whether the bias is constant (training) or changes (a different gauge or lighting per appraiser).');
    } else {
      cause = T('التفاعل بين المقيّم والقطعة معنوي: المقيّمين متفقين على بعض القطع ومختلفين على غيرها. ده معناه إن تقنية القياس مش ثابتة على كل الأشكال أو المقاسات.',
        'The appraiser x part interaction is significant: the appraisers agree on some parts and disagree on others, which means the technique is not consistent across shapes or sizes.');
      action = T('راجع القطع اللي بيختلفوا عليها تحديدًا، وحدد إيه اللي فيها مختلف (مقاس، شكل، مكان القياس)، واكتب قاعدة للتعامل معها.',
        'Look at the parts they disagree on, identify what is different about them (size, shape, measuring location), and write a rule for handling them.');
    }
    if (an.ndc !== null && an.ndc < 5) {
      action += ' ' + T('وعدد الفئات المميزة ' + an.ndc + ' أقل من 5: المقياس مش قادر يفرّق بين القطع، وأي تحسين في العملية مش هيبان على المقياس ده.',
        'ndc is ' + an.ndc + ', below 5: the gauge cannot tell the parts apart, and no process improvement will show on it.');
    }
    var note = ar ? T('التحقق بطريقة المتوسط والمدى (AIAG): %GRR = ' + f(ar.pctGRR, 2) + '% وndc = ' + ar.ndc + '. الاختلاف عن ANOVA طبيعي: طريقة المتوسط والمدى بتفصل التكرار والانحياز بدون التفاعل، فبتضخّم أو تقلل النتيجة شوية.',
      'Average-and-range cross-check (AIAG): %GRR = ' + f(ar.pctGRR, 2) + '% and ndc = ' + ar.ndc + '. The difference from ANOVA is expected: the range method splits repeatability and bias without the interaction.') : '';
    host.innerHTML = M.reading({
      level: band === 'ok' ? 'ok' : band === 'warn' ? 'warn' : band === 'unknown' ? 'warn' : 'bad',
      badge: band === 'ok' ? T('نظام مقبول', 'Acceptable') : band === 'warn' ? T('مشروط', 'Conditional') : band === 'unknown' ? T('غير صالح — التباين الكلي صفر', 'Not valid — zero total variation') : T('مرفوض', 'Rejected'),
      head: '%GRR ' + f(pct, 1) + '% · ndc ' + an.ndc + (pctTol ? ' · %Tol ' + f(pctTol, 1) + '%' : ''),
      what: what, cause: cause, action: action, note: note
    });
  }

  function sessionText(an, ar) {
    if (!an || !an.ok) return '';
    function pad(s, n) { s = String(s); while (s.length < n) s += ' '; return s; }
    function rl(k, v) { return '  ' + pad(k, 22) + v + '\n'; }
    var s = 'Gage R&R Study - ANOVA Method\n' + '='.repeat(48) + '\n\n  Study Data\n';
    s += rl('Appraisers', an.a) + rl('Parts', an.p) + rl('Trials', an.n) + rl('Interaction', an.interaction ? 'included' : 'pooled');
    s += '\n  ANOVA Table\n  ' + pad('Source', 20) + pad('DF', 5) + pad('SS', 12) + pad('MS', 11) + pad('F', 9) + 'P\n';
    an.table.forEach(function (r) {
      s += '  ' + pad(r.src, 20) + pad(r.df, 5) + pad(f(r.ss, 4), 12) + pad(f(r.ms, 5), 11) + pad(isFinite(r.f) ? f(r.f, 3) : '-', 9) + (isFinite(r.p) ? f(r.p, 4) : '-') + '\n';
    });
    s += '\n  Variance Components\n  ' + pad('Source', 20) + pad('VarComp', 12) + pad('%Contrib', 11) + pad('%StudyVar', 11) + '%Tol\n';
    [['Total Gage R&R', 'grr'], ['  Repeatability', 'repeat'], ['  Reproducibility', 'app'], ['    Appraiser', 'app'], ['Part-to-Part', 'part'], ['Total Variation', null]].forEach(function (row) {
      var key = row[1];
      if (key === null) {
        s += '  ' + pad(row[0], 20) + pad(f(an.comp.total, 6), 12) + pad('100.00', 11) + pad('100.00', 11) + (an.tolerance ? '100.00' : '-') + '\n';
        return;
      }
      if (row[0].indexOf('Reproducibility') === 0) {
        s += '  ' + pad(row[0], 20) + pad(f(an.comp.app + an.comp.inter, 6), 12) + pad(f(an.pct.app.contribution + an.pct.inter.contribution, 2), 11) + pad(f(Math.sqrt((an.comp.app + an.comp.inter) / an.comp.total) * 100, 2), 11) + '\n';
        return;
      }
      s += '  ' + pad(row[0], 20) + pad(f(an.comp[key], 6), 12) + pad(f(an.pct[key].contribution, 2), 11) + pad(f(an.pct[key].studyVar, 2), 11) + (an.tolerance ? f(an.pct[key].tolerance, 2) : '-') + '\n';
    });
    s += '\n  Number of Distinct Categories = ' + an.ndc + '\n';
    s += '\n  Average and Range Method (cross-check)\n';
    s += rl('R-bar', f(ar.rBar, 4)) + rl('X-bar diff', f(ar.xDiff, 4)) + rl('EV', f(ar.EV, 4)) + rl('AV', f(ar.AV, 4)) +
      rl('GRR', f(ar.GRR, 4)) + rl('PV', f(ar.PV, 4)) + rl('TV', f(ar.TV, 4)) + rl('%GRR', f(ar.pctGRR, 2) + '%') + rl('ndc', ar.ndc);
    return s;
  }

  function render() {
    M.localize(q('#grr'));
    var data = readGrid();
    var complete = data.every(function (a) { return a.every(function (tr) { return tr.every(function (v) { return isFinite(v); }); }); });
    var an = complete ? G.anova(data, { interaction: st.method === 'anova', tolerance: st.tol }) : null;
    var ar = complete ? G.averageRange(data, st.tol) : null;
    var ba = complete ? G.byAppraiser(data) : null;
    var ch = complete ? G.charts(data) : null;
    var kp = q('[data-grr-kpis]');
    if (kp) {
      if (!complete) kp.innerHTML = '<div class="mt-empty">' + T('أكمل كل خلايا الشبكة (أو اضغط «مثال AIAG المنشور») لعرض النتيجة', 'Fill every cell (or load the published AIAG example) to see the result') + '</div>';
      else kp.innerHTML = M.kpis([
        ['%GRR', f(an.pct.grr.studyVar, 1) + '%', T('من التباين الكلي', 'of study variation'), an.verdict.level],
        [T('%من السماحية', '%Tolerance'), an.tolerance ? f(an.pct.grr.tolerance, 1) + '%' : '—', '', an.tolerance && an.pct.grr.tolerance > 30 ? 'is-bad' : an.tolerance && an.pct.grr.tolerance > 10 ? 'is-warn' : 'is-ok'],
        ['ndc', String(an.ndc), T('يحتاج 5 على الأقل', 'needs 5 or more'), an.ndc >= 5 ? 'is-ok' : 'is-bad'],
        [T('تكرار', 'Repeat'), f(an.pct.repeat.studyVar, 1) + '%', '%StudyVar'],
        [T('انحياز', 'Repro'), f(an.pct.app.studyVar, 1) + '%', '%StudyVar'],
        [T('تفاعل', 'Interaction'), an.interaction ? f(an.pct.inter.studyVar, 1) + '%' : '—', an.interaction ? 'p ' + f(an.table[2].p, 3) : 'pooled'],
        [T('القطع', 'Parts'), f(an.pct.part.studyVar, 1) + '%', '%StudyVar'],
        [T('TV', 'TV'), f(an.sd.total, 4), T('الانحراف الكلي', 'total StDev')]
      ]);
    }
    if (complete) { drawComponents(an); drawRChart(ba, ch); drawXChart(ba, ch); drawInteraction(ba); drawDot(G.readings(data), an); }
    reading(an, ar);
    var tab = q('[data-grr-anova]');
    if (tab) {
      if (!complete) tab.innerHTML = '';
      else {
        tab.innerHTML = M.table(['Source', 'DF', 'SS', 'MS', 'F', 'P'],
          an.table.map(function (r) {
            return [r.src, String(r.df), f(r.ss, 4), f(r.ms, 5), isFinite(r.f) ? f(r.f, 3) : '—', isFinite(r.p) ? f(r.p, 4) : '—'];
          }), { caption: T('جدول ANOVA بعاملين. لو التفاعل مش معنوي (p > 0.05) اختار «بدون تفاعل» عشان تُجمّع الحدود في التكرار، وده اللي بتعمله ميني تاب افتراضيًا.', 'Two-way ANOVA table. When the interaction is not significant (p > 0.05) choose “without interaction” so the term is pooled into repeatability, which is what Minitab does by default.') }) +
          '<div style="margin-block-start:10px">' + M.table([T('المكوّن', 'Component'), T('التباين', 'Variance'), '%Contribution', '%StudyVar', '%Tolerance'], [
            ['Gage R&R', f(an.comp.grr, 6), f(an.pct.grr.contribution, 2), f(an.pct.grr.studyVar, 2), an.tolerance ? f(an.pct.grr.tolerance, 2) : '—'],
            [T('تكرار', 'Repeatability'), f(an.comp.repeat, 6), f(an.pct.repeat.contribution, 2), f(an.pct.repeat.studyVar, 2), an.tolerance ? f(an.pct.repeat.tolerance, 2) : '—'],
            [T('انحياز', 'Reproducibility'), f(an.comp.app + an.comp.inter, 6), f(an.pct.app.contribution + an.pct.inter.contribution, 2), f(Math.sqrt((an.comp.app + an.comp.inter) / an.comp.total) * 100, 2), '—'],
            [T('القطع', 'Part-to-Part'), f(an.comp.part, 6), f(an.pct.part.contribution, 2), f(an.pct.part.studyVar, 2), an.tolerance ? f(an.pct.part.tolerance, 2) : '—'],
            [T('الكلي', 'Total'), f(an.comp.total, 6), '100.00', '100.00', an.tolerance ? '100.00' : '—']
          ]) + '</div>';
      }
    }
    var sess = q('[data-grr-session]');
    if (sess) sess.innerHTML = complete ? M.session(sessionText(an, ar)) : '<div class="mt-empty">' + T('لا توجد نتيجة بعد', 'No result yet') + '</div>';
    var at = readAttr();
    var atRes = G.attribute(at);
    drawAttr(atRes);
    var atHost = q('[data-grr-attr-out]');
    if (atHost) {
      if (!atRes.ok) atHost.innerHTML = '<div class="mt-empty">' + T('أكمل الشبكة (0 = مقبول، 1 = مرفوض)', 'Fill the grid (0 = accept, 1 = reject)') + '</div>';
      else {
        var rows = atRes.within.map(function (w, i) {
          return [T('مقيّم ', 'App ') + (i + 1), f(w.pct, 1) + '%', atRes.vsStandard[i] ? f(atRes.vsStandard[i].pct, 1) + '%' : '—', atRes.vsStandard[i] ? f(atRes.vsStandard[i].kappa, 3) : '—'];
        });
        atHost.innerHTML = M.kpis([
          [T('اتفاق كلي', 'Within overall'), f(atRes.withinPct, 1) + '%', '', atRes.withinPct >= 90 ? 'is-ok' : atRes.withinPct >= 75 ? 'is-warn' : 'is-bad'],
          [T('بين المقيّمين', 'Between appraisers'), f(atRes.between.pct, 1) + '%', '', atRes.between.pct >= 90 ? 'is-ok' : atRes.between.pct >= 75 ? 'is-warn' : 'is-bad'],
          ['Fleiss κ', f(atRes.fleiss, 3), '', atRes.fleiss >= 0.75 ? 'is-ok' : atRes.fleiss >= 0.4 ? 'is-warn' : 'is-bad'],
          [T('الفاعلية', 'Effectiveness'), f(atRes.effectiveness, 1) + '%', '', atRes.effectiveness >= 90 ? 'is-ok' : atRes.effectiveness >= 75 ? 'is-warn' : 'is-bad']
        ]) + '<div style="margin-block-start:10px">' + M.table([T('المقيّم', 'Appraiser'), T('مع نفسه', 'Within'), T('مع المرجع', 'vs Standard'), 'Cohen κ'], rows) + '</div>' +
          '<p class="mt-note" style="margin-block-start:8px">' + T('القاعدة الشائعة: اتفاق 90% أو أكتر وκ ≥ 0.75 يعني نظام سمات مقبول؛ أقل من 75% يعني أعد التدريب أو راجع تعريف العيب نفسه. κ بيطرح الاتفاق العشوائي، فهو أصدق من نسبة الاتفاق وحدها.', 'The usual rule: 90% agreement or more with kappa ≥ 0.75 means an acceptable attribute system; below 75% means retrain or redefine the defect itself. Kappa removes chance agreement, so it is truer than the agreement percentage alone.') + '</p>';
      }
    }
    var card = q('#grr');
    if (card) card.setAttribute('data-result', complete ? sessionText(an, ar) : '');
    save();
  }

  function save() {
    try {
      var cells = {};
      qa('[data-cell]').forEach(function (i) { cells[i.getAttribute('data-cell')] = i.value; });
      localStorage.setItem(KEY, JSON.stringify({ a: st.a, p: st.p, n: st.n, tol: st.tol, cells: cells }));
      localStorage.setItem(KEY2, JSON.stringify({ method: st.method }));
    } catch (e) {}
  }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var o = JSON.parse(raw);
        st.a = o.a || 3; st.p = o.p || 10; st.n = o.n || 3; st.tol = o.tol || 6;
        var data = [], i, j, k;
        for (i = 0; i < st.a; i++) {
          data.push([]);
          for (j = 0; j < st.n; j++) {
            var row = [];
            for (k = 0; k < st.p; k++) {
              var v = parseFloat(o.cells[i + '-' + j + '-' + k]);
              row.push(isFinite(v) ? v : NaN);
            }
            data[i].push(row);
          }
        }
        st.data = data;
      }
      var m = JSON.parse(localStorage.getItem(KEY2) || 'null');
      if (m && m.method) st.method = m.method;
    } catch (e) {}
  }
  function setDims(a, p, n) {
    st.a = a; st.p = p; st.n = n;
    ['appraisers', 'parts', 'trials'].forEach(function (k, idx) {
      var el = q('[data-grr="' + k + '"]');
      if (el) el.value = String([a, p, n][idx]);
    });
  }
  function loadExample(data, tol, method) {
    st.data = JSON.parse(JSON.stringify(data));
    setDims(data.length, data[0][0].length, data[0].length);
    if (tol !== undefined) { st.tol = tol; var t = q('[data-grr="tol"]'); if (t) t.value = String(tol); }
    if (method) { st.method = method; var m = q('[data-grr="method"]'); if (m) m.value = method; }
    buildGrid(); render();
  }

  function bind() {
    var card = q('#grr');
    if (!card || card.getAttribute('data-mt-bound')) return;
    card.setAttribute('data-mt-bound', '1');
    M.langSwitch(q('[data-mt-lang]'));
    M.onLang(function () { M.keepInputs(q('#grr'), render); render(); });
    load();
    M.mountTabs(q('[data-grr-tabs]'), [
      { key: 'rep', label: T('تقرير النظام', 'Study report') },
      { key: 'charts', label: T('المخططات', 'Charts') },
      { key: 'anova', label: T('جدول ANOVA', 'ANOVA') },
      { key: 'attr', label: T('MSA للسمات', 'Attribute MSA') },
      { key: 'session', label: T('الجلسة', 'Session') }
    ]);
    ['appraisers', 'parts', 'trials'].forEach(function (k) {
      var el = q('[data-grr="' + k + '"]');
      M.on(el, 'change', function () {
        st[k === 'appraisers' ? 'a' : k === 'parts' ? 'p' : 'n'] = parseInt(el.value, 10) || 3;
        st.data = null;
        buildGrid(); render();
      });
    });
    var tol = q('[data-grr="tol"]');
    M.on(tol, 'input', function () { st.tol = parseFloat(tol.value) || 0; render(); });
    var method = q('[data-grr="method"]');
    M.on(method, 'change', function () { st.method = method.value; render(); });
    card.addEventListener('input', function (e) {
      if (e.target.hasAttribute && (e.target.hasAttribute('data-cell') || e.target.hasAttribute('data-att'))) render();
    });
    M.on(q('[data-grr-example]'), 'click', function () { loadExample(DEMO, 0.06, 'anova'); });
    /* the published AIAG table is the ANOVA without interaction (the interaction p is 0.974, so
       pooling it is what Minitab does by default); switch the method to "without interaction". */
    M.on(q('[data-grr-aiag]'), 'click', function () { loadExample(AIAG, 6, 'pooled'); });
    M.on(q('[data-grr-clear]'), 'click', function () {
      st.data = null;
      qa('[data-cell]').forEach(function (i) { i.value = ''; });
      buildGrid(); render();
    });
    M.on(q('[data-grr-attr-example]'), 'click', function () { st.attr = JSON.parse(JSON.stringify(ATTR)); buildAttrGrid(); render(); });
    M.on(q('[data-copy]'), 'click', function () {
      var txt = card.getAttribute('data-result') || '';
      if (navigator.clipboard) navigator.clipboard.writeText(txt);
      var self = this, old = self.innerHTML;
      self.textContent = T('اتنسخ', 'Copied');
      setTimeout(function () { self.innerHTML = old; }, 1600);
    });
    M.on(q('[data-print]'), 'click', function () { window.print(); });
    document.addEventListener('langchange', function () { buildGrid(); buildAttrGrid(); render(); });
    if (!st.data) st.data = JSON.parse(JSON.stringify(DEMO));
    if (!st.attr) st.attr = JSON.parse(JSON.stringify(ATTR));
    setDims(st.data.length, st.data[0][0].length, st.data[0].length);
    if (q('[data-grr="tol"]')) q('[data-grr="tol"]').value = String(st.tol);
    if (q('[data-grr="method"]')) q('[data-grr="method"]').value = st.method;
    buildGrid(); buildAttrGrid(); render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();
