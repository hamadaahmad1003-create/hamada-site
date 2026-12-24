# مكتبة المقالات — إزاي تضيف سلسلة جديدة

`scripts/series.json` هو المصدر الوحيد لتاب المقالات. منه بيتولد:

| الملف | إيه هو |
|---|---|
| `articles.html` | صفحة السلاسل (كارت لكل سلسلة) |
| `series-<slug>.html` | صفحة السلسلة: مقالاتها بالترتيب |
| `article-NN.html` و`article-NN-en.html` | بيتضاف لهم بلوك التنقل داخل السلسلة (السابق/التالي) |
| `sitemap.xml` | سطر لكل صفحة سلسلة |

**مهم:** الملفات دي مكتوبة آليًا. أي تعديل يدوي فيها بيتمسح مع أول بناء.

## إضافة سلسلة

1. اكتب المقالات كملفات زي الحالي: `article-13.html` و`article-13-en.html` (وبعدهم 14، 15…).
2. ضيف كائن جديد في `series` جوه `scripts/series.json`:

```json
{
  "id": 2,
  "slug": "spc-in-practice",
  "page": "series-spc-in-practice.html",
  "status": "ongoing",
  "title_ar": "…",
  "title_en": "…",
  "desc_ar": "…",
  "desc_en": "…",
  "started": "2027-01-10",
  "updated": "2027-01-10",
  "articles": [
    {
      "n": 1,
      "ar": "article-13.html",
      "en": "article-13-en.html",
      "title_ar": "…", "title_en": "…",
      "desc_ar": "…", "desc_en": "…",
      "mins_ar": 11, "mins_en": 12,
      "status": "published",
      "published": "2027-01-10"
    }
  ]
}
```

3. `node scripts/build-series.mjs` — يكتب الصفحات ويحدّث التنقل في كل مقال.
4. `node tests/series-check.mjs` — ٢٩٥ فحص (روابط، ترتيب، سابق/تالي، JSON-LD، sitemap).

## الحقول

- `status` للسلسلة: `published` (منشورة) أو `ongoing` (جارية) أو `soon` (قريبًا — من غير صفحة ولا كارت بيفتح).
- `status` للمقال: `published` أو `soon` (بيتحسب في العدد الكلي، ومش بيتحسب في «منشور»).
- `mins_ar` / `mins_en`: دقايق القراءة، بتظهر في الكارت وصفحة السلسلة.
- `slug` و`page`: أي اسم ملف تحبه، بشرط إنه يطابق `page`.

## أوامر

```bash
node scripts/build-series.mjs            # يبني
node scripts/build-series.mjs --check    # يقول لو في ملف قديم ومش متزامن (exit 1)
node tests/series-check.mjs              # الفحص الكامل
```
