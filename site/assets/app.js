// app.js - kozos viselkedes: reveal, tema-kapcsolo, galeria-tabok
(function () {
  'use strict';

  /* ---- scroll reveal ---- */
  var els = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && els.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.1 });
    var i = 0;
    els.forEach(function (el) {
      el.style.transitionDelay = (Math.min(i++, 8) * 55) + 'ms';
      io.observe(el);
    });
  } else {
    els.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ---- light / dark ---- */
  var KEY = 'cpc-theme';
  function apply(t) {
    if (t === 'light') document.documentElement.setAttribute('data-theme', 'light');
    else document.documentElement.removeAttribute('data-theme');
  }
  try { apply(localStorage.getItem(KEY) || 'dark'); } catch (e) {}
  var tb = document.getElementById('theme-toggle');
  if (tb) {
    tb.addEventListener('click', function () {
      var isLight = document.documentElement.getAttribute('data-theme') === 'light';
      var next = isLight ? 'dark' : 'light';
      apply(next);
      try { localStorage.setItem(KEY, next); } catch (e) {}
    });
  }

  /* ---- mobil menu ---- */
  var burger = document.getElementById('nav-burger');
  var mnav = document.getElementById('main-nav');
  if (burger && mnav) {
    var setNav = function (open) {
      mnav.classList.toggle('is-open', open);
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
    burger.addEventListener('click', function () {
      setNav(burger.getAttribute('aria-expanded') !== 'true');
    });
    mnav.addEventListener('click', function (ev) {
      if (ev.target.closest('a')) setNav(false);
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') setNav(false);
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 900) setNav(false);
    });
  }

  /* ---- screenshot tabs ---- */
  var tabBox = document.getElementById('gallery-tabs');
  if (tabBox) {
    tabBox.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-tab]');
      if (!b) return;
      var id = b.getAttribute('data-tab');
      tabBox.querySelectorAll('.tab').forEach(function (t) { t.classList.toggle('is-active', t === b); });
      document.querySelectorAll('[data-pane]').forEach(function (img) {
        img.hidden = img.getAttribute('data-pane') !== id;
      });
    });
  }

  /* ---- lightbox (nagyito + galeria) ---- */
  var lb = document.getElementById('lb');
  var lbImg = document.getElementById('lb-img');
  var lbClose = document.getElementById('lb-close');
  var lbPrev = document.getElementById('lb-prev');
  var lbNext = document.getElementById('lb-next');
  var lbCap = document.getElementById('lb-cap');
  var lbCount = document.getElementById('lb-count');
  var galData = {};
  try {
    var gdEl = document.getElementById('gallery-data');
    if (gdEl) galData = JSON.parse(gdEl.textContent || '{}');
  } catch (e) {}
  var lbList = [], lbIdx = 0;
  function showLb() {
    var it = lbList[lbIdx];
    if (!it) return;
    lbImg.src = it.src;
    lbImg.alt = it.alt || '';
    if (lbCap) lbCap.textContent = it.caption || '';
    if (lbCount) lbCount.textContent = lbList.length > 1 ? (lbIdx + 1) + ' / ' + lbList.length : '';
    var multi = lbList.length > 1;
    if (lbPrev) { lbPrev.style.display = multi ? '' : 'none'; lbPrev.disabled = lbIdx <= 0; }
    if (lbNext) { lbNext.style.display = multi ? '' : 'none'; lbNext.disabled = lbIdx >= lbList.length - 1; }
  }
  function openLbDom() {
    lb.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }
  function openLb(src, alt) {
    if (!lb || !lbImg) return;
    lbList = [{ src: src, alt: alt || '', caption: '' }];
    lbIdx = 0;
    showLb();
    openLbDom();
  }
  function openGallery(key, idx) {
    if (!lb || !lbImg) return;
    var list = galData[key] || [];
    if (!list.length) return;
    lbList = list;
    lbIdx = Math.max(0, Math.min(idx || 0, list.length - 1));
    showLb();
    openLbDom();
  }
  function stepLb(d) {
    if (lbList.length < 2) return;
    var n = lbIdx + d;
    if (n < 0 || n >= lbList.length) return;
    lbIdx = n;
    showLb();
  }
  function closeLb() {
    if (!lb) return;
    lb.classList.remove('is-open');
    lbImg.src = '';
    document.body.style.overflow = '';
  }
  document.addEventListener('click', function (ev) {
    var g = ev.target.closest('[data-gallery]');
    if (g) { ev.preventDefault(); openGallery(g.getAttribute('data-gallery'), parseInt(g.getAttribute('data-index') || '0', 10)); return; }
    var z = ev.target.closest('[data-zoom]');
    if (z) { ev.preventDefault(); openLb(z.getAttribute('data-zoom'), (z.querySelector('img') || {}).alt); return; }
    if (!lb || !lb.classList.contains('is-open')) return;
    if (ev.target === lb || ev.target.closest('#lb-close')) { closeLb(); return; }
    if (ev.target.closest('#lb-prev')) { stepLb(-1); return; }
    if (ev.target.closest('#lb-next')) { stepLb(1); return; }
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') closeLb();
    if (lb && lb.classList.contains('is-open')) {
      if (ev.key === 'ArrowLeft') stepLb(-1);
      if (ev.key === 'ArrowRight') stepLb(1);
      return;
    }
    if ((ev.key === 'Enter' || ev.key === ' ') && document.activeElement && document.activeElement.hasAttribute('data-zoom')) {
      ev.preventDefault();
      openLb(document.activeElement.getAttribute('data-zoom'));
    }
  });

  /* ---- FAQ horgony: a megnyitott details ---- */
  if (location.hash) {
    var hEl = null;
    try { hEl = document.querySelector(location.hash); } catch (e) {}
    if (hEl && hEl.tagName === 'DETAILS') hEl.open = true;
  }

  /* ---- analytics: cookieless, only if a provider is configured later ---- */
  // window.__cpcAnalytics && loadAnalytics();
})();

/* ---- about short video modal (2026-12-20): poszter + kattintasra youtube-nocookie ---- */
(function () {
  var btns = document.querySelectorAll('.about-short[data-yt]');
  if (!btns.length) return;
  var modal = null, iframe = null;
  function onKey(e) { if (e.key === 'Escape') closeYt(); }
  function closeYt() {
    if (!modal) return;
    modal.classList.remove('is-open');
    if (iframe) iframe.remove();
    iframe = null;
    document.body.style.overflow = '';
    document.removeEventListener('keydown', onKey);
  }
  function openYt(id) {
    modal = document.createElement('div');
    modal.className = 'yt-modal is-open';
    modal.innerHTML = '<div class="yt-modal-box"><button class="yt-modal-close" type="button" aria-label="Bezárás">&times;</button><iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) + '?autoplay=1&rel=0" title="Central PC szerviz videó" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>';
    document.body.appendChild(modal);
    iframe = modal.querySelector('iframe');
    modal.addEventListener('click', function (e) {
      if (e.target === modal || e.target.closest('.yt-modal-close')) closeYt();
    });
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
  }
  Array.prototype.forEach.call(btns, function (b) {
    b.addEventListener('click', function () { if (!modal) openYt(b.getAttribute('data-yt')); else closeYt(); });
  });
})();
