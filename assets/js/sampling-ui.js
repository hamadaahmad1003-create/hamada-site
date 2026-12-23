/* ============================================================
   واجهة أداة اختيار العينات بالصفات — معمل الأدوات المتقدم
   كل الأرقام بتيجي من sampling-core.js (نسخة من ملف البايثون).
   ============================================================ */
(function () {
  'use strict';

  var S = window.HaSampling;
  var ISO = window.HaSamplingISO;
  var CLASSES = ['critical', 'major', 'minor'];
  var CLS_AR = { critical: 'حرجة', major: 'رئيسية', minor: 'ثانوية' };
  var CLS_COLOR = { critical: '#ff3333', major: '#ff9900', minor: '#ffdd00' };
  function clsDot(c) { return '<span class="dot" style="background:' + CLS_COLOR[c] + '"></span>'; }
  var INSP_AR = { normal: 'طبيعي', tightened: 'مشدد', reduced: 'مخفف' };
  var ST = {
    lot: 1000, level: 'II', insp: 'normal', samplingType: 'single',
    cls: {
      critical: { on: true, aql: '0.065' },
      major: { on: true, aql: '1.0' },
      minor: { on: true, aql: '4.0' }
    },
    ocClass: 'major',
    source: 'iso',
    sw: (window.HaSamplingISO ? window.HaSamplingISO.switchNew() : null),
    rows: [],
    lastPlan: {},
    batch: []
  };
  var ocChart = null, barChart = null;

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt !== undefined) e.textContent = txt;
    return e;
  }
  function toast(msg) {
    var t = $('toast'); if (!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }
  function num(v) { return (v === null || v === undefined || v === '') ? '—' : v; }
  function fmtPct(v) { return v === null || v === undefined ? '—' : (Math.round(v * 10) / 10).toFixed(1) + '%'; }

  /* ---------------- تهيئة القوائم ---------------- */
  function fillSelects() {
    var lv = $('levelSelect');
    lv.innerHTML = '';
    S.LEVELS.forEach(function (l) {
      var o = el('option', null, l); o.value = l; lv.appendChild(o);
    });
    lv.value = ST.level;
    CLASSES.forEach(function (c) {
      var sel = document.querySelector('select.cls-aql[data-cls="' + c + '"]');
      if (!sel) return;
      sel.innerHTML = '';
      S.AQL_LABELS.forEach(function (label, i) {
        var o = el('option', null, label);
        o.value = label;
        sel.appendChild(o);
      });
      sel.value = ST.cls[c].aql;
    });
  }

  function buildPlanRows() {
    var tb = $('planRows');
    tb.innerHTML = '';
    CLASSES.forEach(function (c) {
      var tr = document.createElement('tr');
      tr.dataset.cls = c;
      var td1 = el('td', 'font-extrabold');
      td1.innerHTML = clsDot(c) + CLS_AR[c];
      td1.style.color = c === 'critical' ? '#b91c1c' : (c === 'major' ? '#b45309' : '#a16207');
      var td2 = el('td');
      var chk = document.createElement('input');
      chk.type = 'checkbox'; chk.checked = ST.cls[c].on; chk.className = 'cls-on';
      chk.setAttribute('aria-label', 'تفعيل ' + CLS_AR[c]);
      td2.appendChild(chk);
      var td3 = el('td');
      var sel = document.createElement('select');
      sel.className = 'cell-input cls-aql py-1 text-xs'; sel.dataset.cls = c;
      td3.appendChild(sel);
      tr.appendChild(td1); tr.appendChild(td2); tr.appendChild(td3);
      ['c-code', 'c-n', 'c-ac', 'c-re', 'c-state'].forEach(function (k) {
        var td = el('td', 'font-mono-num ' + k, '—');
        tr.appendChild(td);
      });
      tb.appendChild(tr);
      chk.addEventListener('change', function () { ST.cls[c].on = chk.checked; computePlan(); });
      sel.addEventListener('change', function () { ST.cls[c].aql = sel.value; computePlan(); });
    });
  }

  /* ---------------- حساب الخطة ---------------- */
  function computePlan() {
    var lot = parseInt($('lotInput').value, 10);
    ST.lot = isFinite(lot) ? lot : null;
    ST.level = $('levelSelect').value;
    ST.insp = $('inspSelect').value;
    ST.samplingType = $('samplingType').value;

    var doubleBlocked = ST.samplingType !== 'single' && ST.source === 'python';

    var plans = {};
    CLASSES.forEach(function (c) {
      var tr = document.querySelector('#planRows tr[data-cls="' + c + '"]');
      var cell = { code: '—', n: '—', ac: '—', re: '—', state: '—', stateCls: 'badge-slate', p: null, stages: null };
      if (!ST.cls[c].on) {
        cell.state = 'غير مفعّل'; cell.stateCls = 'badge-slate';
      } else if (ST.source === 'python' && ST.samplingType !== 'single') {
        cell.state = 'ملف البايثون فيه العينة الواحدة بس'; cell.stateCls = 'badge-amber';
      } else {
        var code = S.codeLetter(ST.lot, ST.level);
        if (!code) {
          cell.state = 'لا يوجد كود لحجم الدفعة ده'; cell.stateCls = 'badge-red';
        } else if (ST.source === 'iso') {
          var ip = ISO.plan(ST.samplingType, code, ISO.nearestAql(ST.cls[c].aql), ST.insp);
          if (!ip.ok) {
            cell.code = code; cell.n = S.sampleSize(code) || '—';
            cell.state = ip.err || 'مفيش خطة'; cell.stateCls = 'badge-amber';
          } else {
            var st0 = ip.stages[0];
            cell.code = code; cell.n = st0.n;
            cell.stages = ip.stages;
            cell.ac = st0.ac === null ? '—' : st0.ac;
            cell.re = st0.re;
            cell.p = { code: code, n: st0.n, ac: st0.ac, re: st0.re, err: null, aqlUsed: ip.aql, pct: ST.lot ? (st0.n / ST.lot * 100) : null };
            cell.state = ST.samplingType === 'single'
              ? 'Ac=' + cell.ac + ' / Re=' + cell.re
              : (ip.stages.length + ' مراحل — العينة الأولى ' + cell.ac + '/' + cell.re);
            cell.stateCls = 'badge-green';
            if (ip.arrow) cell.state = 'سهم ↕ كود ' + ip.usedCode + ' · ' + cell.state;
            if (c === 'critical' && S.criticalFullInspect(ST.cls[c].aql)) {
              cell.ac = '—'; cell.re = '—';
              cell.state = 'فحص 100% — أي عيب حرج = رفض'; cell.stateCls = 'badge-red';
            }
          }
        } else {
          var p = S.planFor(ST.lot, ST.level, ST.cls[c].aql, ST.insp);
          cell.p = p; cell.code = num(p.code); cell.n = num(p.n);
          cell.stages = p.err ? null : [{ n: p.n, ac: p.ac, re: p.re, cumulative: p.n }];
          if (p.err) {
            cell.ac = '—'; cell.re = '—';
            cell.state = p.err; cell.stateCls = 'badge-amber';
          } else if (c === 'critical' && S.criticalFullInspect(ST.cls[c].aql)) {
            cell.ac = '—'; cell.re = '—';
            cell.state = 'فحص 100% — أي عيب حرج = رفض'; cell.stateCls = 'badge-red';
          } else {
            cell.ac = p.ac; cell.re = p.re;
            cell.state = 'Ac=' + p.ac + ' / Re=' + p.re; cell.stateCls = 'badge-green';
          }
        }
      }
      plans[c] = cell;
      tr.querySelector('.c-code').textContent = cell.code;
      tr.querySelector('.c-n').textContent = cell.n;
      tr.querySelector('.c-ac').textContent = cell.ac;
      tr.querySelector('.c-re').textContent = cell.re;
      var st = tr.querySelector('.c-state');
      st.innerHTML = '';
      st.appendChild(el('span', 'badge ' + cell.stateCls, cell.state));
      st.className = 'c-state';
    });
    ST.lastPlan = plans;

    var sel = ST.ocClass;
    var pc = plans[sel] || plans.major || plans.critical;
    $('sumCode').textContent = pc ? pc.code : '—';
    $('sumN').textContent = pc ? pc.n : '—';
    $('sumPct').textContent = (pc && pc.p && pc.p.pct !== null && pc.p.pct !== undefined) ? fmtPct(pc.p.pct) : '—';
    $('sumAql').textContent = (pc && pc.p && pc.p.aqlUsed !== null && pc.p.aqlUsed !== undefined) ? S.AQL_LABELS[S.AQL.indexOf(pc.p.aqlUsed)] : '—';
    var line = 'التصنيف المعروض: ' + CLS_AR[sel] +
      ' · حجم الدفعة ' + (ST.lot ? ST.lot.toLocaleString('en-US') : '—') +
      ' · مستوى ' + ST.level + ' · فحص ' + INSP_AR[ST.insp];
    if (pc && pc.p && pc.p.err) line += ' · ' + pc.p.err;
    if (ST.source === 'python' && ST.samplingType !== 'single') line = 'العينة المزدوجة/المتعددة مش في ملف البايثون — اختَر «ISO 2859-1:2026» من مصدر الأرقام.';
    $('sumLine').textContent = line;

    // ملاحظة نوع العينة
    var note = $('samplingTypeNote');
    if (ST.samplingType !== 'single') {
      note.hidden = false;
      note.className = 'note ' + (ST.source === 'python' ? 'note-bad' : 'note-info');
      note.innerHTML = ST.source === 'python'
        ? '<b>ملف البايثون فيه جداول العينة الواحدة بس.</b> للعينة المزدوجة أو المتعددة اختَر «ISO 2859-1:2026» من مصدر الأرقام.'
        : 'العينة المزدوجة من جدول 5/6/7 والعينة المتعددة من جدول 8/9/10 في المعيار. لو الخانة فيها «*» المعيار بيقول استخدم خطة العينة الواحدة، ولو فيها سهم بيتم اختيار أول خطة متاحة زي ما المعيار بيقول.';
    } else {
      note.hidden = true;
    }
    renderStages(plans);
    drawOC();
    return plans;
  }

  /* ---------------- مراحل الخطة ---------------- */
  function renderStages(plans) {
    var card = $('stagesCard'), body = $('stagesBody');
    if (!card || !body) return;
    var cell = plans && plans[ST.ocClass];
    var stages = cell && cell.stages;
    var multi = ST.samplingType !== 'single';
    if (!multi || !stages || !stages.length) { card.hidden = true; body.innerHTML = ''; return; }
    card.hidden = false;
    body.innerHTML = '';
    var prev = 0;
    stages.forEach(function (st, i) {
      var tr = document.createElement('tr');
      var nm = st.label || ('العينة ' + (i + 1));
      tr.appendChild(el('td', 'text-xs font-bold', nm));
      tr.appendChild(el('td', 'font-mono-num', st.cumulative !== undefined && st.cumulative !== null ? st.cumulative : st.n));
      tr.appendChild(el('td', 'font-mono-num', (st.n && st.cumulative) ? (st.cumulative - prev) : (st.add !== undefined && st.add !== null ? st.add : st.n)));
      tr.appendChild(el('td', 'font-mono-num', st.ac === null || st.ac === undefined ? 'لا قبول' : st.ac));
      tr.appendChild(el('td', 'font-mono-num', st.re));
      body.appendChild(tr);
      prev = st.cumulative || st.n;
    });
  }

  /* ---------------- منحنى OC ---------------- */
  function ocMaxP(n, ac) {
    var p = 0.002;
    for (var i = 0; i < 40; i++) {
      var pa = S.oc(n, ac, p);
      if (pa !== null && pa < 0.02) return Math.min(1, p * 1.12);
      p *= 1.6;
      if (p > 1) break;
    }
    return 0.5;
  }
  function drawOC() {
    var cv = $('ocChart');
    if (!cv || !window.Chart) return;
    var pc = ST.lastPlan[ST.ocClass];
    var n = pc && pc.p ? pc.p.n : null;
    var ac = pc && pc.p && pc.p.ac !== null && pc.p.ac !== undefined ? pc.p.ac : null;
    var facts = $('ocFacts');
    if (ocChart) { ocChart.destroy(); ocChart = null; }
    if (!n || ac === null) {
      facts.textContent = pc && pc.state ? 'مفيش منحنى: ' + pc.state : 'مفيش خطة صالحة للمنحنى.';
      return;
    }
    var aql = parseFloat(ST.cls[ST.ocClass].aql);
    var maxP = ocMaxP(n, ac);
    var pts = S.ocCurve(n, ac, maxP, 90);
    var data = pts.x.map(function (x, i) { return { x: x, y: pts.y[i] }; });
    var paAql = S.oc(n, ac, aql / 100);
    var d50 = S.pd50(n, ac);
    var series = [{
      label: 'احتمال القبول % — n=' + n + ' · Ac=' + ac,
      data: data, borderColor: '#0284c7', backgroundColor: 'rgba(2,132,199,.12)',
      fill: true, tension: 0.25, pointRadius: 0, borderWidth: 2.4
    }];
    series.push({
      label: 'AQL ' + S.AQL_LABELS[S.AQL.indexOf(aql)] + '%',
      data: [{ x: aql, y: 0 }, { x: aql, y: 100 }],
      borderColor: '#f59e0b', borderDash: [6, 5], borderWidth: 1.6, pointRadius: 0, fill: false
    });
    if (paAql !== null) {
      series.push({
        label: 'Pa عند AQL = ' + (paAql * 100).toFixed(1) + '%',
        data: [{ x: aql, y: +(paAql * 100).toFixed(2) }],
        borderColor: '#16a34a', backgroundColor: '#16a34a', pointRadius: 5, pointStyle: 'rectRot',
        showLine: false
      });
    }
    ocChart = new Chart(cv.getContext('2d'), {
      type: 'line',
      data: { datasets: series },
      options: {
        responsive: true, maintainAspectRatio: false, animation: false,
        interaction: { mode: 'nearest', intersect: false },
        plugins: {
          legend: { labels: { boxWidth: 10, font: { size: 10, family: "'Cairo', sans-serif" } } },
          tooltip: {
            callbacks: {
              label: function (ctx) {
                var v = ctx.parsed.y;
                return 'نسبة العيب ' + ctx.parsed.x.toFixed(2) + '% → قبول ' + (v === null ? '—' : v.toFixed(1) + '%');
              }
            }
          }
        },
        scales: {
          x: {
            type: 'linear', min: 0, max: +(maxP * 100).toFixed(2),
            title: { display: true, text: 'نسبة العيب في الدفعة %', font: { size: 10, family: "'Cairo', sans-serif" } },
            ticks: { font: { size: 9 }, callback: function (v) { return v + '%'; } }
          },
          y: {
            min: 0, max: 100,
            title: { display: true, text: 'احتمال القبول %', font: { size: 10, family: "'Cairo', sans-serif" } },
            ticks: { font: { size: 9 }, callback: function (v) { return v + '%'; } }
          }
        }
      }
    });
    facts.textContent = 'احتمال القبول عند AQL (' + S.AQL_LABELS[S.AQL.indexOf(aql)] + '%) = ' +
      (paAql === null ? '—' : (paAql * 100).toFixed(1) + '%') +
      ' · نسبة العيب اللي عندها احتمال القبول 50% = ' + d50.toFixed(2) + '%' +
      ' · حجم العينة n=' + n + ' و Ac=' + ac;
  }

  /* ---------------- تقييم الدفعة ---------------- */
  function doEval() {
    var n = parseInt($('evalN').value, 10) || 0;
    var ac = parseInt($('evalAc').value, 10);
    var re = parseInt($('evalRe').value, 10);
    if (!isFinite(ac)) ac = 0;
    if (!isFinite(re)) re = ac + 1;
    var dC = parseInt($('defCritical').value, 10) || 0;
    var dM = parseInt($('defMajor').value, 10) || 0;
    var dN = parseInt($('defMinor').value, 10) || 0;
    var overall = false;

    // حرجة: نفس منطق البايثون — أي عيب حرج = رفض فوري
    var cTxt, cDet;
    if (dC === 0) { cTxt = 'مقبول'; cDet = 'لا توجد عيوب حرجة'; }
    else { cTxt = 'مرفوض\n(' + dC + ' عيب حرج!)'; cDet = 'أي عيب حرج = رفض فوري'; overall = true; }
    setEvalCard('critical', cTxt, cDet, dC === 0 ? 'accept' : 'reject');

    [['major', dM], ['minor', dN]].forEach(function (pair) {
      var key = pair[0], d = pair[1];
      var r = S.evaluate(d, ac, re);
      if (r.state === 'reject') overall = true;
      setEvalCard(key, r.label, 'عيوب=' + d + '  |  Ac=' + ac + '  Re=' + re + '  n=' + n, r.state);
    });

    var v = $('verdict');
    if (overall) { v.className = 'verdict reject'; v.textContent = 'الحكم النهائي: الدفعة مرفوضة'; }
    else { v.className = 'verdict accept'; v.textContent = 'الحكم النهائي: الدفعة مقبولة'; }

    drawBar(dM, ac, re);
    ST.lastEval = { n: n, ac: ac, re: re, dC: dC, dM: dM, dN: dN, overall: overall };
  }
  function setEvalCard(key, text, detail, state) {
    var t = $('ev-' + key), d = $('evd-' + key);
    t.textContent = text;
    t.style.whiteSpace = 'pre-line';
    t.style.color = state === 'accept' ? '#15803d' : (state === 'reject' ? '#b91c1c' : (state === 'middle' ? '#b45309' : '#475569'));
    d.textContent = detail;
  }
  function drawBar(defects, ac, re) {
    var wrap = $('barWrap');
    if (!wrap) return;
    var mx = Math.max(re + 3, defects + 2, 1);
    var state = defects <= ac ? 'accept' : (defects >= re ? 'reject' : 'middle');
    var segs = [
      { n: ac, color: '#16a34a', label: 'قبول 0→' + ac },
      { n: Math.max(0, re - ac), color: '#f59e0b', label: ac + '→' + re },
      { n: Math.max(0, mx - re), color: '#dc2626', label: re + '→' + mx }
    ];
    var html = '<div class="bar-track">';
    segs.forEach(function (g) {
      if (g.n <= 0) return;
      var w = (g.n / mx) * 100;
      html += '<div class="bar-seg" style="width:' + w + '%;background:' + g.color + '">' + (w > 14 ? g.label : '') + '</div>';
    });
    html += '</div>';
    var leftPct = Math.min(100, Math.max(0, (defects / mx) * 100));
    var lblStyle = leftPct > 88 ? 'right:-2px;transform:none' : 'left:50%;transform:translateX(-50%)';
    html += '<div class="bar-mark" style="right:' + leftPct + '%"><span style="' + lblStyle + '">العيوب = ' + defects + '</span></div>';
    wrap.innerHTML = html;
    wrap.dataset.state = state;
  }

  /* ---------------- دفعات متعددة ---------------- */
  function blankRow(i) { return { name: 'L-' + String(i + 1).padStart(2, '0'), lot: '', dC: '', dM: '', dN: '' }; }
  function renderBatch() {
    var tb = $('batchBody');
    tb.innerHTML = '';
    if (!ST.rows.length) ST.rows = [blankRow(0), blankRow(1), blankRow(2)];
    ST.rows.forEach(function (r, i) {
      var tr = document.createElement('tr');
      tr.dataset.i = i;
      tr.appendChild(el('td', 'text-xs text-slate-400', String(i + 1)));
      [['name', 'text'], ['lot', 'number'], ['dC', 'number'], ['dM', 'number'], ['dN', 'number']].forEach(function (f) {
        var td = el('td');
        var inp = document.createElement('input');
        inp.className = 'grid-cell' + (f[1] === 'number' ? ' font-mono-num' : '');
        inp.type = 'text';
        inp.inputMode = f[1] === 'number' ? 'numeric' : 'text';
        inp.value = r[f[0]];
        inp.dataset.field = f[0];
        inp.dataset.row = i;
        inp.addEventListener('input', function () {
          ST.rows[i][f[0]] = inp.value;
        });
        inp.addEventListener('keydown', onGridKey);
        td.appendChild(inp);
        tr.appendChild(td);
      });
      var tdDel = el('td');
      var del = el('button', 'text-xs text-rose-600 font-bold', 'حذف');
      del.type = 'button';
      del.addEventListener('click', function () {
        ST.rows.splice(i, 1); renderBatch();
      });
      tdDel.appendChild(del);
      tr.appendChild(tdDel);
      tb.appendChild(tr);
    });
  }
  function onGridKey(e) {
    if (e.key !== 'Enter' && e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    var cells = Array.prototype.slice.call(document.querySelectorAll('#batchBody .grid-cell'));
    var idx = cells.indexOf(e.target);
    if (idx < 0) return;
    var step = e.key === 'ArrowUp' ? -5 : (e.key === 'ArrowDown' ? 5 : 1);
    var next = cells[idx + step];
    if (!next && e.key === 'Enter') {
      var last = cells[cells.length - 1];
      if (e.target === last || idx >= cells.length - 5) {
        ST.rows.push(blankRow(ST.rows.length)); renderBatch();
        var nc = document.querySelectorAll('#batchBody .grid-cell');
        var target = nc[idx + step];
        if (target) target.focus();
        return;
      }
    }
    if (next) next.focus();
  }

  function splitLines(text) {
    return String(text || '').replace(/\r/g, '').split('\n').filter(function (l) { return l.trim() !== ''; });
  }
  function splitRow(line) {
    if (line.indexOf('\t') >= 0) return line.split('\t').map(function (s) { return s.trim(); });
    if (line.indexOf(';') >= 0 && line.indexOf(',') < 0) return line.split(';').map(function (s) { return s.trim(); });
    // CSV بسيط مع دعم علامات التنصيص
    var out = [], cur = '', q = false;
    for (var i = 0; i < line.length; i++) {
      var ch = line[i];
      if (ch === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
      else if (ch === ',' && !q) { out.push(cur.trim()); cur = ''; }
      else cur += ch;
    }
    out.push(cur.trim());
    return out;
  }
  function rowsFromMatrix(matrix) {
    var rows = [];
    matrix.forEach(function (cells, idx) {
      if (!cells.length) return;
      var first = String(cells[0] || '').trim();
      if (idx === 0 && /^[^\d]/.test(first) && /دفع|lot|batch|name|اسم/i.test(first)) return; // سطر عناوين
      rows.push({
        name: first || 'L-' + String(rows.length + 1).padStart(2, '0'),
        lot: String(cells[1] || '').replace(/[^\d]/g, ''),
        dC: String(cells[2] || '').replace(/[^\d]/g, '') || '0',
        dM: String(cells[3] || '').replace(/[^\d]/g, '') || '0',
        dN: String(cells[4] || '').replace(/[^\d]/g, '') || '0'
      });
    });
    return rows;
  }

  /* ---- قراءة xlsx محليًا (zip + XML) من غير مكتبات ---- */
  function u16(b, o) { return b[o] | (b[o + 1] << 8); }
  function u32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }
  function inflateRaw(bytes) {
    if (typeof DecompressionStream === 'undefined') return Promise.reject(new Error('no-inflate'));
    var ds = new DecompressionStream('deflate-raw');
    var stream = new Blob([bytes]).stream().pipeThrough(ds);
    return new Response(stream).arrayBuffer().then(function (ab) { return new Uint8Array(ab); });
  }
  function unzip(buf) {
    var b = new Uint8Array(buf), eocd = -1;
    for (var i = b.length - 22; i >= 0 && i > b.length - 66000; i--) {
      if (b[i] === 0x50 && b[i + 1] === 0x4b && b[i + 2] === 0x05 && b[i + 3] === 0x06) { eocd = i; break; }
    }
    if (eocd < 0) return Promise.reject(new Error('bad-zip'));
    var count = u16(b, eocd + 10), off = u32(b, eocd + 16);
    var jobs = [];
    for (var k = 0; k < count; k++) {
      if (b[off] !== 0x50 || b[off + 1] !== 0x4b || b[off + 2] !== 0x01 || b[off + 3] !== 0x02) break;
      var method = u16(b, off + 10);
      var csize = u32(b, off + 20);
      var nameLen = u16(b, off + 28), extraLen = u16(b, off + 30), cmtLen = u16(b, off + 32);
      var localOff = u32(b, off + 42);
      var name = '';
      for (var j = 0; j < nameLen; j++) name += String.fromCharCode(b[off + 46 + j]);
      (function (name, method, csize, localOff) {
        var lNameLen = u16(b, localOff + 26), lExtra = u16(b, localOff + 28);
        var start = localOff + 30 + lNameLen + lExtra;
        var data = b.subarray(start, start + csize);
        if (method === 0) { jobs.push(Promise.resolve([name, data])); }
        else { jobs.push(inflateRaw(data).then(function (out) { return [name, out]; })); }
      })(name, method, csize, localOff);
      off += 46 + nameLen + extraLen + cmtLen;
    }
    return Promise.all(jobs).then(function (list) {
      var files = {};
      list.forEach(function (p) {
        var txt = '';
        try { txt = new TextDecoder('utf-8').decode(p[1]); } catch (e) { txt = ''; }
        files[p[0]] = txt;
      });
      return files;
    });
  }
  function colIndex(ref) {
    var letters = String(ref).replace(/[^A-Z]/g, '');
    var n = 0;
    for (var i = 0; i < letters.length; i++) n = n * 26 + (letters.charCodeAt(i) - 64);
    return n - 1;
  }
  function parseSheetXml(xml, shared) {
    var rows = [];
    var rowRe = /<row[^>]*>([\s\S]*?)<\/row>/g, m;
    while ((m = rowRe.exec(xml))) {
      var inner = m[1], cells = [], cellRe = /<c([^>]*)>([\s\S]*?)<\/c>/g, cm;
      while ((cm = cellRe.exec(inner))) {
        var attrs = cm[1], body = cm[2];
        var refM = /r="([A-Z]+\d+)"/.exec(attrs);
        var idx = refM ? colIndex(refM[1]) : cells.length;
        var isShared = /t="s"/.test(attrs);
        var vM = /<v>([\s\S]*?)<\/v>/.exec(body);
        var tM = /<t[^>]*>([\s\S]*?)<\/t>/.exec(body);
        var val = '';
        if (isShared && vM) val = shared[parseInt(vM[1], 10)] || '';
        else if (tM) val = tM[1];
        else if (vM) val = vM[1];
        val = String(val).replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
        cells[idx] = val;
      }
      var clean = [];
      for (var i = 0; i < cells.length; i++) clean.push(cells[i] === undefined ? '' : cells[i]);
      if (clean.join('').trim() !== '') rows.push(clean);
    }
    return rows;
  }
  function parseXlsx(buf) {
    return unzip(buf).then(function (files) {
      var shared = [];
      var ss = files['xl/sharedStrings.xml'];
      if (ss) {
        var re = /<si>([\s\S]*?)<\/si>/g, m;
        while ((m = re.exec(ss))) {
          var t = /<t[^>]*>([\s\S]*?)<\/t>/.exec(m[1]);
          shared.push(t ? t[1] : '');
        }
      }
      var sheetKey = Object.keys(files).filter(function (k) { return /^xl\/worksheets\/sheet\d+\.xml$/.test(k); }).sort()[0];
      if (!sheetKey) throw new Error('no-sheet');
      return parseSheetXml(files[sheetKey], shared);
    });
  }

  function loadFile(file) {
    if (!file) return;
    var DI = window.DataInput;
    if (DI && DI.readFile) {
      DI.readFile(file).then(function (sheets) {
        var rows = (sheets && sheets[0] && sheets[0].rows) || [];
        applyMatrix(rows, (file.name.split('.').pop() || 'file').toLowerCase());
      }).catch(function (err) {
        toast('مقدرتش أقرأ الملف (' + (err && err.message ? err.message : 'خطأ') + '). جرّب CSV.');
      });
      return;
    }
    var name = (file.name || '').toLowerCase();
    if (/\.xlsx$/.test(name)) {
      var fr = new FileReader();
      fr.onload = function () {
        parseXlsx(fr.result).then(function (matrix) {
          applyMatrix(matrix, 'xlsx');
        }).catch(function (err) {
          toast('مقدرتش أقرأ الـxlsx (' + err.message + '). حوّل الملف CSV وجرب.');
        });
      };
      fr.readAsArrayBuffer(file);
      return;
    }
    var fr2 = new FileReader();
    fr2.onload = function () {
      var matrix = splitLines(fr2.result).map(splitRow);
      applyMatrix(matrix, 'csv');
    };
    fr2.readAsText(file, 'utf-8');
  }
  function applyMatrix(matrix, kind) {
    var rows = rowsFromMatrix(matrix);
    if (!rows.length) { toast('الملف مفيهوش صفوف بيانات.'); return; }
    ST.rows = rows;
    renderBatch();
    toast('اتقرأ ' + rows.length + ' صف من ' + kind.toUpperCase() + '.');
  }

  /* ---------------- حساب الدفعات ---------------- */
  function computeBatch() {
    var out = [];
    ST.rows.forEach(function (r) {
      var lot = parseInt(String(r.lot).replace(/[^\d]/g, ''), 10);
      if (!isFinite(lot)) return;
      var dC = parseInt(String(r.dC).replace(/[^\d]/g, ''), 10) || 0;
      var dM = parseInt(String(r.dM).replace(/[^\d]/g, ''), 10) || 0;
      var dN = parseInt(String(r.dN).replace(/[^\d]/g, ''), 10) || 0;
      var per = {}, overall = 'accept', note = '';
      CLASSES.forEach(function (c) {
        if (!ST.cls[c].on) { per[c] = { on: false }; return; }
        var p = S.planFor(lot, ST.level, ST.cls[c].aql, ST.insp);
        var row = { on: true, p: p };
        if (p.err) { row.state = 'noplan'; row.text = p.err; note = p.err; }
        else if (c === 'critical' && S.criticalFullInspect(ST.cls[c].aql)) {
          row.state = dC > 0 ? 'reject' : 'accept';
          row.text = dC > 0 ? 'فحص 100% — عيب حرج' : 'فحص 100% — سليم';
        } else if (c === 'critical') {
          row.state = dC > 0 ? 'reject' : 'accept';
          row.text = dC > 0 ? 'عيب حرج' : 'سليم';
        } else {
          var d = c === 'major' ? dM : dN;
          var e = S.evaluate(d, p.ac, p.re);
          row.state = e.state; row.text = e.label; row.d = d;
        }
        per[c] = row;
        if (row.state === 'reject') overall = 'reject';
        else if (row.state === 'middle' && overall !== 'reject') overall = 'middle';
        else if (row.state === 'noplan' && overall === 'accept') overall = 'noplan';
      });
      // العيوب الحرجة بتغلّب أي حاجة
      if (ST.cls.critical.on && dC > 0) overall = 'reject';
      out.push({ name: r.name, lot: lot, per: per, overall: overall, dC: dC, dM: dM, dN: dN, note: note });
    });
    ST.batch = out;
    renderBatchResults();
    return out;
  }
  function verdictBadge(state) {
    if (state === 'accept') return { cls: 'badge-green', txt: 'مقبول' };
    if (state === 'reject') return { cls: 'badge-red', txt: 'مرفوض' };
    if (state === 'middle') return { cls: 'badge-amber', txt: 'منطقة وسطى' };
    return { cls: 'badge-slate', txt: 'لا خطة (سهم ↕)' };
  }
  function renderBatchResults() {
    var tb = $('batchResultBody');
    tb.innerHTML = '';
    if (!ST.batch.length) {
      var tr0 = document.createElement('tr');
      var td0 = el('td', 'text-center text-slate-400 text-xs py-4', 'لسه ما اتحسبتش — اضغط «احسب كل الدفعات».');
      td0.colSpan = 9; tr0.appendChild(td0); tb.appendChild(tr0);
      return;
    }
    ST.batch.forEach(function (b) {
      var tr = document.createElement('tr');
      tr.appendChild(el('td', 'text-xs font-bold', b.name));
      tr.appendChild(el('td', 'font-mono-num', b.lot.toLocaleString('en-US')));
      var code = b.per.major && b.per.major.p ? b.per.major.p.code : (b.per.critical && b.per.critical.p ? b.per.critical.p.code : null);
      var n = b.per.major && b.per.major.p ? b.per.major.p.n : (b.per.critical && b.per.critical.p ? b.per.critical.p.n : null);
      var pct = b.per.major && b.per.major.p ? b.per.major.p.pct : null;
      tr.appendChild(el('td', 'font-mono-num font-bold', code || '—'));
      tr.appendChild(el('td', 'font-mono-num', n === null ? '—' : n));
      tr.appendChild(el('td', 'font-mono-num', pct === null ? '—' : fmtPct(pct)));
      ['critical', 'major', 'minor'].forEach(function (c) {
        var row = b.per[c];
        var txt = '—';
        if (row && row.on && row.p) {
          if (row.p.err) txt = 'سهم';
          else if (c === 'critical') txt = row.p.n ? '100%' : '—';
          else txt = row.p.ac + ' / ' + row.p.re;
        } else if (row && row.on === false) txt = 'مقفول';
        tr.appendChild(el('td', 'font-mono-num text-xs', txt));
      });
      var vb = verdictBadge(b.overall);
      var td = el('td');
      td.appendChild(el('span', 'badge ' + vb.cls, vb.txt));
      tr.appendChild(td);
      tb.appendChild(tr);
    });
  }

  function batchCsv() {
    if (!ST.batch.length) computeBatch();
    var lines = [];
    lines.push(['الدفعة', 'حجم الدفعة', 'حرف الكود', 'حجم العينة', 'نسبة الفحص %',
      'عيوب حرجة', 'عيوب رئيسية', 'عيوب ثانوية',
      'Ac حرجة', 'Ac رئيسية', 'Ac ثانوية', 'حالة حرجة', 'حالة رئيسية', 'حالة ثانوية', 'الحكم',
      'مستوى الفحص', 'نوع الفحص', 'AQL حرجة', 'AQL رئيسية', 'AQL ثانوية'].join(','));
    ST.batch.forEach(function (b) {
      function cell(c, f) { var r = b.per[c]; if (!r || !r.on) return ''; if (r.p && r.p.err) return 'arrow'; if (f === 'ac') return (c === 'critical' ? '' : r.p.ac); return r.state; }
      var code = b.per.major && b.per.major.p ? b.per.major.p.code : '';
      var n = b.per.major && b.per.major.p ? b.per.major.p.n : '';
      var pct = b.per.major && b.per.major.p && b.per.major.p.pct !== null ? (Math.round(b.per.major.p.pct * 10) / 10) : '';
      lines.push([b.name, b.lot, code || '', n || '', pct,
        b.dC, b.dM, b.dN,
        cell('critical', 'ac'), cell('major', 'ac'), cell('minor', 'ac'),
        cell('critical', 'st'), cell('major', 'st'), cell('minor', 'st'),
        b.overall, ST.level, INSP_AR[ST.insp], ST.cls.critical.aql, ST.cls.major.aql, ST.cls.minor.aql].join(','));
    });
    var blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'sampling-batch-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }

  /* ---------------- تصدير PDF ---------------- */
  function reportHtml() {
    var plans = ST.lastPlan;
    var rows = CLASSES.map(function (c) {
      var r = plans[c] || {};
      return '<tr><td><span style="display:inline-block;width:8px;height:8px;border-radius:9px;background:' + CLS_COLOR[c] + ';margin-inline-end:5px"></span>' + CLS_AR[c] + '</td><td>' + (ST.cls[c].on ? 'مفعّل' : 'غير مفعّل') +
        '</td><td>' + ST.cls[c].aql + '</td><td>' + r.code + '</td><td>' + r.n + '</td><td>' + r.ac +
        '</td><td>' + r.re + '</td><td>' + (r.state || '—') + '</td></tr>';
    }).join('');
    var html = '<h2>خطة العينة</h2>' +
      '<p>حجم الدفعة: ' + (ST.lot ? ST.lot.toLocaleString('en-US') : '—') + ' · مستوى الفحص: ' + ST.level +
      ' · نوع الفحص: ' + INSP_AR[ST.insp] + ' · نوع العينة: ' + (ST.samplingType === 'single' ? 'عينة واحدة' : 'غير متاح (فجوة في الملف)') + '</p>' +
      '<table><thead><tr><th>التصنيف</th><th>مفعّل</th><th>AQL</th><th>الكود</th><th>n</th><th>Ac</th><th>Re</th><th>الحالة</th></tr></thead><tbody>' + rows + '</tbody></table>';
    if (ST.lastEval) {
      var e = ST.lastEval;
      html += '<h2>تقييم الدفعة</h2><table><tbody>' +
        '<tr><th>حجم العينة n</th><td>' + e.n + '</td><th>Ac</th><td>' + e.ac + '</td><th>Re</th><td>' + e.re + '</td></tr>' +
        '<tr><th>عيوب حرجة</th><td>' + e.dC + '</td><th>رئيسية</th><td>' + e.dM + '</td><th>ثانوية</th><td>' + e.dN + '</td></tr>' +
        '<tr><th>الحكم</th><td colspan="5">' + (e.overall ? 'الدفعة مرفوضة' : 'الدفعة مقبولة') + '</td></tr></tbody></table>';
    }
    if (ST.batch && ST.batch.length) {
      html += '<h2>الدفعات</h2><table><thead><tr><th>الدفعة</th><th>N</th><th>الكود</th><th>n</th><th>حرجة</th><th>رئيسية</th><th>ثانوية</th><th>الحكم</th></tr></thead><tbody>';
      ST.batch.forEach(function (b) {
        var vb = verdictBadge(b.overall);
        var code = b.per.major && b.per.major.p ? b.per.major.p.code : '—';
        var n = b.per.major && b.per.major.p ? b.per.major.p.n : '—';
        html += '<tr><td>' + b.name + '</td><td>' + b.lot + '</td><td>' + (code || '—') + '</td><td>' + n +
          '</td><td>' + b.dC + '</td><td>' + b.dM + '</td><td>' + b.dN + '</td><td>' + vb.txt + '</td></tr>';
      });
      html += '</tbody></table>';
    }
    var cv = $('ocChart');
    if (cv) {
      try {
        var url = cv.toDataURL('image/png', 1.0);
        html += '<h2>منحنى OC</h2><img src="' + url + '" style="width:100%;max-width:720px;border:1px solid #c9d6e2;border-radius:8px" />' +
          '<p style="font-size:11px;color:#5a7288">' + ($('ocFacts').textContent || '') + '</p>';
      } catch (err) { /* تجاهل */ }
    }
    return html;
  }
  function exportPdf() {
    var body = reportHtml();
    var w = window.open('', '_blank');
    if (!w) { toast('المتصفح منع النافذة. اسمح بالنوافذ المنبثقة وجرب تاني.'); return; }
    var today = new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
    w.document.open();
    w.document.write('<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>خطة العينة — MIL-STD-105E</title>' +
      '<style>body{font-family:"Cairo","Segoe UI",Tahoma,sans-serif;color:#0b1c30;padding:26px;line-height:1.7;font-size:13px}' +
      'h1{font-size:20px;margin:0 0 2px}h2{font-size:14px;margin:18px 0 6px;color:#06111f;page-break-after:avoid}' +
      'p{margin:4px 0}table{width:100%;border-collapse:collapse;margin:8px 0;font-size:12px}' +
      'th,td{border:1px solid #c9d6e2;padding:6px 8px;text-align:start}th{background:#eef4f9}' +
      '@page{size:A4;margin:14mm}@media print{body{padding:0}}</style></head><body>' +
      '<h1>خطة أخذ العينات بالصفات — MIL-STD-105E / ISO 2859-1</h1>' +
      '<p style="color:#5a7288;font-size:12px">معمل الأدوات المتقدم — حمادة أحمد · ' + today + '</p>' +
      body + '</body></html>');
    w.document.close();
    w.focus();
    setTimeout(function () { try { w.print(); } catch (e) {} }, 700);
  }
  function mailBody() {
    var plans = ST.lastPlan;
    var parts = [];
    parts.push('خطة أخذ العينات بالصفات — MIL-STD-105E / ISO 2859-1');
    parts.push('حجم الدفعة: ' + (ST.lot || '—') + ' | مستوى الفحص: ' + ST.level + ' | نوع الفحص: ' + INSP_AR[ST.insp]);
    CLASSES.forEach(function (c) {
      var r = plans[c] || {};
      parts.push(CLS_AR[c] + ' — AQL ' + ST.cls[c].aql + ' — كود ' + r.code + ' — n=' + r.n + ' — Ac=' + r.ac + ' — Re=' + r.re);
    });
    if (ST.lastEval) {
      parts.push('تقييم الدفعة: n=' + ST.lastEval.n + ' Ac=' + ST.lastEval.ac + ' Re=' + ST.lastEval.re +
        ' | عيوب ' + ST.lastEval.dC + '/' + ST.lastEval.dM + '/' + ST.lastEval.dN +
        ' | ' + (ST.lastEval.overall ? 'مرفوضة' : 'مقبولة'));
    }
    if (ST.batch && ST.batch.length) {
      parts.push('عدد الدفعات المحسوبة: ' + ST.batch.length + ' — المرفوض: ' + ST.batch.filter(function (b) { return b.overall === 'reject'; }).length);
    }
    parts.push('');
    parts.push('التفاصيل الكاملة في ملف الـPDF المرفق.');
    parts.push('الصفحة: ' + location.href);
    return parts.join('\n');
  }
  function mailtoUrl(to) {
    var q = 'subject=' + encodeURIComponent('خطة عينة — MIL-STD-105E — ' + new Date().toISOString().slice(0, 10)) +
      '&body=' + encodeURIComponent(mailBody()) + '&cc=' + encodeURIComponent('hamada.wta@gmail.com');
    return 'mailto:' + encodeURIComponent(to) + '?' + q;
  }
  function exportMail() {
    var to = window.prompt('إيميل المستقبِل؟ (هيتفتح برنامج البريد بملخص، وتنزّل الـPDF وترفقه)', '');
    if (!to || to.indexOf('@') < 1) { toast('إيميل غير صحيح.'); return; }
    location.href = mailtoUrl(to);
  }

  /* ---------------- المرجع ---------------- */
  function buildRefTable() {
    var tb = document.querySelector('#refTable tbody');
    if (!tb) return;
    tb.innerHTML = '';
    S.CODE_ROWS.forEach(function (row) {
      var tr = document.createElement('tr');
      var lo = row[0], hi = row[1], lv = row[2];
      var label = hi === null ? lo.toLocaleString('en-US') + '+' : lo.toLocaleString('en-US') + '-' + hi.toLocaleString('en-US');
      var tdLbl = el('td', 'font-mono-num font-bold');
      tdLbl.setAttribute('dir', 'ltr');
      tdLbl.textContent = label;
      tr.appendChild(tdLbl);
      S.LEVELS.forEach(function (l) {
        tr.appendChild(el('td', 'font-mono-num text-center', lv[l] || '—'));
      });
      var c2 = lv['II'];
      tr.appendChild(el('td', 'font-mono-num text-center', c2 + ' → n = ' + (S.SIZES[c2] || '—')));
      tb.appendChild(tr);
    });
  }

  /* ---------------- التبويبات والوضع ---------------- */
  function activateTab(name) {
    var btn = document.querySelector('#tabBar .tab-btn[data-tab="' + name + '"]');
    if (!btn) return;
    document.querySelectorAll('#tabBar .tab-btn').forEach(function (x) { x.classList.remove('active'); });
    btn.classList.add('active');
    document.querySelectorAll('[data-panel]').forEach(function (p) {
      p.hidden = p.getAttribute('data-panel') !== name;
    });
    if (name === 'plan') setTimeout(drawOC, 30);
    if (name === 'eval') setTimeout(function () { if (ST.lastEval) drawBar(ST.lastEval.dM, ST.lastEval.ac, ST.lastEval.re); }, 30);
    if (window.lucide) lucide.createIcons();
  }
  function initTabs() {
    var btns = Array.prototype.slice.call(document.querySelectorAll('#tabBar .tab-btn'));
    btns.forEach(function (b) {
      b.addEventListener('click', function () { activateTab(b.dataset.tab); });
    });
    var h = (location.hash || '').replace('#', '');
    if (h) activateTab(h);
  }
  function initDark() {
    var btn = $('btnDark');
    var saved = null;
    try { saved = localStorage.getItem('ha_dark'); } catch (e) {}
    if (saved === '1') document.body.classList.add('dark');
    btn.addEventListener('click', function () {
      document.body.classList.toggle('dark');
      try { localStorage.setItem('ha_dark', document.body.classList.contains('dark') ? '1' : '0'); } catch (e) {}
    });
  }
  function swRender(extra) {
    if (!ISO || !ST.sw) return;
    var st = ST.sw;
    var names = { normal: 'طبيعي (Normal)', tightened: 'مشدد (Tightened)', reduced: 'مخفف (Reduced)', stopped: 'موقوف (بند 9.4)' };
    $('switchState').textContent = 'الفحص الحالي: ' + names[st.mode];
    $('swScore').textContent = st.score;
    $('swMode').textContent = names[st.mode].split(' ')[0];
    $('swRun').textContent = st.mode === 'tightened' ? (st.tightAcc + '✓ / ' + st.tightRej + '✗')
      : (st.hist.filter(function (x) { return !x; }).length + '✗ من ' + st.hist.length);
    if (extra && extra.text) {
      var box = $('swExplain');
      box.className = 'note ' + (extra.changed ? 'note-info' : 'note');
      box.textContent = extra.rule ? ('[' + extra.rule + '] ' + extra.text) : extra.text;
    }
    var ready = st.mode === 'normal' && st.score >= 30 && $('swSteady').checked && $('swAuth').checked;
    $('swReduced').disabled = !ready;
    var log = $('swLog');
    log.innerHTML = '';
    st.log.slice(-6).reverse().forEach(function (r) {
      log.appendChild(el('div', 'text-[11px]', '• ' + (r.rule ? '[' + r.rule + '] ' : '') + r.text));
    });
  }
  function initSwitchEngine() {
    if (!ISO || !ST.sw) return;
    $('swAccept').addEventListener('click', function () { swRecord(true); });
    $('swReject').addEventListener('click', function () { swRecord(false); });
    $('swReset').addEventListener('click', function () {
      ST.sw = ISO.switchNew(); $('inspSelect').value = 'normal'; computePlan();
      swRender({ text: 'ابتديت من جديد على الفحص الطبيعي (بند 9.1).' });
    });
    ['swSteady', 'swAuth'].forEach(function (id) { $(id).addEventListener('change', function () { swRender(null); }); });
    $('swReduced').addEventListener('click', function () {
      ISO.switchSetMode(ST.sw, 'reduced', 'الفحص المخفف اتفعّل بعد نقاط ≥ 30 + إنتاج مستقر + موافقة الجهة (بند 9.3.3)');
      $('inspSelect').value = 'reduced'; computePlan();
      swRender({ changed: true, rule: '9.3.3', text: 'الفحص المخفف اتفعّل: النقاط ' + ST.sw.score + ' ≥ 30 والإنتاج مستقر والجهة موافقة.' });
    });
    swRender(null);
  }
  function swRecord(accepted) {
    var defects = parseInt($('swDefects').value, 10) || 0;
    var cell = ST.lastPlan[ST.ocClass] || {};
    var acNum = (cell.p && cell.p.ac !== null && cell.p.ac !== undefined) ? cell.p.ac : null;
    var passTighter = false;
    if (ST.samplingType === 'single' && ST.source === 'iso') {
      var code = S.codeLetter(ST.lot, ST.level);
      var a = ISO.nearestAql(ST.cls[ST.ocClass].aql);
      var idx = ISO.AQLS.indexOf(a);
      var tighter = idx > 0 ? ISO.AQLS[idx - 1] : a;
      var tp = ISO.single(code, tighter, ST.insp);
      if (tp.ok) passTighter = defects <= tp.ac;
    }
    var r = ISO.switchRecord(ST.sw, {
      accepted: accepted, acNum: acNum, passTighter: passTighter,
      samplingType: ST.samplingType, stage: 1
    });
    if (r.changed && (ST.sw.mode === 'normal' || ST.sw.mode === 'tightened' || ST.sw.mode === 'reduced')) {
      $('inspSelect').value = ST.sw.mode; computePlan();
    }
    swRender(r);
  }

  function initSwitch() {
    var names = { normal: 'طبيعي (Normal)', tightened: 'مشدد (Tightened)', reduced: 'مخفف (Reduced)' };
    document.querySelectorAll('[data-switch]').forEach(function (b) {
      b.addEventListener('click', function () {
        var m = b.dataset.switch;
        ST.insp = m;
        $('inspSelect').value = m;
        $('switchState').textContent = 'الفحص الحالي: ' + names[m];
        computePlan();
        toast('نوع الفحص اتغيّر إلى: ' + names[m]);
      });
    });
  }

  function initGridNav() {
    var DI = window.DataInput;
    if (!DI || !DI.cellsTool) return false;
    try {
      DI.cellsTool({
        root: '#batchTable', selector: '.grid-cell', perRow: 5,
        addRow: function () { ST.rows.push(blankRow(ST.rows.length)); renderBatch(); }
      });
      return true;
    } catch (e) { return false; }
  }

  function init() {
    fillSelects();
    buildPlanRows();
    fillSelects();
    renderBatch();
    initGridNav();
    buildRefTable();
    initTabs();
    initDark();
    initSwitch();

    ['lotInput', 'levelSelect', 'inspSelect', 'samplingType', 'sourceSelect'].forEach(function (id) {
      $(id).addEventListener('change', function () { if (id === 'sourceSelect') ST.source = $('sourceSelect').value; computePlan(); });
      $(id).addEventListener('input', computePlan);
    });
    if ($('sourceSelect')) ST.source = $('sourceSelect').value;
    initSwitchEngine();
    $('ocClass').addEventListener('change', function () { ST.ocClass = this.value; computePlan(); });
    $('btnCalcPlan').addEventListener('click', function () { computePlan(); toast('اتحسبت الخطة.'); });
    $('btnEval').addEventListener('click', doEval);
    $('btnEvalFromPlan').addEventListener('click', function () {
      var p = ST.lastPlan.major && ST.lastPlan.major.p ? ST.lastPlan.major.p : null;
      if (!p || p.err || p.ac === null) { toast('مفيش خطة رئيسية صالحة. راجع AQL أو الكود.'); return; }
      $('evalN').value = p.n; $('evalAc').value = p.ac; $('evalRe').value = p.re;
      toast('اتسحبت قيم التصنيف الرئيسي.');
    });
    ['evalN', 'evalAc', 'evalRe', 'defCritical', 'defMajor', 'defMinor'].forEach(function (id) {
      $(id).addEventListener('change', doEval);
    });

    $('btnAddRow').addEventListener('click', function () { ST.rows.push(blankRow(ST.rows.length)); renderBatch(); });
    $('btnClearRows').addEventListener('click', function () { ST.rows = [blankRow(0), blankRow(1), blankRow(2)]; ST.batch = []; renderBatch(); renderBatchResults(); });
    $('btnParseText').addEventListener('click', function () {
      var txt = $('pasteArea').value;
      if (!txt.trim()) { toast('مربع النص فاضي.'); return; }
      applyMatrix(splitLines(txt).map(splitRow), 'text');
    });
    $('fileInput').addEventListener('change', function (e) { loadFile(e.target.files && e.target.files[0]); });
    $('btnBatchRun').addEventListener('click', function () {
      var out = computeBatch();
      toast(out.length ? 'اتحسبت ' + out.length + ' دفعة.' : 'مفيش صفوف فيها حجم دفعة صالح.');
    });
    $('btnBatchCsv').addEventListener('click', batchCsv);
    $('btnTemplate').addEventListener('click', function () {
      var csv = '\ufeffالدفعة,حجم الدفعة,عيوب حرجة,عيوب رئيسية,عيوب ثانوية\nL-01,1000,0,3,5\nL-02,1500,0,8,12\n';
      var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'sampling-template.csv';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    });
    $('btnPdf').addEventListener('click', exportPdf);
    $('btnMail').addEventListener('click', exportMail);

    computePlan();
    doEval();
    if (window.lucide) lucide.createIcons();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  window.HaSamplingUI = {
    state: ST, activateTab: activateTab, computePlan: computePlan, computeBatch: computeBatch, doEval: doEval,
    parseXlsx: parseXlsx, rowsFromMatrix: rowsFromMatrix, splitRow: splitRow,
    setRows: function (rows) { ST.rows = rows; renderBatch(); },
    reportHtml: reportHtml, mailBody: mailBody, mailtoUrl: mailtoUrl
  };
})();
