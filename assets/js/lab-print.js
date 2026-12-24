/*!
 * lab-print.js — the compact head on a printed tool report.
 *
 * A printed sheet has no browser chrome, so it carries its own: the tool name,
 * the section that was open, and the date it was printed. The element is
 * display:none on screen and shown by the @media print block in the tool CSS.
 *
 * It also grows the data textareas to their content, because a textarea prints
 * only its visible box — the numbers past the fold would otherwise be cut off.
 */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;

  var AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
                   'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function clean(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
  function isEn() { return ((document.documentElement.lang || 'ar').indexOf('en') === 0); }

  function stampDate() {
    var d = new Date(), en = isEn();
    var day = d.getDate(), month = en ? EN_MONTHS[d.getMonth()] : AR_MONTHS[d.getMonth()];
    var year = d.getFullYear(), time = pad(d.getHours()) + ':' + pad(d.getMinutes());
    return (en ? 'printed ' : 'طُبع في ') + day + ' ' + month + ' ' + year + ' · ' + time;
  }

  function host() {
    return document.querySelector('.lab__card--wide') ||
           document.querySelector('.lab__card') ||
           document.querySelector('main') ||
           document.body;
  }

  function toolName(root) {
    var el = root.querySelector('.lab__title') || document.querySelector('h1');
    var name = el ? clean(el.textContent) : '';
    if (!name) name = clean((document.title || '').split('|')[0]);
    return name;
  }

  function stamp() {
    var root = host();
    if (!root) return;
    var el = root.querySelector('.lab__printhead');
    if (!el) {
      el = document.createElement('div');
      el.className = 'lab__printhead';
      el.innerHTML = '<span class="lab__printhead__t"></span><span class="lab__printhead__d"></span>';
      root.insertBefore(el, root.firstChild);
    }
    var tab = root.querySelector('.mt-tabs button.is-on, .mt-tab.is-on');
    var tabTxt = tab ? clean(tab.textContent) : '';
    var name = toolName(root);
    el.querySelector('.lab__printhead__t').textContent = tabTxt ? name + ' — ' + tabTxt : name;
    el.querySelector('.lab__printhead__d').textContent = stampDate();
  }

  /* a textarea prints only the part that is scrolled into view: open it up */
  function growTextareas() {
    var list = document.querySelectorAll('.mt-f textarea, textarea.mt-inp, textarea.inp, textarea');
    for (var i = 0; i < list.length; i++) {
      var t = list[i];
      if (t.offsetParent === null) continue;
      if (t.getAttribute('data-print-h') === null) t.setAttribute('data-print-h', t.style.height || '');
      t.style.height = 'auto';
      t.style.height = (t.scrollHeight + 2) + 'px';
      t.style.overflow = 'visible';
    }
  }

  function restoreTextareas() {
    var list = document.querySelectorAll('textarea[data-print-h]');
    for (var i = 0; i < list.length; i++) {
      list[i].style.height = list[i].getAttribute('data-print-h');
      list[i].style.overflow = '';
      list[i].removeAttribute('data-print-h');
    }
  }

  function before() { try { stamp(); growTextareas(); } catch (e) {} }
  function after() { try { restoreTextareas(); } catch (e) {} }

  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }

  ready(stamp);

  window.addEventListener('beforeprint', before);
  window.addEventListener('afterprint', after);

  /* Safari and some Chrome paths only fire the media query change */
  try {
    var mq = window.matchMedia && window.matchMedia('print');
    if (mq) {
      var onChange = function (m) { if (m.matches) before(); else after(); };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
      else if (mq.addListener) mq.addListener(onChange);
    }
  } catch (e) {}
})();
