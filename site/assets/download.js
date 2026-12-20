// download.js - a Worker manifestből élő verzió/méret/SHA + letöltés link, kártyánként (data-api)
(function () {
  'use strict';
  var HU_LANG = document.documentElement.lang === 'hu';

  function fmtSize(b) {
    if (!b) return '—';
    var mb = b / 1048576;
    return (mb >= 1 ? mb.toFixed(1) + ' MB' : Math.round(b / 1024) + ' KB');
  }
  function decodeJwt(t) {
    var p = t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    while (p.length % 4) p += '=';
    return JSON.parse(decodeURIComponent(escape(atob(p))));
  }
  function setText(card, sel, v) { var el = card.querySelector(sel); if (el) el.textContent = v; }

  Array.prototype.forEach.call(document.querySelectorAll('.download-card[data-api]'), function (card) {
    var api = card.getAttribute('data-api');
    if (!api) return;
    fetch(api, { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) {
        var m = decodeJwt(j.token);
        setText(card, '.dl-version', m.version || '—');
        setText(card, '.dl-date', m.released || '—');
        /* 2026-12-20: a letöltés mindig a teljes kiadott csomag (download_url), az exe_url csak az automatikus frissítésé */
        setText(card, '.dl-size', fmtSize(m.size || m.exe_size));
        setText(card, '.dl-sha', m.sha256 || m.exe_sha256 || (HU_LANG ? 'a csomagban látható' : 'shown in the package'));
        var btn = card.querySelector('.dl-btn');
        var url = m.download_url || m.exe_url;
        if (btn && url) { btn.href = url; btn.textContent = (HU_LANG ? 'Letöltés ' : 'Download ') + m.version; }
        if (card.getAttribute('data-product') === 'sfx-builder') {
          var badge = document.getElementById('version-badge');
          var badgeText = document.getElementById('version-text');
          if (badge && badgeText) { badgeText.textContent = (HU_LANG ? 'Legfrissebb kiadás: ' : 'Latest release: ') + m.version; badge.hidden = false; }
        }
      })
      .catch(function () {
        setText(card, '.dl-version', 'unavailable');
        var btn = card.querySelector('.dl-btn');
        if (btn) { btn.removeAttribute('href'); btn.textContent = (HU_LANG ? 'A frissítő szerver nem érhető el' : 'Update server unreachable'); }
      });
  });
})();
