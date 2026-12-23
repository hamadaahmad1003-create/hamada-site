/* Report share for embedded lab tools: PDF via browser print, email via mailto (no backend, no activation). */
(function () {
  'use strict';
  var SEND_TO = 'hamada.wta@gmail.com'; /* receiving inbox for lab reports */

  function frame() { return document.querySelector('iframe.pkg__frame'); }

  function ensureReport() {
    var f = frame();
    if (!f || !f.contentWindow) return false;
    try { if (typeof f.contentWindow.buildReport === 'function') f.contentWindow.buildReport(); } catch (e) {}
    return true;
  }

  function reportHtml() {
    ensureReport();
    var f = frame();
    if (!f || !f.contentDocument) return '';
    var el = f.contentDocument.getElementById('reportContent');
    return el ? el.innerHTML : '';
  }

  function fieldTxt(d, id) {
    var e = d.getElementById(id);
    return e ? (e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }

  /* Short body: mailto URLs must stay small, the full report travels as the attached PDF. */
  function mailBody() {
    ensureReport();
    var f = frame();
    var d = (f && f.contentDocument) || null;
    var parts = [];
    if (d) {
      var overall = fieldTxt(d, 'overallPct'); if (overall) parts.push('الدرجة الإجمالية: ' + overall);
      var mat = fieldTxt(d, 'maturityBadge'); if (mat) parts.push('النضج: ' + mat);
      var std = fieldTxt(d, 'stdScores'); if (std) parts.push('المواصفات: ' + std);
      var saved = fieldTxt(d, 'savedAt'); if (saved) parts.push('آخر حفظ: ' + saved);
    }
    if (!parts.length) parts.push('لم يتم إدخال بيانات بعد.');
    parts.push('');
    parts.push('التفاصيل الكاملة في ملف الـPDF المرفق.');
    parts.push('الصفحة: ' + location.href);
    return parts.join('\n');
  }

  function todayLabel() {
    var d = new Date();
    function two(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
  }

  function mailtoUrl(email) {
    var body = mailBody();
    var subject = 'تقرير تقييم — معمل الأدوات — ' + todayLabel();
    var q = 'subject=' + encodeURIComponent(subject) +
            '&body=' + encodeURIComponent(body) +
            '&cc=' + encodeURIComponent(email);
    return 'mailto:' + SEND_TO + '?' + q;
  }

  function openPdf() {
    var html = reportHtml();
    var w = window.open('', '_blank');
    if (!w) { alert('المتصفح منع فتح نافذة الطباعة. اسمح بالنوافذ المنبثقة وجرب تاني.'); return; }
    if (!html) html = '<p>افتح تبويب «التقرير» جوه الأداة الأول، وبعدين اضغط الزرار تاني.</p>';
    w.document.open();
    w.document.write('<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8">' +
      '<title>تقرير التقييم</title><style>' +
      'body{font-family:Tajawal,"Segoe UI",Tahoma,sans-serif;color:#0b1c30;padding:28px;line-height:1.75;font-size:13px}' +
      'h1,h2,h3{color:#06111f;page-break-after:avoid}' +
      'table{width:100%;border-collapse:collapse;margin:10px 0;font-size:12px}' +
      'th,td{border:1px solid #c9d6e2;padding:6px 8px;text-align:start}' +
      'th{background:#eef4f9}' +
      '.badge,button{display:none}' +
      '@page{size:A4;margin:14mm}' +
      '@media print{body{padding:0}}' +
      '</style></head><body><h1 style="font-size:18px;margin:0 0 4px">تقرير التقييم</h1>' +
      '<p style="margin:0 0 16px;color:#5a7288;font-size:12px">معمل الأدوات — حمادة أحمد</p>' +
      html + '</body></html>');
    w.document.close();
    w.focus();
    setTimeout(function () { try { w.print(); } catch (e) {} }, 700);
  }

  window.haShareMailto = mailtoUrl; /* exposed for the build-time test harness */

  document.addEventListener('DOMContentLoaded', function () {
    var pdfBtn = document.querySelector('[data-share-pdf]');
    if (pdfBtn) pdfBtn.addEventListener('click', openPdf);

    var mailBtn = document.querySelector('[data-share-mail]');
    var form = document.querySelector('[data-share-form]');
    var note = document.querySelector('[data-share-note]');
    if (mailBtn && form) {
      mailBtn.addEventListener('click', function () {
        form.hidden = !form.hidden;
        if (!form.hidden) { var i = form.querySelector('input[type=email]'); if (i) i.focus(); }
      });
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var input = form.querySelector('input[type=email]');
        var v = input ? input.value.trim() : '';
        if (!v || v.indexOf('@') < 1) { if (note) note.textContent = 'اكتب إيميل صحيح.'; return; }
        window.location.href = mailtoUrl(v);
        if (note) note.textContent = 'هيتفتح برنامج البريد بتاعك ومعاه ملخص التقرير. نزّل الـPDF وارفقه قبل ما تبعت.';
        form.hidden = true;
      });
    }
  });
})();
