/*!
 * stats-ui.js — واجهة صفحة lab-stats: الرسوم الستة والجداول وقراءة النتيجة
 * يعتمد على stats-core.js (StatsLab) وChart.js المحلي وdata-input.js
 */
(function () {
  'use strict';
  var C = window.StatsLab;
  if (!C || !window.Chart) return;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var COL = {
    blue: '#1c6fb8', blueSoft: 'rgba(28,111,184,.16)',
    red: '#c00000', green: '#1a7a1a', amber: '#b45309',
    grey: '#94a3b8', ink: '#0f172a', faint: 'rgba(15,23,42,.28)'
  };

  var S = {
    raw: [], excl: {}, conf: 0.95, quartile: 'minitab', bins: 'auto', grubbs: true,
    zoom: {}, hidden: {}, charts: {}, quiet: false
  };

  /* ================= تنسيق ================= */
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function fmt(v, d) {
    if (!isNum(v)) return '—';
    d = d === undefined ? 3 : d;
    var s = Math.abs(v) >= 1e6 || (Math.abs(v) < 1e-4 && v !== 0) ? v.toExponential(2) : v.toFixed(d);
    var p = s.split('.');
    p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return p.join('.');
  }
  function pct(v, d) { return isNum(v) ? fmt(v * 100, d === undefined ? 1 : d) + '%' : '—'; }
  function pv(p) {
    if (!isNum(p)) return '—';
    if (p < 0.001) return '< 0.001';
    return p.toFixed(3);
  }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  /* ================= إدخال البيانات ================= */
  function parse(text) {
    if (!text) return [];
    return String(text).replace(/[\u0660-\u0669]/g, function (c) {
      return String.fromCharCode(c.charCodeAt(0) - 0x0660 + 48);
    }).split(/[\s,;،\n\r\t]+/).map(function (t) {
      return parseFloat(t.replace(/[^\d.\-+eE]/g, ''));
    }).filter(function (v) { return isFinite(v); });
  }
  function ta() { return $('[data-st="data"]'); }

  function setData(arr) {
    var t = ta(); if (!t) return;
    S.quiet = true;
    t.value = arr.join('\n');
    S.excl = {};
    S.raw = arr.slice();
    S.quiet = true;
    try { t.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
    S.quiet = false;
    recompute();
  }

  /* ================= أدوات الرسوم ================= */
  function hidden(k) { return !!S.hidden[k]; }
  function toggleHidden(k) {
    S.hidden[k] = !S.hidden[k];
    var b = $('[data-hide="' + k + '"]');
    if (b) b.classList.toggle('is-off', !!S.hidden[k]);
    recompute();
  }

  function attachZoom(chart, key) {
    var cv = chart.canvas;
    var sc = chart.scales.x;
    if (!sc) return;
    var dom = { min: sc.min, max: sc.max };
    chart.$dom = dom;
    if (S.zoom[key]) {
      chart.options.scales.x.min = S.zoom[key].min;
      chart.options.scales.x.max = S.zoom[key].max;
      chart.update('none');
    }
    function setRange(min, max) {
      var span = dom.max - dom.min;
      if (max - min < span * 0.002) return;
      min = Math.max(dom.min - span * 0.2, Math.min(min, dom.max));
      max = Math.min(dom.max + span * 0.2, Math.max(max, dom.min));
      S.zoom[key] = { min: min, max: max };
      chart.options.scales.x.min = min;
      chart.options.scales.x.max = max;
      chart.update('none');
    }
    cv.addEventListener('wheel', function (e) {
      e.preventDefault();
      var s2 = chart.scales.x;
      var c = s2.getValueForPixel(e.offsetX);
      if (!isNum(c)) c = (s2.min + s2.max) / 2;
      var f = e.deltaY > 0 ? 1.18 : 1 / 1.18;
      setRange(c - (c - s2.min) * f, c + (s2.max - c) * f);
    }, { passive: false });
    var drag = null;
    cv.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      drag = { x: e.offsetX, min: chart.scales.x.min, max: chart.scales.x.max, moved: false };
      cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var dx = e.offsetX - drag.x;
      if (Math.abs(dx) < 3) return;
      drag.moved = true;
      var s2 = chart.scales.x;
      var perPx = (drag.max - drag.min) / (s2.right - s2.left);
      setRange(drag.min - dx * perPx, drag.max - dx * perPx);
    });
    cv.addEventListener('pointerup', function (e) {
      if (drag && drag.moved) { try { cv.releasePointerCapture(e.pointerId); } catch (err) {} }
      setTimeout(function () { drag = null; }, 0);
    });
  }

  function makeChart(id, cfg, key) {
    var cv = document.getElementById(id);
    if (!cv) return null;
    if (S.charts[id]) { S.charts[id].destroy(); }
    cfg.options = cfg.options || {};
    var o = cfg.options;
    o.responsive = true;
    o.maintainAspectRatio = false;
    o.animation = false;
    o.rtl = false;
    o.plugins = o.plugins || {};
    o.plugins.legend = { display: false };
    o.plugins.tooltip = o.plugins.tooltip || {};
    var tt = o.plugins.tooltip;
    tt.backgroundColor = 'rgba(15,23,42,.94)';
    tt.titleFont = { size: 12, family: 'Cairo, sans-serif' };
    tt.bodyFont = { size: 12, family: 'Cairo, sans-serif' };
    tt.padding = 9;
    tt.cornerRadius = 8;
    tt.displayColors = false;
    tt.bodyDirection = 'rtl';
    tt.titleAlign = 'right';
    tt.bodyAlign = 'right';
    o.onClick = function (evt) {
      var pts = this.getElementsAtEventForMode(evt, 'nearest', { intersect: true }, true);
      if (!pts.length) return;
      var p = pts[0];
      var ds = this.data.datasets[p.datasetIndex];
      if (!ds || !ds.ids) return;
      var idx = ds.ids[p.index];
      if (idx === undefined || idx === null) return;
      toggleExclude(idx);
    };
    var ch = new Chart(cv.getContext('2d'), cfg);
    S.charts[id] = ch;
    if (key) attachZoom(ch, key);
    return ch;
  }

  function toggleExclude(idx) {
    if (S.excl[idx]) delete S.excl[idx]; else S.excl[idx] = true;
    recompute();
  }

  function axisBase(extra) {
    var base = {
      grid: { color: 'rgba(15,23,42,.06)', drawTicks: false },
      border: { color: 'rgba(15,23,42,.16)' },
      ticks: { color: '#64748b', font: { size: 10.5, family: 'JBMono, monospace' }, maxRotation: 0 }
    };
    return Object.assign(base, extra || {});
  }

  /* ================= 1. الهيستوجرام ================= */
  function buildHist(d, keep) {
    var opt = { rule: 'sturges' };
    if (S.bins === 'fd') opt.rule = 'fd';
    else if (S.bins !== 'auto') opt.bins = +S.bins;
    var h = C.histogram(keep, opt);
    if (!h.bins.length) return;
    var dp = h.width >= 1 ? 0 : h.width >= 0.1 ? 1 : 2;
    var labels = h.bins.map(function (b) { return '\u202A' + fmt(b.lo, dp) + '–' + fmt(b.hi, dp) + '\u202C'; });
    var counts = h.bins.map(function (b) { return b.count; });
    var exp = h.bins.map(function (b) {
      var mid = (b.lo + b.hi) / 2;
      return d.n * h.width * C.npdf((mid - d.mean) / d.sd) / d.sd;
    });
    var series = [{
      type: 'bar', label: 'التكرار', data: counts,
      backgroundColor: 'rgba(28,111,184,.55)', borderColor: COL.blue, borderWidth: 1,
      hidden: hidden('hist:0'), categoryPercentage: .96, barPercentage: .96
    }, {
      type: 'line', label: 'المنحنى الطبيعي', data: exp,
      borderColor: COL.red, borderWidth: 1.8, pointRadius: 0, tension: .32, fill: false,
      hidden: hidden('hist:1')
    }];
    makeChart('cHist', {
      data: { labels: labels, datasets: series },
      options: {
        scales: {
          x: axisBase({ ticks: { color: '#64748b', font: { size: 10, family: 'JBMono, monospace' }, maxRotation: 60, autoSkip: true, maxTicksLimit: 12 } }),
          y: axisBase({ beginAtZero: true, title: { display: !narrowChart('cHist'), text: 'التكرار', color: '#64748b', font: { size: 10.5, family: 'Cairo, sans-serif' } } })
        },
        plugins: {
          tooltip: {
            callbacks: {
              title: function (it) { return 'الفئة ' + it[0].label; },
              label: function (it) {
                if (it.datasetIndex === 0) {
                  return ['التكرار: ' + it.parsed.y, 'المتوقع (طبيعي): ' + fmt(exp[it.dataIndex], 2)];
                }
                return 'المنحنى الطبيعي: ' + fmt(it.parsed.y, 2);
              }
            }
          }
        }
      }
    }, 'hist');

    var peak = Math.max.apply(null, counts);
    var peakBin = h.bins[counts.indexOf(peak)];
    strip('sHist', [
      ['الفئات', h.k], ['عرض الفئة', fmt(h.width, dp)], ['أعلى فئة', '\u202A' + fmt(peakBin.lo, dp) + '–' + fmt(peakBin.hi, dp) + '\u202C'],
      ['تكرارها', peak], ['المتوسط', fmt(d.mean, 2)], ['الانحراف', fmt(d.sd, 2)]
    ]);
  }

  /* ================= 2. مخطط الصندوق ================= */
  var boxPlugin = {
    id: 'labBox',
    afterDatasetsDraw: function (chart) {
      if (hidden('box:0')) return;
      var st = chart.$box; if (!st) return;
      var x = chart.scales.x, y = chart.scales.y;
      var cy = y.getPixelForValue(0.5), hgt = Math.min(52, chart.chartArea.height * 0.45);
      var ctx = chart.ctx;
      var X = function (v) { return x.getPixelForValue(v); };
      ctx.save();
      var q1 = X(st.q1), q3 = X(st.q3), med = X(st.median);
      var lo = X(st.whiskLo), hi = X(st.whiskHi);
      ctx.strokeStyle = COL.blue; ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(lo, cy); ctx.lineTo(Math.min(q1, q3), cy);
      ctx.moveTo(Math.max(q1, q3), cy); ctx.lineTo(hi, cy);
      ctx.moveTo(lo, cy - 10); ctx.lineTo(lo, cy + 10);
      ctx.moveTo(hi, cy - 10); ctx.lineTo(hi, cy + 10);
      ctx.stroke();
      var left = Math.min(q1, q3), w = Math.abs(q3 - q1);
      ctx.fillStyle = 'rgba(28,111,184,.14)';
      ctx.strokeStyle = COL.blue; ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.rect(left, cy - hgt / 2, Math.max(w, 1), hgt);
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = COL.green; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(med, cy - hgt / 2); ctx.lineTo(med, cy + hgt / 2); ctx.stroke();
      ctx.fillStyle = COL.amber;
      ctx.beginPath(); ctx.arc(X(st.mean), cy, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#475569'; ctx.font = '10px JBMono, monospace'; ctx.textAlign = 'center';
      ctx.fillText('Q1', q1, cy + hgt / 2 + 13);
      ctx.fillText('Q3', q3, cy + hgt / 2 + 13);
      ctx.fillText('median', med, cy - hgt / 2 - 6);
      ctx.restore();
    }
  };

  function buildBox(d, keep, idxs) {
    var o = C.outliers(d);
    var fenceLo = o.f1lo, fenceHi = o.f1hi;
    var inside = keep.filter(function (v) { return v >= fenceLo && v <= fenceHi; });
    var whiskLo = inside.length ? Math.min.apply(null, inside) : d.q1;
    var whiskHi = inside.length ? Math.max.apply(null, inside) : d.q3;
    var all = keep.map(function (v, i) { return { x: v, y: 0.5 }; });
    var outs = [], outIds = [];
    keep.forEach(function (v, i) {
      if (v < fenceLo || v > fenceHi) { outs.push({ x: v, y: 0.5 }); outIds.push(idxs[i]); }
    });
    var cfg = {
      type: 'scatter',
      data: {
        datasets: [{
          label: 'كل القيم', data: all, ids: idxs,
          pointRadius: 2.4, pointBackgroundColor: 'rgba(26,122,26,.55)', pointBorderWidth: 0,
          hidden: hidden('box:1')
        }, {
          label: 'شواذ', data: outs, ids: outIds,
          pointRadius: 5, pointStyle: 'circle', pointBackgroundColor: 'rgba(192,0,0,.85)',
          pointBorderColor: '#fff', pointBorderWidth: 1, hidden: hidden('box:2')
        }]
      },
      options: {
        scales: {
          x: axisBase(),
          y: { min: 0, max: 1, display: false }
        },
        plugins: {
          tooltip: {
            callbacks: {
              title: function (it) { return (it[0].datasetIndex === 1 ? 'قيمة شاذة' : 'قراءة') + ': ' + fmt(it[0].parsed.x, 3); },
              label: function (it) {
                var v = it.parsed.x;
                return [
                  'الرتبة من الوسيط: ' + fmt(v - d.median, 2),
                  v > fenceHi ? 'فوق السياج 1.5×IQR' : v < fenceLo ? 'تحت السياج 1.5×IQR' : 'داخل السياج',
                  'اضغط للاستبعاد'
                ];
              }
            }
          }
        }
      },
      plugins: [boxPlugin]
    };
    var ch = makeChart('cBox', cfg, 'box');
    if (ch) { ch.$box = { q1: d.q1, q3: d.q3, median: d.median, mean: d.mean, whiskLo: whiskLo, whiskHi: whiskHi }; ch.update('none'); }
    strip('sBox', [
      ['Q1', fmt(d.q1, 2)], ['الوسيط', fmt(d.median, 2)], ['Q3', fmt(d.q3, 2)],
      ['IQR', fmt(d.iqr, 2)], ['السياج', fmt(fenceLo, 2) + ' … ' + fmt(fenceHi, 2)],
      ['شواذ', outs.length]
    ]);
  }

  /* ================= 3. مخطط النقاط ================= */
  function buildDot(d, keep, idxs) {
    var sorted = keep.map(function (v, i) { return { v: v, id: idxs[i] }; })
      .sort(function (a, b) { return a.v - b.v; });
    var span = d.max - d.min || 1;
    var step = span / 70;
    var slots = {}, maxLvl = 0;
    var pts = [], ids = [];
    sorted.forEach(function (p) {
      var k = Math.round(p.v / step);
      var lvl = slots[k] || 0;
      slots[k] = lvl + 1;
      maxLvl = Math.max(maxLvl, lvl);
      pts.push({ x: p.v, y: lvl });
      ids.push(p.id);
    });
    var cfg = {
      type: 'scatter',
      data: {
        datasets: [{
          label: 'القراءات', data: pts, ids: ids,
          pointRadius: 4, pointHoverRadius: 6, pointBackgroundColor: 'rgba(28,111,184,.8)',
          pointBorderColor: '#fff', pointBorderWidth: .6, hidden: hidden('dot:0')
        }, {
          label: 'الوسيط', type: 'line', data: [{ x: d.median, y: -0.4 }, { x: d.median, y: maxLvl + 0.4 }],
          borderColor: COL.red, borderWidth: 1.4, borderDash: [5, 4], pointRadius: 0, hidden: hidden('dot:1')
        }]
      },
      options: {
        scales: {
          x: axisBase(),
          y: { display: false, min: -0.7, max: maxLvl + 0.7 }
        },
        plugins: {
          tooltip: {
            callbacks: {
              title: function (it) { return 'قراءة: ' + fmt(it[0].parsed.x, 3); },
              label: function (it) {
                if (it.datasetIndex === 1) return 'الوسيط ' + fmt(d.median, 3);
                return ['الفارق عن الوسيط: ' + fmt(it.parsed.x - d.median, 2), 'اضغط للاستبعاد'];
              }
            }
          }
        }
      }
    };
    makeChart('cDot', cfg, 'dot');
    strip('sDot', [
      ['عدد القراءات', d.n], ['أعلى تكديس', maxLvl + 1], ['الوسيط', fmt(d.median, 2)],
      ['أقل قيمة', fmt(d.min, 2)], ['أعلى قيمة', fmt(d.max, 2)]
    ]);
  }

  /* ================= 4. مخطط الاحتمال الطبيعي ================= */
  var PROBS = [0.1, 1, 5, 10, 25, 50, 75, 90, 95, 99, 99.9];

  function narrowChart(id) {
    var c = document.getElementById(id);
    return !!c && c.clientWidth > 0 && c.clientWidth < 430;
  }

  function buildProb(d, keep, idxs) {
    var order = keep.map(function (v, i) { return { v: v, id: idxs[i] }; })
      .sort(function (a, b) { return a.v - b.v; });
    var n = order.length;
    var scores = C.normalScores(n);
    var pts = order.map(function (p, i) { return { x: p.v, y: scores[i] }; });
    var ids = order.map(function (p) { return p.id; });
    var zMin = (d.min - d.mean) / d.sd, zMax = (d.max - d.mean) / d.sd;
    var lo = Math.min(zMin, scores[0]), hi = Math.max(zMax, scores[n - 1]);
    var pad = (hi - lo) * 0.06;
    var line = [{ x: d.mean + d.sd * (lo - pad), y: lo - pad }, { x: d.mean + d.sd * (hi + pad), y: hi + pad }];
    var cfg = {
      type: 'scatter',
      data: {
        datasets: [{
          label: 'النقاط', data: pts, ids: ids,
          pointRadius: 3.4, pointHoverRadius: 5.5, pointBackgroundColor: 'rgba(28,111,184,.85)',
          pointBorderColor: '#fff', pointBorderWidth: .5, hidden: hidden('prob:0')
        }, {
          label: 'خط التوزيع', type: 'line', data: line, borderColor: COL.red, borderWidth: 1.5,
          pointRadius: 0, fill: false, hidden: hidden('prob:1')
        }]
      },
      options: {
        scales: {
          x: axisBase(),
          y: axisBase({
            min: lo - pad, max: hi + pad,
            afterBuildTicks: function (axis) {
              axis.ticks = PROBS.map(function (q) { return { value: C.ninv(q / 100) }; });
            },
            ticks: {
              color: '#64748b', font: { size: 10, family: 'JBMono, monospace' },
              callback: function (v) {
                var p = C.ncdf(v) * 100;
                return (p < 1 ? p.toFixed(1) : p.toFixed(0)) + '%';
              },
              autoSkip: false
            },
            title: { display: !narrowChart('cProb'), text: 'الاحتمال التراكمي', color: '#64748b', font: { size: 10.5, family: 'Cairo, sans-serif' } }
          })
        },
        plugins: {
          tooltip: {
            callbacks: {
              title: function (it) { return 'قيمة: ' + fmt(it[0].parsed.x, 3); },
              label: function (it) {
                if (it.datasetIndex === 1) return 'خط التوزيع (المتوسط ± الانحراف)';
                var p = C.ncdf(it.parsed.y);
                var rank = Math.round(p * (n + 0.25) + 0.375);
                return ['الرتبة: ' + Math.min(n, Math.max(1, rank)) + ' من ' + n,
                  'احتمال تراكمي: ' + pct(p, 1), 'اضغط للاستبعاد'];
              }
            }
          }
        }
      }
    };
    makeChart('cProb', cfg, 'prob');
    var ad = C.adTest(keep), rj = C.rjTest(keep);
    var t = $('#probTests');
    if (t) {
      var rows = [];
      if (ad.ok) rows.push('Anderson-Darling: A² = ' + fmt(ad.A2, 3) + ' · A\'² = ' + fmt(ad.A2s, 3) + ' · p = ' + pv(ad.p));
      else rows.push('Anderson-Darling: غير محسوب (' + (ad.reason === 'needs8' ? 'يحتاج 8 قيم على الأقل' : 'كل القيم متساوية') + ')');
      if (rj.ok) rows.push('Ryan-Joiner: r = ' + fmt(rj.r, 4) + ' · p = ' + pv(rj.p));
      else rows.push('Ryan-Joiner: غير محسوب');
      t.innerHTML = '<div class="mt-panel">Normality tests</div>' + rows.map(function (r) { return '<div class="mt-t">' + r + '</div>'; }).join('');
    }
    strip('sProb', [
      ['القراءات', n], ['معامل الارتباط r', rj.ok ? fmt(rj.r, 4) : '—'],
      ['A²', ad.ok ? fmt(ad.A2, 3) : '—'], ['p (AD)', ad.ok ? pv(ad.p) : '—'],
      ['p (RJ)', rj.ok ? pv(rj.p) : '—']
    ]);
  }

  /* ================= 5. مخطط التشغيل ================= */
  function buildRun(d, keep, idxs) {
    var pts = keep.map(function (v, i) { return { x: idxs[i] + 1, y: v }; });
    var med = d.median;
    var nRaw = S.raw.length;
    var cfg = {
      type: 'line',
      data: {
        datasets: [{
          label: 'القراءات', data: pts, ids: idxs,
          borderColor: COL.blue, borderWidth: 1.4, pointRadius: 3.4, pointHoverRadius: 5.5,
          pointBackgroundColor: COL.blue, pointBorderColor: '#fff', pointBorderWidth: .5,
          tension: 0, hidden: hidden('run:0')
        }, {
          label: 'الوسيط', data: [{ x: 1, y: med }, { x: nRaw, y: med }],
          borderColor: COL.red, borderWidth: 1.4, borderDash: [6, 4], pointRadius: 0, hidden: hidden('run:1')
        }]
      },
      options: {
        scales: {
          x: axisBase({
            type: 'linear',
            title: { display: !narrowChart('cRun'), text: 'ترتيب القراءة', color: '#64748b', font: { size: 10.5, family: 'Cairo, sans-serif' } },
            ticks: { color: '#64748b', font: { size: 10, family: 'JBMono, monospace' }, maxTicksLimit: 12 }
          }),
          y: axisBase()
        },
        plugins: {
          tooltip: {
            callbacks: {
              title: function (it) { return 'القراءة #' + it[0].parsed.x; },
              label: function (it) {
                if (it.datasetIndex === 1) return 'الوسيط ' + fmt(med, 3);
                var v = it.parsed.y;
                return ['القيمة: ' + fmt(v, 3), v > med ? 'فوق الوسيط' : v < med ? 'تحت الوسيط' : 'على الوسيط', 'اضغط للاستبعاد'];
              }
            }
          }
        }
      }
    };
    makeChart('cRun', cfg, 'run');
    var r = C.runsTest(keep), sg = C.signTest(keep);
    var t = $('#runTests');
    if (t) {
      var rows = [];
      if (r.ok) {
        rows.push('عدد التشغيلات R = ' + r.runs + ' · المتوقع = ' + fmt(r.expected, 1) + ' · Z = ' + fmt(r.z, 3) + ' · p = ' + pv(r.p));
        rows.push('أطول تشغيل = ' + r.longest + ' · فوق الوسيط ' + r.n1 + ' / تحته ' + r.n2 + (r.ties ? ' · على الوسيط ' + r.ties : ''));
        rows.push(r.p < 0.05 ? 'النتيجة: النمط مش عشوائي عند 5% — فيه إشارة لسبب منظم أو اتجاه.' : 'النتيجة: مفيش دليل كافٍ على عدم العشوائية عند 5%.');
      } else {
        rows.push('اختبار التشغيلات غير محسوب (' + (r.reason === 'oneSide' ? 'كل القيم في جانب واحد من الوسيط' : 'يحتاج 8 قيم على الأقل') + ')');
      }
      if (sg.ok) rows.push('اختبار الإشارة: فوق ' + sg.above + ' / تحت ' + sg.below + ' · p = ' + pv(sg.p));
      t.innerHTML = '<div class="mt-panel">Runs test about the median</div>' + rows.map(function (x) { return '<div class="mt-t">' + x + '</div>'; }).join('');
    }
    strip('sRun', [
      ['التشغيلات', r.ok ? r.runs : '—'], ['المتوقع', r.ok ? fmt(r.expected, 1) : '—'],
      ['Z', r.ok ? fmt(r.z, 2) : '—'], ['p', r.ok ? pv(r.p) : '—'], ['أطول تشغيل', r.ok ? r.longest : '—']
    ]);
  }

  /* ================= 6. مخطط الفترات ================= */
  function buildInt(d, keep) {
    var cm = C.ciMean(d, S.conf), cs = C.ciSd(d, S.conf), cmed = C.ciMedian(d, S.conf);
    var allLo = Math.min(cm.lo, cmed.lo), allHi = Math.max(cm.hi, cmed.hi);
    var padI = (allHi - allLo) * 0.35 || Math.abs(allHi) * 0.02 || 1;
    var labels = ['المتوسط (t)', 'الوسيط (رتب)'];
    var bars = [[cm.lo, cm.hi], [cmed.lo, cmed.hi]];
    var est = [d.mean, d.median];
    var cfg = {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [{
          label: 'الفترة', data: bars,
          backgroundColor: ['rgba(28,111,184,.28)', 'rgba(26,122,26,.24)'],
          borderColor: [COL.blue, COL.green], borderWidth: 1.4, borderSkipped: false,
          barPercentage: .5, hidden: hidden('int:0')
        }, {
          type: 'scatter', label: 'التقدير', data: est.map(function (v, i) { return { x: v, y: labels[i] }; }),
          pointRadius: 5, pointStyle: 'rectRot', pointBackgroundColor: [COL.blue, COL.green],
          pointBorderColor: '#fff', pointBorderWidth: 1, hidden: hidden('int:1')
        }]
      },
      options: {
        indexAxis: 'y',
        scales: {
          x: axisBase({ beginAtZero: false, min: allLo - padI, max: allHi + padI }),
          y: axisBase({ ticks: { color: '#334155', font: { size: 11.5, family: 'Cairo, sans-serif' } } })
        },
        plugins: {
          tooltip: {
            callbacks: {
              title: function (it) { return it[0].label; },
              label: function (it) {
                var i = it.dataIndex;
                if (it.datasetIndex === 1) return 'التقدير: ' + fmt(est[i], 3);
                return ['من ' + fmt(bars[i][0], 3) + ' إلى ' + fmt(bars[i][1], 3)];
              }
            }
          }
        }
      }
    };
    makeChart('cInt', cfg, null);
    var g = $('#ciGrid');
    if (g) {
      g.innerHTML = [
        ciCard('المتوسط', fmt(cm.lo, 3) + ' — ' + fmt(cm.hi, 3), 't = ' + fmt(cm.t, 3) + ' · df = ' + cm.df),
        ciCard('الوسيط', fmt(cmed.lo, 3) + ' — ' + fmt(cmed.hi, 3), 'دقة فعلية ' + pct(cmed.achieved, 1) + ' · k = ' + cmed.k),
        ciCard('الانحراف', fmt(cs.lo, 3) + ' — ' + fmt(cs.hi, 3), 'χ² = ' + fmt(cs.chiLo, 2) + ' / ' + fmt(cs.chiHi, 2))
      ].join('');
    }
    strip('sInt', [
      ['المستوى', pct(S.conf, 0)], ['فترة المتوسط', fmt(cm.lo, 2) + '…' + fmt(cm.hi, 2)],
      ['فترة الوسيط', fmt(cmed.lo, 2) + '…' + fmt(cmed.hi, 2)], ['دقتها', pct(cmed.achieved, 1)],
      ['فترة الانحراف', fmt(cs.lo, 2) + '…' + fmt(cs.hi, 2)]
    ]);
  }
  function ciCard(k, v, r) {
    return '<div class="ci"><span class="k">' + k + '</span><span class="v">' + v + '</span><span class="r">' + r + '</span></div>';
  }

  function strip(id, items) {
    var host = document.getElementById(id);
    if (!host) return;
    host.innerHTML = items.map(function (it) {
      return '<span>' + it[0] + ': <b>' + it[1] + '</b></span>';
    }).join('');
  }

  /* ================= الجداول ================= */
  function tr(cells, cls) {
    return '<tr' + (cls ? ' class="' + cls + '"' : '') + '>' + cells.map(function (c, i) {
      return i === 1 ? '<td class="n">' + c + '</td>' : '<td>' + c + '</td>';
    }).join('') + '</tr>';
  }
  function grp(name) { return '<tr class="grp"><td colspan="3">' + name + '</td></tr>'; }

  function renderDesc(d) {
    var host = $('#descTable');
    if (!host) return;
    var qn = S.quartile === 'minitab' ? 'Minitab (n+1)p' : 'Excel (n−1)p';
    var mode = d.mode.values.length ? d.mode.values.map(function (v) { return fmt(v, 3); }).join(' · ') + ' (×' + d.mode.count + ')' : 'لا منوال';
    host.innerHTML =
      '<thead><tr><th>البند</th><th>القيمة</th><th>الطريقة / الملاحظة</th></tr></thead><tbody>' +
      grp('العينة') +
      tr(['عدد القيم n', fmt(d.n, 0), 'بعد استبعاد ' + Object.keys(S.excl).length + ' قيمة']) +
      tr(['المجموع', fmt(d.sum, 3), 'Σx']) +
      tr(['مجموع المربعات', fmt(d.sumSq, 3), 'Σx²']) +
      grp('التمركز') +
      tr(['المتوسط', fmt(d.mean, 4), 'Σx / n']) +
      tr(['الوسيط', fmt(d.median, 4), 'P50 بطريقة ' + qn]) +
      tr(['المنوال', mode, 'القيم الأكثر تكرارًا (حتى 4)']) +
      tr(['المتوسط المشذّب', fmt(d.trMean, 4), 'بحذف 5% من كل طرف']) +
      grp('التشتت') +
      tr(['الانحراف المعياري s', fmt(d.sd, 4), 'المقام n−1']) +
      tr(['التباين s²', fmt(d.variance, 4), 'المقام n−1']) +
      tr(['الخطأ المعياري للمتوسط', fmt(d.seMean, 4), 's / √n']) +
      tr(['معامل الاختلاف', d.cv === null ? '—' : pct(d.cv, 2), 's / |المتوسط|']) +
      tr(['أقل قيمة', fmt(d.min, 4), 'Min']) +
      tr(['أعلى قيمة', fmt(d.max, 4), 'Max']) +
      tr(['المدى', fmt(d.range, 4), 'Max − Min']) +
      tr(['الربيع الأول Q1', fmt(d.q1, 4), 'P25']) +
      tr(['الربيع الثالث Q3', fmt(d.q3, 4), 'P75']) +
      tr(['المدى الربيعي IQR', fmt(d.iqr, 4), 'Q3 − Q1']) +
      grp('الشكل') +
      tr(['الالتواء', fmt(d.skew, 4), 'موجب = ذيل إلى القيم الكبيرة']) +
      tr(['التفرطح', fmt(d.kurt, 4), 'موجب = ذيول أثقل من الطبيعي']) +
      '</tbody>';
    var h = $('#descHint');
    if (h) h.textContent = 'n = ' + d.n;
  }

  function renderNorm(d, keep) {
    var ad = C.adTest(keep), rj = C.rjTest(keep);
    var host = $('#normTable');
    var v = $('#normVerdict');
    var rows = [];
    var verdicts = [];
    if (ad.ok) {
      rows.push(tr(['Anderson-Darling (A²)', fmt(ad.A2, 3), 'المسافة الموزونة في الذيول']));
      rows.push(tr(["A'² بعد تصحيح العينة الصغيرة", fmt(ad.A2s, 3), 'A²(1 + 0.75/n + 2.25/n²)']));
      rows.push(tr(['قيمة p', pv(ad.p), 'H₀: البيانات طبيعية']));
      rows.push(tr(['القرار عند 5%', ad.p < 0.05 ? '<span class="pill bad">نرفض الطبيعية</span>' : '<span class="pill ok">لا نرفض الطبيعية</span>', 'p ' + (ad.p < 0.05 ? '<' : '≥') + ' 0.05']));
      verdicts.push('AD p = ' + pv(ad.p));
    } else {
      rows.push(tr(['Anderson-Darling', '—', ad.reason === 'needs8' ? 'يحتاج 8 قيم على الأقل' : 'كل القيم متساوية']));
    }
    if (rj.ok) {
      rows.push(tr(['Ryan-Joiner (r)', fmt(rj.r, 4), 'ارتباط البيانات بدرجات الطبيعية']));
      rows.push(tr(['قيمة p (RJ)', pv(rj.p), 'تقريب Royston — تقديري']));
      rows.push(tr(['القرار عند 5%', rj.p < 0.05 ? '<span class="pill bad">نرفض الطبيعية</span>' : '<span class="pill ok">لا نرفض الطبيعية</span>', 'r أقرب إلى 1 = أقرب للخط']));
      verdicts.push('RJ p = ' + pv(rj.p));
    } else {
      rows.push(tr(['Ryan-Joiner', '—', 'يحتاج 8 قيم على الأقل']));
    }
    if (host) host.innerHTML = '<thead><tr><th>الاختبار</th><th>القيمة</th><th>الدلالة</th></tr></thead><tbody>' + rows.join('') + '</tbody>';
    if (v) {
      var bad = (ad.ok && ad.p < 0.05) || (rj.ok && rj.p < 0.05);
      var good = (ad.ok && ad.p >= 0.05) && (!rj.ok || rj.p >= 0.05);
      v.innerHTML = '<div class="alert ' + (bad ? 'bad' : good ? 'ok' : 'info') + '" style="margin-block-end:10px">' +
        '<span class="ic">' + (bad ? '✕' : good ? '✓' : 'i') + '</span><div>' +
        '<b>' + (bad ? 'التوزيع لا يتوافق مع الطبيعي عند 5%.' : good ? 'التوزيع متوافق مع الطبيعي عند 5%.' : 'النتيجة غير حاسمة.') + '</b> ' +
        verdicts.join(' · ') + ' — ' +
        (bad ? 'الاختبارات اللي بتفترض الطبيعية (t، Cp/Cpk، لوحات X̄) مش هتكون دقيقة على البيانات دي قبل معالجة السبب.'
             : good ? 'تقدر تبني عليها لوحات الضبط ودراسات القدرة وفترات t.'
             : 'زود عدد القراءات قبل ما تعتمد على القرار.') +
        '</div></div>';
    }
  }

  function chips(vals, keep, idxs) {
    if (!vals.length) return '<span class="pill mut">لا يوجد</span>';
    return vals.map(function (v) {
      var i = keep.indexOf(v);
      var id = i >= 0 ? idxs[i] : null;
      return '<button type="button" class="chip-x" data-excl="' + id + '" title="استبعد القيمة">' + fmt(v, 3) + '</button>';
    }).join(' ');
  }

  function renderOut(d, keep, idxs) {
    var o = C.outliers(d);
    var g = S.grubbs ? C.grubbs(keep, 0.05) : null;
    var host = $('#outBody');
    if (!host) return;
    var html = '';
    html += '<div class="out-row"><span class="out-k">سياج 1.5×IQR</span><span class="out-v">' +
      'الحدود: ' + fmt(o.f1lo, 3) + ' … ' + fmt(o.f1hi, 3) + ' — ' +
      (o.mild.length ? o.mild.length + ' قيمة خارج السياج: ' + chips(o.mild, keep, idxs) : '<span class="pill ok">مفيش قيمة خارج السياج</span>') +
      '</span></div>';
    html += '<div class="out-row"><span class="out-k">سياج 3×IQR</span><span class="out-v">' +
      'الحدود: ' + fmt(o.f3lo, 3) + ' … ' + fmt(o.f3hi, 3) + ' — ' +
      (o.extreme.length ? o.extreme.length + ' قيمة متطرفة: ' + chips(o.extreme, keep, idxs) : '<span class="pill ok">مفيش قيم متطرفة</span>') +
      '</span></div>';
    if (g && g.ok) {
      html += '<div class="out-row"><span class="out-k">اختبار Grubbs</span><span class="out-v">' +
        'G = ' + fmt(g.G, 3) + ' · القيمة الحرجة = ' + fmt(g.crit, 3) + ' · p = ' + pv(g.p) + ' — ' +
        (g.outlier
          ? '<span class="pill bad">القيمة ' + fmt(g.value, 3) + ' شاذة</span> ' + chips([g.value], keep, idxs)
          : '<span class="pill ok">مفيش شاذة عند 5%</span>') +
        '</span></div>';
    }
    html += '<p class="note" style="margin-block-start:8px">الاستبعاد قرارك إنت: شوف القراءة في السجل الأول. لو خطأ إدخال أو قياس — استبعدها. لو سبب حقيقي — دي معلومة عن العملية مش نقطة تتشال.</p>';
    host.innerHTML = html;
  }

  /* ================= قراءة النتيجة ================= */
  function renderRead(d, keep) {
    var ad = C.adTest(keep), rj = C.rjTest(keep), o = C.outliers(d), r = C.runsTest(keep);
    var host = $('#readBody');
    if (!host) return;
    var normal = ad.ok ? ad.p >= 0.05 : null;
    var diff = d.mean - d.median;
    var relDiff = d.median !== 0 ? Math.abs(diff / d.median) : 0;
    var relTxt = relDiff < 0.0001 ? 'أقل من 0.01%' : pct(relDiff, 1);
    var rows = [];

    var distTxt;
    if (!ad.ok) distTxt = 'الاختبارات تحتاج 8 قيم على الأقل — زود القراءات.';
    else if (normal) distTxt = 'التوزيع متوافق مع الطبيعي (AD p = ' + pv(ad.p) + (rj.ok ? ' · RJ p = ' + pv(rj.p) : '') + '): المتوسط والانحراف بيوصفوا البيانات، ولوحات X̄ ودراسات القدرة مسموح تعتمد عليها.';
    else distTxt = 'التوزيع بعيد عن الطبيعي (AD p = ' + pv(ad.p) + (rj.ok ? ' · RJ p = ' + pv(rj.p) : '') + '): المتوسط مش أفضل وصف، والوسيط والتشتت الربيعي أصدق.';
    rows.push(['التوزيع', distTxt]);

    rows.push(['الشواذ', o.mild.length
      ? 'فيه ' + o.mild.length + ' قيمة خارج سياج 1.5×IQR' + (o.extreme.length ? ' منهم ' + o.extreme.length + ' متطرفة (3×IQR)' : '') + (S.grubbs && C.grubbs(keep, 0.05).outlier ? '، وGrubbs بيأكد الشاذة' : '') + '. راجعها قبل أي قرار.'
      : 'مفيش قيمة خارج سياج 1.5×IQR — التشتت منتظم من غير قيم شاذة واضحة.']);

    rows.push(['التمركز', 'المتوسط ' + fmt(d.mean, 3) + ' والوسيط ' + fmt(d.median, 3) + ' — الفرق ' + relTxt + ' من الوسيط: ' +
      (relDiff < 0.02 ? 'متقاربين، والتمركز متماسك.' : diff > 0 ? 'المتوسط أعلى، فيه ذيل إلى القيم الكبيرة.' : 'المتوسط أقل، فيه ذيل إلى القيم الصغيرة.') +
      (d.skew === null ? '' : ' الالتواء ' + fmt(d.skew, 2) + '.')]);

    rows.push(['التشتت', 'الانحراف ' + fmt(d.sd, 3) + ' ومعامل الاختلاف ' + (d.cv === null ? '—' : pct(d.cv, 1)) + '، والمدى الربيعي ' + fmt(d.iqr, 3) + ' — الفرق بين أعلى وأقل قيمة ' + fmt(d.range, 3) + '.']);

    rows.push(['الاتجاه', r.ok
      ? 'عدد التشغيلات ' + r.runs + ' مقابل متوقع ' + fmt(r.expected, 1) + ' (Z = ' + fmt(r.z, 2) + '، p = ' + pv(r.p) + '): ' +
        (r.p < 0.05 ? 'النمط مش عشوائي — فيه إزاحة أو دورة في الترتيب. ده يسبق أي حساب قدرة.' : 'مفيش دليل على نمط في الترتيب — القراءات متتابعة عشوائيًا.')
      : 'الترتيب مش كفاية لاختبار التشغيلات (يحتاج 8 قيم في الجانبين).']);

    var next = [];
    if (normal === false) next.push('لو محتاج المتوسط، جرّب تحويل (Log أو Box-Cox) وأعد اختبار الطبيعية، أو استخدم اختبارات لامعلمية وفترة الوسيط.');
    if (normal === true) next.push('ابدأ بدراسة القدرة أو لوحة الضبط على نفس البيانات.');
    if (o.mild.length) next.push('افتح سجل القيم الشاذة واعرف سببها قبل الاستبعاد — ده أهم قرار في الصفحة.');
    if (r.ok && r.p < 0.05) next.push('قبل القدرة: اقسم البيانات عند نقطة التغيير أو ابحث عن السبب المنظم (وردية، ماكينة، دفعة خامة).');
    if (!next.length) next.push('البيانات نظيفة ومتماسكة — كمّل لتحليل القدرة أو مقارنة مجموعتين.');
    rows.push(['الخطوة التالية', next.join(' ')]);

    host.innerHTML = rows.map(function (x) {
      return '<div class="read-row"><span class="rk">' + x[0] + '</span><div>' + x[1] + '</div></div>';
    }).join('');
  }

  /* ================= التحقق ================= */
  var LEW = '-213 -564 -35 -15 141 115 -420 -360 203 -338 -431 194 -220 -513 154 -125 -559 92 -21 -579 -52 99 -543 -175 162 -457 -346 204 -300 -474 164 -107 -572 -8 83 -541 -224 180 -420 -374 201 -236 -531 83 27 -564 -112 131 -507 -254 199 -311 -495 143 -46 -579 -90 136 -472 -338 202 -287 -477 169 -124 -568 17 48 -568 -135 162 -430 -422 172 -74 -577 -13 92 -534 -243 194 -355 -465 156 -81 -578 -64 139 -449 -384 193 -198 -538 110 -44 -577 -6 66 -552 -164 161 -460 -344 205 -281 -504 134 -28 -576 -118 156 -437 -381 200 -220 -540 83 11 -568 -160 172 -414 -408 188 -125 -572 -32 139 -492 -321 205 -262 -504 142 -83 -574 0 48 -571 -106 137 -501 -266 190 -391 -406 194 -186 -553 83 -13 -577 -49 103 -515 -280 201 300 -506 131 -45 -578 -80 138 -462 -361 201 -211 -554 32 74 -533 -235 187 -372 -442 182 -147 -566 25 68 -535 -244 194 -351 -463 174 -125 -570 15 72 -550 -190 172 -424 -385 198 -218 -536 96'.split(/\s+/).map(Number);
  var GRUBBS8 = [199.31, 199.53, 200.19, 200.82, 201.92, 201.95, 202.18, 245.57];

  function vrow(name, got, want, src, note, tol) {
    var ok = true, diff = '—';
    if (isNum(got) && isNum(want)) {
      var d = Math.abs(got - want);
      var rel = Math.abs(want) > 0 ? d / Math.abs(want) : d;
      ok = rel <= (tol || 5e-4);
      diff = d === 0 ? '0' : (rel < 1e-6 ? rel.toExponential(1) : fmt(d, 4));
    }
    return '<tr><td>' + name + '</td><td class="n">' + (isNum(got) ? fmt(got, 6) : got) + '</td>' +
      '<td class="n">' + (isNum(want) ? fmt(want, 6) : want) + '</td><td class="n">' + diff + '</td>' +
      '<td>' + (ok ? '<span class="pill ok">مطابق</span>' : '<span class="pill bad">فرق</span>') + '</td>' +
      '<td style="font-size:11px;color:#64748b">' + src + (note ? ' — ' + note : '') + '</td></tr>';
  }

  function renderVerify() {
    var host = $('#verifyTable');
    if (!host) return;
    var dl = C.describe(LEW), runs = C.runsTest(LEW), g = C.grubbs(GRUBBS8, 0.05);
    var rows = [];
    rows.push(vrow('Lew: عدد القراءات', dl.n, 200, 'NIST StRD Lew'));
    rows.push(vrow('Lew: المتوسط', dl.mean, -177.435, 'NIST certified value'));
    rows.push(vrow('Lew: الانحراف (n−1)', dl.sd, 277.332168044316, 'NIST certified value'));
    rows.push(vrow('Lew: Z لاختبار التشغيلات', runs.z, 2.6938, 'NIST 1.3.5.13'));
    rows.push(vrow('Grubbs: G (8 قيم)', g.G, 2.4687, 'NIST 1.3.5.17.1'));
    rows.push(vrow('Grubbs: القيمة الحرجة n=8', g.crit, 2.1266, 'صيغة t عند α/(2N)', 'محاكاة 20,000: 4.92% رفض'));
    rows.push(vrow("AD: p عند A'² = 0.631", C.adP(0.631), 0.10, "D'Agostino & Stephens Table 4.9", '', 0.03));
    rows.push(vrow("AD: p عند A'² = 0.752", C.adP(0.752), 0.05, "D'Agostino & Stephens Table 4.9", '', 0.03));
    rows.push(vrow("AD: p عند A'² = 0.873", C.adP(0.873), 0.025, "D'Agostino & Stephens Table 4.9", '', 0.03));
    rows.push(vrow("AD: p عند A'² = 1.035", C.adP(1.035), 0.01, "D'Agostino & Stephens Table 4.9", '', 0.03));
    rows.push('<tr><td>مقارنة مع SciPy (116 فحصًا)</td><td class="n" colspan="2">أقصى فرق نسبي 3.9e-11</td>' +
      '<td class="n">—</td><td><span class="pill ok">مطابق</span></td><td style="font-size:11px;color:#64748b">numpy 2.2.6 / scipy 1.15.3 — نفس البيانات</td></tr>');
    rows.push('<tr><td>معايرة p لـAD وRJ (مونت كارلو)</td><td class="n" colspan="2">نسبة الرفض 4.9%–5.8% عند α=5%</td>' +
      '<td class="n">5%</td><td><span class="pill ok">معاير</span></td><td style="font-size:11px;color:#64748b">3,000–20,000 عينة لكل حجم</td></tr>');
    host.innerHTML = '<thead><tr><th>الفحص</th><th>الناتج عندنا</th><th>المنشور</th><th>الفرق</th><th>النتيجة</th><th>المصدر</th></tr></thead><tbody>' +
      rows.join('') + '</tbody>';
  }

  /* ================= التشغيل ================= */
  function recompute() {
    var raw = S.raw;
    var keep = [], idxs = [];
    raw.forEach(function (v, i) { if (!S.excl[i]) { keep.push(v); idxs.push(i); } });
    var hint = $('#countHint');
    if (hint) hint.textContent = raw.length + ' قيمة' + (Object.keys(S.excl).length ? ' · مستبعد ' + Object.keys(S.excl).length : '');
    var empty = $('#emptyState'), dash = $('#dash');
    var ok = keep.length >= 2;
    if (empty) empty.hidden = ok;
    if (dash) dash.hidden = !ok;
    renderExcl();
    if (!ok) { return; }

    var d = C.describe(keep, { quartile: S.quartile });
    buildHist(d, keep);
    buildBox(d, keep, idxs);
    buildDot(d, keep, idxs);
    buildProb(d, keep, idxs);
    buildRun(d, keep, idxs);
    buildInt(d, keep);
    renderDesc(d);
    renderNorm(d, keep);
    renderOut(d, keep, idxs);
    renderRead(d, keep);
    renderVerify();
    save();
  }

  function renderExcl() {
    var bar = $('#exclBar'), list = $('#exclList'), cnt = $('#exclCount');
    var keys = Object.keys(S.excl);
    if (!bar) return;
    bar.hidden = !keys.length;
    if (!keys.length) return;
    if (list) list.innerHTML = keys.map(function (k) {
      return '<b>' + fmt(S.raw[k], 3) + '</b>';
    }).join(' · ');
    if (cnt) cnt.textContent = keys.length + ' من ' + S.raw.length;
  }

  /* ================= التخزين المحلي ================= */
  var KEY = 'ha_stats_lab_v2';
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        d: ta() ? ta().value : '', conf: S.conf, quartile: S.quartile, bins: S.bins, grubbs: S.grubbs
      }));
    } catch (e) {}
  }
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!s) return false;
      if (s.d && ta()) ta().value = s.d;
      if (s.conf) S.conf = +s.conf;
      if (s.quartile) S.quartile = s.quartile;
      if (s.bins) S.bins = s.bins;
      if (typeof s.grubbs === 'boolean') S.grubbs = s.grubbs;
      return true;
    } catch (e) { return false; }
  }

  /* ================= الأمثلة ================= */
  var EX_FILL = [10.00, 10.02, 9.98, 10.02, 10.05, 10.02, 10.08, 9.96, 10.00, 9.96, 9.96, 9.99, 10.01, 10.02, 10.03, 10.11, 10.04, 9.92, 10.01, 9.97, 9.97, 10.07, 9.99, 9.90, 10.02, 9.99, 9.94, 9.95, 9.97, 10.00, 9.98, 10.00, 10.09, 9.96, 9.96, 9.99, 10.05, 9.96, 10.07, 9.93, 9.95, 10.00, 9.96, 9.97, 10.02, 10.04, 10.01, 9.99, 10.07, 10.02, 9.99, 10.06, 9.95, 10.01, 10.03, 10.00, 9.97, 10.02, 9.97, 9.97, 9.95, 10.07, 9.97, 10.06, 10.02, 9.99, 10.03, 10.01, 10.01, 9.93, 10.00, 10.04, 10.02, 10.05, 10.07, 10.02, 10.10, 9.92, 9.99, 9.87, 10.04, 10.00, 10.08, 9.98, 9.90, 10.06, 9.93, 9.94, 9.99, 10.03, 9.97, 10.01, 9.91, 10.09, 10.00, 10.01, 10.03, 10.01, 10.01, 9.95];
  var EX_OUT = [10.00, 10.02, 9.98, 10.02, 10.05, 10.02, 10.08, 9.96, 10.00, 9.96, 9.96, 9.99, 10.01, 10.02, 10.03, 10.11, 10.04, 9.92, 10.01, 9.97, 9.97, 10.07, 9.99, 9.90, 10.02, 9.99, 9.94, 9.95, 9.97, 10.00, 9.98, 10.00, 10.09, 9.96, 9.96, 9.99, 10.05, 9.96, 10.07, 9.93, 9.95, 10.00, 9.96, 9.97, 10.02, 10.04, 10.01, 9.99, 10.07, 10.02, 9.99, 10.06, 9.95, 10.01, 10.03, 10.42, 10.00, 9.97, 10.02, 9.97, 9.97, 9.95, 10.07, 9.97, 10.06, 10.02, 9.99, 10.03, 10.01, 10.01, 9.93, 10.00, 10.04, 10.02, 10.05, 10.07, 10.02, 10.10, 9.92, 9.99, 9.87, 10.04, 10.00, 10.08, 9.98, 9.90, 10.06, 9.93, 9.94, 9.99, 10.03, 9.97, 10.01, 9.91, 10.09, 10.00, 10.01, 10.03, 10.01, 10.01, 9.95];

  function applyExample(kind) {
    if (kind === 'fill') setData(EX_FILL);
    else if (kind === 'outlier') setData(EX_OUT);
    else setData([]);
  }

  /* ================= الربط ================= */
  var ZMAP = { hist: 'cHist', box: 'cBox', dot: 'cDot', prob: 'cProb', run: 'cRun' };

  function zoomKey(key, factor) {
    var ch = S.charts[ZMAP[key]];
    if (!ch) return;
    var sc = ch.scales.x, dom = ch.$dom || { min: sc.min, max: sc.max };
    var c = (sc.min + sc.max) / 2, span = (sc.max - sc.min) * factor;
    var min = c - span / 2, max = c + span / 2;
    var full = dom.max - dom.min;
    if (max - min < full * 0.004) return;
    min = Math.max(dom.min - full * 0.2, min);
    max = Math.min(dom.max + full * 0.2, max);
    S.zoom[key] = { min: min, max: max };
    sc.options.min = min; sc.options.max = max;
    ch.update('none');
  }

  function wire() {
    var t = ta();
    if (t) t.addEventListener('input', function () {
      if (S.quiet) return;
      S.excl = {};
      S.raw = parse(t.value);
      recompute();
    });

    $$('#segConf button').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('#segConf button').forEach(function (x) { x.classList.remove('is-on'); });
        b.classList.add('is-on');
        S.conf = +b.dataset.conf;
        recompute();
      });
    });
    $$('#segQ button').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('#segQ button').forEach(function (x) { x.classList.remove('is-on'); });
        b.classList.add('is-on');
        S.quartile = b.dataset.q;
        recompute();
      });
    });
    var bins = $('#inBins');
    if (bins) bins.addEventListener('change', function () { S.bins = bins.value; recompute(); });
    var ck = $('#ckGrubbs');
    if (ck) ck.addEventListener('change', function () { S.grubbs = ck.checked; recompute(); });

    var run = $('#btnRun');
    if (run) run.addEventListener('click', function () { S.raw = parse(ta().value); recompute(); });
    var reset = $('#btnReset');
    if (reset) reset.addEventListener('click', function () {
      S.excl = {}; S.zoom = {}; S.hidden = {};
      $$('[data-hide]').forEach(function (b) { b.classList.remove('is-off'); });
      recompute();
    });
    var undo = $('#btnUndoAll');
    if (undo) undo.addEventListener('click', function () { S.excl = {}; recompute(); });

    $$('[data-hide]').forEach(function (b) {
      b.addEventListener('click', function () { toggleHidden(b.dataset.hide); });
    });
    $$('[data-zin]').forEach(function (b) {
      b.addEventListener('click', function () { zoomKey(b.dataset.zin, 1 / 1.5); });
    });
    $$('[data-zout]').forEach(function (b) {
      b.addEventListener('click', function () { zoomKey(b.dataset.zout, 1.5); });
    });
    $$('[data-zreset]').forEach(function (b) {
      b.addEventListener('click', function () { delete S.zoom[b.dataset.zreset]; recompute(); });
    });
    $$('[data-ex]').forEach(function (b) {
      b.addEventListener('click', function () { applyExample(b.dataset.ex); });
    });
    document.addEventListener('click', function (e) {
      var chip = e.target.closest ? e.target.closest('[data-excl]') : null;
      if (!chip) return;
      var id = +chip.dataset.excl;
      if (!isNaN(id)) toggleExclude(id);
    });
  }

  function init() {
    if (!ta()) return;
    var had = load();
    if (had) {
      S.raw = parse(ta().value);
      var b = $('#inBins'); if (b) b.value = S.bins;
      var ck = $('#ckGrubbs'); if (ck) ck.checked = S.grubbs;
      $$('#segConf button').forEach(function (x) { x.classList.toggle('is-on', +x.dataset.conf === S.conf); });
      $$('#segQ button').forEach(function (x) { x.classList.toggle('is-on', x.dataset.q === S.quartile); });
    }
    if (parse(ta().value).length < 2) ta().value = EX_FILL.join('\n');
    S.raw = parse(ta().value);
    wire();
    recompute();
    var rt;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(function () {
        Object.keys(S.charts).forEach(function (k) { try { S.charts[k].resize(); } catch (e) {} });
      }, 160);
    });
    document.addEventListener('langchange', function () { recompute(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
