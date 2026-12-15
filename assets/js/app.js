/* ============================================================
   حمادة أحمد — سكربت الموقع + محرك التبديل بين العربية والإنجليزية
   بدون أي مكتبات خارجية
   ============================================================ */
(function () {
  'use strict';
  var KEY = 'ha_lang';
  var html = document.documentElement;

  function stored() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function save(l) { try { localStorage.setItem(KEY, l); } catch (e) {} }

  /* نقطة تثبيت للموضع الحالي قبل التبديل */
  function anchor() {
    var els = document.querySelectorAll('main section, main article, .footer');
    for (var i = 0; i < els.length; i++) {
      var r = els[i].getBoundingClientRect();
      if (r.bottom > 4) return { el: els[i], top: r.top };
    }
    return null;
  }

  function applyLang(lang) {
    lang = (lang === 'en') ? 'en' : 'ar';
    var a = anchor();
    var y = window.pageYOffset;

    html.lang = lang;
    html.dir = (lang === 'en') ? 'ltr' : 'rtl';

    var nodes = document.querySelectorAll('[data-ar][data-en]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var val = el.getAttribute(lang === 'en' ? 'data-en' : 'data-ar');
      if (val === null) continue;
      var tag = el.tagName;
      if (tag === 'TITLE') { el.textContent = val; continue; }
      if (tag === 'META') { el.setAttribute('content', val); continue; }
      if (tag === 'OPTION') { el.textContent = val; continue; }
      el.innerHTML = val;
    }

    var attrs = ['aria-label', 'placeholder', 'title', 'alt'];
    attrs.forEach(function (name) {
      var sel = '[data-ar-' + name + ']';
      var list = document.querySelectorAll(sel);
      for (var j = 0; j < list.length; j++) {
        var v = list[j].getAttribute('data-' + lang + '-' + name);
        if (v !== null) list[j].setAttribute(name, v);
      }
    });

    var btns = document.querySelectorAll('[data-lang]');
    for (var k = 0; k < btns.length; k++) {
      var on = btns[k].getAttribute('data-lang') === lang;
      btns[k].classList.toggle('is-on', on);
      btns[k].setAttribute('aria-pressed', on ? 'true' : 'false');
    }

    document.body.setAttribute('data-lang', lang);
    save(lang);

    /* استعادة الموضع: نفس العنصر في نفس المكان من الشاشة، على ثلاث مراحل */
    function restore() {
      if (a && a.el && a.el.isConnected) {
        var r = a.el.getBoundingClientRect();
        var delta = r.top - a.top;
        if (Math.abs(delta) > 1) window.scrollBy(0, delta);
      } else {
        window.scrollTo(0, y);
      }
    }
    requestAnimationFrame(restore);
    setTimeout(restore, 120);
    setTimeout(restore, 400);
    document.dispatchEvent(new CustomEvent('langchange', { detail: { lang: lang } }));
  }

  window.haLang = { get: function () { return html.lang === 'en' ? 'en' : 'ar'; }, set: applyLang };

  /* ---------- قائمة الموبايل ---------- */
  var toggle = document.querySelector('[data-nav-toggle]');
  var drawer = document.querySelector('[data-drawer]');
  if (toggle && drawer) {
    toggle.addEventListener('click', function () {
      var open = drawer.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    drawer.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') {
        drawer.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  /* ---------- زرار اللغة ---------- */
  document.querySelectorAll('[data-lang]').forEach(function (b) {
    b.addEventListener('click', function () { applyLang(b.getAttribute('data-lang')); });
  });

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- ظهور تدريجي ---------- */
  var revealables = document.querySelectorAll('.reveal');
  if (revealables.length) {
    if (reduce || !('IntersectionObserver' in window)) {
      revealables.forEach(function (el) { el.classList.add('is-in'); });
    } else {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) { entry.target.classList.add('is-in'); io.unobserve(entry.target); }
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
      revealables.forEach(function (el) { io.observe(el); });
    }
  }

  /* ---------- عدّادات ---------- */
  function animateCount(el) {
    var target = parseFloat(el.getAttribute('data-count'));
    if (isNaN(target)) return;
    if (reduce) { el.textContent = String(target); return; }
    var start = performance.now(), dur = 1000;
    function tick(now) {
      var p = Math.min(1, (now - start) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = String(Math.round(target * eased));
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }
  var counters = document.querySelectorAll('[data-count]');
  if (counters.length) {
    if (!('IntersectionObserver' in window)) { counters.forEach(animateCount); }
    else {
      var cio = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) { animateCount(entry.target); cio.unobserve(entry.target); }
        });
      }, { threshold: 0.4 });
      counters.forEach(function (el) { cio.observe(el); });
    }
  }

  /* ---------- أشرطة الهيرو ---------- */
  var heroBars = document.querySelectorAll('[data-w]');
  if (heroBars.length) {
    var setBars = function () {
      heroBars.forEach(function (bar, i) {
        setTimeout(function () { bar.style.width = bar.getAttribute('data-w') + '%'; }, 150 + i * 110);
      });
    };
    if (document.readyState === 'complete') setBars(); else window.addEventListener('load', setBars);
  }

  /* ---------- فلترة مكتبة الأدوات ---------- */
  document.querySelectorAll('[data-filter-group]').forEach(function (group) {
    var chips = group.querySelectorAll('.chip');
    var items = document.querySelectorAll(group.getAttribute('data-filter-group'));
    var live = group.parentElement.querySelector('[data-filter-count]');
    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        chips.forEach(function (c) { c.setAttribute('aria-pressed', 'false'); });
        chip.setAttribute('aria-pressed', 'true');
        var cat = chip.getAttribute('data-cat'), shown = 0;
        items.forEach(function (item) {
          var match = (cat === 'all' || item.getAttribute('data-cat') === cat);
          item.hidden = !match;
          if (match) shown++;
        });
        if (live) live.textContent = shown;
      });
    });
  });

  /* ---------- شريط تقدم القراءة ---------- */
  var prog = document.querySelector('.progress');
  if (prog) {
    var onScroll = function () {
      var h = document.documentElement.scrollHeight - window.innerHeight;
      prog.style.width = (h > 0 ? (window.pageYOffset / h) * 100 : 0) + '%';
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    onScroll();
  }

  /* ---------- إخفاء الزر العائم مع النزول ---------- */
  var fab = document.querySelector('.fab');
  if (fab) {
    var lastY = window.pageYOffset;
    window.addEventListener('scroll', function () {
      var y = window.pageYOffset, d = y - lastY;
      if (y < 140) { fab.classList.remove('fab--hidden'); }
      else if (d > 8) { fab.classList.add('fab--hidden'); }
      else if (d < -8) { fab.classList.remove('fab--hidden'); }
      lastY = y;
    }, { passive: true });
  }

  /* ---------- تشغيل عينات الفيديو ---------- */
  document.querySelectorAll('[data-video]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var src = btn.getAttribute('data-video');
      var fig = btn.closest('.vid');
      var v = document.createElement('video');
      v.controls = true; v.autoplay = true; v.playsInline = true; v.preload = 'auto';
      v.setAttribute('src', src);
      v.addEventListener('error', function () {
        var err = fig.querySelector('.vid__err');
        if (err) err.hidden = false;
        v.remove();
      });
      fig.replaceChild(v, btn);
      v.play().catch(function () {});
    });
  });

  /* ---------- مضاعفة شريط الأدوات ---------- */
  document.querySelectorAll('.marquee__track').forEach(function (t) {
    t.innerHTML = t.innerHTML + t.innerHTML;
  });

  /* ---------- اللغة عند التحميل ---------- */
  var qs = null;
  try { qs = new URLSearchParams(location.search).get('lang'); } catch (e) {}
  if (qs === 'en' || qs === 'ar') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { applyLang(qs); });
    else applyLang(qs);
  } else if (stored() === 'en') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { applyLang('en'); });
    else applyLang('en');
  }
})();
