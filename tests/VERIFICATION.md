# Verification — the four lab tools against published data
# التحقق — أدوات المعمل الأربعة أمام بيانات منشورة

Every number in `lab-variation`, `lab-grr`, `lab-coq` and `lab-cba` is checked
against a published case, not against itself. The machine check is
`tests/lab-verify.mjs` (74 checks); this file records what each check compares,
where the reference came from, and the difference that is left.

كل رقم في `lab-variation` و`lab-grr` و`lab-coq` و`lab-cba` متحقَّق منه أمام حالة
منشورة، لا أمام نفسه. الفحص الآلي في `tests/lab-verify.mjs` (٧٤ فحصًا)، وهذا الملف
يسجّل ما يقارنه كل فحص، ومصدر المرجع، والفرق المتبقي.

```bash
node tests/lab-verify.mjs                                   # 74 numeric checks / ٧٤ فحصًا رقميًا
PUPPETEER_PATH=/path/to/puppeteer-core node tests/lang-check.mjs   # 49 language checks / ٤٩ فحص لغة
```

## 1. Process capability — SPC for Excel, "Cpk vs Ppk: Who Wins?" (BPI Consulting, 2014)
### القدرة — SPC for Excel، «Cpk vs Ppk» (BPI Consulting، ٢٠١٤)

Process 1 data: 30 subgroups of 4, LSL 65, USL 145. Sigma within estimated as R̄/d₂, the way the article did.
بيانات العملية ١: ٣٠ مجموعة × ٤ قراءات، LSL 65، USL 145، والانحراف داخل المجموعة بـR̄/d₂ كما في المقال.

| Item / البند | Published / المنشور | Tool / الأداة | Difference / الفرق |
|---|---|---|---|
| Mean / المتوسط | 98.98 | 98.978 | 0.002 |
| Overall StDev / الانحراف الكلي | 9.89 | 9.894 | 0.004 |
| R̄ | 19.65 | 19.650 | 0 |
| σ within / داخل المجموعة | 9.54 | 9.543 | 0.003 |
| Cpu | 1.61 | 1.607 | 0.003 |
| Cpl | 1.19 | 1.187 | 0.003 |
| Cpk | 1.19 | 1.187 | 0.003 |
| Ppu / Ppl / Ppk | 1.55 / 1.14 / 1.14 | 1.551 / 1.145 / 1.145 | ≤0.005 |
| Process 2: R̄ / σw / Cpk | 11.25 / 5.46 / 2.07 | 11.250 / 5.464 / 2.073 | ≤0.004 |

Source / المصدر: `https://www.spcforexcel.com/Downloads/pdf/Cpk-vs-Ppk.pdf`

## 2. Gage R&R — AIAG MSA 4th edition data as published by BPI Consulting
### دراسة نظام القياس — بيانات MSA الطبعة الرابعة كما نشرها BPI Consulting

3 appraisers × 10 parts × 3 trials, tolerance 6. ٣ مقيّمين × ١٠ قطع × ٣ محاولات، السماحية ٦.

| Item / البند | Published / المنشور | Tool / الأداة | Difference / الفرق |
|---|---|---|---|
| Average & range: EV / AV / GRR | 0.202 / 0.230 / 0.306 | 0.2019 / 0.2297 / 0.3058 | ≤0.0004 |
| PV / TV | 1.105 / 1.146 | 1.1046 / 1.1461 | ≤0.0004 |
| %EV / %AV / %GRR / %PV | 17.61 / 20.04 / 26.68 / 96.37 | 17.61 / 20.04 / 26.68 / 96.38 | ≤0.01 |
| ANOVA (no interaction): SS part / appraiser / repeatability | 88.362 / 3.167 / 3.118 (df 78) | 88.362 / 3.167 / 3.118 (df 78) | 0 |
| ANOVA: MS repeatability | 0.0400 | 0.03997 | 0.00003 |
| ANOVA: F part / F appraiser | 245.614 / 39.617 | 245.614 / 39.617 | 0 |
| Variance components / المكونات | 0.0400 / 0.0515 / 1.086 | 0.0400 / 0.0515 / 1.086 | 0 |
| %Contribution / المساهمة | 3.39 / 4.37 / 92.24 | 3.39 / 4.37 / 92.24 | 0 |
| ANOVA with interaction: F part / F appraiser | 492.291 / 79.406 | 492.291 / 79.406 | 0 |

Source / المصدر: `https://www.spcforexcel.com/Downloads/pdf/Three-Ways-to-Analyze-a-Gage-RR.pdf`

Note / ملاحظة: the interaction-included F values above come from the same article's
second table; the tool reports both models, and the reference case loads the pooled
one because its interaction p is 0.974 — the Minitab default.
قيم F بنموذج التفاعل من الجدول الثاني في نفس المقال؛ الأداة تعرض النموذجين، والحالة
المرجعية تُحمَّل بالنموذج المجمّع لأن p للتفاعل 0.974، وهو افتراضي ميني تاب.

## 3. Cost of quality — Panghal, Prasad & Tilahun (2022), JTATM 12(3)
### تكلفة الجودة — بانغال وبراساد وتيلاهون (٢٠٢٢)، JTATM ١٢(٣)

| Item / البند | Published / المنشور | Tool / الأداة | Difference / الفرق |
|---|---|---|---|
| Total cost of quality | 14,031.9 | 14,031.9 | 0 |
| CoQ % of sales | 23% (rounded) | 22.97% | rounding / تقريب |
| COGQ / COPQ | 9,184.7 / 4,847.2 | 9,184.7 / 4,847.2 | 0 |
| COGQ % / COPQ % of sales | 15% / 7.94% | 15.04% / 7.936% | rounding / تقريب |
| Prevention / appraisal % | 4.8 / 10.2 | 4.80 / 10.24 | rounding / تقريب |
| Internal / external failure % | 7.4 / 0.54 | 7.40 / 0.537 | rounding / تقريب |
| Cost per unit | 2.0046 | 2.0046 | 0 |

Source / المصدر: `https://jtatm.textiles.ncsu.edu/index.php/JTATM/article/download/17961/9040/72707`

## 4. Cost-benefit — published NPV/IRR worked example
### الجدوى — مثال NPV/IRR منشور

100,000 invested, 30,000 a year for five years. ١٠٠٬٠٠٠ استثمار و٣٠٬٠٠٠ سنويًا لخمس سنوات.

| Item / البند | Published / المنشور | Tool / الأداة | Difference / الفرق |
|---|---|---|---|
| NPV at 10% | 13,723.60 | 13,723.60 | 0.003 |
| IRR | 15.24% | 15.238% | 0.002 |
| NPV at 18% | −6,184.87 | −6,184.87 | 0.001 |
| Profitability index at 10% | 1.1372 | 1.1372 | 0.00004 |
| Payback | 3.33 years | 3.333 years | 0.003 |

Source / المصدر: `https://finaltoolbox.com/formulas/finance/net-present-value-npv-formula`

The monthly engine is checked against the same case on a monthly grid:
NPV 18,846.25 and payback 40 months for 10% a year over 60 months.
المحرك الشهري متحقَّق منه على نفس الحالة بشبكة شهرية: NPV ‏18,846.25 والاسترداد ٤٠ شهرًا.

## 5. Distributions — against SciPy
### التوزيعات — أمام SciPy

| Function / الدالة | SciPy | Tool / الأداة |
|---|---|---|
| Φ(1.96) | 0.9750021048517795 | 0.9750021 |
| z(0.975) | 1.959963984540054 | 1.9599640 |
| t(0.975, 10) | 2.2281388519649385 | 2.2281389 |
| χ²(0.95, 10) | 18.307038053275146 | 18.3070381 |
| P(F > 3 | 5, 20) | 0.03520133745266662 | 0.035201337 |

Agreement is better than 1e-12 on the CDFs; the F tail is the one Minitab reports on
the ANOVA table. التطابق أفضل من ١e−١٢ في دوال التوزيع التراكمي.

## What is *not* claimed / ما لا ندّعيه

The Minitab piston-ring capability example (25 subgroups of 5, 74.0 ± 0.05) states
that Cpk, Ppk and Cpm all exceed 1.33 but publishes no values, so no numbers are
claimed for it here. Montgomery's solution for the same data gives Cp = 1.668 with
σ̂ = R̄/d₂ = 0.009991; the tool reproduces that relation, and the data table itself
is not public, so it is not used as a check.

مثال حلقة المكبس في ميني تاب (٢٥ مجموعة × ٥، ‏74.0 ± 0.05) يقول إن Cpk وPpk وCpm
كلها أكبر من 1.33 لكنه لا ينشر أرقامًا، فلم ندّعِ أرقامًا له. حل مونتجمري لنفس البيانات
يعطي Cp = 1.668 مع σ̂ = R̄/d₂ = 0.009991، والأداة تحقق نفس العلاقة، لكن جدول البيانات
نفسه غير منشور، فلم يُستخدم كفحص.
