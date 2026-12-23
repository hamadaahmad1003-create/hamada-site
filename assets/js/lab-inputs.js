/*!
 * lab-inputs.js — wires the three input methods onto every lab calculator that
 * takes numbers from the user. One place, so no page repeats the code.
 *
 *   lab-stats      الإحصاء الوصفي            text box  -> grid + file
 *   lab-variation  كاشف التباين              text box  -> grid + file
 *   lab-grr        Gauge R&R (MSA)           cells     -> Enter walk + paste + file
 *   lab-kpi        لوحة المؤشرات             cells     -> Enter walk + paste + file
 *   lab-coq        تكلفة الجودة              cells     -> Enter walk + paste + file
 *   lab-cba        جدوى التكاليف             cells     -> Enter walk + paste + file
 *   lab-analyze    FMEA                      cells     -> Enter walk + paste + file
 *   lab-aql        خطة العينات AQL           fields    -> grid + file
 *   pro.html       15 أداة متقدمة            cells     -> Excel file + Enter walk + paste
 */
(function () {
  'use strict';
  var D = window.DataInput;
  if (!D) return;

  function q(s, r) { return (r || document).querySelector(s); }
  function qa(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function on(t, ty, fn) { if (t) t.addEventListener(ty, fn); }
  function fire(el, ty) { try { el.dispatchEvent(new Event(ty, { bubbles: true })); } catch (e) {} }
  function num(v) { return D.num(v); }
  function T(ar, en) { return (document.documentElement.lang || 'ar').indexOf('en') === 0 ? en : ar; }

  var tools = [];

  /* ---------- 1. text box tools: descriptive stats, variation ---------- */
  function textBoxTool(name, cardSel, areaSel, cols) {
    var card = q(cardSel), area = q(areaSel, card || document);
    if (!card || !area) return;
    var inst = D.listTool({ root: card, textarea: area, cols: cols || 8 });
    if (inst) tools.push({ name: name, kind: 'list', inst: inst });
  }

  /* ---------- 2. tools whose own cells are the grid ---------- */
  function cellsTool(name, opts) {
    if (!q(opts.root) && !opts.rootEl) return;
    var inst = D.cellsTool(opts);
    if (inst) tools.push({ name: name, kind: 'cells', inst: inst, opts: opts });
    return inst;
  }

  /* ======================================================================
   * Gauge R&R — a file lands as a matrix (rows = trials, columns = parts)
   * or as long rows of (appraiser, trial, part, reading)
   * ==================================================================== */
  function wireGrr() {
    var host = q('[data-grr-grid]');
    if (!host) return;
    function dim(k, dflt) {
      var el = q('[data-grr="' + k + '"]');
      return el ? Math.max(1, parseInt(el.value, 10) || dflt) : dflt;
    }
    function setCell(a, tr, p, v) {
      var el = q('[data-cell="' + a + '-' + tr + '-' + p + '"]');
      if (!el) return null;
      var s = String(v === null || v === undefined ? '' : v);
      if (String(el.value) !== s) { el.value = s; return el; }
      return null;
    }
    cellsTool('grr', {
      name: 'grr',
      root: '[data-grr-host]',
      anchor: host,
      selector: '[data-cell]',
      perRow: function () { return dim('parts', 10); },
      describe: function (rows) {
        var A = dim('appraisers', 3), P = dim('parts', 10), TR = dim('trials', 3);
        var cols = 0;
        rows.forEach(function (r) { cols = Math.max(cols, r.length); });
        var long = cols >= 4 && rows.every(function (r) {
          var a = num(r[0]), t = num(r[1]), p = num(r[2]);
          return a !== null && t !== null && p !== null && a >= 1 && a <= A && t >= 1 && t <= TR && p >= 1 && p <= P;
        });
        if (long) return T('النظام ده طويل: ' + rows.length + ' قراءة (المقيّم، المحاولة، القطعة، القراءة)', 'Long layout: ' + rows.length + ' readings (appraiser, trial, part, reading)');
        if (cols === P * A) return T('مصفوفة كاملة: ' + A + ' مقيّم × ' + TR + ' محاولة × ' + P + ' قطعة', 'Full matrix: ' + A + ' appraisers x ' + TR + ' trials x ' + P + ' parts');
        if (cols === P) return T('مصفوفة لمقيّم واحد: ' + rows.length + ' محاولة × ' + P + ' قطعة — هتتحط للمقيّم الأول', 'One appraiser matrix: ' + rows.length + ' trials x ' + P + ' parts — goes into appraiser 1');
        return T('عدد الأعمدة (' + cols + ') مش مطابق: المتوقع ' + P + ' قطعة أو ' + (P * A) + ' عمود للمصفوفة الكاملة', 'Column count (' + cols + ') does not fit: expected ' + P + ' parts, or ' + (P * A) + ' columns for the full matrix');
      },
      write: function (rows) {
        var A = dim('appraisers', 3), P = dim('parts', 10), TR = dim('trials', 3);
        var cols = 0;
        rows.forEach(function (r) { cols = Math.max(cols, r.length); });
        var changed = null;
        function put(a, tr, p, v) { var c = setCell(a, tr, p, v); if (c && !changed) changed = c; }
        var long = cols >= 4 && rows.every(function (r) {
          var a = num(r[0]), t = num(r[1]), p = num(r[2]);
          return a !== null && t !== null && p !== null && a >= 1 && a <= A && t >= 1 && t <= TR && p >= 1 && p <= P;
        });
        if (long) {
          rows.forEach(function (r) { put(num(r[0]) - 1, num(r[1]) - 1, num(r[2]) - 1, num(r[3])); });
        } else if (cols === P * A) {
          for (var a = 0; a < A; a++) {
            for (var tr = 0; tr < TR; tr++) {
              var row = rows[tr];
              if (!row) continue;
              for (var p = 0; p < P; p++) put(a, tr, p, num(row[a * P + p]));
            }
          }
        } else if (cols === P) {
          for (var t2 = 0; t2 < Math.min(TR, rows.length); t2++) {
            for (var p2 = 0; p2 < P; p2++) put(0, t2, p2, num(rows[t2][p2]));
          }
        } else {
          throw new Error('msg:' + T('عدد أعمدة الملف مش مطابق لشبكة القياس. المتوقع ' + P + ' عمود (القطع) أو ' + (P * A) + ' عمود للمصفوفة الكاملة.', 'The file columns do not fit the gauge grid. Expected ' + P + ' columns (parts) or ' + (P * A) + ' for the full matrix.'));
        }
        if (changed) fire(changed, 'input');
        return T(rows.length + ' صف', rows.length + ' rows');
      }
    });
  }

  /* ======================================================================
   * KPI board — 12 months x 8 indicators
   * ==================================================================== */
  function wireKpi() {
    var table = q('table.kp__table');
    if (!table) return;
    function cell(r, c) { return q('[data-kp-r="' + r + '"][data-kp-c="' + c + '"]'); }
    cellsTool('kpi', {
      name: 'kpi',
      root: 'main',
      anchor: table,
      selector: '[data-kp-r]',
      perRow: 8,
      describe: function (rows) {
        var filled = 0;
        rows.forEach(function (r) { r.forEach(function (c) { if (num(c) !== null) filled++; }); });
        return T(filled + ' رقم — هيتوزعوا على 12 شهر × 8 مؤشرات من أول خلية', filled + ' numbers — placed across 12 months x 8 indicators from the first cell');
      },
      write: function (rows) {
        var changed = null;
        for (var r = 0; r < 12; r++) {
          var row = rows[r];
          if (!row) continue;
          for (var c = 0; c < 8; c++) {
            var el = cell(r, c);
            if (!el) continue;
            var v = row[c] === undefined ? '' : String(num(row[c]) === null ? '' : num(row[c]));
            if (String(el.value) !== v) { el.value = v; if (!changed) changed = el; }
          }
        }
        if (changed) fire(changed, 'input');
        return T(Math.min(rows.length, 12) + ' شهر', Math.min(rows.length, 12) + ' months');
      }
    });
  }

  /* ======================================================================
   * Cost of quality — 32 lines (4 groups x 8) and 5 numbers above them
   * ==================================================================== */
  function wireCoq() {
    var firstGroup = q('fieldset.cq__group');
    if (!firstGroup) return;
    cellsTool('coq', {
      name: 'coq',
      root: 'main',
      anchor: firstGroup,
      selector: '[data-cq-i]',
      perRow: 8,
      describe: function (rows) {
        var n = 0;
        rows.forEach(function (r) { r.forEach(function (c) { if (num(c) !== null) n++; }); });
        return T(n + ' رقم — هيتوزعوا على 32 بند (وقاية، تقييم، فشل داخلي، فشل خارجي) بالترتيب', n + ' numbers — placed across the 32 lines (prevention, appraisal, internal, external failure) in order');
      },
      write: function (rows) {
        var flat = [];
        rows.forEach(function (r) { r.forEach(function (c) { var v = num(c); if (v !== null) flat.push(v); }); });
        if (!flat.length) throw new Error('empty');
        var changed = null;
        for (var i = 0; i < 32; i++) {
          var el = q('[data-cq-i="' + i + '"]');
          if (!el || flat[i] === undefined) continue;
          var v = String(flat[i]);
          if (String(el.value) !== v) { el.value = v; if (!changed) changed = el; }
        }
        if (changed) fire(changed, 'input');
        return T(Math.min(flat.length, 32) + ' بند', Math.min(flat.length, 32) + ' lines');
      }
    });

    // the five numbers above the 32 lines
    var params = qa('[data-cq]');
    if (params.length) {
      cellsTool('coq-params', {
        name: 'coq-params',
        root: 'main',
        anchor: params[0].parentNode,
        selector: '[data-cq]',
        perRow: params.length,
        describe: function (rows) {
          var flat = [];
          rows.forEach(function (r) { r.forEach(function (c) { var v = num(c); if (v !== null) flat.push(v); }); });
          return T(flat.length + ' رقم — المبيعات، الوحدات، الوحدات السليمة، مضاعف التكلفة الخفية، نسبة التخفيض', flat.length + ' numbers — sales, units, good units, hidden-cost factor, reduction %');
        },
        write: function (rows) {
          var flat = [];
          rows.forEach(function (r) { r.forEach(function (c) { var v = num(c); if (v !== null) flat.push(v); }); });
          if (!flat.length) throw new Error('empty');
          var changed = null;
          params.forEach(function (el, i) {
            if (flat[i] === undefined) return;
            var v = String(flat[i]);
            if (String(el.value) !== v) { el.value = v; if (!changed) changed = el; }
          });
          if (changed) fire(changed, 'input');
          return T('5 أرقام', '5 numbers');
        }
      });
    }
  }

  /* ======================================================================
   * Cost / benefit — label + value rows inside four cost groups
   * ==================================================================== */
  function wireCba() {
    var form = q('[data-cb-form]');
    if (!form) return;
    var GROUPS = [
      { key: 'impl', ar: 'تكاليف التطبيق (مرة واحدة)', en: 'Implementation costs (one time)' },
      { key: 'ongoing', ar: 'التكاليف المستمرة (شهريًا)', en: 'Ongoing costs (monthly)' },
      { key: 'monthly', ar: 'الوفر الشهري', en: 'Monthly savings' },
      { key: 'once', ar: 'الوفر مرة واحدة', en: 'One-time savings' }
    ];
    var chosen = 'impl';
    function addBtn(group) { return q('[data-cb-add="' + group + '"]', form); }
    function rowInputs(group, i) {
      return {
        label: q('[data-cb="' + group + '.' + i + '.label"]', form),
        value: q('[data-cb="' + group + '.' + i + '.value"]', form)
      };
    }
    function countRows(group) {
      var n = 0;
      while (q('[data-cb="' + group + '.' + n + '.value"]', form)) n++;
      return n;
    }
    cellsTool('cba', {
      name: 'cba',
      root: '[data-cb-form]',
      anchor: form,
      selector: '[data-cb$=".label"], [data-cb$=".value"]',
      perRow: 2,
      addRow: function () { var b = addBtn(chosen); if (b) b.click(); },
      describe: function (rows) {
        var vals = 0;
        rows.forEach(function (r) { if (num(r[r.length - 1]) !== null) vals++; });
        return T(vals + ' صف هيدخلوا مجموعة «' + (GROUPS.filter(function (g) { return g.key === chosen; })[0] || GROUPS[0]).ar + '»', vals + ' rows go into “' + (GROUPS.filter(function (g) { return g.key === chosen; })[0] || GROUPS[0]).en + '”');
      },
      controls: function () {
        return '<label class="di__fmap">' + T('المجموعة اللي هتستقبل الملف', 'Group that receives the file') + ' <select class="di__sel" data-di-group>' +
          GROUPS.map(function (g) { return '<option value="' + g.key + '"' + (g.key === chosen ? ' selected' : '') + '>' + T(g.ar, g.en) + '</option>'; }).join('') +
          '</select></label>';
      },
      onControl: function (el, panel) {
        var sel = q('[data-di-group]', el);
        if (sel) on(sel, 'change', function () { chosen = sel.value; panel.note(); });
      },
      write: function (rows) {
        var group = chosen, n = countRows(group);
        var need = rows.length;
        var btn = addBtn(group);
        while (n < need && btn) { btn.click(); n = countRows(group); btn = addBtn(group); }
        // the cost table keeps its own state and repaints from it, so every
        // cell has to announce its change
        rows.forEach(function (r, i) {
          var pair = rowInputs(group, i);
          if (!pair.value) return;
          var twoCol = r.length >= 2 && num(r[0]) === null;
          var label = twoCol ? r[0] : '';
          var value = num(twoCol ? r[1] : r[0]);
          if (label && pair.label && String(pair.label.value) !== String(label)) { pair.label.value = label; fire(pair.label, 'input'); }
          if (value !== null && String(pair.value.value) !== String(value)) { pair.value.value = value; fire(pair.value, 'input'); }
        });
        return T(rows.length + ' صف', rows.length + ' rows');
      }
    });
  }

  /* ======================================================================
   * FMEA — failure mode + severity + occurrence + detection per row
   * ==================================================================== */
  function wireFmea() {
    var host = q('[data-fmea-rows]');
    if (!host) return;
    function rowCount() { return qa('[data-f-name]', host).length; }
    cellsTool('fmea', {
      name: 'fmea',
      root: 'main',
      anchor: host,
      selector: '[data-f-name], [data-f-s], [data-f-o], [data-f-d]',
      perRow: 4,
      addRow: function () { var b = q('[data-fmea-add]'); if (b) b.click(); },
      describe: function (rows) {
        return T(rows.length + ' وضع فشل — (البند، الشدة، الاحتمال، الاكتشاف)', rows.length + ' failure modes — (mode, severity, occurrence, detection)');
      },
      write: function (rows) {
        var btn = q('[data-fmea-add]'), n = rowCount();
        while (n < rows.length && btn) { btn.click(); n = rowCount(); }
        var changed = null;
        rows.forEach(function (r, i) {
          var row = qa('[data-f-name]', host)[i];
          if (!row) return;
          var wrap = row.closest('.frow') || row.parentNode;
          var nm = q('[data-f-name]', wrap), s = q('[data-f-s]', wrap), o = q('[data-f-o]', wrap), d = q('[data-f-d]', wrap);
          var label = r[0];
          var vals = [num(r[1]), num(r[2]), num(r[3])];
          if (nm && label && num(label) === null && String(nm.value) !== String(label)) { nm.value = label; fire(nm, 'input'); }
          [s, o, d].forEach(function (el, k) {
            if (!el || vals[k] === null) return;
            if (String(el.value) !== String(vals[k])) { el.value = vals[k]; changed = el; }
          });
        });
        if (changed) fire(changed, 'input');
        return T(rows.length + ' صف', rows.length + ' rows');
      }
    });
  }

  /* ======================================================================
   * AQL sampling — two numbers (lot size, defects found)
   * ==================================================================== */
  function wireAql() {
    var lot = q('[data-aq="lot"]');
    if (!lot) return;
    var inst = D.fieldsTool({
      root: 'main',
      anchor: lot.parentNode,
      fields: [
        { label: T('حجم اللوط', 'Lot size'), el: lot, get: function () { return lot.value; } },
        { label: T('عدد العيوب اللي لقيتها', 'Defects found'), el: q('[data-aq="found"]'), get: function () { return q('[data-aq="found"]').value; } }
      ]
    });
    if (inst) tools.push({ name: 'aql', kind: 'fields', inst: inst });
  }

  /* ---------- run ---------- */
  function init() {
    textBoxTool('stats', '#stats', '[data-st="data"]', 8);
    textBoxTool('variation', '#variation', '[data-var="data"]', 8);
    wireGrr();
    wireKpi();
    wireCoq();
    wireCba();
    wireFmea();
    wireAql();
    window.HA_INPUTS = tools;
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
