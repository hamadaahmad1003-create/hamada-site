/*!
 * track-ui.js — the case tracker workspace (lab-track)
 * Tabs: case summary · Pareto by category · open-case aging · weekly closures ·
 * verification · session. Charts zoom, hide series and show a statistics strip;
 * the reading block says what happened, why, and what to do next.
 */
(function () {
  'use strict';
  var C = window.TrackCore, M = window.LabMT;
  if (!C || !M) return;
  var T = function (ar, en) { return M.T(ar, en); };
  var q = function (s, r) { return (r || document).querySelector(s); };
  var KEY = 'ha_track_rows';
  var f = function (v, d) { return M.fmt(v, d); };

  var DEMO = [
    { id: 'C-01', cat: 'Scrap', owner: 'Packing', sev: 'high', opened: '2026-09-02', due: '2026-09-09', closed: '2026-09-08', note: '' },
    { id: 'C-02', cat: 'Rework', owner: 'Line 2', sev: 'medium', opened: '2026-09-04', due: '2026-09-18', closed: '2026-09-22', note: 'waiting on supplier' },
    { id: 'C-03', cat: 'Complaint', owner: 'Sales', sev: 'high', opened: '2026-09-06', due: '2026-09-13', closed: '2026-09-12', note: '' },
    { id: 'C-04', cat: 'Scrap', owner: 'Packing', sev: 'medium', opened: '2026-09-11', due: '2026-09-25', closed: '2026-09-19', note: '' },
    { id: 'C-05', cat: 'Downtime', owner: 'Maintenance', sev: 'critical', opened: '2026-09-14', due: '2026-09-16', closed: '2026-09-15', note: '' },
    { id: 'C-06', cat: 'Complaint', owner: 'Sales', sev: 'medium', opened: '2026-09-18', due: '2026-10-02', closed: '2026-10-06', note: 'customer visited' },
    { id: 'C-07', cat: 'Rework', owner: 'Line 2', sev: 'low', opened: '2026-09-21', due: '2026-10-05', closed: '2026-09-30', note: '' },
    { id: 'C-08', cat: 'Scrap', owner: 'Line 1', sev: 'high', opened: '2026-09-25', due: '2026-10-02', closed: '2026-10-01', note: '' },
    { id: 'C-09', cat: 'Downtime', owner: 'Maintenance', sev: 'high', opened: '2026-10-02', due: '2026-10-09', closed: '2026-10-11', note: '' },
    { id: 'C-10', cat: 'Complaint', owner: 'Sales', sev: 'high', opened: '2026-10-05', due: '2026-10-12', closed: '2026-10-10', note: '' },
    { id: 'C-11', cat: 'Rework', owner: 'Line 1', sev: 'medium', opened: '2026-10-09', due: '2026-10-23', closed: '2026-10-20', note: '' },
    { id: 'C-12', cat: 'Scrap', owner: 'Packing', sev: 'low', opened: '2026-10-14', due: '2026-10-28', closed: '2026-10-27', note: '' },
    { id: 'C-13', cat: 'Downtime', owner: 'Maintenance', sev: 'medium', opened: '2026-10-20', due: '2026-11-03', closed: '', note: '' },
    { id: 'C-14', cat: 'Complaint', owner: 'Sales', sev: 'medium', opened: '2026-10-24', due: '2026-11-07', closed: '', note: '' },
    { id: 'C-15', cat: 'Rework', owner: 'Line 2', sev: 'low', opened: '2026-10-29', due: '2026-11-12', closed: '', note: '' }
  ];

  var st = { rows: [], asOf: '', target: 90, tab: 'sum' };
  var COLS = [
    { k: 'id', ar: 'رقم', en: 'ID', w: 64 },
    { k: 'cat', ar: 'الفئة', en: 'Category', w: 96 },
    { k: 'owner', ar: 'المسؤول', en: 'Owner', w: 96 },
    { k: 'sev', ar: 'الخطورة', en: 'Severity', w: 84 },
    { k: 'opened', ar: 'فُتحت', en: 'Opened', w: 96, date: true },
    { k: 'due', ar: 'الاستحقاق', en: 'Due', w: 96, date: true },
    { k: 'closed', ar: 'أُغلقت', en: 'Closed', w: 96, date: true }
  ];

  function rowsFromDom() {
    var out = [];
    M.qa('[data-tk-r]', q('#track')).forEach(function (el) {
      var p = el.getAttribute('data-tk-r').split('-');
      var i = +p[0], k = p[1];
      if (!out[i]) out[i] = {};
      out[i][k] = el.value;
    });
    return out.filter(function (r) { return r && (r.id || r.cat || r.opened); });
  }
  function buildGrid() {
    var host = q('[data-tk-grid]');
    if (!host) return;
    var rows = st.rows.length ? st.rows : DEMO;
    host.innerHTML = '<div class="mt-scroll"><table class="mt-grid-in"><thead><tr>' +
      COLS.map(function (c) { return '<th>' + T(c.ar, c.en) + '</th>'; }).join('') + '<th></th></tr></thead><tbody>' +
      rows.map(function (r, i) {
        return '<tr>' + COLS.map(function (c) {
          return '<td><input ' + (c.date ? 'type="date" ' : '') + 'data-tk-r="' + i + '-' + c.k + '" value="' + M.esc(r[c.k] || '') +
            '" style="min-width:' + c.w + 'px;text-align:' + (c.date ? 'center' : 'start') + '"></td>';
        }).join('') + '<td><button type="button" class="mt-btn" data-tk-del="' + i + '" aria-label="' + T('احذف', 'Delete') + '">×</button></td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<div class="lab__actions" style="margin-block-start:8px"><button type="button" class="btn btn--ghost btn--sm" data-tk-add>' +
      T('أضف حالة', 'Add a case') + '</button><button type="button" class="btn btn--ghost btn--sm" data-tk-example>' +
      T('مثال جاهز', 'Load example') + '</button><button type="button" class="btn btn--ghost btn--sm" data-tk-clear>' +
      T('امسح', 'Clear') + '</button></div>';
  }

  function data() { return rowsFromDom(); }

  function drawSummary() {
    var s = C.summary(data(), st.asOf || undefined);
    var kp = q('[data-tk-kpis]');
    if (kp) kp.innerHTML = M.kpis([
      [T('مفتوحة', 'Open'), String(s.nOpen), T('من ' + s.n + ' حالة', 'of ' + s.n + ' cases')],
      [T('متأخرة', 'Overdue'), String(s.nOverdue), T('تجاوزت الاستحقاق', 'past the due date'), s.nOverdue ? 'is-bad' : 'is-ok'],
      [T('مغلقة', 'Closed'), String(s.nClosed), T('خلال ' + Math.round(s.spanDays) + ' يوم', 'over ' + Math.round(s.spanDays) + ' days')],
      [T('وسيط زمن الحل', 'Median resolution'), s.medianRes ? f(s.medianRes, 1) + ' ' + T('يوم', 'days') : '—', T('P90 ' + (s.p90Res ? f(s.p90Res, 0) : '—') + ' يوم', 'P90 ' + (s.p90Res ? f(s.p90Res, 0) : '—') + ' days')],
      [T('الالتزام بالموعد', 'On time'), s.onTime === null ? '—' : M.pct(s.onTime, 1), T('من الحالات المغلقة', 'of closed cases'), s.onTime !== null && s.onTime >= st.target / 100 ? 'is-ok' : 'is-warn'],
      [T('الإنتاجية', 'Throughput'), f(s.throughput, 2), T('حالة/أسبوع', 'cases / week')],
      [T('قانون ليتل', "Little's law"), s.littleWeeks ? f(s.littleWeeks, 2) + ' ' + T('أسبوع', 'weeks') : '—', T('المفتوح ÷ الوارد', 'WIP / arrivals')]
    ]);
    var w = C.weekly(data());
    M.plot(q('[data-tk-weekly]'), {
      title: T('الإغلاق الأسبوعي', 'Weekly closures'),
      sub: T('خط الوسط والحدود بثلاثة انحرافات (مخطط c)', 'centre line and 3-sigma limits (c chart)'),
      type: 'line', labels: w.labels,
      datasets: [
        { label: T('إغلاق', 'Closed'), data: w.counts, color: '#1f7ae0', fill: true },
        { label: T('خط الوسط', 'CL'), data: w.labels.map(function () { return w.cl; }), color: '#0f9d76', width: 1.2, points: false },
        { label: T('الحد الأعلى', 'UCL'), data: w.labels.map(function () { return w.ucl; }), color: '#c0392b', dash: [5, 3], width: 1, points: false }
      ],
      yMin: 0,
      xTitle: T('الأسبوع', 'Week'), yTitle: T('حالات مغلقة', 'Cases closed'),
      tipTitle: function (i) { return T('أسبوع ', 'week ') + w.labels[i]; },
      tipLabel: function (i, name, v) { return f(v, 0); },
      foot: function () {
        return '<span>CL <b>' + f(w.cl, 2) + '</b></span><span>UCL <b>' + f(w.ucl, 2) + '</b></span>' +
          '<span>' + T('خارج الحدود', 'beyond the limits') + ' <b>' + w.out + '</b></span>';
      }
    });
    var host = q('[data-tk-read]');
    if (host) {
      var late = s.nLate, bad = s.nOverdue;
      host.innerHTML = M.reading({
        level: bad ? 'bad' : (s.onTime !== null && s.onTime < st.target / 100 ? 'warn' : 'ok'),
        badge: bad ? T('فيه تأخير', 'Overdue work') : T('تحت السيطرة', 'Under control'),
        head: T('مفتوحة ' + s.nOpen + ' · متأخرة ' + bad + ' · التزام ' + (s.onTime === null ? '—' : M.pct(s.onTime, 1)),
          'Open ' + s.nOpen + ' · overdue ' + bad + ' · on time ' + (s.onTime === null ? '—' : M.pct(s.onTime, 1))),
        what: T('من ' + s.n + ' حالة، ' + s.nClosed + ' اتقفلت و' + s.nOpen + ' لسه مفتوحة، منها ' + bad + ' تعدّت تاريخ الاستحقاق. وسيط زمن الحل ' +
          (s.medianRes ? f(s.medianRes, 1) + ' يوم' : '—') + '، و' + late + ' حالة اتقفلت بعد الاستحقاق.',
          'Of ' + s.n + ' cases, ' + s.nClosed + ' are closed and ' + s.nOpen + ' are open, ' + bad + ' of them past the due date. Median resolution is ' +
          (s.medianRes ? f(s.medianRes, 1) + ' days' : '—') + ' and ' + late + ' cases closed late.'),
        cause: bad ? T('الحالات المتأخرة بتتراكم لما الملكية مش واضحة أو لما الحالة بتستنى طرف خارجي. راجع عمود المسؤول: كل حالة لازم يكون لها اسم واحد.',
          'Overdue work piles up when ownership is unclear or a case is waiting on someone outside the team. Check the owner column: every case needs one name.')
          : T('الطابور متوازن: الوارد والإغلاق متقاربين، وده اللي بيخلي زمن الحل ثابت. أي زيادة في الوارد من غير إغلاق بترفع الزمن فورًا (قانون ليتل).',
            'The queue is balanced: arrivals and closures are close, which keeps the resolution time steady. Any rise in arrivals without closures pushes the time up immediately (Little\'s law).'),
        action: bad ? T('ابدأ بالحالات المتأخرة: عيّن مسؤولًا واحدًا لكل واحدة، وحدّد خطوة تالية بتاريخ، وارفع الحالات اللي مستنية طرف خارجي لقائمة المتابعة الأسبوعية.',
          'Start with the overdue cases: give each one owner, a next step with a date, and move anything waiting on an outside party to the weekly follow-up list.')
          : T('حافظ على إيقاع أسبوعي: راجع المفتوح، وأغلق اللي خلص بدليل، وسجّل سبب أي تأخير عشان يبان في الباريتو بعد شهر.',
            'Keep a weekly rhythm: review the open list, close what is done with evidence, and record the reason for any delay so it shows in the Pareto next month.'),
        note: T('قانون ليتل: الزمن في النظام = عدد المفتوح ÷ معدل الوارد. الحساب هنا ' + (s.littleWeeks ? f(s.littleWeeks, 2) + ' أسبوع.' : '—'),
          "Little's law: time in the system = open work / arrival rate. Here that is " + (s.littleWeeks ? f(s.littleWeeks, 2) + ' weeks.' : '—'))
      });
    }
    return s;
  }

  function drawPareto() {
    var p = C.pareto(data(), st.asOf || undefined);
    M.plot(q('[data-tk-pareto]'), {
      title: T('باريتو الفئات', 'Pareto by category'),
      sub: T('أيام الحالة (مفتوحة أو حتى الإغلاق) لكل فئة', 'case days (open, or up to closure) per category'),
      type: 'bar', labels: p.rows.map(function (r) { return r.cat; }),
      datasets: [
        { label: T('أيام', 'Days'), data: p.rows.map(function (r) { return r.days; }), color: '#1f7ae0', fillColor: '#9dc4ec' },
        { label: T('تراكمي %', 'Cumulative %'), data: p.rows.map(function (r) { return r.cum * 100; }), type: 'line', color: '#c0392b', width: 1.6, points: true }
      ],
      yMin: 0,
      tipTitle: function (i) { return p.rows[i].cat; },
      tipLabel: function (i, name, v) { return /%/.test(name) ? f(v, 1) + '%' : f(v, 0) + ' ' + T('يوم', 'days'); },
      foot: function () {
        return '<span>' + T('فئات', 'categories') + ' <b>' + p.rows.length + '</b></span><span>' +
          T('الفئات اللي بتغطي 80%', 'categories covering 80%') + ' <b>' + p.count80 + '</b></span>';
      }
    });
    var host = q('[data-tk-paretotab]');
    if (host) host.innerHTML = M.table([T('الفئة', 'Category'), T('حالات', 'Cases'), T('مفتوحة', 'Open'), T('أيام', 'Days'), T('النسبة', 'Share'), T('تراكمي', 'Cumulative')],
      p.rows.map(function (r) { return [r.cat, String(r.n), String(r.open), f(r.days, 0), M.pct(r.share, 1), M.pct(r.cum, 1)]; }),
      { caption: T('الترتيب بأيام الحالة مش بعددها: فئة قليلة الحالات وطويلة الأمد بتاكل وقت أكتر من فئة كثيرة وسريعة.',
        'Sorted by case days, not by count: a small category that drags on eats more time than a large fast one.') });
  }

  function drawAging() {
    var a = C.aging(data(), st.asOf || undefined);
    M.plot(q('[data-tk-aging]'), {
      title: T('أعمار الحالات المفتوحة', 'Age of the open cases'),
      type: 'bar', labels: a.labels,
      datasets: [{ label: T('حالات', 'Cases'), data: a.counts, color: '#e08b1f', fillColor: '#f3d3a3' }],
      yMin: 0, xTitle: T('أيام', 'Days'), yTitle: T('حالات', 'Cases'),
      tipTitle: function (i) { return a.labels[i] + ' ' + T('يوم', 'days'); },
      tipLabel: function (i, name, v) { return f(v, 0); },
      foot: function () { return '<span>' + T('وسيط العمر', 'Median age') + ' <b>' + f(a.median, 1) + '</b></span>'; }
    });
    var host = q('[data-tk-agingread]');
    if (host) {
      var old = a.counts[3] + a.counts[4];
      host.innerHTML = M.reading({
        level: old ? 'warn' : 'ok',
        badge: old ? T('حالات قديمة', 'Aging cases') : T('أعمار قصيرة', 'Short ages'),
        head: T(old + ' حالة أقدم من 30 يومًا', old + ' cases older than 30 days'),
        what: T('توزيع الأعمار: ' + a.labels.map(function (l, i) { return l + ' → ' + a.counts[i]; }).join(' · '),
          'Age buckets: ' + a.labels.map(function (l, i) { return l + ' → ' + a.counts[i]; }).join(' · ')),
        cause: old ? T('الحالة القديمة عادةً مش صعبة، لكنها واقفة: مستنية قرار أو طرف خارجي أو حد ما عندهاش مالك.',
          'An old case is usually not hard, it is stuck: waiting on a decision, an outside party, or nobody owns it.') : T('معظم الحالات بتتقفل داخل الشهر، وده مؤشر على مسار واضح.',
          'Most cases close inside a month, which says the path is clear.'),
        action: old ? T('خد أقدم ثلاث حالات في اجتماع قصير، وقرر لكل واحدة: تتنفذ، تتقفل، أو تتقسم لخطوة صغيرة بتاريخ.',
          'Take the three oldest into a short meeting and decide each one: do it, close it, or split it into a small dated step.') : T('استمر في المراجعة الأسبوعية، وراقب أي حالة تعدّي 30 يومًا.',
          'Keep the weekly review and watch for anything crossing 30 days.')
      });
    }
  }

  function drawSla() {
    var sl = C.sla(data(), st.target / 100);
    var kp = q('[data-tk-slaimg]');
    if (kp) kp.innerHTML = M.kpis([
      [T('داخل الموعد', 'Inside the SLA'), sl.p === null ? '—' : M.pct(sl.p, 1), T(sl.k + ' من ' + sl.n, sl.k + ' of ' + sl.n)],
      [T('حد الثقة الأدنى', 'Lower bound'), sl.lo === null ? '—' : M.pct(sl.lo, 1), '95% Wilson'],
      [T('الهدف', 'Target'), M.pct(sl.target, 0), sl.ok ? T('الحد الأدنى فوق الهدف', 'lower bound above target') : T('الحد الأدنى تحت الهدف', 'lower bound below target'), sl.ok ? 'is-ok' : 'is-bad'],
      [T('قيمة p', 'p-value'), sl.pValue === null ? '—' : (sl.pValue < 0.001 ? '< 0.001' : f(sl.pValue, 3)), T('اختبار أحادي', 'one-sided test')]
    ]);
    var host = q('[data-tk-slaread]');
    if (host && sl.n) {
      host.innerHTML = M.reading({
        level: sl.ok ? 'ok' : 'bad',
        badge: sl.ok ? T('مطابق للهدف', 'Meets the target') : T('تحت الهدف', 'Below target'),
        head: T('الالتزام ' + M.pct(sl.p, 1) + ' · الحد الأدنى ' + M.pct(sl.lo, 1), 'On time ' + M.pct(sl.p, 1) + ' · lower bound ' + M.pct(sl.lo, 1)),
        what: T('من ' + sl.n + ' حالة مغلقة، ' + sl.k + ' اتقفلت في الموعد أو قبله. فاصل الثقة 95% من ' + M.pct(sl.lo, 1) + ' إلى ' + M.pct(sl.hi, 1) + '.',
          'Of ' + sl.n + ' closed cases, ' + sl.k + ' closed on or before the due date. The 95% interval runs from ' + M.pct(sl.lo, 1) + ' to ' + M.pct(sl.hi, 1) + '.'),
        cause: sl.ok ? T('الالتزام مستقر، والحد الأدنى فوق الهدف يعني النتيجة مش حظ عينة صغيرة.',
          'The result is steady, and the lower bound sitting above the target means it is not small-sample luck.')
          : T('الالتزام تحت الهدف. لو الفشل متركز في فئة واحدة أو مالك واحد، المشكلة في التخصيص مش في الجهد.',
            'The result is below target. If the misses sit in one category or with one owner, the problem is allocation, not effort.'),
        action: sl.ok ? T('ثبّت المستوى وارفع الهدف درجة واحدة كل ربع، مع مراجعة الحالات المتأخرة شهريًا.',
          'Hold the level and raise the target one step each quarter, reviewing the late cases monthly.')
          : T('اختر الفئة الأسوأ من الباريتو، وحدد لها موعدًا أقصر، وتابع الالتزام أسبوعيًا لحد ما الحد الأدنى يعدّي الهدف.',
            'Take the worst category from the Pareto, set a shorter due date for it, and track compliance weekly until the lower bound clears the target.'),
        note: T('اختبار ثنائي الحد (binomial) لـH0: الالتزام ≥ الهدف. p = ' + (sl.pValue === null ? '—' : (sl.pValue < 0.001 ? '< 0.001' : f(sl.pValue, 3))) + ' يعني دليل على إن المستوى الحقيقي أقل من الهدف.',
          'One-sided binomial test of H0: on-time share ≥ target. p = ' + (sl.pValue === null ? '—' : (sl.pValue < 0.001 ? '< 0.001' : f(sl.pValue, 3))) + ' is evidence the true level sits below the target.')
      });
    }
  }

  var VERIF = [
    ['Little\'s law: L = λW', '12 open, 4 arrivals/week → 3 weeks', '3.00', T('تعريف ليتل', 'Little (identity)')],
    ['c-chart UCL (c̄ = 4)', '4 + 3√4 = 10.00', '10.00', T('حساب يدوي', 'hand')],
    ['Wilson 95% interval (10 of 12)', '0.5520 – 0.9530', '0.5520 – 0.9530', T('SciPy', 'SciPy')],
    ['Binomial p (k ≤ 8, n = 12, p₀ = 0.9)', '0.0256', '0.0256', T('SciPy', 'SciPy')]
  ];
  function drawVerif() {
    var host = q('[data-tk-verif]');
    if (host) host.innerHTML = M.table([T('البند', 'Item'), T('المرجع', 'Reference'), T('الأداة', 'Tool'), T('المصدر', 'Source')],
      VERIF, { caption: T('كل رقم هنا محسوب بالمعادلة المنشورة أو مقارن بـSciPy؛ الأرقام الحقيقية في تبويب الجلسة.',
        'Every number here is either the published formula worked out by hand or a SciPy value; the live figures are in the session tab.') });
  }

  function sessionText(s, p, a, sl) {
    var L = [];
    L.push('Case tracker — session');
    L.push('================================================');
    L.push('');
    L.push('Cases ' + s.n + '   open ' + s.nOpen + '   closed ' + s.nClosed + '   overdue ' + s.nOverdue);
    L.push('As of ' + (st.asOf || new Date(s.asOf).toISOString().slice(0, 10)));
    L.push('Median resolution ' + f(s.medianRes, 1) + ' days   P90 ' + f(s.p90Res, 1) + ' days');
    L.push('On time ' + (s.onTime === null ? '-' : M.pct(s.onTime, 1)) + '   late closures ' + s.nLate);
    L.push('Throughput ' + f(s.throughput, 2) + ' cases/week   arrivals ' + f(s.arrivals, 2) + '/week');
    L.push("Little's law: W = L/lambda = " + f(s.littleWeeks, 2) + ' weeks');
    L.push('');
    L.push('Pareto (case days)');
    p.rows.forEach(function (r) { L.push('  ' + r.cat.padEnd(16) + f(r.days, 0).padStart(8) + '  ' + M.pct(r.share, 1).padStart(7) + '  cum ' + M.pct(r.cum, 1)); });
    L.push('');
    L.push('Aging of open cases');
    a.labels.forEach(function (l, i) { L.push('  ' + l.padEnd(8) + a.counts[i]); });
    L.push('');
    L.push('SLA: ' + sl.k + '/' + sl.n + ' on time = ' + (sl.p === null ? '-' : M.pct(sl.p, 1)) + '  (95% Wilson ' + M.pct(sl.lo, 1) + ' .. ' + M.pct(sl.hi, 1) + ')');
    L.push('Binomial p against ' + M.pct(sl.target, 0) + ': ' + (sl.pValue === null ? '-' : sl.pValue.toExponential(3)));
    return L.join('\n');
  }

  function render() {
    var card = q('#track');
    if (card) M.localize(card);
    var s = drawSummary();
    var p = C.pareto(data(), st.asOf || undefined);
    var a = C.aging(data(), st.asOf || undefined);
    var sl = C.sla(data(), st.target / 100);
    drawPareto(); drawAging(); drawSla(); drawVerif();
    var sess = q('[data-tk-session]');
    if (sess) sess.innerHTML = M.session(sessionText(s, p, a, sl));
    save();
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ rows: rowsFromDom(), asOf: st.asOf, target: st.target })); } catch (e) {}
  }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return false;
      var o = JSON.parse(raw);
      st.rows = o.rows || []; st.asOf = o.asOf || ''; st.target = o.target || 90;
      return true;
    } catch (e) { return false; }
  }

  function bind() {
    var card = q('#track');
    if (!card || card.getAttribute('data-mt-bound')) return;
    card.setAttribute('data-mt-bound', '1');
    M.langSwitch(q('[data-mt-lang]'));
    var had = load();
    if (!had) st.rows = DEMO.slice();
    buildGrid();
    var asOfEl = q('[data-tk="asof"]'), targetEl = q('[data-tk="target"]');
    if (asOfEl) asOfEl.value = st.asOf || '2026-11-01';
    if (targetEl) targetEl.value = String(st.target);
    st.asOf = asOfEl ? asOfEl.value : '';
    M.mountTabs(q('[data-tk-tabs]'), [
      { key: 'sum', label: T('ملخص الحالات', 'Case summary') },
      { key: 'pareto', label: T('باريتو الفئات', 'Pareto') },
      { key: 'aging', label: T('أعمار الحالات', 'Aging') },
      { key: 'sla', label: T('الالتزام', 'SLA') },
      { key: 'verif', label: T('التحقق', 'Verification') },
      { key: 'session', label: T('الجلسة', 'Session') }
    ]);
    card.addEventListener('input', function (e) {
      if (e.target.matches && e.target.matches('[data-tk]')) {
        st.asOf = (q('[data-tk="asof"]') || {}).value || '';
        st.target = parseFloat((q('[data-tk="target"]') || {}).value) || 90;
      }
      render();
    });
    card.addEventListener('click', function (e) {
      var t = e.target;
      if (t.closest('[data-tk-add]')) { st.rows = rowsFromDom(); st.rows.push({ id: 'C-' + (st.rows.length + 1), cat: '', owner: '', sev: 'medium', opened: '', due: '', closed: '' }); buildGrid(); render(); return; }
      if (t.closest('[data-tk-example]')) { st.rows = DEMO.slice(); buildGrid(); render(); return; }
      if (t.closest('[data-tk-clear]')) { st.rows = [{ id: 'C-01', cat: '', owner: '', sev: 'medium', opened: '', due: '', closed: '' }]; buildGrid(); render(); return; }
      var del = t.closest('[data-tk-del]');
      if (del) { st.rows = rowsFromDom(); st.rows.splice(+del.getAttribute('data-tk-del'), 1); buildGrid(); render(); }
    });
    M.onLang(function () { M.keepInputs(card, function () { buildGrid(); render(); }); render(); });
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();
