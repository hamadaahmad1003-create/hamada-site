/*!
 * track-core.js — case tracker engine (lab-track)
 * Pure functions, no DOM: window.TrackCore / module.exports.
 *
 * A case is { id, cat, owner, sev, opened, closed, due, note } with dates as
 * 'YYYY-MM-DD'. Everything here is computed from those rows:
 *   summary      open / closed / overdue, median and P90 resolution days,
 *                on-time share against the due date, throughput, arrival rate
 *                and Little's law (L = lambda x W)
 *   pareto       cases and open days by category
 *   aging        open-case age buckets
 *   weekly       closures per week with c-chart limits
 *   sla          share inside the SLA with a Wilson interval and a one-sided
 *                binomial test against a target
 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.TrackCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function day(s) {
    if (!s) return NaN;
    var p = String(s).slice(0, 10).split('-');
    if (p.length !== 3) return NaN;
    var d = Date.UTC(+p[0], +p[1] - 1, +p[2]);
    return isFinite(d) ? d : NaN;
  }
  function days(a, b) { return (b - a) / 86400000; }
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : NaN; }
  function mean(a) { return a.length ? a.reduce(function (s, v) { return s + v; }, 0) / a.length : NaN; }
  function sd(a) {
    if (a.length < 2) return NaN;
    var m = mean(a);
    return Math.sqrt(a.reduce(function (s, v) { return s + (v - m) * (v - m); }, 0) / (a.length - 1));
  }
  function quantile(a, q) {
    if (!a.length) return NaN;
    var b = a.slice().sort(function (x, y) { return x - y; });
    var pos = (b.length - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos);
    return lo === hi ? b[lo] : b[lo] + (b[hi] - b[lo]) * (pos - lo);
  }

  /* ---------- the case list ---------- */
  function normalize(rows) {
    return (rows || []).map(function (r, i) {
      var opened = day(r.opened), closed = day(r.closed), due = day(r.due);
      return {
        i: i, id: String(r.id || '').trim() || ('C-' + (i + 1)),
        cat: String(r.cat || '').trim() || '—',
        owner: String(r.owner || '').trim() || '—',
        sev: String(r.sev || 'medium').toLowerCase(),
        opened: opened, closed: closed, due: due,
        openRaw: r.opened || '', closedRaw: r.closed || '', dueRaw: r.due || '',
        note: r.note || ''
      };
    }).filter(function (c) { return isFinite(c.opened); });
  }

  function summary(rows, asOfRaw) {
    var cs = normalize(rows);
    var asOf = isFinite(day(asOfRaw)) ? day(asOfRaw) : (cs.length ? Math.max.apply(null, cs.map(function (c) { return isFinite(c.closed) ? c.closed : c.opened; })) : NaN);
    var open = [], closed = [], overdue = [], res = [], late = [];
    cs.forEach(function (c) {
      if (isFinite(c.closed)) {
        closed.push(c);
        var d = days(c.opened, c.closed);
        res.push(d);
        if (isFinite(c.due) && c.closed > c.due) { late.push(c); }
      } else {
        open.push(c);
        if (isFinite(c.due) && asOf > c.due) overdue.push(c);
      }
    });
    var spanDays = cs.length ? Math.max(7, days(Math.min.apply(null, cs.map(function (c) { return c.opened; })), asOf) + 1) : 0;
    var weeks = spanDays / 7;
    var throughput = weeks > 0 ? closed.length / weeks : NaN;      /* closed per week */
    var arrivals = weeks > 0 ? cs.length / weeks : NaN;           /* opened per week */
    var wip = open.length;
    var little = arrivals > 0 ? wip / arrivals : NaN;             /* implied weeks in the system */
    return {
      cases: cs, open: open, closed: closed, overdue: overdue, late: late,
      asOf: asOf, spanDays: spanDays, weeks: weeks,
      n: cs.length, nOpen: open.length, nClosed: closed.length, nOverdue: overdue.length, nLate: late.length,
      medianRes: quantile(res, 0.5), p90Res: quantile(res, 0.9), meanRes: mean(res), sdRes: sd(res),
      throughput: throughput, arrivals: arrivals, wip: wip, littleWeeks: little,
      onTime: closed.length ? (closed.length - late.length) / closed.length : null,
      openAge: open.map(function (c) { return days(c.opened, asOf); })
    };
  }

  function pareto(rows, asOfRaw) {
    var s = summary(rows, asOfRaw);
    var by = {};
    s.cases.forEach(function (c) {
      var k = c.cat;
      if (!by[k]) by[k] = { cat: k, n: 0, open: 0, days: 0 };
      by[k].n++;
      if (!isFinite(c.closed)) by[k].open++;
      by[k].days += isFinite(c.closed) ? days(c.opened, c.closed) : days(c.opened, s.asOf);
    });
    var rowsOut = Object.keys(by).map(function (k) { return by[k]; })
      .sort(function (a, b) { return b.days - a.days || b.n - a.n; });
    var total = rowsOut.reduce(function (a, r) { return a + r.days; }, 0);
    var cum = 0;
    rowsOut.forEach(function (r) {
      r.share = total > 0 ? r.days / total : 0;
      cum += r.share;
      r.cum = cum;
    });
    var eighty = rowsOut.filter(function (r) { return r.cum <= 0.8; }).length || 1;
    return { rows: rowsOut, total: total, top: rowsOut.slice(0, 5), count80: eighty };
  }

  function aging(rows, asOfRaw) {
    var s = summary(rows, asOfRaw);
    var edges = [0, 8, 15, 31, 61];
    var labels = ['0-7', '8-14', '15-30', '31-60', '61+'];
    var counts = [0, 0, 0, 0, 0];
    s.openAge.forEach(function (d) {
      var k = 4;
      for (var i = 0; i < edges.length; i++) if (d < edges[i]) { k = i; break; }
      counts[k === 0 ? 0 : k - 1]++;
    });
    return { labels: labels, counts: counts, max: Math.max.apply(null, counts.concat([1])), median: quantile(s.openAge, 0.5) };
  }

  /* closures per ISO week with c-chart limits (mean +/- 3 sqrt(mean)) */
  function weekly(rows) {
    var cs = normalize(rows).filter(function (c) { return isFinite(c.closed); });
    if (!cs.length) return { labels: [], counts: [], cl: NaN, ucl: NaN, lcl: 0 };
    var key = function (d) {
      var t = new Date(d);
      var dayNum = (t.getUTCDay() + 6) % 7;                 /* Monday = 0 */
      var monday = d - dayNum * 86400000;
      return monday;
    };
    var by = {};
    cs.forEach(function (c) { var k = key(c.closed); by[k] = (by[k] || 0) + 1; });
    var keys = Object.keys(by).map(Number).sort(function (a, b) { return a - b; });
    var first = keys[0], last = keys[keys.length - 1], counts = [], labels = [];
    for (var t = first; t <= last; t += 7 * 86400000) {
      counts.push(by[t] || 0);
      labels.push(new Date(t).toISOString().slice(5, 10));
    }
    var cl = mean(counts), ucl = cl + 3 * Math.sqrt(cl), lcl = Math.max(0, cl - 3 * Math.sqrt(cl));
    var out = counts.filter(function (v) { return v > ucl || v < lcl; }).length;
    return { labels: labels, counts: counts, cl: cl, ucl: ucl, lcl: lcl, out: out };
  }

  /* share of closed cases inside the SLA (due date), with a Wilson interval */
  function sla(rows, target) {
    var s = summary(rows);
    var n = s.closed.length, k = n - s.late.length;
    if (!n) return { n: 0, k: 0, p: null, lo: null, hi: null, target: target, pValue: null, ok: false };
    var p = k / n, z = 1.959963984540054, z2 = z * z;
    var den = 1 + z2 / n;
    var centre = (p + z2 / (2 * n)) / den;
    var half = z * Math.sqrt(p * (1 - p) / n + z2 / (4 * n * n)) / den;
    var lo = Math.max(0, centre - half), hi = Math.min(1, centre + half);
    /* one-sided binomial test of H0: p >= target against p < target */
    var t0 = target === undefined || target === null ? 0.9 : target;
    var pv = binomUpper(n, k, t0);
    return { n: n, k: k, p: p, lo: lo, hi: hi, target: t0, pValue: pv, ok: lo >= t0 };
  }
  /* P(X <= k) for X ~ Bin(n, p), summed in log space for stability */
  function binomUpper(n, k, p) {
    if (n > 2000) return NaN;
    var lp = Math.log(p), lq = Math.log(1 - p), s = 0;
    for (var i = 0; i <= k; i++) {
      var lc = lgamma(n + 1) - lgamma(i + 1) - lgamma(n - i + 1);
      s += Math.exp(lc + i * lp + (n - i) * lq);
    }
    return Math.min(1, Math.max(0, s));
  }
  function lgamma(x) {
    var c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
    var y = x, t = x + 5.5;
    t -= (x + 0.5) * Math.log(t);
    var ser = 1.000000000190015;
    for (var j = 0; j < 6; j++) ser += c[j] / ++y;
    return -t + Math.log(2.5066282746310005 * ser / x);
  }

  return { normalize: normalize, summary: summary, pareto: pareto, aging: aging, weekly: weekly, sla: sla,
    day: day, days: days, quantile: quantile, mean: mean, sd: sd, num: num, binomUpper: binomUpper };
});
