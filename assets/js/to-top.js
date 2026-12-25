/* Back-to-top button: appears after 600px of scroll, bottom-left (above the
   floating WhatsApp button), smooth-scrolls to the top. Self-contained: it
   injects its own styles and reuses the site's CSS variables. No layout shift. */
(function () {
  'use strict';
  if (window.__haToTop) return;
  window.__haToTop = true;

  function boot() {
    if (document.querySelector('.to-top')) return;

    var css = document.createElement('style');
    css.textContent =
      '.to-top{position:fixed;inset-inline-end:14px;bottom:84px;z-index:70;width:44px;height:44px;' +
      'display:grid;place-items:center;padding:0;border:1px solid var(--line-2,rgba(255,255,255,.18));' +
      'border-radius:var(--r,16px);background:var(--ink-800,#0a1b2e);color:#e9f1f8;' +
      'box-shadow:var(--shadow,0 24px 60px -30px rgba(3,9,15,.65));cursor:pointer;' +
      'opacity:0;visibility:hidden;transform:translateY(8px);' +
      'transition:opacity .22s,transform .22s,visibility .22s}' +
      '.to-top.is-on{opacity:1;visibility:visible;transform:none}' +
      '.to-top:hover{background:var(--ink-700,#0e2439)}' +
      '.to-top:focus-visible{outline:2px solid var(--blue,#11abfc);outline-offset:3px}' +
      '.to-top svg{width:20px;height:20px;display:block}' +
      '@media(prefers-reduced-motion:reduce){.to-top{transition:none}}';
    document.head.appendChild(css);

    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'to-top';
    b.setAttribute('aria-label', 'لأول الصفحة');
    b.setAttribute('title', 'لأول الصفحة');
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M12 19V5"/><path d="M5 12l7-7 7 7"/></svg>';

    b.addEventListener('click', function () {
      var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    });

    document.body.appendChild(b);

    var on = false;
    function upd() {
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      var s = y > 600;
      if (s !== on) { on = s; b.classList.toggle('is-on', s); }
    }
    window.addEventListener('scroll', upd, { passive: true });
    upd();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
