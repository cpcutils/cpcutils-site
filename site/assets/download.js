// download.js - a Worker manifestből élő verzió/méret/SHA + letöltés link, kártyánként (data-api)
// 2026-12-26: két letöltés — installer (setup_url, primary) és portable (download_url, ghost).
// 2026-12-28: a portable ZIP lett: zip_url -> /v1/dl/<product>/zip (a download_url marad az auto-updaternek).
(function () {
  'use strict';
  var HU_LANG = document.documentElement.lang === 'hu';

  function fmtSize(b) {
    if (!b) return '';
    var mb = b / 1048576;
    return (mb >= 1 ? mb.toFixed(1) + ' MB' : Math.round(b / 1024) + ' KB');
  }
  function decodeJwt(t) {
    var p = t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    while (p.length % 4) p += '=';
    return JSON.parse(decodeURIComponent(escape(atob(p))));
  }
  function setText(card, sel, v) { var el = card.querySelector(sel); if (el) el.textContent = v; }
  function setLabel(btn, base, size) {
    var txt = base + (size ? ' · ' + size : '');
    var s = btn.querySelector('span');
    if (s) s.textContent = txt; else btn.textContent = txt;
  }

  Array.prototype.forEach.call(document.querySelectorAll('.download-card[data-api]'), function (card) {
    var api = card.getAttribute('data-api');
    if (!api) return;
    var dlBase = api.replace(/\/v1\/latest\//, '/v1/dl/') + '/';
    var btnInst = card.querySelector('.dl-btn-installer');
    var btnPort = card.querySelector('.dl-btn-portable');
    fetch(api, { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) {
        var m = decodeJwt(j.token);
        setText(card, '.dl-version', m.version || '-');
        setText(card, '.dl-date', m.released || '-');
        /* a meta a portable (teljes kiadott) csomagé; 2026-12-28: ha van zip, az a portable */
        setText(card, '.dl-size', fmtSize(m.zip_size || m.size || m.exe_size));
        setText(card, '.dl-sha', m.zip_sha256 || m.sha256 || m.exe_sha256 || (HU_LANG ? 'a csomagban látható' : 'shown in the package'));

        var url = m.download_url || m.exe_url;
        if (btnPort) {
          if (m.zip_url) {
            btnPort.href = dlBase + 'zip';
            setLabel(btnPort, HU_LANG ? 'Hordozható (.zip)' : 'Portable (.zip)', fmtSize(m.zip_size));
          } else if (url) {
            /* 2026-12-26: a gomb a szamlalo vegpontra mutat (/v1/dl/<product>/portable -> 302 a fajlra) */
            btnPort.href = dlBase + 'portable';
            setLabel(btnPort, HU_LANG ? 'Hordozható (.exe)' : 'Portable (.exe)', fmtSize(m.size));
          }
        }
        if (btnInst) {
          if (m.setup_url) {
            btnInst.href = dlBase + 'setup';
            setLabel(btnInst, HU_LANG ? 'Telepítő (.exe)' : 'Installer (.exe)', fmtSize(m.setup_size));
            btnInst.style.display = '';
          } else {
            btnInst.style.display = 'none';
          }
        }
        if (card.getAttribute('data-product') === 'sfx-builder') {
          var badge = document.getElementById('version-badge');
          var badgeText = document.getElementById('version-text');
          if (badge && badgeText) { badgeText.textContent = (HU_LANG ? 'Legfrissebb kiadás: ' : 'Latest release: ') + m.version; badge.hidden = false; }
        }
      })
      .catch(function () {
        setText(card, '.dl-version', 'unavailable');
        if (btnInst) btnInst.style.display = 'none';
        if (btnPort) { btnPort.removeAttribute('href'); setLabel(btnPort, HU_LANG ? 'A frissítő szerver nem érhető el' : 'Update server unreachable', ''); }
      });
  });
})();
