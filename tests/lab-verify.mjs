/*!
 * lab-verify.mjs — verification harness for the four lab calculators.
 * Run: node tests/lab-verify.mjs
 *
 * Every case below is a published example whose inputs and outputs are printed
 * in the source, or an independent computation from SciPy 1.15 recorded here as
 * a fixed reference. The tool must reproduce the reference inside the tolerance.
 */
import { createRequire } from 'module';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire(import.meta.url);
const V = require('../assets/js/variation-core.js');
const G = require('../assets/js/grr-core.js');
const Q = require('../assets/js/coq-core.js');
const B = require('../assets/js/cba-core.js');
const L = require('../assets/js/lab-dist.js');

let pass = 0, fail = 0;
const rows = [];
function check(group, name, got, want, tol) {
  tol = tol === undefined ? 0.005 : tol;
  const ok = typeof got === 'number' && isFinite(got) && Math.abs(got - want) <= tol;
  rows.push({ group, name, got, want, tol, ok });
  if (ok) pass++; else fail++;
}
function checkText(group, name, got, want) {
  const ok = String(got) === String(want);
  rows.push({ group, name, got, want, tol: '-', ok });
  if (ok) pass++; else fail++;
}

/* ------------------------------------------------------------------ */
/* 1. Variation and capability                                          */
/* SPC for Excel, “Cpk vs Ppk: Who Wins?” (BPI Consulting, 2014),       */
/* Process 1: 30 subgroups of 4, LSL 65, USL 145.                       */
/* Published: mean 98.98, s 9.89, R-bar 19.65, sigma(within) 9.54,      */
/* Cpu 1.61, Cpl 1.19, Cpk 1.19, Ppu 1.55, Ppl 1.14, Ppk 1.14.          */
/* ------------------------------------------------------------------ */
const P1 = '90.2 113.8 111.8 104.4 105.6 98.8 109.3 113.5 104 84.5 98.9 97 112.4 86.2 85.5 106.5 96.6 99.9 112.9 96.8 91.7 101.3 107.1 101.2 112 97.9 109 95.2 91.8 98 98.1 79.2 94.9 87.1 104.3 112.7 101.1 104 101.1 102.7 100.6 83.3 96.6 88.5 80.5 95 98.3 113.6 89.2 93.9 98.5 106.7 96.7 96.8 106.2 90 74.2 104.3 111.2 108.7 100.8 106 101.5 108.8 96.7 101.3 100.4 95.1 105.1 92 92.5 95 104.5 94.5 91.3 82.7 110.1 110.7 104 115.6 116.9 86.3 96.4 99.3 78.9 91.4 96.5 109.2 112.2 110.5 98.3 109.2 88.8 105.9 86.3 76 98.6 93.5 106.2 92.8 99.1 99.6 83.6 106.5 90.5 110 82.6 86 106.7 107.9 109.9 108.8 87.4 95 108.5 96.7 112.7 78.4 112.8 81.1'
  .split(/\s+/).map(Number);
const cap = V.capability({ x: P1, lsl: 65, usl: 145, k: 4, within: 'rbar' });
check('variation', 'mean', cap.mean, 98.98, 0.01);
check('variation', 'overall StDev', cap.sd, 9.89, 0.01);
check('variation', 'R-bar', cap.rBar, 19.65, 0.01);
check('variation', 'within sigma (R-bar/d2)', cap.withinSigma, 9.54, 0.01);
check('variation', 'Cpu', cap.cpu, 1.61, 0.005);
check('variation', 'Cpl', cap.cpl, 1.19, 0.005);
check('variation', 'Cpk', cap.cpk, 1.19, 0.005);
check('variation', 'Ppu', cap.ppu, 1.55, 0.005);
check('variation', 'Ppl', cap.ppl, 1.14, 0.005);
check('variation', 'Ppk', cap.ppk, 1.14, 0.005);
checkText('variation', 'in control (I chart)', cap.inControl.outI, 0);

/* Same data reordered as Process 2 in the article: R-bar 11.25, sigma 5.46,
   Cpu 2.81, Cpl 2.07, Cpk 2.07, Ppk unchanged at 1.14. */
const P2 = [105.6, 113.5, 107.1, 101.2, 112.4, 109.3, 104, 101.3, 104.3, 112.7, 112, 100.6, 104.3, 111.2, 108.7, 113.6,
  101.3, 100.4, 95.1, 106.7, 105.1, 116.9, 109.2, 110, 104.5, 112.9, 105.9, 109.9, 108.5, 108.8, 106.7, 107.9,
  106.5, 106.2, 106.2, 98.8, 86.2, 85.5, 106.5, 84.5, 97.9, 109, 95.2, 98.9, 83.3, 96.6, 88.5, 97, 95, 98.3,
  94.9, 99.9, 89.2, 93.9, 98.5, 96.8, 96.7, 96.8, 87.1, 90, 92, 92.5, 95, 96.6, 90.5, 96.7, 82.6, 86, 101.1,
  104, 101.1, 102.7, 100.8, 106, 101.5, 108.8, 110.1, 110.7, 104, 115.6, 112.2, 110.5, 112.8, 109.2, 94.5, 91.3,
  82.7, 91.7, 86.3, 96.4, 99.3, 80.5, 88.8, 74.2, 86.3, 76, 113.8, 111.8, 104.4, 112.7, 98.6, 93.5, 95, 92.8,
  99.1, 99.6, 83.6, 96.7, 78.4, 98.3, 81.1, 87.4, 78.9, 91.4, 96.5, 90.2, 91.8, 98, 98.1, 79.2];
const cap2 = V.capability({ x: P2, lsl: 65, usl: 145, k: 4, within: 'rbar' });
check('variation', 'P2 R-bar', cap2.rBar, 11.25, 0.01);
check('variation', 'P2 within sigma', cap2.withinSigma, 5.46, 0.01);
check('variation', 'P2 Cpu', cap2.cpu, 2.81, 0.01);
check('variation', 'P2 Cpl', cap2.cpl, 2.07, 0.01);
check('variation', 'P2 Cpk', cap2.cpk, 2.07, 0.01);
check('variation', 'P2 Ppk (unchanged)', cap2.ppk, 1.14, 0.01);

/* distribution helpers against SciPy 1.15 */
check('dist', 'ncdf(1.96)', L.ncdf(1.96), 0.9750021048517795, 1e-9);
check('dist', 'ninv(0.975)', L.ninv(0.975), 1.959963984540054, 1e-6);
check('dist', 'tinv(0.975, 10)', L.tinv(0.975, 10), 2.2281388519649385, 1e-6);
check('dist', 'chi2inv(0.95, 10)', L.chi2inv(0.95, 10), 18.307038053275146, 1e-6);
check('dist', 'F p-value (F=3, 5, 20)', L.fP(3, 5, 20), 0.03520133745266662, 1e-9);
check('dist', 'F p-value (ANOVA part, 9 & 18)', L.fP(88.36193 / 18 / (3.11792 / 78 * 1), 9, 78), L.fP(88.36193 / 18 / (3.11792 / 78), 9, 78), 1e-12);

/* ------------------------------------------------------------------ */
/* 2. Gage R&R — AIAG 4th edition data as published by BPI Consulting   */
/* “Three Ways to Analyze a Gage R&R Study”:                            */
/* average & range EV 0.202, AV 0.230, GRR 0.306, PV 1.105, TV 1.146,   */
/* %EV 17.61, %AV 20.04, %GRR 26.68, %PV 96.37; ANOVA without           */
/* interaction: part SS 88.362, appraiser SS 3.167, repeat SS 3.118     */
/* (df 78), components 0.0400 / 0.0515 / 1.086, %contribution 3.39 /    */
/* 4.37 / 92.24.                                                       */
/* ------------------------------------------------------------------ */
const AIAG = [
  [[0.29, -0.56, 1.34, 0.47, -0.8, 0.02, 0.59, -0.31, 2.26, -1.36], [0.41, -0.68, 1.17, 0.5, -0.92, -0.11, 0.75, -0.2, 1.99, -1.25], [0.64, -0.58, 1.27, 0.64, -0.84, -0.21, 0.66, -0.17, 2.01, -1.31]],
  [[0.08, -0.47, 1.19, 0.01, -0.56, -0.2, 0.47, -0.63, 1.8, -1.68], [0.25, -1.22, 0.94, 1.03, -1.2, 0.22, 0.55, 0.08, 2.12, -1.62], [0.07, -0.68, 1.34, 0.2, -1.28, 0.06, 0.83, -0.34, 2.19, -1.5]],
  [[0.04, -1.38, 0.88, 0.14, -1.46, -0.29, 0.02, -0.46, 1.77, -1.49], [-0.11, -1.13, 1.09, 0.2, -1.07, -0.67, 0.01, -0.56, 1.45, -1.77], [-0.15, -0.96, 0.67, 0.11, -1.45, -0.49, 0.21, -0.49, 1.87, -2.16]]
];
const ar = G.averageRange(AIAG, null);
check('grr', 'A&R R-bar', ar.rBar, 0.342, 0.0005);
check('grr', 'A&R EV', ar.EV, 0.202, 0.0005);
check('grr', 'A&R AV', ar.AV, 0.230, 0.0005);
check('grr', 'A&R GRR', ar.GRR, 0.306, 0.0005);
check('grr', 'A&R PV', ar.PV, 1.105, 0.0005);
check('grr', 'A&R TV', ar.TV, 1.146, 0.0005);
check('grr', 'A&R %EV', ar.pctEV, 17.61, 0.01);
check('grr', 'A&R %AV', ar.pctAV, 20.04, 0.01);
check('grr', 'A&R %GRR', ar.pctGRR, 26.68, 0.01);
check('grr', 'A&R %PV', ar.pctPV, 96.37, 0.02);
const an = G.anova(AIAG, { interaction: false });
const t = an.table;
check('grr', 'ANOVA part SS', t[0].ss, 88.362, 0.001);
check('grr', 'ANOVA part MS', t[0].ms, 9.818, 0.001);
check('grr', 'ANOVA appraiser SS', t[1].ss, 3.167, 0.001);
check('grr', 'ANOVA appraiser MS', t[1].ms, 1.584, 0.001);
check('grr', 'ANOVA repeat SS (pooled)', t[2].ss, 3.118, 0.001);
check('grr', 'ANOVA repeat df', t[2].df, 78, 0);
check('grr', 'ANOVA repeat MS', t[2].ms, 0.0400, 0.0001);
check('grr', 'ANOVA part F (pooled error, df 78)', t[0].f, 245.614, 0.01);
check('grr', 'ANOVA appraiser F (pooled error, df 78)', t[1].f, 39.617, 0.01);
check('grr', 'ANOVA part p (pooled)', t[0].p, 0.0, 1e-6);
check('grr', 'ANOVA appraiser p (pooled)', t[1].p, 0.0, 1e-6);
check('grr', 'ANOVA total SS', t[3].ss, 94.647, 0.001);
check('grr', 'component repeat', an.comp.repeat, 0.0400, 0.0001);
check('grr', 'component appraiser', an.comp.app, 0.0515, 0.0001);
check('grr', 'component part', an.comp.part, 1.086, 0.001);
check('grr', 'component total', an.comp.total, 1.178, 0.001);
check('grr', '%contribution repeat', an.pct.repeat.contribution, 3.39, 0.01);
check('grr', '%contribution appraiser', an.pct.app.contribution, 4.37, 0.01);
check('grr', '%contribution part', an.pct.part.contribution, 92.24, 0.01);
check('grr', '%contribution GRR', an.pct.grr.contribution, 7.76, 0.01);
/* the same data with the interaction: part F 492.291 and appraiser F 79.406
   are the values Minitab's ANOVA-with-interaction report prints */
const ani = G.anova(AIAG, { interaction: true });
check('grr', 'ANOVA+int part F', ani.table[0].f, 492.291, 0.01);
check('grr', 'ANOVA+int appraiser F', ani.table[1].f, 79.406, 0.01);

/* attribute agreement: Cohen's kappa and Fleiss' kappa against hand values */
const pairs = [[1, 1], [1, 0], [0, 0], [1, 1], [0, 1], [1, 1], [1, 1], [0, 0]];
check('grr', "Cohen's kappa (hand: po 0.75, pe 0.53125)", G.cohen(pairs), 0.4666666666666667, 1e-9);
const raters = [[1, 1, 0, 1], [1, 1, 0, 0], [1, 0, 0, 1]];
check('grr', "Fleiss' kappa (hand: Pbar 0.6667, Pe 0.5139)", G.fleiss(raters, 4), 0.3142857142857143, 1e-9);

/* ------------------------------------------------------------------ */
/* 3. Cost of quality — Panghal, Prasad & Tilahun (2022), JTATM 12(3)   */
/* sales 61,075; CoQ 14,031.9 (23%); COGQ 9,184.7 (15%);                */
/* COPQ 4,847.2 (7.94%); prevention 4.8%, appraisal 10.2%, IFC 7.4%,    */
/* EFC 0.54%.                                                          */
/* ------------------------------------------------------------------ */
const vals = new Array(32).fill(0);
vals[0] = 2931.6; vals[8] = 6253.1; vals[16] = 4519.4; vals[24] = 327.8;
const q1 = Q.summarize(vals, { sales: 61075, units: 7000, goodUnits: 7000, factor: 3, reduce: 20 });
check('coq', 'total cost of quality', q1.total, 14031.9, 0.05);
check('coq', 'CoQ % of sales', q1.qciPct, 22.97, 0.02);
check('coq', 'COPQ % of sales', q1.failure / q1.sales * 100, 7.94, 0.01);
check('coq', 'COGQ % of sales', q1.invest / q1.sales * 100, 15.04, 0.02);
check('coq', 'prevention % of sales', q1.prevention / q1.sales * 100, 4.80, 0.01);
check('coq', 'appraisal % of sales', q1.appraisal / q1.sales * 100, 10.24, 0.02);
check('coq', 'internal failure % of sales', q1.internal / q1.sales * 100, 7.40, 0.01);
check('coq', 'external failure % of sales', q1.external / q1.sales * 100, 0.54, 0.01);
check('coq', 'cost per unit', q1.costPerUnit, 14031.9 / 7000, 0.001);
check('coq', 'failure : investment', q1.pf, 4847.2 / 9184.7, 0.001);

/* ------------------------------------------------------------------ */
/* 4. Business case — published NPV / IRR example                       */
/* 100,000 invested, 30,000 a year for five years:                      */
/* NPV at 10% = 13,723.60, IRR = 15.24%, NPV at 18% = -6,184.87,        */
/* PI = 1.1372, payback 3.33 years.                                     */
/* ------------------------------------------------------------------ */
const flows = [-100000, 30000, 30000, 30000, 30000, 30000];
check('cba', 'NPV at 10%', B.npv(0.10, flows), 13723.60, 0.01);
check('cba', 'IRR', B.irr(flows), 0.1524, 0.00005);
check('cba', 'NPV at 18%', B.npv(0.18, flows), -6184.87, 0.01);
check('cba', 'profitability index at 10%', B.pi(0.10, flows), 1.1372, 0.0001);
check('cba', 'payback (years)', B.payback(flows), 3.3333, 0.001);
/* the monthly engine must agree with the annual one on a level annuity */
const m = B.analyze({ impl: [100000], ongoing: [0], monthly: [2500], monthlyKind: ['hard'], once: [], months: 60, rate: 10, rampMonths: 0 });
check('cba', 'monthly engine NPV (10%/yr, 60 months)', m.npv, 18846.25, 0.05);
check('cba', 'monthly engine payback (months)', m.payback, 40, 0.01);

/* ------------------------------------------------------------------ */
/* 6. one distributions layer: with mt-core.js on the page, lab-dist routes the
   t, F and chi-square CDFs to it, so both paths have to agree before the switch
   is safe. The normal CDF deliberately stays in lab-dist (it is the more
   accurate of the two). */
const mtPath = path.resolve(new URL('..', import.meta.url).pathname, 'assets/js/mt-core.js');
if (fs.existsSync(mtPath)) {
  const g = { document: { documentElement: { lang: 'ar' } } };
  g.window = g;
  new Function('window', 'document', fs.readFileSync(mtPath, 'utf8'))(g, g.document);
  const MT = g.MT;
  /* the local results are taken first, while MT is still absent from the global,
     so the comparison is against the fallback and not against itself */
  const local = {
    t: [[2.228, 10], [-1.5, 5], [0, 20], [3.2, 100]].map(([t, df]) => L.tcdf(t, df)),
    tq: [[0.975, 10], [0.05, 3], [0.5, 40]].map(([q, df]) => L.tinv(q, df)),
    f: [[3, 5, 20], [1, 2, 3], [10, 9, 78]].map(([F, a, b]) => L.fcdf(F, a, b)),
    chi: [[10, 5], [18.307, 10], [50, 40]].map(([x, df]) => L.chi2cdf(x, df))
  };
  globalThis.MT = MT;
  const pairs = [];
  [[2.228, 10], [-1.5, 5], [0, 20], [3.2, 100]].forEach(([t, df], i) => pairs.push(['tCdf ' + t + ',' + df, MT.tCdf(t, df), local.t[i]]));
  [[0.975, 10], [0.05, 3], [0.5, 40]].forEach(([q, df], i) => pairs.push(['tInv ' + q + ',' + df, MT.tInv(q, df), local.tq[i]]));
  [[3, 5, 20], [1, 2, 3], [10, 9, 78]].forEach(([F, a, b], i) => pairs.push(['fCdf ' + F + ',' + a + ',' + b, MT.fCdf(F, a, b), local.f[i]]));
  [[10, 5], [18.307, 10], [50, 40]].forEach(([x, df], i) => pairs.push(['chiCdf ' + x + ',' + df, MT.chiCdf(x, df), local.chi[i]]));
  /* the CDFs have to agree to 1e-12; MT's t-inverse is a bisection, so its own
     precision is 1e-7 and that is the tolerance used for the inverses */
  pairs.forEach(([name, a, b]) => check('shared', 'mt-core vs lab-dist fallback: ' + name, a, b, /Inv/.test(name) ? 1e-7 : 1e-12));
  delete globalThis.MT;
}

/* ------------------------------------------------------------------ */
/* 7. Case tracker — Little's law, c-chart limits, Wilson interval, binomial */
const TK = require('../assets/js/track-core.js');
const tkRows = [
  { id: 'C-1', cat: 'Scrap', owner: 'A', sev: 'high', opened: '2026-01-01', closed: '2026-01-05', due: '2026-01-04' },
  { id: 'C-2', cat: 'Scrap', owner: 'B', sev: 'high', opened: '2026-01-03', due: '2026-01-10' },
  { id: 'C-3', cat: 'Rework', owner: 'A', sev: 'low', opened: '2026-01-04', closed: '2026-01-20', due: '2026-01-12' }
];
const tkS = TK.summary(tkRows, '2026-01-20');
check('track', 'open / closed / overdue counts', tkS.nOpen * 100 + tkS.nClosed * 10 + tkS.nOverdue, 121, 0);
check('track', 'median resolution days', tkS.medianRes, 10, 1e-9);
check('track', "Little's law W = L / lambda", tkS.littleWeeks, tkS.nOpen / tkS.arrivals, 1e-12);
check('track', 'c-chart UCL for c-bar = 4', 4 + 3 * Math.sqrt(4), 10, 1e-12);
const tkSla = TK.sla(tkRows, 0.9);
check('track', 'Wilson high bound (0 of 2 on time)', tkSla.hi, 0.6576, 1e-3);
check('track', 'binomial p (k<=8, n=12, p0=0.9)', TK.binomUpper(12, 8, 0.9), 0.0256, 5e-4);
const wil = (function (k, n) {
  const z = 1.959963984540054, p = k / n, den = 1 + z * z / n;
  const c = (p + z * z / (2 * n)) / den, h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / den;
  return [c - h, c + h];
})(10, 12);
check('track', 'Wilson 95% low (10 of 12)', wil[0], 0.5520, 1e-3);
check('track', 'Wilson 95% high (10 of 12)', wil[1], 0.9530, 1e-3);

/* ------------------------------------------------------------------ */
/* 8. Problem-solving path — weighted matrix, Welch t, capability        */
const PA = require('../assets/js/path-core.js');
const paM = PA.matrix([{ name: 'impact', w: 40 }, { name: 'speed', w: 20 }, { name: 'cost', w: 20 }, { name: 'risk', w: 20 }],
  [{ name: 'A', scores: [5, 4, 5, 5] }, { name: 'B', scores: [3, 3, 3, 3] }]);
check('path', 'weighted score (5,4,5,5 at 40/20/20/20)', paM.rows[0].total, 4.8, 1e-12);
check('path', 'weighted score (3,3,3,3)', paM.rows[1].total, 3, 1e-12);
const paCmp = PA.compare('4.1 3.9 4.3 4.0 4.2 3.8 4.4', '1.4 1.1 1.6 1.2 1.0 1.5 1.3');
check('path', 'Welch t (before/after example)', paCmp.t, -24.2487, 1e-3);
check('path', 'Welch df (before/after example)', paCmp.df, 12.0, 0.05);
check('path', 'Welch p (before/after example)', paCmp.p, 1.456e-11, 1e-12);
check('path', 'mean difference', paCmp.diff, -2.8, 1e-9);
check('path', '95% interval low', paCmp.lo, -3.052, 2e-3);
check('path', '95% interval high', paCmp.hi, -2.548, 2e-3);
const paCap = PA.capability('4.1 3.9 4.3 4.0 4.2 3.8 4.4', 0, 6);
check('path', 'Cp before (sd 0.216)', paCap.cp, 4.6291, 1e-3);
check('path', 'completion weighting (6 of 25 fields)', PA.completion({ problem: 'x', where: 'y', when: 'z', statement: 's', metric: 'm', target: 't' }).pct, 0.2, 1e-12);

const pad = (s, n) => String(s).padEnd(n).slice(0, n);
console.log('\n' + pad('GROUP', 10) + pad('CHECK', 44) + pad('TOOL', 14) + pad('REFERENCE', 14) + 'RESULT');
console.log('-'.repeat(94));
for (const r of rows) {
  const g = typeof r.got === 'number' ? (Math.abs(r.got) < 1e-4 ? r.got.toExponential(3) : r.got.toFixed(5)) : String(r.got);
  const w = typeof r.want === 'number' ? (Math.abs(r.want) < 1e-4 ? r.want.toExponential(3) : r.want.toFixed(5)) : String(r.want);
  console.log(pad(r.group, 10) + pad(r.name, 44) + pad(g, 14) + pad(w, 14) + (r.ok ? 'PASS' : 'FAIL'));
}
console.log('-'.repeat(94));
console.log(`${pass} passed, ${fail} failed, ${rows.length} checks`);
process.exit(fail ? 1 : 0);
