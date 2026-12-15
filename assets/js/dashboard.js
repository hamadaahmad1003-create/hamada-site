/* ============================================================
   لوحة إدارة الجودة — نموذج تفاعلي ثنائي اللغة
   كل الأرقام محسوبة من البيانات أدناه.
   ============================================================ */
(function () {
  'use strict';

  var S = {
    ar: {
      areas: { context: 'السياق والقيادة', planning: 'التخطيط والمخاطر', support: 'الدعم والتشغيل', performance: 'قياس الأداء', improvement: 'التحسين' },
      owners: { qm: 'مدير الجودة', prod: 'مسؤول الإنتاج', supply: 'مسؤول التوريد', hr: 'مسؤول التدريب' },
      months: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
      monthsShort: ['ينا', 'فبر', 'مار', 'أبر', 'ماي', 'يون', 'يول', 'أغس', 'سبت', 'أكت', 'نوف', 'ديس'],
      assessed: 'بنود مُقيَّمة', inScope: 'إجراء في النطاق', lateYes: 'تحتاج تدخل هذا الأسبوع', lateNo: 'لا يوجد متأخر',
      ofKpis: 'من المؤشرات', riskCol: 'الخطر', clauseCol: 'البند', scoreCol: 'الدرجة',
      noRisk: 'لا توجد مخاطر في هذا المربع.', noActions: 'لا توجد إجراءات في هذا النطاق.',
      open: 'مفتوح', late: 'متأخر', done: 'مغلق',
      trendLabel: 'اتجاه عدم المطابقة', cellTitle: 'احتمال {l} × أثر {i} — {n} خطر'
    },
    en: {
      areas: { context: 'Context & leadership', planning: 'Planning & risk', support: 'Support & operation', performance: 'Performance evaluation', improvement: 'Improvement' },
      owners: { qm: 'Quality manager', prod: 'Production lead', supply: 'Supply lead', hr: 'Training lead' },
      months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
      monthsShort: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
      assessed: 'clauses assessed', inScope: 'actions in scope', lateYes: 'needs attention this week', lateNo: 'nothing late',
      ofKpis: 'of indicators', riskCol: 'Risk', clauseCol: 'Clause', scoreCol: 'Score',
      noRisk: 'No risks in this cell.', noActions: 'No actions in this scope.',
      open: 'Open', late: 'Late', done: 'Closed',
      trendLabel: 'Nonconformity trend', cellTitle: 'likelihood {l} x impact {i} — {n} risks'
    }
  };

  function lang() { return document.documentElement.lang === 'en' ? 'en' : 'ar'; }
  function tr() { return S[lang()]; }

  var CODE = { context: '4-5', planning: '6', support: '7-8', performance: '9', improvement: '10' };

  var READINESS = [
    { area: 'context', item: ['سياق المنظمة والأطراف المعنية', 'Context of the organisation and interested parties'], score: 88 },
    { area: 'context', item: ['القيادة والالتزام وسياسة الجودة', 'Leadership, commitment and quality policy'], score: 92 },
    { area: 'planning', item: ['المخاطر والفرص', 'Risks and opportunities'], score: 74 },
    { area: 'planning', item: ['الأهداف وخطة التغيير', 'Objectives and the change plan'], score: 81 },
    { area: 'support', item: ['الكفاءة والوعي والتواصل', 'Competence, awareness and communication'], score: 79 },
    { area: 'support', item: ['المعلومات الموثقة والتحكم فيها', 'Documented information and its control'], score: 85 },
    { area: 'support', item: ['التشغيل ومكافحة عدم المطابقة', 'Operation and control of nonconforming output'], score: 71 },
    { area: 'performance', item: ['الرصد والقياس والتحليل', 'Monitoring, measurement and analysis'], score: 83 },
    { area: 'performance', item: ['التدقيق الداخلي', 'Internal audit'], score: 68 },
    { area: 'improvement', item: ['الإجراءات التصحيحية والتحسين', 'Corrective action and improvement'], score: 76 }
  ];

  var ACTIONS = [
    ['A-01', ['تحديث سجل الأطراف المعنية ببند المناخ', 'Update the interested-parties register for climate'], 'context', 'qm', 'done'],
    ['A-02', ['إعادة صياغة سياسة الجودة بلغة ثقافة الجودة', 'Rewrite the quality policy in quality-culture language'], 'context', 'qm', 'open'],
    ['A-03', ['ورشة تحديد المخاطر لكل عملية', 'Risk identification workshop for every process'], 'planning', 'prod', 'late'],
    ['A-04', ['ربط كل هدف مؤشر قياس بمصدر بيانات', 'Tie every objective to a data source'], 'planning', 'qm', 'open'],
    ['A-05', ['تقييم أثر التغيير على خط التعبئة', 'Impact assessment of the change on the filling line'], 'planning', 'prod', 'done'],
    ['A-06', ['مصفوفة كفاءة لكل دور تشغيلي', 'Competence matrix for every operating role'], 'support', 'hr', 'open'],
    ['A-07', ['ضبط إصدارات الوثائق وإلغاء النسخ القديمة', 'Control document versions and withdraw old copies'], 'support', 'qm', 'done'],
    ['A-08', ['تدريب العاملين على تسجيل عدم المطابقة', 'Train operators to record nonconformities'], 'support', 'hr', 'late'],
    ['A-09', ['خطة أخذ عينات للمواد الداخلة', 'Sampling plan for incoming materials'], 'support', 'supply', 'open'],
    ['A-10', ['تقييم أداء مورّد رئيسي بالمعايير الجديدة', 'Re-evaluate a key supplier against the new criteria'], 'support', 'supply', 'open'],
    ['A-11', ['مراجعة مؤشرات الأداء الشهرية مع الإدارة', 'Monthly KPI review with management'], 'performance', 'qm', 'done'],
    ['A-12', ['برنامج تدقيق داخلي لدورة 2027', 'Internal audit programme for the 2027 cycle'], 'performance', 'qm', 'open'],
    ['A-13', ['تأهيل مدققين داخليين على ISO 19011', 'Qualify internal auditors to ISO 19011'], 'performance', 'hr', 'late'],
    ['A-14', ['تحليل اتجاه عدم المطابقات لآخر 12 شهرًا', 'Trend analysis of nonconformities over 12 months'], 'performance', 'qm', 'done'],
    ['A-15', ['تحقق من فعالية إجراء تصحيحي على خط 2', 'Verify corrective-action effectiveness on line 2'], 'improvement', 'prod', 'open'],
    ['A-16', ['مشروع تحسين لتقليل هدر التعبئة', 'Improvement project to cut packaging waste'], 'improvement', 'prod', 'open'],
    ['A-17', ['تحديث سجل الدروس المستفادة', 'Update the lessons-learned log'], 'improvement', 'qm', 'done'],
    ['A-18', ['مراجعة الإدارة: تجهيز حزمة القرارات', 'Management review: prepare the decision pack'], 'context', 'qm', 'open'],
    ['A-19', ['مراجعة متطلبات عميل جديدة على المنتج', 'Review new customer requirements on the product'], 'planning', 'supply', 'done'],
    ['A-20', ['معايرة أجهزة القياس الحرجة', 'Calibrate the critical measuring devices'], 'support', 'prod', 'late']
  ];

  var NC = [
    [0, 'support', 'prod', 9], [0, 'improvement', 'qm', 3], [0, 'planning', 'qm', 2],
    [1, 'support', 'prod', 11], [1, 'performance', 'qm', 2], [1, 'improvement', 'prod', 3],
    [2, 'support', 'supply', 8], [2, 'planning', 'qm', 3], [2, 'context', 'qm', 1],
    [3, 'support', 'prod', 7], [3, 'improvement', 'qm', 4], [3, 'performance', 'hr', 2],
    [4, 'support', 'prod', 6], [4, 'planning', 'prod', 2], [4, 'improvement', 'prod', 2],
    [5, 'support', 'supply', 5], [5, 'performance', 'qm', 3], [5, 'context', 'qm', 1],
    [6, 'support', 'prod', 6], [6, 'improvement', 'qm', 3], [6, 'planning', 'qm', 2],
    [7, 'support', 'prod', 4], [7, 'performance', 'hr', 2], [7, 'improvement', 'prod', 2],
    [8, 'support', 'supply', 5], [8, 'planning', 'prod', 2], [8, 'context', 'qm', 1],
    [9, 'support', 'prod', 4], [9, 'improvement', 'qm', 3], [9, 'performance', 'qm', 1],
    [10, 'support', 'prod', 3], [10, 'planning', 'qm', 2], [10, 'improvement', 'prod', 2],
    [11, 'support', 'supply', 3], [11, 'performance', 'qm', 2], [11, 'context', 'qm', 1]
  ];

  var RISKS = [
    [['انقطاع مورّد مادة حرجة', 'A critical material supplier stops'], 'support', 3, 5],
    [['تلوث متقاطع في خط التعبئة', 'Cross-contamination on the filling line'], 'support', 2, 5],
    [['تأخر معايرة أجهزة القياس', 'Late calibration of measuring devices'], 'support', 3, 4],
    [['عدم تغطية تدريب العاملين الجدد', 'New operators not covered by training'], 'support', 4, 3],
    [['ضعف ربط المخاطر بالعمليات', 'Risks loosely tied to processes'], 'planning', 4, 3],
    [['أهداف بلا مصدر بيانات موثوق', 'Objectives with no reliable data source'], 'planning', 3, 3],
    [['غياب تقييم أثر التغيير قبل التنفيذ', 'No change-impact assessment before execution'], 'planning', 3, 4],
    [['تراكم إجراءات تصحيحية غير مغلقة', 'Corrective actions piling up unclosed'], 'improvement', 4, 4],
    [['عدم التحقق من فعالية التصحيح', 'Effectiveness of corrections never verified'], 'improvement', 4, 3],
    [['تأخر برنامج التدقيق الداخلي', 'Internal audit programme running late'], 'performance', 3, 3],
    [['مؤشرات لا تُراجع شهريًا', 'Indicators not reviewed monthly'], 'performance', 2, 3],
    [['نقص وعي العاملين بسياسة الجودة', 'Operators unaware of the quality policy'], 'context', 3, 2],
    [['تغيير متطلبات عميل دون مراجعة عقد', 'Customer requirement changed without contract review'], 'context', 2, 4],
    [['وثائق قديمة متداولة على خط الإنتاج', 'Obsolete documents circulating on the line'], 'support', 3, 2]
  ];

  var AUDITS = [
    [['الربع الأول', 'Q1'], 4, 4], [['الربع الثاني', 'Q2'], 4, 3],
    [['الربع الثالث', 'Q3'], 5, 4], [['الربع الرابع', 'Q4'], 5, 2]
  ];

  var OBJ = [
    [['تقليل عدم المطابقة في التعبئة', 'Reduce nonconformities in filling'], 3, 3.4, 'support', '%', true],
    [['الالتزام بخطة المعايرة', 'Adherence to the calibration plan'], 95, 91, 'support', '%', false],
    [['إغلاق الإجراءات في موعدها', 'Close actions on time'], 90, 82, 'improvement', '%', false],
    [['تغطية التدريب السنوي', 'Annual training coverage'], 100, 96, 'support', '%', false],
    [['رضا العملاء', 'Customer satisfaction'], 85, 88, 'performance', '%', false],
    [['تنفيذ برنامج التدقيق', 'Audit programme delivery'], 100, 72, 'performance', '%', false]
  ];

  var state = { area: 'all', owner: 'all', period: 12, cell: null };
  function el(id) { return document.getElementById(id); }
  function pct(a, b) { return b ? Math.round((a / b) * 100) : 0; }
  function inScope(a) { return (state.area === 'all' || a[2] === state.area) && (state.owner === 'all' || a[3] === state.owner); }
  function nm(pair) { return lang() === 'en' ? pair[1] : pair[0]; }

  function renderKpis() {
    var t = tr();
    var ready = READINESS.filter(function (r) { return state.area === 'all' || r.area === state.area; });
    var avg = ready.length ? Math.round(ready.reduce(function (s, r) { return s + r.score; }, 0) / ready.length) : 0;
    var acts = ACTIONS.filter(inScope);
    var open = acts.filter(function (a) { return a[4] === 'open'; }).length;
    var late = acts.filter(function (a) { return a[4] === 'late'; }).length;
    var objs = OBJ.filter(function (o) { return state.area === 'all' || o[3] === state.area; });
    var hit = objs.filter(function (o) { return o[5] ? o[2] <= o[1] : o[2] >= o[1]; }).length;

    el('kpi-ready').textContent = avg;
    el('kpi-open').textContent = open;
    el('kpi-late').textContent = late;
    el('kpi-target').textContent = hit + '/' + objs.length;
    el('kpi-ready-sub').textContent = ready.length + ' ' + t.assessed;
    el('kpi-open-sub').textContent = acts.length + ' ' + t.inScope;
    el('kpi-late-sub').textContent = late ? t.lateYes : t.lateNo;
    el('kpi-target-sub').textContent = objs.length ? pct(hit, objs.length) + '% ' + t.ofKpis : '—';
  }

  function renderClauses() {
    var rows = READINESS.filter(function (r) { return state.area === 'all' || r.area === state.area; });
    el('clause-list').innerHTML = rows.map(function (r) {
      var color = r.score >= 85 ? 'linear-gradient(90deg,#0A6FA8,#31D0AA)'
        : r.score >= 75 ? 'linear-gradient(90deg,#0A6FA8,#11ABFC)' : 'linear-gradient(90deg,#8A6100,#F5B841)';
      return '<div class="clause-row"><span class="clause-row__name">' + nm(r.item) +
        ' <span class="clause-row__code">' + CODE[r.area] + '</span></span>' +
        '<span class="clause-row__val">' + r.score + '%</span>' +
        '<span class="clause-row__track"><span class="clause-row__fill" style="width:' + r.score + '%;background:' + color + '"></span></span></div>';
    }).join('');
  }

  function renderTrend() {
    var t = tr(), from = 12 - state.period, series = [];
    for (var m = from; m < 12; m++) {
      var total = NC.filter(function (r) {
        return r[0] === m && (state.area === 'all' || r[1] === state.area) && (state.owner === 'all' || r[2] === state.owner);
      }).reduce(function (s, r) { return s + r[3]; }, 0);
      series.push([m, total]);
    }
    var max = Math.max.apply(null, series.map(function (s) { return s[1]; }).concat([1]));
    var w = 520, h = 120, pad = 6;
    var step = series.length > 1 ? (w - pad * 2) / (series.length - 1) : 0;
    var pts = series.map(function (s, i) {
      return [pad + i * step, h - pad - (s[1] / max) * (h - pad * 2)];
    });
    var line = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
    var area = line + ' L' + (pad + (series.length - 1) * step).toFixed(1) + ' ' + (h - pad) + ' L' + pad + ' ' + (h - pad) + ' Z';
    var dots = pts.map(function (p, i) {
      return '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="2.6" fill="#11ABFC"><title>' +
        t.months[series[i][0]] + ': ' + series[i][1] + '</title></circle>';
    }).join('');
    var labels = series.map(function (s, i) {
      if (series.length > 8 && i % 2 !== 0 && i !== series.length - 1) return '';
      return '<text x="' + pts[i][0].toFixed(1) + '" y="' + (h + 20) + '" fill="#7E9AB4" font-size="11" font-family="Tajawal, IBM Plex Mono, monospace" text-anchor="middle">' +
        t.monthsShort[s[0]] + '</text>';
    }).join('');
    var sum = series.reduce(function (s, x) { return s + x[1]; }, 0);
    var first = series.length ? series[0][1] : 0, last = series.length ? series[series.length - 1][1] : 0;
    var delta = first ? Math.round(((last - first) / first) * 100) : 0;

    el('trend-chart').innerHTML =
      '<svg class="spark" viewBox="0 0 ' + w + ' ' + (h + 34) + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="' + t.trendLabel + '">' +
      '<defs><linearGradient id="ncgrad" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#11ABFC" stop-opacity=".34"/><stop offset="100%" stop-color="#11ABFC" stop-opacity="0"/></linearGradient></defs>' +
      '<path d="' + area + '" fill="url(#ncgrad)"/>' +
      '<path d="' + line + '" fill="none" stroke="#11ABFC" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' +
      dots + labels + '</svg>';
    el('trend-total').textContent = sum;
    el('trend-delta').textContent = (delta <= 0 ? '' : '+') + delta + '%';
    el('trend-delta').className = delta < 0 ? 'trend-up' : (delta > 0 ? 'trend-down' : 'trend-flat');
  }

  function heatColor(score) {
    if (score >= 20) return '#FF6B6B';
    if (score >= 12) return '#FF9F6B';
    if (score >= 8) return '#F5B841';
    if (score >= 4) return '#7FD8C4';
    return '#2E4A5F';
  }
  function renderHeat() {
    var t = tr(), cells = [];
    for (var i = 5; i >= 1; i--) {
      for (var l = 1; l <= 5; l++) {
        var list = RISKS.filter(function (r) {
          return r[2] === l && r[3] === i && (state.area === 'all' || r[1] === state.area);
        });
        var key = l + '-' + i;
        cells.push('<button type="button" class="heat__cell" data-cell="' + key + '" aria-pressed="' + (state.cell === key) + '" ' +
          'style="background:' + (list.length ? heatColor(l * i) : 'rgba(255,255,255,.05)') + ';' + (list.length ? '' : 'color:#6C8AA8;') +
          '" title="' + t.cellTitle.replace('{l}', l).replace('{i}', i).replace('{n}', list.length) + '">' +
          (list.length ? list.length : '·') + '</button>');
      }
    }
    var grid = el('heat-grid');
    grid.innerHTML = cells.join('');
    grid.querySelectorAll('.heat__cell').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.getAttribute('data-cell');
        state.cell = (state.cell === key) ? null : key;
        renderHeat(); renderRiskList();
      });
    });
  }
  function renderRiskList() {
    var t = tr(), box = el('risk-list');
    var list = RISKS.filter(function (r) {
      if (state.area !== 'all' && r[1] !== state.area) return false;
      if (!state.cell) return true;
      var p = state.cell.split('-');
      return r[2] === +p[0] && r[3] === +p[1];
    }).sort(function (a, b) { return b[2] * b[3] - a[2] * a[3]; });
    if (!list.length) { box.innerHTML = '<div class="dash__empty">' + t.noRisk + '</div>'; return; }
    box.innerHTML = '<table class="mini-table"><thead><tr><th>' + t.riskCol + '</th><th>' + t.clauseCol + '</th><th>' + t.scoreCol + '</th></tr></thead><tbody>' +
      list.slice(0, 6).map(function (r) {
        var s = r[2] * r[3];
        return '<tr><td>' + nm(r[0]) + '</td><td class="num">' + CODE[r[1]] + '</td><td><span class="pill ' +
          (s >= 12 ? 'pill--late' : (s >= 8 ? 'pill--open' : 'pill--done')) + '">' + s + '</span></td></tr>';
      }).join('') + '</tbody></table>';
  }

  function renderAudits() {
    el('audit-list').innerHTML = AUDITS.map(function (a) {
      var p = pct(a[2], a[1]);
      var color = p >= 100 ? 'linear-gradient(90deg,#0A6FA8,#31D0AA)' : (p >= 70 ? 'linear-gradient(90deg,#0A6FA8,#11ABFC)' : 'linear-gradient(90deg,#8A6100,#F5B841)');
      return '<div class="clause-row"><span class="clause-row__name">' + nm(a[0]) + '</span>' +
        '<span class="clause-row__val num">' + a[2] + '/' + a[1] + '</span>' +
        '<span class="clause-row__track"><span class="clause-row__fill" style="width:' + p + '%;background:' + color + '"></span></span></div>';
    }).join('');
  }

  function renderActions() {
    var t = tr(), rows = ACTIONS.filter(inScope), tbody = el('action-rows');
    var map = { open: ['pill--open', t.open], late: ['pill--late', t.late], done: ['pill--done', t.done] };
    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="4" class="dash__empty">' + t.noActions + '</td></tr>';
      el('action-count').textContent = '0'; return;
    }
    tbody.innerHTML = rows.slice(0, 8).map(function (a) {
      var s = map[a[4]];
      return '<tr><td class="num">' + a[0] + '</td><td>' + nm(a[1]) + '</td><td>' + t.owners[a[3]] +
        '</td><td><span class="pill ' + s[0] + '">' + s[1] + '</span></td></tr>';
    }).join('');
    el('action-count').textContent = rows.length;
  }

  function renderObjectives() {
    var list = OBJ.filter(function (o) { return state.area === 'all' || o[3] === state.area; });
    el('obj-list').innerHTML = list.map(function (o) {
      var ok = o[5] ? o[2] <= o[1] : o[2] >= o[1];
      return '<div class="clause-row"><span class="clause-row__name">' + nm(o[0]) + '</span>' +
        '<span class="clause-row__val"><span class="num">' + o[2] + ' / ' + o[1] + o[4] + '</span></span>' +
        '<span class="clause-row__track"><span class="clause-row__fill" style="width:' + Math.min(100, Math.round((o[2] / o[1]) * 100)) +
        '%;background:' + (ok ? 'linear-gradient(90deg,#0A6FA8,#31D0AA)' : 'linear-gradient(90deg,#8A6100,#F5B841)') + '"></span></span></div>';
    }).join('');
  }

  function renderAll() { renderKpis(); renderClauses(); renderTrend(); renderHeat(); renderRiskList(); renderAudits(); renderActions(); renderObjectives(); }

  function bind() {
    var areaSel = el('f-area'), ownerSel = el('f-owner'), periodSel = el('f-period');
    if (!areaSel) return false;
    areaSel.addEventListener('change', function () { state.area = areaSel.value; state.cell = null; renderAll(); });
    ownerSel.addEventListener('change', function () { state.owner = ownerSel.value; renderAll(); });
    periodSel.addEventListener('change', function () { state.period = +periodSel.value; renderTrend(); });
    var reset = el('f-reset');
    if (reset) reset.addEventListener('click', function () {
      state = { area: 'all', owner: 'all', period: 12, cell: null };
      areaSel.value = 'all'; ownerSel.value = 'all'; periodSel.value = '12';
      renderAll();
    });
    document.addEventListener('langchange', renderAll);
    return true;
  }

  function boot() { if (bind()) renderAll(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
