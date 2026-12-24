/* Articles pages: drawer, reading progress, TOC highlight.
   Kept separate from app.js so the article text never flips direction. */
(function () {
  'use strict';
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

  var toc = document.querySelector('.art-toc');
  if (toc && window.innerWidth < 1000) toc.removeAttribute('open');

  var prog = document.querySelector('.progress');
  var fab = document.querySelector('.fab');
  var lastY = window.pageYOffset;
  var links = [].slice.call(document.querySelectorAll('.art-toc__list a'));
  var heads = links.map(function (a) {
    var id = a.getAttribute('href').slice(1);
    return { a: a, el: document.getElementById(id) };
  }).filter(function (o) { return o.el; });

  function onScroll() {
    var y = window.pageYOffset;
    if (prog) {
      var h = document.documentElement.scrollHeight - window.innerHeight;
      prog.style.width = (h > 0 ? (y / h) * 100 : 0) + '%';
    }
    if (fab) {
      var d = y - lastY;
      if (y < 140 || d < -8) fab.classList.remove('fab--hidden');
      else if (d > 8) fab.classList.add('fab--hidden');
    }
    lastY = y;
    if (!heads.length) return;
    var current = heads[0];
    for (var i = 0; i < heads.length; i++) {
      if (heads[i].el.getBoundingClientRect().top <= 140) current = heads[i];
    }
    for (var j = 0; j < heads.length; j++) {
      heads[j].a.classList.toggle('is-active', heads[j] === current);
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  links.forEach(function (a) {
    a.addEventListener('click', function () {
      for (var k = 0; k < links.length; k++) links[k].classList.remove('is-active');
      a.classList.add('is-active');
    });
  });
})();
