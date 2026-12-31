// build.js - CPC Utils statikus oldalgenerator (2026-11-15, PAI)
// node tools/build.js  ->  site/
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DATA = path.join(ROOT, 'data');
const OUT = path.join(ROOT, 'site');
// --- kettos nyelv (2026-12-17): node tools/build.js  |  node tools/build.js --hu ---
const LANG = process.argv.includes('--hu') ? 'hu' : 'en';
const HU = LANG === 'hu';
const copy = JSON.parse(fs.readFileSync(path.join(DATA, HU ? 'copy.hu.json' : 'copy.json'), 'utf8'));
const products = JSON.parse(fs.readFileSync(HU ? path.join(DATA, 'i18n', 'hu', 'products.json') : path.join(DATA, 'products.json'), 'utf8'));
const GUIDES = JSON.parse(fs.readFileSync(path.join(DATA, HU ? 'guides.hu.json' : 'guides.json'), 'utf8'));
const GUIDE_ROUTES = {
  builder: { en: '7zip-to-exe', hu: '7zip-bol-exe' },
  launcher: { en: 'winpe-launcher', hu: 'winpe-gyorsindito' },
  lightweight: { en: 'lightweight-windows-launcher', hu: 'konnyu-windows-gyorsindito' },
  portable: { en: 'portable-windows-launcher', hu: 'hordozhato-windows-gyorsindito' },
  windows: { en: 'windows-launcher', hu: 'windows-launcher' }
};
/* 2026-12-31 (Viktor): a cikkek CSAK angolul - /hu/<slug> 301-gyel az angol cikkre (nincs magyar sugo) */
const EN_ONLY_ARTICLES = ['winpe-launcher-ten-minutes', 'extract-7zip-sfx', 'silent-install-without-admin', 'antivirus-flags-sfx-exe', '7zip-sfx-config-txt', 'sfx-vs-msi-vs-nsis', '7zip-sfx-vs-inno-setup-vs-iexpress'];
const UI = (() => { try { return JSON.parse(fs.readFileSync(path.join(DATA, 'i18n', 'hu', 'ui.json'), 'utf8')); } catch { return {}; } })();
const LUCIDE = JSON.parse(fs.readFileSync(path.join(DATA, 'icons.json'), 'utf8'));
// --- egyetlen verzioforras: data/changelog.json (tools/changelog.js generalja) ---
const changelog = (() => {
  try { return JSON.parse(fs.readFileSync(path.join(DATA, 'changelog.json'), 'utf8')); } catch { return null; }
})();
const latestRelease = (id) => {
  const p = changelog && changelog.products ? changelog.products.find(x => x.id === id) : null;
  return p && p.releases && p.releases.length ? p.releases[0] : null;
};
const versionOf = (id) => { const r = latestRelease(id); return r ? r.version : null; };
const fmtSize = b => (b === undefined || b === null) ? '\u2014' : (b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.round(b / 1024) + ' KB');

const BUILDV = Date.now().toString(36);
/* ---------- kep optimalizalas (2026-12-19): lossless WebP + width/height + loading/decoding ---------- */
const IMG_DIMS = new Map();
function imgDims(file) {
  let v = IMG_DIMS.get(file); if (v) return v;
  try {
    const b = fs.readFileSync(file);
    if (b[0] === 0x89 && b[1] === 0x50) {
      v = { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
    } else if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
      const c = b.toString('ascii', 12, 16);
      if (c === 'VP8X') v = { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
      else if (c === 'VP8L') { const bits = b.readUInt32LE(21); v = { w: 1 + (bits & 0x3FFF), h: 1 + ((bits >> 14) & 0x3FFF) }; }
      else if (c === 'VP8 ') v = { w: b.readUInt16LE(26) & 0x3FFF, h: b.readUInt16LE(28) & 0x3FFF };
    }
  } catch {}
  if (!v || !v.w || !v.h) { v = null; } else { IMG_DIMS.set(file, v); }
  return v;
}
const WEBP_AVAILABLE = (() => {
  const set = new Set();
  const scan = (dir, prefix) => {
    try { for (const n of fs.readdirSync(dir)) if (/\.webp$/i.test(n)) set.add(prefix + n); } catch {}
  };
  scan(path.join(ROOT, 'site', 'assets', 'img'), '/assets/img/');
  scan(path.join(ROOT, 'docs-src', 'sfx-builder', 'assets', 'img', 'en'), '/docs/assets/img/en/');
  scan(path.join(ROOT, 'site', 'docs', 'launcher', 'assets', 'img', 'en'), '/docs/launcher/assets/img/en/');
  return set;
})();
function toWebpStr(s) {
  if (typeof s !== 'string' || s.indexOf('.png') === -1) return s;
  return s.replace(/[A-Za-z0-9_./-]+\.png/g, (m) => {
    let cand;
    if (m.startsWith('/')) cand = m.replace(/\.png$/, '.webp');
    else if (m.includes('/')) cand = m.replace(/\.png$/, '.webp');
    else cand = '/assets/img/' + m.replace(/\.png$/, '.webp');
    return WEBP_AVAILABLE.has(cand) ? m.replace(/\.png$/, '.webp') : m;
  });
}
function webpify(v) {
  if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) { if (typeof v[i] === 'string') v[i] = toWebpStr(v[i]); else webpify(v[i]); } }
  else if (v && typeof v === 'object') { for (const k of Object.keys(v)) { if (typeof v[k] === 'string') v[k] = toWebpStr(v[k]); else webpify(v[k]); } }
}
webpify(copy); webpify(products); webpify(GUIDES);
function enhanceImgs(html, outFile) {
  return html.replace(/<img\b([^>]*)>/g, (full, attrs) => {
    if (/\bid="lb-img"/.test(attrs)) return full;
    const sm = attrs.match(/\bsrc="([^"]+)"/);
    if (!sm) return full;
    const raw = sm[1];
    const qi = raw.indexOf('?');
    const sp = qi === -1 ? raw : raw.slice(0, qi);
    const q = qi === -1 ? '' : raw.slice(qi);
    if (/^(https?:|data:)/i.test(sp)) return full;
    const base = sp.startsWith('/') ? OUT : path.dirname(outFile);
    let abs = path.join(base, sp.replace(/^\/+/, ''));
    let nsp = sp;
    if (/\.png$/i.test(sp)) {
      const wp = abs.replace(/\.png$/i, '.webp');
      if (fs.existsSync(wp)) { nsp = sp.replace(/\.png$/i, '.webp'); abs = wp; }
    }
    if (!fs.existsSync(abs)) return full;
    let a = attrs.replace(/\bsrc="[^"]+"/, 'src="' + nsp + q + '"');
    const d = imgDims(abs);
    if (d) {
      if (!/\bwidth="/.test(a)) a += ' width="' + d.w + '"';
      if (!/\bheight="/.test(a)) a += ' height="' + d.h + '"';
    }
    if (!/\bdecoding="/.test(a)) a += ' decoding="async"';
    if (!/\bloading="/.test(a) && !/fetchpriority="high"/.test(a)) a += ' loading="lazy"';
    return '<img' + a + '>';
  });
}
// Google Search Console / Bing Webmaster verification meta kódok (data/site-verification.json: { google, bing })
const VERIFY = (() => { try { return JSON.parse(fs.readFileSync(path.join(DATA, 'site-verification.json'), 'utf8')); } catch { return {}; } })();
// IndexNow kulcs (data/indexnow-key.txt) -> a site gyokerében <kulcs>.txt
const INKEY = (() => { try { return fs.readFileSync(path.join(DATA, 'indexnow-key.txt'), 'utf8').trim(); } catch { return ''; } })();
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const SITE = 'https://cpcutils.com';
const ORG_ID = SITE + '/#organization';
const WEBSITE_ID = SITE + '/#website';
const orgNode = {
  '@type': 'Organization',
  '@id': ORG_ID,
  name: 'CPC Utils',
  alternateName: ['Central PC'],
  legalName: 'Central PC Service Szolgáltató Betéti Társaság',
  url: SITE + '/',
  logo: SITE + '/assets/apple-touch-icon.png',
  image: SITE + '/assets/img/hero-progress.webp',
  foundingDate: '2016',
  address: { '@type': 'PostalAddress', streetAddress: 'Anikó utca 12. 9. em. 28.', postalCode: '7632', addressLocality: 'Pécs', addressCountry: 'HU' },
  location: { '@type': 'Place', name: 'Central PC shop', address: { '@type': 'PostalAddress', streetAddress: 'Nagy Imre út 32.', postalCode: '7632', addressLocality: 'Pécs', addressCountry: 'HU' } },
  email: 'info@cpcutils.com',
  taxID: '25504934-1-02',
  sameAs: [
    'https://www.centralpc.hu/',
    'https://www.centralpc.hu/english/',
    'https://g.page/CentralPCService',
    'https://www.facebook.com/CentralPCService/',
    'https://www.instagram.com/centralpc_hu',
    'https://twitter.com/CPC_Service',
    'https://www.youtube.com/channel/UCJ_FVlTBEnnQcWSA_qRXQMg',
    'https://github.com/cpcutils'
  ]
};
const websiteNode = {
  '@type': 'WebSite',
  '@id': WEBSITE_ID,
  url: SITE + '/',
  name: 'CPC Utils',
  inLanguage: LANG,
  publisher: { '@id': ORG_ID }
};
const appImg = (p) => (p && p.appIcon) ? `<img class="name-ico" src="${esc(p.appIcon)}?v=${BUILDV}" alt="${esc(p.name)} ${HU ? 'ikon' : 'icon'}" loading="lazy">` : '';
const appOf = (name) => products.products.find(x => x.name === name) || null;
// 2026-12-16: a help-oldalakon nincs navigáció a webre (a help fejlécben üres a hely)
const docNav = (html) => {
  const links = '<a class="lang" href="/">CPC Utils home</a> <a class="lang" href="/docs/">Docs</a>';
  const style = '<style>/* docnav */header.top a.lang{border-color:#5B4BC4}header.top a.lang:hover{color:#fff;background:#232323}</style>\n';
  if (/<a class="lang"[^>]*>[^<]*<\/a>/.test(html)) html = html.replace(/<a class="lang"[^>]*>[^<]*<\/a>/, links);
  else html = html.replace('</header>', '  ' + links + '\n</header>');
  if (!html.includes('/* docnav */')) html = html.replace('</head>', style + '</head>');
  return html;
};

const ICONS = {
  'package-plus': 'M12 3l9 5v8l-9 5-9-5V8l9-5zm0 2.3L5 9.1v6.8l7 3.9 7-3.9V9.1l-7-3.8zM11 9h2v3h3v2h-3v3h-2v-3H8v-2h3V9z',
  'grid-2x2': 'M4 4h7v7H4V4zm9 0h7v7h-7V4zM4 13h7v7H4v-7zm9 0h7v7h-7v-7z',
  'wrench': 'M14.7 6.3a4 4 0 105.3 5.3l-2.5-2.5 2.5-2.5-5.3-5.3-2.5 2.5 2.5 2.5zM3 21l7-7',
  'download': 'M12 3v12m0 0l-4-4m4 4l4-4M4 21h16',
  'sun': 'M12 4v2m0 12v2M4 12h2m12 0h2M6.3 6.3l1.4 1.4m8.6 8.6l1.4 1.4M17.7 6.3l-1.4 1.4M7.7 15.7l-1.4 1.4M12 8a4 4 0 100 8 4 4 0 000-8z',
  'arrow': 'M5 12h14m0 0l-6-6m6 6l-6 6',
  'zoom': 'M11 4a7 7 0 100 14 7 7 0 000-14M16.2 16.2L21 21'
};
const icon = (name, size = 18) =>
  `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${LUCIDE[name] || LUCIDE.wrench}</svg>`;

/* ---------- chrome ---------- */
function nav(active = '') {
  const link = (href, label, id) =>
    `<a class="nav-link${active === id ? ' is-active' : ''}" href="${href}">${label}</a>`;
  const productItems = products.products
    .filter(p => p.id !== 'next-slot')
    .map(p => `<a href="/${p.id}">${esc(p.name)}<br><span class="menu-note" style="padding:0">${esc(p.tagline)}</span></a>`)
    .join('');
  return `<header class="topbar">
  <div class="wrap topbar-inner">
    <a class="brand" href="/"><span class="brand-mark" aria-hidden="true"></span><span class="brand-name">CPC Utils</span></a>
    <nav class="nav" id="main-nav" aria-label="Main">
      <div class="nav-item">
        <a class="nav-link${active === 'products' ? ' is-active' : ''}" href="/#products">Products ${icon('chevron-down', 14)}</a>
        <div class="menu">${productItems}<div class="menu-note">More tools are on the way.</div></div>
      </div>
      ${link('/download', 'Download', 'download')}
      ${link('/docs/', 'Docs', 'docs')}
      ${link('/buy', 'Pricing', 'buy')}
      ${link('/about', 'About', 'about')}
      <div class="nav-item">
        <a class="nav-link" href="/contact">Contact ${icon('chevron-down', 14)}</a>
        <div class="menu">
          <a href="/contact">Contact</a>
          <a href="/faq">FAQ</a>
        </div>
      </div>
      <div class="lang-switch" data-lang-switch></div>
      <button class="theme-btn" id="theme-toggle" type="button" aria-label="Toggle light and dark theme" title="Light / dark">${icon('sun', 18)}</button>
      <a class="btn btn-primary nav-cta" href="/download">${icon('download', 16)} Download</a>
    </nav>
    <button class="nav-burger" id="nav-burger" type="button" aria-label="Menu" aria-controls="main-nav" aria-expanded="false"><span class="i-menu">${icon('menu', 22)}</span><span class="i-x">${icon('x', 22)}</span></button>
  </div>
</header>`;
}

function footer() {
  const cols = copy.footer.columns.map(c => `
      <div class="foot-col">
        <h4>${esc(c.h)}</h4>
        <ul>${c.links.map(([label, href]) => {
          const ext = /^https?:\/\//.test(href);
          return `<li><a href="${ext ? href : '/' + href}"${ext ? ' target="_blank" rel="noopener"' : ''}>${esc(label)}</a></li>`;
        }).join('')}</ul>
      </div>`).join('');
  return `<footer class="footer">
  <div class="wrap footer-inner">
    <div class="foot-brand">
      <a class="brand" href="/"><span class="brand-mark" aria-hidden="true"></span><span class="brand-name">CPC Utils</span></a>
      <p class="foot-note">${esc(copy.footer.tagline)}<br>${copy.footer.brandLine}</p>
    </div>
    ${cols}
  </div>
  ${GUIDES && GUIDES.footer ? `<div class="wrap foot-guides"><strong>${esc(GUIDES.footer.title)}</strong>${GUIDES.footer.links.map(([label, href]) => `<a href="/${href}">${esc(label)}</a>`).join('<span>·</span>')}</div>` : ''}
  <div class="wrap foot-bottom">
    <span>${esc(copy.footer.copyright)}</span>
    <span class="foot-legal"><a href="/legal/terms">Terms</a> · <a href="/legal/privacy">Privacy</a> · <a href="/legal/refunds">Refund policy</a> · <a href="/legal/eula">EULA</a> · <a href="/legal/third-party">Licenses</a></span>
  </div>
</footer>`;
}

function page({ title, description, content, active = '', scripts = '', ld = '', canonical = SITE + '/', robots = '' }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${robots ? `<meta name="robots" content="${esc(robots)}">` : ''}
${VERIFY.google ? `<meta name="google-site-verification" content="${esc(VERIFY.google)}">` : ''}
${VERIFY.bing ? `<meta name="msvalidate.01" content="${esc(VERIFY.bing)}">` : ''}
<link rel="canonical" href="${canonical}">
<meta name="theme-color" content="#191919">
<meta property="og:type" content="website">
<meta property="og:site_name" content="CPC Utils">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${SITE}/assets/img/hero-progress.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" sizes="32x32" href="/assets/favicon-32.png?v=${BUILDV}">
<link rel="icon" type="image/png" sizes="16x16" href="/assets/favicon-16.png?v=${BUILDV}">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png?v=${BUILDV}">
<link rel="stylesheet" href="/assets/site.css?v=${BUILDV}">
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': [orgNode, websiteNode] })}</script>
${ld}
</head>
<body>
${nav(active)}
<main>
${content}
</main>
${footer()}
<div class="lb" id="lb" role="dialog" aria-modal="true" aria-label="Enlarged screenshot"><button class="lb-close" id="lb-close" aria-label="Close">${icon('x', 20)}</button><button class="lb-nav lb-prev" id="lb-prev" aria-label="Previous image">&#8592;</button><button class="lb-nav lb-next" id="lb-next" aria-label="Next image">&#8594;</button><figure class="lb-fig"><img id="lb-img" alt=""><figcaption id="lb-cap"></figcaption></figure><div class="lb-count" id="lb-count"></div></div>
<script src="/assets/app.js?v=${BUILDV}" defer></script>
${scripts}
</body>
</html>`;
}

function productNode(p, c) {
  const data = {
    '@type': 'SoftwareApplication',
    '@id': SITE + '/' + p.id + '#software',
    name: p.name,
    applicationCategory: p.id === 'launcher' ? 'UtilitiesApplication' : 'DeveloperApplication',
    operatingSystem: p.platform,
    description: c.lead,
    url: SITE + (HU ? '/hu' : '') + '/' + p.id,
    inLanguage: LANG,
    publisher: { '@id': ORG_ID },
    brand: { '@type': 'Brand', name: 'CPC Utils' }
  };
  const pricingProduct = (copy.pricing && copy.pricing.products || []).find(x => x.name === p.name);
  if (pricingProduct && pricingProduct.plans) {
    data.offers = pricingProduct.plans.map(plan => {
      const price = String(plan.price).replace(/[^0-9.]/g, '');
      return {
        '@type': 'Offer',
        name: plan.name,
        price,
        priceCurrency: 'USD',
        availability: price === '0' || price === '0.0' || price === '0.00'
          ? 'https://schema.org/InStock'
          : 'https://schema.org/PreOrder',
        url: SITE + (HU ? '/hu' : '') + '/buy'
      };
    });
  }
  if (c.featureList) data.featureList = c.featureList;
  if (p.api) data.downloadUrl = SITE + (HU ? '/hu' : '') + '/download';
  if (c.softwareRequirements) data.softwareRequirements = c.softwareRequirements;
  if (p.github) {
    data.sameAs = [p.github];
    data.discussionUrl = p.github + '/issues';
  }
  const shot = (c.gallery && c.gallery.items && c.gallery.items[0] && c.gallery.items[0].img) || (c.heroShot && c.heroShot.img);
  if (shot) { data.screenshot = SITE + '/assets/img/' + shot; data.image = data.screenshot; }
  const rel = latestRelease(p.id);
  if (rel) { data.softwareVersion = rel.version; data.fileSize = rel.size + ' bytes'; data.datePublished = rel.date; }
  return data;
}
function ldProduct(p, c) {
  const productLd = `<script type="application/ld+json">${JSON.stringify(Object.assign({ '@context': 'https://schema.org' }, productNode(p, c)))}</script>`;
  const breadcrumbLd = `<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: HU ? 'Főoldal' : 'Home', item: SITE + (HU ? '/hu/' : '/') },
      { '@type': 'ListItem', position: 2, name: p.name, item: SITE + (HU ? '/hu' : '') + '/' + p.id }
    ]
  })}</script>`;
  return productLd + '\n' + breadcrumbLd;
}
function homeLd() {
  const apps = products.products.filter(p => p.api).map(p => productNode(p, copy.productPages[p.id]));
  return `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': apps })}</script>`;
}

/* ---------- home ---------- */
function productCards() {
  return products.products.map(p => `
    <article class="card product-card${p.accent ? ' is-accent' : ''} reveal">
      <div class="product-head">
        <span class="product-icon${p.appIcon ? ' has-app' : ''}">${p.appIcon ? `<img src="${esc(p.appIcon)}?v=${BUILDV}" alt="" width="42" height="42">` : icon(p.icon, 20)}</span>
        <span class="product-badges"><span class="badge${p.status === 'available' ? ' badge-ok' : ''}">${esc(p.statusLabel)}</span>${p.api && versionOf(p.id) ? `<span class="badge badge-ver">${esc(versionOf(p.id))}</span>` : ''}</span>
      </div>
      <h3>${esc(p.name)}</h3>
      <p class="product-tag">${esc(p.tagline)}</p>
      <ul class="ticks">${p.bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul>
      <div class="product-foot">
        <a class="btn btn-ghost btn-sm" href="/${p.id === 'next-slot' ? 'contact' : p.id}">${esc(p.id === 'next-slot' ? copy.productCard.talk : copy.productCard.learnMore)}</a>
        ${p.api ? `<a class="btn btn-primary btn-sm" href="/download">${icon('download', 15)} ${esc(copy.productCard.download)}</a>` : ''}
      </div>
    </article>`).join('');
}

const heroLines = copy.hero.h1Lines.map((l, i) =>
  i === copy.hero.h1Lines.length - 1 ? `<span class="accent">${esc(l)}</span>` : `<span>${esc(l)}</span>`).join('');

const home = page({
  title: copy.meta.title,
  description: copy.meta.description,
  ld: homeLd(),
  content: `
<section class="hero">
  <div class="hero-glow" aria-hidden="true"></div>
  <div class="wrap hero-grid">
    <div>
      <p class="pill reveal"><span class="tag">${esc(copy.hero.tag)}</span> <span id="hero-version">${esc((copy.hero.pillTop || '').replace('{version}', versionOf('sfx-builder') || ''))}</span></p>
      <h1 class="reveal">${heroLines}</h1>
      <p class="hero-sub reveal">${esc(copy.hero.sub)}</p>
      <div class="hero-actions reveal">
        <a class="btn btn-primary btn-lg" href="/download">${icon('download', 18)} ${esc(copy.hero.ctaPrimary)}</a>
        <a class="btn btn-ghost btn-lg" href="#products">${esc(copy.hero.ctaSecondary)} ${icon('arrow-right', 16)}</a>
      </div>
      <ul class="trust reveal">${copy.hero.trust.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
      <a class="version-pill reveal" href="/download"><b id="version-text">${esc(versionOf('sfx-builder') || copy.hero.pillTop || '')}</b></a>
    </div>
    <div class="shots reveal">
      <div class="shot shot-back"><div class="zoomwrap" data-zoom="/assets/img/${copy.hero.shots[0].img}?v=${BUILDV}" role="button" tabindex="0" aria-label="Enlarge screenshot"><img src="/assets/img/${copy.hero.shots[0].img}?v=${BUILDV}" alt="${esc(copy.hero.shots[0].alt)}" loading="eager"></div></div>
      <div class="shot shot-main"><div class="zoomwrap" data-zoom="/assets/img/${copy.hero.shots[1].img}?v=${BUILDV}" role="button" tabindex="0" aria-label="Enlarge screenshot"><img src="/assets/img/${copy.hero.shots[1].img}?v=${BUILDV}" alt="${esc(copy.hero.shots[1].alt)}" fetchpriority="high"></div></div>
      <div class="shot-card"><div class="k">${esc(copy.hero.shotCard.k)}</div><p>${esc(copy.hero.shotCard.p)}</p></div>
    </div>
  </div>
</section>

<section class="section" id="products">
  <div class="wrap">
    <div class="section-head"><h2 class="reveal">${esc(copy.umbrella.h2)}</h2><p class="section-sub reveal">${esc(copy.umbrella.p)}</p></div>
    <div class="product-grid">${productCards()}</div>
  </div>
</section>

<section class="section section-alt">
  <div class="wrap">
    <div class="section-head"><h2 class="reveal">${esc(copy.home.shared.h)}</h2><p class="section-sub reveal">${esc(copy.home.shared.sub)}</p></div>
    <div class="feature-grid">
      ${copy.home.shared.items.map(f => `<article class="card feature-card reveal"><h3>${esc(f.h)}</h3><p>${esc(f.p)}</p></article>`).join('')}
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="section-head"><h2 class="reveal">${esc(copy.home.whatIs.h)}</h2><p class="section-sub reveal">${esc(copy.home.whatIs.sub)}</p></div>
    <div class="prose-grid">
      ${products.products.filter(p => p.status !== 'placeholder').map(p => `<article class="card prose-card reveal">
        <h2 class="with-ico">${appImg(p)}<span>${esc(p.name)}</span></h2>
        <p class="prose-lead">${esc(p.tagline)}</p>
        ${(Array.isArray(p.long) ? p.long : [p.long || p.blurb || p.tagline]).map(t => `<p class="prose-body">${esc(t)}</p>`).join('')}
        <ul class="ticks">${p.bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul>
        <p class="prose-spec">${esc(p.spec || '')}</p>
        <p><a class="btn btn-ghost" href="/${p.id}">${esc(copy.productCard.learnMore)} ${icon('arrow-right', 15)}</a></p>
      </article>`).join('')}
    </div>
  </div>
</section>

<section class="section" id="gallery">
  <div class="wrap">
    <div class="section-head"><h2 class="reveal">${esc(copy.home.gallery.h)}</h2><p class="section-sub reveal">${esc(copy.home.gallery.sub)}</p></div>
    <div class="gallery-cards">
    ${[['builder', 'CPC 7z SFX Builder'], ['launcher', 'CPC MInst Launcher']].map(([k, nm]) => {
      const items = copy.home.gallery[k];
      const first = items[0];
      const cover = copy.home.gallery[k + 'Cover'] || first.src;
      return `<figure class="gallery-item reveal">
        <button type="button" class="gallery-box" data-gallery="${k}" aria-label="Open the ${esc(nm)} screenshot gallery"><img src="${esc(cover)}?v=${BUILDV}" alt="${esc(copy.home.gallery[k + 'Alt'] || (nm + ' screenshot'))}" loading="lazy"><span class="gallery-pill">${items.length} screenshots</span></button>
        <figcaption class="gallery-cap"><span class="gallery-title with-ico">${appImg(appOf(nm))}<span>${esc(nm)}</span></span><span class="gallery-desc">${esc(copy.home.gallery[k + 'Desc'])}</span><span class="gallery-sub">${esc(copy.home.gallery.click)}</span></figcaption>
      </figure>`;
    }).join('')}
    </div>
  </div>
</section>
<script type="application/json" id="gallery-data">${JSON.stringify(Object.fromEntries(['builder', 'launcher'].map(k => [k, copy.home.gallery[k].map(g => ({ src: g.src + '?v=' + BUILDV, alt: g.alt, caption: g.caption }))])))}</script>

<section class="section section-alt" id="faq">
  <div class="wrap">
    <div class="section-head"><h2 class="reveal">${esc(copy.home.faq.h)}</h2></div>
    <div class="faq">
      ${copy.home.faq.items.filter(f => !f.product || f.product === 'both').map((f, i) => `<details class="faq-item reveal"${f.anchor ? ` id="${f.anchor}"` : ''}${i === 0 ? ' open' : ''}><summary>${esc(f.q)}</summary>${f.aHtml || `<p>${esc(f.a)}</p>`}</details>`).join('')}
    </div>
  </div>
</section>

<section class="cta-band">
  <div class="wrap cta-inner">
    <h2>${esc(copy.home.cta.h2)}</h2>
    <p>${esc(copy.home.cta.p)}</p>
    <div class="cta-actions">
      <a class="btn btn-primary btn-lg" href="/download">${icon('download', 18)} ${esc(copy.home.cta.primary)}</a>
      <a class="btn btn-ghost btn-lg" href="/buy">${esc(copy.home.cta.secondary)}</a>
    </div>
  </div>
</section>`,
  scripts: `<script src="/assets/download.js?v=${BUILDV}" defer></script>`
});

/* ---------- product pages ---------- */
function productPage(id) {
  const p = products.products.find(x => x.id === id);
  const c = copy.productPages[id];
  const zoom = (s, lazy, high) => `<div class="zoomwrap reveal" data-zoom="/assets/img/${s.img}?v=${BUILDV}" role="button" tabindex="0" aria-label="Enlarge screenshot"><img src="/assets/img/${s.img}?v=${BUILDV}" alt="${esc(s.alt)}"${high ? ' fetchpriority="high"' : ''}${lazy ? ' loading="lazy"' : ''}></div>`;
  const link = (l) => l ? `<a class="btn btn-ghost" href="${l.href}">${esc(l.label)} ${icon('arrow-right', 15)}</a>` : '';

  const actions = p.api
    ? `<a class="btn btn-primary btn-lg" href="/download">${icon('download', 18)} ${esc(copy.productCard.download)}</a>`
    : `<a class="btn btn-primary btn-lg" href="${c.cta ? c.cta.actions[0].href : '/contact'}">${esc(c.cta ? c.cta.actions[0].label : 'Ask about availability')} ${icon('arrow-right', 15)}</a>`;
  const secondary = c.secondary
    ? `<a class="btn btn-ghost btn-lg" href="${c.secondary.href}">${esc(c.secondary.label)} ${icon('arrow-right', 15)}</a>` : '';
  const head = `
      <p class="pill"><span class="tag">${esc(p.statusLabel)}</span> ${esc(p.platform)}</p>
      <h1 class="with-ico">${appImg(p)}<span>${esc(c.h1)}</span></h1>
      <p class="hero-sub">${esc(c.lead)}</p>
      <div class="hero-actions">${actions}${secondary}</div>`;

  const hero = c.heroShot
    ? `<section class="page-head hero"><div class="wrap hero-grid"><div>${head}</div>${zoom(c.heroShot, false, true)}</div></section>`
    : `<section class="page-head hero"><div class="wrap">${head}</div></section>`;

  const sections = `<section class="section"><div class="wrap prose-grid">
      ${c.sections.map(s => `<article class="card prose-card reveal"><h2>${esc(s.h)}</h2><p>${esc(s.p)}</p></article>`).join('')}
    </div></section>`;

  const steps = c.steps ? `<section class="section section-alt"><div class="wrap">
      <div class="section-head"><h2 class="reveal">${esc(c.steps.h2)}</h2>${c.steps.sub ? `<p class="section-sub reveal">${esc(c.steps.sub)}</p>` : ''}</div>
      <ol class="steps">${c.steps.items.map((x, i) => `<li class="step reveal"><span class="step-no">${i + 1}</span><h3>${esc(x.h)}</h3><p>${esc(x.p)}</p></li>`).join('')}</ol>
    </div></section>` : '';

  const features = c.features ? `<section class="section section-alt"><div class="wrap">
      <div class="section-head"><h2 class="reveal">${esc(c.features.h || c.features.h2)}</h2>${c.features.sub ? `<p class="section-sub reveal">${esc(c.features.sub)}</p>` : ''}</div>
      <div class="feature-grid">${c.features.items.map(f => `<article class="card feature-card reveal"><h3>${esc(f.h)}</h3><p>${esc(f.p)}</p></article>`).join('')}</div>
    </div></section>` : '';

  const spotlight = c.spotlight ? `<section class="section"><div class="wrap split${c.spotlight.reverse ? ' reverse' : ''}">
      ${zoom(c.spotlight, true)}
      <div class="reveal"><h2>${esc(c.spotlight.h)}</h2><p>${esc(c.spotlight.p)}</p>${link(c.spotlight.link)}</div>
    </div></section>` : '';

  const spotlight2 = c.spotlight2 ? `<section class="section section-alt"><div class="wrap split${c.spotlight2.reverse ? ' reverse' : ''}">
      ${c.spotlight2.img ? zoom(c.spotlight2, true) : ''}
      <div class="reveal"><h2>${esc(c.spotlight2.h)}</h2><p>${esc(c.spotlight2.p)}</p>${link(c.spotlight2.link)}</div>
    </div></section>` : '';

  const quicksearch = c.quicksearch ? `<section class="section" id="beacon"><div class="wrap">
      <div class="section-head"><h2 class="reveal">${esc(c.quicksearch.h)}</h2>${c.quicksearch.sub ? `<p class="section-sub reveal">${esc(c.quicksearch.sub)}</p>` : ''}</div>
      <div class="split">
        <div class="qs-shots">${zoom(c.quicksearch, true)}${c.quicksearch.img2 ? zoom({ img: c.quicksearch.img2, alt: c.quicksearch.alt2 }, true) : ''}</div>
        <div class="reveal"><p class="qs-lead">${esc(c.quicksearch.p)}</p><ul class="ticks">${c.quicksearch.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul></div>
      </div>
      ${c.quicksearch.cards ? `<div class="qs-cards">${c.quicksearch.cards.map(x => `<article class="card prose-card reveal"><h3>${esc(x.h)}</h3><p>${esc(x.p)}</p></article>`).join('')}</div>` : ''}
      ${c.quicksearch.img3 ? `<figure class="qs-fig reveal">${zoom({ img: c.quicksearch.img3, alt: c.quicksearch.alt3 }, true)}${c.quicksearch.cap3 ? `<figcaption>${esc(c.quicksearch.cap3)}</figcaption>` : ''}</figure>` : ''}
      ${c.quicksearch.docs ? `<p class="qs-docs">${link(c.quicksearch.docs)}</p>` : ''}
    </div></section>` : '';

  const galleryImgs = c.gallery ? (c.gallery.items || (c.gallery.img ? [c.gallery] : [])) : [];
  const gallery = c.gallery ? `<section class="section"><div class="wrap">
      <div class="section-head"><h2 class="reveal">${esc(c.gallery.h)}</h2>${c.gallery.sub ? `<p class="section-sub reveal">${esc(c.gallery.sub)}</p>` : ''}</div>
      <div class="gal-grid">${galleryImgs.map(g => `<figure class="gal-item reveal">${zoom(g, true)}${g.caption ? `<figcaption>${esc(g.caption)}</figcaption>` : ''}</figure>`).join('')}</div>
    </div></section>` : '';

  const langs = c.langs ? `<section class="section"><div class="wrap">
      <div class="section-head"><h2 class="reveal">${esc(c.langs.h)}</h2>${c.langs.sub ? `<p class="section-sub reveal">${esc(c.langs.sub)}</p>` : ''}</div>
      <ul class="lang-list">${c.langs.items.map(x => `<li class="lang-chip reveal">${esc(x)}</li>`).join('')}</ul>
    </div></section>` : '';

  const closing = c.closing ? `<section class="section section-alt"><div class="wrap split">
      <div class="reveal"><h2>${esc(c.closing.h)}</h2><p>${esc(c.closing.p)}</p>${link(c.closing.link)}
        <p class="hint" style="margin-top:14px">${esc(c.closing.hint || 'Built and supported in Hungary — support in English and Hungarian.')}</p></div>
    </div></section>` : '';

  const faqData = c.faq || (id === 'sfx-builder'
    ? { h: HU ? 'Gyakori kérdések a Builderről' : 'Questions about the builder',
        items: (copy.faq && Array.isArray(copy.faq.items) ? copy.faq.items.filter(f => f.product === 'builder') : []) }
    : null);
  const faqBlock = faqData ? `<section class="section" id="faq"><div class="wrap">
      <div class="section-head"><h2 class="reveal">${esc(faqData.h)}</h2></div>
      <div class="faq">${faqData.items.map((f, i) => `<details class="faq-item reveal"${f.anchor ? ` id="${f.anchor}"` : ''}${i === 0 ? ' open' : ''}><summary>${esc(f.q)}</summary>${f.aHtml || `<p>${esc(f.a)}</p>`}</details>`).join('')}</div>
    </div></section>` : '';

  const ctaBlock = c.cta ? `<section class="cta-band"><div class="wrap cta-inner">
      <h2>${esc(c.cta.h)}</h2><p>${esc(c.cta.p)}</p>
      <div class="cta-actions">${c.cta.actions.map(a => `<a class="btn ${a.kind === 'primary' ? 'btn-primary' : 'btn-ghost'} btn-lg" href="${a.href}">${esc(a.label)}</a>`).join('')}</div>
      ${p.github && copy.github ? `<p class="cta-links"><a href="${p.github}/releases" target="_blank" rel="noopener">${esc(copy.github.releases)}</a><span>·</span><a href="${p.github}/issues/new/choose" target="_blank" rel="noopener">${esc(copy.github.issues)}</a></p>` : ''}
    </div></section>` : '';
  const guideKey = id === 'sfx-builder' ? 'builder' : id;
  const guideLink = (GUIDES[guideKey] && GUIDES[guideKey].productLinkHtml)
    ? `<section class="section guide-link"><div class="wrap"><p class="hint">${GUIDES[guideKey].productLinkHtml}</p></div></section>`
    : '';

  return page({
    title: c.title,
    description: c.metaDescription || c.lead,
    active: 'products',
    ld: ldProduct(p, c),
    canonical: SITE + '/' + p.id,
    content: hero + sections + steps + features + spotlight + quicksearch + spotlight2 + gallery + langs + closing + faqBlock + ctaBlock + guideLink
  });
}

function guideLd(id) {
  const g = GUIDES[id];
  const r = GUIDE_ROUTES[id];
  const url = SITE + (HU ? '/hu' : '') + '/' + (HU ? r.hu : r.en);
  return `<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: HU ? 'Főoldal' : 'Home', item: SITE + (HU ? '/hu/' : '/') },
      { '@type': 'ListItem', position: 2, name: g.breadcrumb, item: url }
    ]
  })}</script>`;
}

function guidePage(id) {
  const g = GUIDES[id];
  const r = GUIDE_ROUTES[id];
  const productHref = id === 'builder' ? '/sfx-builder' : '/launcher';
  const steps = g.steps ? `<section class="section"><div class="wrap">
      <div class="section-head"><h2 class="reveal">${esc(g.stepsTitle)}</h2></div>
      <div class="prose-grid">${g.steps.map((s, i) =>
        `<article class="card prose-card reveal"><span class="step-no">${i + 1}</span><h3>${esc(s.h)}</h3><p>${esc(s.p)}</p></article>`).join('')}</div>
    </div></section>` : '';
  const tableHead = g.tableHead.map(h => `<th>${esc(h)}</th>`).join('');
  const tableRows = g.tableRows.map(row => `<tr>${row.map((cell, i) =>
    i === 0 ? `<th scope="row">${esc(cell)}</th>` : `<td>${esc(cell)}</td>`).join('')}</tr>`).join('');
  const block = g.blockItems ? `<section class="section section-alt"><div class="wrap">
      <div class="section-head"><h2 class="reveal">${esc(g.blockTitle)}</h2></div>
      <ul class="ticks">${g.blockItems.map(item => `<li>${esc(item)}</li>`).join('')}</ul>
    </div></section>` : '';
  const fig = g.image ? `<section class="section"><div class="wrap">
      <figure class="guide-fig"><img src="${esc(g.image.src)}" alt="${esc(g.image.alt)}">${g.image.caption ? `<figcaption>${esc(g.image.caption)}</figcaption>` : ''}</figure>
    </div></section>` : '';
  const gallery = g.gallery ? `<section class="section"><div class="wrap">${g.gallery.map(x => `<figure class="guide-fig"><img src="${esc(x.src)}" alt="${esc(x.alt)}">${x.caption ? `<figcaption>${esc(x.caption)}</figcaption>` : ''}</figure>`).join('')}</div></section>` : '';
  const midFig = g.midImage ? `<section class="section"><div class="wrap">
      <figure class="guide-fig"><img src="${esc(g.midImage.src)}" alt="${esc(g.midImage.alt)}">${g.midImage.caption ? `<figcaption>${esc(g.midImage.caption)}</figcaption>` : ''}</figure>
    </div></section>` : '';
  const promoBlock = g.promo ? `<section class="section section-alt"><div class="wrap">
      <div class="section-head"><h2 class="reveal">${esc(g.promo.title)}</h2>${g.promo.lead ? `<p class="section-sub reveal">${esc(g.promo.lead)}</p>` : ''}</div>
      <div class="prose-grid">${g.promo.items.map(x => `<article class="card prose-card reveal"><h3>${esc(x.h)}</h3><p>${esc(x.p)}</p></article>`).join('')}</div>
    </div></section>` : '';
  const faqBlock = g.faq ? `<section class="section" id="faq"><div class="wrap">
      <div class="section-head"><h2 class="reveal">${esc(g.faqTitle || 'FAQ')}</h2></div>
      <div class="faq">${g.faq.map((f, i) => `<details class="faq-item reveal"${i === 0 ? ' open' : ''}><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}</div>
    </div></section>` : '';
  return page({
    title: g.title,
    description: g.metaDescription,
    canonical: SITE + '/' + r.en,
    ld: guideLd(id),
    content: `<section class="page-head"><div class="wrap"><h1>${esc(g.h1)}</h1><p class="lead">${esc(g.definition)}</p></div></section>
      ${fig}
      ${gallery}
      ${steps}
      ${block}
      <section class="section"><div class="wrap">
        <div class="section-head"><h2 class="reveal">${esc(g.tableTitle)}</h2></div>
        <div class="cmp-wrap"><table class="cmp-table"><thead><tr>${tableHead}</tr></thead><tbody>${tableRows}</tbody></table></div>
        <p class="hint" style="margin-top:14px">${esc(g.tableNote)}</p>
        ${g.tableDate ? `<p class="table-date">${esc(g.tableDate)}</p>` : ''}
      </div></section>
      ${midFig}
      ${promoBlock}
      ${faqBlock}
      <section class="cta-band"><div class="wrap cta-inner">
        <h2>${esc(g.ctaTitle)}</h2><p>${esc(g.ctaText)}</p>
        <div class="cta-actions">
          <a class="btn btn-primary btn-lg" href="${esc(productHref)}">${esc(g.productLabel)} ${icon('arrow-right', 15)}</a>
          <a class="btn btn-ghost btn-lg" href="/download">${icon('download', 18)} ${esc(g.downloadLabel)}</a>
        </div>
      </div></section>`
  });
}

/* ---------- other pages ---------- */
const download = page({
  title: 'Download — CPC Utils',
  description: 'Download CPC 7z SFX Builder and CPC MInst Launcher. Version, size and SHA-256 come straight from the release server.',
  active: 'download',
  canonical: SITE + '/download',
  content: `<section class="page-head"><div class="wrap">
    <h1>Download</h1>
    <p class="lead">Both programs are available now. The version, size and SHA-256 below come from the release server, so what you see is the current build.</p>
  </div></section>
  <section class="section"><div class="wrap">
    ${products.products.filter(p => p.status !== 'placeholder').map(p => p.api ? `
    <article class="card download-card" data-api="${esc(p.api)}" data-product="${esc(p.id)}">
      <div class="dl-head"><h2 class="with-ico">${appImg(p)}<span>${esc(p.name)}</span></h2><span class="badge badge-ok">${esc(p.statusLabel)}</span></div>
      <dl class="dl-meta">
        <div><dt>Version</dt><dd class="dl-version">${esc(versionOf(p.id) || '—')}</dd></div>
        <div><dt>Released</dt><dd class="dl-date">${esc((latestRelease(p.id) || {}).date || '—')}</dd></div>
        <div><dt>Size</dt><dd class="dl-size">${fmtSize((latestRelease(p.id) || {}).size)}</dd></div>
        <div><dt>SHA-256</dt><dd class="dl-sha mono">${esc(((latestRelease(p.id) || {}).sha || '—').slice(0, 20))}…</dd></div>
      </dl>
      <div class="dl-actions">
        <a class="btn btn-primary btn-lg dl-btn dl-btn-installer" href="#" rel="noopener" style="display:none">${icon('download', 18)} <span>${esc(copy.productCard.installer || 'Installer (.exe)')}</span></a>
        <a class="btn btn-ghost btn-lg dl-btn dl-btn-portable" href="#" rel="noopener">${icon('download', 18)} <span>${esc(copy.productCard.portable || 'Portable (.exe)')}</span></a>
      </div>
      <p class="hint">No account, no email. Digitally signed — details below.</p>
      ${p.github && copy.github ? `<p class="dl-gh"><a href="${p.github}/releases" target="_blank" rel="noopener">${esc(copy.github.downloadAlso)}</a></p>` : ''}
    </article>` : `
    <article class="card download-card" style="margin-top:18px">
      <div class="dl-head"><h2 class="with-ico">${appImg(p)}<span>${esc(p.name)}</span></h2><span class="badge">${esc(p.statusLabel)}</span></div>
      <p class="hint" style="margin:10px 0 16px">${esc(p.blurb || p.tagline)}</p>
      <a class="btn btn-primary btn-lg" href="/contact">Ask about it</a>
    </article>`).join('')}
  </div></section>
  <section class="section section-alt"><div class="wrap">
    <div class="section-head"><h2>Signed releases</h2><p class="section-sub">What the signature on the exe proves, and how to check the file yourself.</p></div>
    <div class="prose-grid">
      <article class="card prose-card"><h2>Who signed it</h2>
        <p>Both programs are digitally signed with a Microsoft-trusted code-signing certificate (Microsoft Trusted Signing). Windows verifies the signature before it runs the file.</p>
        <ul>
          <li>Publisher: the certificate holder — the company behind CPC Utils (see About).</li>
          <li>Certificate issued by: Microsoft (Microsoft Trusted Signing)</li>
          <li>Any modification to the executable invalidates the signature - a modified or repacked download shows as unsigned or invalid.</li>
        </ul>
      </article>
      <article class="card prose-card"><h2>Check it yourself</h2>
        <ul>
          <li><strong>Windows:</strong> right-click the .exe → Properties → Digital Signatures — the signature should be valid.</li>
          <li><strong>PowerShell:</strong> <code>Get-AuthenticodeSignature .\\<i>file</i>.exe</code> — <code>Status</code> should be <code>Valid</code>.</li>
          <li><strong>SHA-256:</strong> compare the hash shown on this page with <code>Get-FileHash .\\<i>file</i>.exe -Algorithm SHA256</code>.</li>
        </ul>
      </article>
    </div>
    <p class="hint" style="margin-top:18px">Windows SmartScreen may still warn on a brand-new release: that is download reputation, not a missing signature. If it does, choose "More info" and continue.</p>
  </div></section>`,
  scripts: `<script src="/assets/download.js?v=${BUILDV}" defer></script>`
});

const planCard = p => `<article class="card plan${p.highlight ? ' plan-hl' : ''}">
      <h3>${esc(p.name)}${p.tag ? ` <span class="plan-tag">${esc(p.tag)}</span>` : ''}</h3>
      <div class="plan-price">${esc(p.price)}${p.per ? `<span>${esc(p.per)}</span>` : ''}</div>
      <p class="plan-sub">${esc(p.sub)}</p>
      <ul class="plan-list">${p.items.map(i => `<li class="${i.on ? 'on' : 'off'}"><span class="tick">${i.on ? '&#10003;' : '&mdash;'}</span>${esc(i.t)}</li>`).join('')}</ul>
      ${p.ctaHref ? `<a class="btn ${p.highlight ? 'btn-primary' : 'btn-ghost'}" href="${esc(p.ctaHref)}">${esc(p.cta)}</a>` : `<span class="btn ${p.highlight ? 'btn-primary' : 'btn-ghost'} is-disabled" aria-disabled="true">${esc(p.cta)}</span>`}
    </article>`;

const buy = page({
  title: 'Pricing — CPC Utils',
  description: 'CPC Utils pricing: CPC 7z SFX Builder free or Pro $29.90; CPC MInst Launcher free, with a one-time $9.90 lifetime PRO licence.',
  active: 'buy',
  canonical: SITE + '/buy',
  content: `<section class="page-head"><div class="wrap"><h1>${esc(copy.pricing.h1)}</h1><p class="lead">${esc(copy.pricing.lead)}</p>
    <div class="hero-actions"><a class="btn btn-primary btn-lg" href="/download">${icon('download', 18)} ${esc(copy.buy.cta)}</a></div></div></section>
    ${copy.pricing.products.map(pr => `<section class="section"><div class="wrap">
      <div class="section-head"><h2 class="with-ico">${appImg(appOf(pr.name))}<span>${esc(pr.name)}</span></h2><p class="section-sub">${esc(pr.sub)}</p></div>
      <div class="plan-grid${pr.plans.length === 4 ? ' plan-grid-4' : ''}">${pr.plans.map(planCard).join('')}</div>
      ${pr.note ? `<p class="hint" style="margin-top:18px">${esc(pr.note)}</p>` : ''}
    </div></section>`).join('')}
    <section class="section section-alt"><div class="wrap">
      <h2>How to buy</h2>
      <p>${esc(copy.pricing.howto)}</p>
      <p class="hint">${esc(copy.pricing.note)}</p>
    </div></section>`
});

const faq = page({
  title: 'FAQ — CPC Utils',
  description: 'Answers about free download, portability, WinPE support, code signing and what the built packages contain.',
  active: 'faq',
  canonical: SITE + '/faq',
  content: `<section class="page-head"><div class="wrap"><h1>${esc(copy.faq.h2)}</h1></div></section>
  <section class="section"><div class="wrap"><div class="faq">
    ${copy.faq.items.filter(f => !f.product || f.product === 'both').map((f, i) => `<details class="faq-item"${f.anchor ? ` id="${f.anchor}"` : ''}${i === 0 ? ' open' : ''}><summary>${esc(f.q)}</summary>${f.aHtml || `<p>${esc(f.a)}</p>`}</details>`).join('')}
  </div>
  <p class="hint" style="margin-top:18px">${HU ? 'Termékspecifikus kérdések:' : 'Product-specific questions:'} <a href="/sfx-builder#faq">CPC 7z SFX Builder</a> · <a href="/launcher#faq">CPC MInst Launcher</a></p>
  </div></section>`
});

const stub = (title, h1, text) => page({
  title: title + ' — CPC Utils',
  description: text,
  content: `<section class="page-head"><div class="wrap"><h1>${esc(h1)}</h1><p class="lead">${esc(text)}</p></div></section>
  <section class="section"><div class="wrap"><p class="hint">This page is being written. In the meantime: <a href="/">front page</a> · <a href="/download">free download</a>.</p></div></section>`
});

/* ---------- write ---------- */
fs.mkdirSync(OUT, { recursive: true });
/* --- nyelvi lokalizalas (2026-12-17): link-prefix, hreflang, switcher, canonical --- */
function localizePage(html, f, explicitPaths) {
  // 2026-12-28 (Viktor): nincs HU sugo -> a docs/index.html is doc (nincs HU nyelvvalto)
  const isDoc = f.startsWith('docs/') || f.startsWith('legal/');
  let p = explicitPaths ? explicitPaths.enPath : ((f === 'index.html') ? '/' : ('/' + f.replace(/\.html$/, '').replace(/\/index$/, '')));
  if (!explicitPaths && !HU && f.endsWith('/index.html')) p += '/';
  const enPath = explicitPaths ? explicitPaths.enPath : p;
  const huPath = explicitPaths ? explicitPaths.huPath : (p === '/' ? '/hu/' : '/hu' + p);
  if (HU) html = html.replace('<html lang="en">', '<html lang="hu">');
  if (!isDoc) {
    const alt = huPath
      ? `<link rel="alternate" hreflang="en" href="${SITE}${enPath}">\n<link rel="alternate" hreflang="hu" href="${SITE}${huPath}">\n<link rel="alternate" hreflang="x-default" href="${SITE}${enPath}">`
      : `<link rel="alternate" hreflang="en" href="${SITE}${enPath}">\n<link rel="alternate" hreflang="x-default" href="${SITE}${enPath}">`;
    html = html.replace('</head>', alt + '\n</head>');
  }
  if (HU && !isDoc) {
    html = html.replace(`<link rel="canonical" href="${SITE}${enPath}">`, `<link rel="canonical" href="${SITE}${huPath}">`);
    html = html.replace(/href="(\/(?!\/)[^"]*)"/g, (m, pth) => {
      if (pth.startsWith('/hu/') || pth === '/hu') return m;
      if (['/7zip-to-exe', '/winpe-launcher', '/lightweight-windows-launcher', '/portable-windows-launcher', '/windows-launcher'].includes(pth)) return m; // 2026-12-24: HU oldalak a 4 EN guide-ra mutatnak
      if (pth.startsWith('/docs')) return m; // 2026-12-28 (Viktor): HU oldalak a HOZZA kell, hogy mutassanak (nincs magyar sugo)
      if (pth.startsWith('/assets/') || pth.startsWith('/legal')) return m;
      if (EN_ONLY_ARTICLES.includes(pth.slice(1))) return m; // 2026-12-31: a cikkek csak angolul
      const out = pth === '/' ? '/hu/' : ('/hu' + pth);
      return 'href="' + out + '"';
    });
    if (UI.exact) {
      html = html.replace(/>([^<>]+)</g, (m, t) => {
        const key = t.replace(/\s+/g, ' ').trim();
        const tr = UI.exact[key];
        if (!tr) return m;
        return '>' + t.replace(key, () => tr) + '<';
      });
      html = html.replace(/(aria-label|title|alt|content)="([^"]*)"/g, (m, a, v) => {
        const tr = UI.exact[v];
        return tr ? a + '="' + tr + '"' : m;
      });
    }
    if (f === 'about.html') {
      /* HU: a centralpc.hu/english linkek (Kik vagyunk + Cegadatok) a magyar oldalra mutatnak */
      html = html.replace(/<a href="https:\/\/www\.centralpc\.hu\/english\/"([^>]*)>centralpc\.hu\/english<\/a>/g,
        '<a href="https://centralpc.hu/"$1>centralpc.hu</a>');
      /* HU: „A Central PC 2013 óta…” nevelő a Kik vagyunk bekezdés elején */
      html = html.replace('<h2>Pár mondat rólunk</h2><p><strong>Central PC</strong>', '<h2>Pár mondat rólunk</h2><p>A <strong>Central PC</strong>');
      /* HU: az új szöveg nem ismétli a céget — a cégismétlő mondat kivétele (2026-12-20, Viktor) */
      html = html.replace(/\s*<strong>Central PC Service Bt\.<\/strong>\s*,?\s*áll\./g, '');
    }
  }
  const sw = (isDoc || (!HU && !huPath))
    ? ''
    : (HU
      ? `<div class="lang-switch" role="group" aria-label="Nyelv"><a href="${enPath}" hreflang="en">EN</a><a href="${huPath}" hreflang="hu" aria-current="true" class="is-active">HU</a></div>`
      : `<div class="lang-switch" role="group" aria-label="Language"><a href="${enPath}" hreflang="en" aria-current="true" class="is-active">EN</a><a href="${huPath}" hreflang="hu">HU</a></div>`);
  html = html.replace('<div class="lang-switch" data-lang-switch></div>', sw);
  if (HU) html = html.split('\u2014').join('\u2013');   // HU szovegben ne maradjon angol em-dash
  return html;
}

const write = (f, s) => {
  if (HU && !/\.html$/.test(f)) return;
  if (HU && (f.startsWith('legal/') || f.startsWith('docs/'))) return;
  if (HU && EN_ONLY_ARTICLES.includes(f.replace(/\.html$/, ''))) return;
  if (/\.html$/.test(f)) s = localizePage(s, f);
  // 2026-12-18 (Viktor): sehol ne legyen hosszú em-dash (—); minden nyelvben en-dash (–) az elválasztó
  if (/\.html$/.test(f)) s = s.split('\u2014').join('\u2013');
  const outF = HU ? path.join('hu', f) : f;
  if (/\.html$/.test(f)) s = enhanceImgs(s, path.join(OUT, outF));
  fs.mkdirSync(path.dirname(path.join(OUT, outF)), { recursive: true });
  fs.writeFileSync(path.join(OUT, outF), s, 'utf8');
};

function writeGuide(id) {
  if (HU) return; // 2026-12-24: a HU guide-oldalak torolve (Viktor)
  const r = GUIDE_ROUTES[id];
  const enPath = '/' + r.en;
  const html = localizePage(guidePage(id), r.en + '.html', { enPath, huPath: null });
  const outName = r.en + '.html';
  fs.writeFileSync(path.join(OUT, outName), enhanceImgs(html, path.join(OUT, outName)), 'utf8');
}

write('index.html', home);
write('sfx-builder.html', productPage('sfx-builder'));
write('launcher.html', productPage('launcher'));
write('download.html', download);
write('buy.html', buy);
write('faq.html', faq);
writeGuide('builder');
writeGuide('launcher');
writeGuide('lightweight');
writeGuide('portable');
writeGuide('windows');

// ---------- Cikk: Ten minutes to a WinPE launcher (2026-12-30) ----------
write('winpe-launcher-ten-minutes.html', page({
  title: 'Ten minutes to a WinPE launcher — CPC Utils',
  description: 'WinPE launcher setup for the bench: group the tools you carry, start any of them with one click in WinPE — with a winpeshl.ini example.',
  canonical: SITE + '/winpe-launcher-ten-minutes',
  content: `<section class="page-head"><div class="wrap">
    <h1>Ten minutes to a WinPE launcher</h1>
    <p class="lead">A bench tech's notes: the tools you carry, grouped, one click away — in WinPE and on Windows.</p>
  </div></section>
  <section class="section"><div class="wrap">
    <p class="prose-body">The stick in my pocket has fourteen years of other people's machines on it. MemTest86, a couple of imaging tools, five different flash utilities, the Windows ISOs, and a folder called "new" that hasn't been new since 2019.</p>
    <p class="prose-body">The tools were never the problem. The problem is remembering where the hell CrystalDiskInfo is when a machine lands on the bench with a blue screen and the customer is standing at the counter. And in WinPE it's worse: there's no Start menu to search, no pinned taskbar, nothing. You get <code>X:\\Windows\\System32</code> and your memory.</p>
    <p class="prose-body">This is where a launcher earns its place on the stick. Not a Start menu replacement — a bench tool. CPC MInst Launcher shows the tools you actually carry as a grouped list, starts any of them with one click, and keeps the whole thing in a profile file that travels with the stick. You build the list once. New stick, same list.</p>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">What goes on the stick</h2></div>
    <p class="prose-body">The launcher doesn't install anything and doesn't write to the registry. It starts what's on the stick and remembers how you organised it. The profile is a file — copy it to a new USB drive along with the launcher and the groups are already there: Diagnostics, Imaging, Install, Vendor tools, whatever you actually use.</p>
  </div></section>
  <section class="section"><div class="wrap">
    <figure class="guide-fig"><img src="/assets/img/launcher-groups.webp" alt="CPC MInst Launcher window with the tools grouped"><figcaption>The launcher window: the tools you carry, grouped.</figcaption></figure>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">The ten-minute setup</h2></div>
    <ol class="article-list">
      <li><strong>Drop the launcher on the stick.</strong> One executable. No installer, no runtime, no .NET.</li>
      <li><strong>Make your groups.</strong> The group manager takes folders and files. The list header has a filter, so typing "cry" narrows it to CrystalDiskInfo before you've finished the word.</li>
      <li><strong>Make the profile.</strong> Windows profile for the bench, PE profile for the field. The launcher recognises WinPE by itself: it checks the MiniNT registry key first, then winpeshl.exe under <code>X:\\Windows\\System32</code>, and loads the PE profile. Nothing to switch by hand.</li>
      <li><strong>Set the PE behaviour.</strong> Items marked autorun start in profile order when the launcher is invoked with <code>/autorun</code> — one after the other, with a short pause so two programs don't fight over the same window. An autorun item can be a portable tool or a setup program sitting on the stick; the launcher only starts it, the program itself does the rest. <code>/minimized</code> keeps the window out of the way while the shell starts. In PE the shell starts after the launcher, so the notification area may not exist yet; the launcher retries the tray icon instead of giving up on the first attempt.</li>
    </ol>
    <p class="prose-body">In WinPE the launcher is normally started from <code>winpeshl.ini</code>:</p>
    <pre class="codeblock"><code>[LaunchApps]
"X:\\Tools\\MInst\\minst.exe","/autorun /minimized"</code></pre>
    <p class="prose-body">Add this line to <code>X:\\Windows\\System32\\winpeshl.ini</code> — in the <code>[LaunchApps]</code> section if the file already has one. The path is wherever you keep the launcher on the PE image.</p>
  </div></section>
  <section class="section"><div class="wrap">
    <figure class="guide-fig"><img src="/assets/img/launcher-winpe.png" alt="CPC MInst Launcher on the CPC WinPE 11 desktop, with the tool list grouped on the right"><figcaption>CPC MInst Launcher on the CPC WinPE 11 desktop — the same profile, the same groups.</figcaption></figure>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">Quick search with Ctrl+Q (Beacon)</h2></div>
    <p class="prose-body">The grouped list is the bench itself. When you're in a hurry there's the Beacon: Ctrl+Q opens a quick search over any window. It searches the profile and its folders — and on Windows, the Start menu too — and it doubles as a calculator. Type <code>&gt;</code> and you get 251 built-in command templates (try <code>&gt;diskpart</code> or <code>&gt;bcdedit</code>). In PE the Start menu part simply doesn't exist, and the launcher doesn't pretend it does.</p>
  </div></section>
  <section class="section"><div class="wrap">
    <figure class="guide-fig"><img src="/assets/img/launcher-search-profile.webp" alt="Beacon quick search (Ctrl+Q) over the launcher profile"><figcaption>The Beacon: Ctrl+Q over any window.</figcaption></figure>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">What it is not</h2></div>
    <p class="prose-body">It's a launcher, not an installer package. It doesn't install anything, doesn't write to the registry, and it is not a replacement for an Inno Setup or MSI wizard. It starts programs — portable tools, or a <code>setup.exe</code> you put on the stick yourself — and that's all. If you need a wizard with shortcuts and an uninstall entry, that's a different job.</p>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">The part that saves the evening</h2></div>
    <p class="prose-body">The customer is at the counter, the machine doesn't boot, and you need to know what you're dealing with before you promise anything. MemTest86 already ran and the RAM is clean; now boot PE, open the launcher, hit the Diagnostics group and start CrystalDiskInfo — one click away on the same stick. The list was built once, on a quiet afternoon, and it hasn't changed since.</p>
    <p class="prose-body">That's the whole point: the tools are already there. The list shouldn't be rebuilt every time the media is prepared.</p>
  </div></section>`
}));
// ---------- Cikk: Extract a 7-Zip SFX EXE without running it (2026-12-30) ----------
write('extract-7zip-sfx.html', page({
  title: 'Extract a 7-Zip SFX EXE without running it — CPC Utils',
  description: 'How to open a 7-Zip SFX EXE as an archive: 7-Zip, the command line, the # view, and the 7z signature when nothing else works.',
  canonical: SITE + '/extract-7zip-sfx',
  content: `<section class="page-head"><div class="wrap">
    <h1>Extract a 7-Zip SFX EXE without running it</h1>
    <p class="lead">Open the archive, skip the stub.</p>
  </div></section>
  <section class="section"><div class="wrap">
    <p class="prose-body">You don't always have to double-click. A 7-Zip SFX is an archive with a stub in front of it — and the archive can be opened with 7-Zip, without running whatever is inside.</p>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">What an SFX actually is</h2></div>
    <p class="prose-body">A 7-Zip SFX is two or three pieces glued together: a small Windows executable (the stub — <code>7zSD.sfx</code> or <code>7zS.sfx</code>), an optional <code>config.txt</code> block in between, and the 7z archive. The stub unpacks the archive and maybe starts a program. The archive itself never changes.</p>
    <p class="prose-body">That means the file can be read like an archive — if the tool knows where to look.</p>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">The 7-Zip way</h2></div>
    <ol class="article-list">
      <li>Right-click the <code>.exe</code> → 7-Zip → Open archive.</li>
      <li>The archive opens in 7-Zip with the same folder tree.</li>
      <li>Extract what you need (or everything) to a folder.</li>
    </ol>
    <p class="prose-body">If the right-click menu isn't there, the same from the command line:</p>
    <pre class="codeblock"><code>7z x package.exe -o.\\extracted</code></pre>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">When 7-Zip doesn't see it</h2></div>
    <p class="prose-body">Some packages are not built with the standard 7-Zip stub — a custom or older SFX module won't open with the right-click menu. Before you reach for a hex editor, try 7-Zip → Open archive → <code>#</code> — it often finds the embedded 7z without one.</p>
    <p class="prose-body">If it doesn't, the archive is still in there: a 7z archive starts with the signature bytes <code>37 7A BC AF 27 1C</code>. The archive starts at those bytes — the signature is part of it, not something to cut past. A hex editor finds the signature in the file, and the archive begins there.</p>
  </div></section>
  <section class="section"><div class="wrap">
    <figure class="guide-fig"><img src="/assets/img/spot-unpack.png" alt="CPC 7z SFX Builder — Unpacker: extracting an existing SFX package"><figcaption>CPC 7z SFX Builder, Unpacker: extract an existing SFX without running it.</figcaption></figure>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">Why bother</h2></div>
    <ul class="ticks">
      <li><strong>Malware.</strong> You don't know the source of a file → unpack it first and look, or run it in a sandbox.</li>
      <li><strong>Support.</strong> A customer sent a package → look inside before you install anything.</li>
      <li><strong>Rebuild.</strong> You need the contents, not the stub.</li>
    </ul>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">The other side: repacking</h2></div>
    <p class="prose-body">If you want to change what the package does, you don't have to unpack and rebuild by hand. CPC 7z SFX Builder can repack an existing self-extracting package — the start-up program, the parameters, the installer mode are GUI fields.</p>
  </div></section>`
}));

// ---------- Cikk: Silent install without admin rights (2026-12-30) ----------
write('silent-install-without-admin.html', page({
  title: 'Silent install without admin rights — CPC Utils',
  description: 'What an SFX package can and cannot do: silent switches, UAC, asInvoker manifests, per-user install and the HKCU uninstall key.',
  canonical: SITE + '/silent-install-without-admin',
  content: `<section class="page-head"><div class="wrap">
    <h1>Silent install without admin rights: what an SFX package can and can't do</h1>
    <p class="lead">"Silent" and "no admin" are two different requirements. People mix them up all the time.</p>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">Two questions, not one</h2></div>
    <ol class="article-list">
      <li><strong>Silent</strong> — no UI: no wizard, no progress dialog, no questions. It runs and finishes.</li>
      <li><strong>No admin</strong> — the user is not an administrator and UAC doesn't ask for a password.</li>
    </ol>
    <p class="prose-body">An SFX package can do both — within limits. The limits are what this article is about.</p>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">What an SFX package can do</h2></div>
    <ul class="ticks">
      <li>Unpack files to any folder the user can write to: a USB stick, <code>%LOCALAPPDATA%</code>, a folder on the bench.</li>
      <li>Start a program after unpacking, silently if the program takes the right switches.</li>
      <li>Run with a progress bar or completely hidden.</li>
      <li>Need no installer, no runtime, no admin — an SFX stub with an <code>asInvoker</code> manifest does not request elevation. Two traps: a file name with <code>setup</code> or <code>install</code> in it triggers Windows Installer Detection and a UAC prompt when there is no manifest, and the stock installer stub (<code>7zS.sfx</code>) can ask for elevation on its own.</li>
    </ul>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">What it can't do</h2></div>
    <ul class="ticks">
      <li>Write to <code>C:\\Program Files</code> or <code>C:\\Windows</code> — those need admin.</li>
      <li>Write <code>HKEY_LOCAL_MACHINE</code> registry keys, create services or drivers — those need admin.</li>
      <li>Show up in Apps &amp; Features as an installed program — a plain SFX unpacker creates no uninstall entry by itself. That takes installer mode, or logic that writes the <code>HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall</code> key — which is per-user and does not need admin.</li>
      <li>Install an MSI that asks for elevation — the MSI itself triggers UAC, not the SFX.</li>
    </ul>
  </div></section>
  <section class="section"><div class="wrap">
    <figure class="guide-fig"><img src="/assets/img/spot-installer.png" alt="CPC 7z SFX Builder — Installer page: install folder, shortcuts, uninstall entry, wizard"><figcaption>CPC 7z SFX Builder, Installer page — this is where the uninstall entry and the wizard come from.</figcaption></figure>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">How to install without admin</h2></div>
    <ul class="ticks">
      <li><strong>Per-user install:</strong> files under <code>%LOCALAPPDATA%</code>, shortcuts in the user's Start menu folder, optionally an uninstall entry under <code>HKCU</code>. No admin needed.</li>
      <li><strong>Portable:</strong> nothing to install — the folder runs from the stick.</li>
      <li><strong>If the app itself needs admin</strong> (service, driver, Program Files), no packaging trick avoids UAC. That's Windows, not the package.</li>
    </ul>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">The "silent" part</h2></div>
    <ul class="ticks">
      <li>An SFX stub can extract without a dialog (a config option).</li>
      <li>The program it starts runs silently only if it has silent switches (<code>/S</code>, <code>/silent</code>, <code>/quiet</code>, <code>/VERYSILENT</code>… — that depends on the program, not on the packager).</li>
      <li>CPC 7z SFX Builder exposes both ends: installer mode off for a portable package, or installer mode with wizard, shortcuts and uninstall entry when you need a real installer.</li>
    </ul>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">The short version</h2></div>
    <ul class="ticks">
      <li>SFX, portable: no admin, silent yes, no uninstall entry by default, no registry.</li>
      <li>Installer: usually admin, silent depends on the installer, uninstall entry and registry yes.</li>
    </ul>
  </div></section>`
}));

// ---------- Cikk: Why antivirus flags your self-extracting EXE (2026-12-30) ----------
write('antivirus-flags-sfx-exe.html', page({
  title: 'Why antivirus flags your self-extracting EXE — CPC Utils',
  description: 'What a VirusTotal false positive means for a self-extracting EXE, why it happens, and what actually helps: signing, reporting, reputation.',
  canonical: SITE + '/antivirus-flags-sfx-exe',
  content: `<section class="page-head"><div class="wrap">
    <h1>Why antivirus flags your self-extracting EXE (and what to do about it)</h1>
    <p class="lead">You build a clean package, upload it to VirusTotal, and one engine says Malicious (moderate Confidence). One. Out of 70.</p>
  </div></section>
  <section class="section"><div class="wrap">
    <p class="prose-body">That is not a detection. That is a false positive — and with self-extracting executables it happens more than with almost any other file type.</p>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">Why SFX gets flagged</h2></div>
    <ul class="ticks">
      <li><strong>Packed executable.</strong> An SFX is a stub plus a compressed archive. Packing is a classic malware trick, so the heuristics treat "small exe with a big compressed blob" as suspicious.</li>
      <li><strong>The stub is known.</strong> The stock 7-Zip SFX stubs have been used in malicious packages for years; some engines flag the module itself, not your content.</li>
      <li><strong>No signature.</strong> An unsigned exe has no publisher, and a freshly built file has no download history either.</li>
      <li><strong>New file.</strong> Even a clean file is unknown until enough people download it. That's SmartScreen and download reputation, not the AV.</li>
    </ul>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">What the numbers look like</h2></div>
    <p class="prose-body">A typical false positive is 1–3 engines out of 60–70. Our own packages: 1/69 and 1/70, both the same engine (Elastic, "Malicious (moderate Confidence)"), everything else clean.</p>
    <p class="prose-body">A real detection looks the opposite: a dozen engines, several big vendors, often with a named family.</p>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">What you can do</h2></div>
    <ol class="article-list">
      <li><strong>Sign the exe.</strong> An OV/EV code-signing certificate or Azure Artifact Signing (formerly Trusted Signing) gives the file a verified publisher. Signed files get flagged far less.</li>
      <li><strong>Report the false positive.</strong> Every vendor has its own submission form, and VirusTotal keeps a list of those contacts in its documentation. One vendor is one form.</li>
      <li><strong>Check what got flagged.</strong> If the engine names the SFX module, it's the stub — not your payload. If it names your program, look at the program.</li>
      <li><strong>Keep the file stable.</strong> Don't rebuild the same version under the same name, and don't re-upload the same hash in a loop hoping the result changes.</li>
      <li><strong>Wait for reputation.</strong> SmartScreen and download reputation build over time and downloads.</li>
    </ol>
  </div></section>
  <section class="section"><div class="wrap">
    <figure class="guide-fig"><img src="/assets/img/shot-builder-verify.webp" alt="CPC 7z SFX Builder — Verify tab: the built package checked before it ships"><figcaption>CPC 7z SFX Builder, Verify tab: check the package before you ship it.</figcaption></figure>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">What we did</h2></div>
    <p class="prose-body">Both CPC Utils programs are signed, and the SFX stubs are built into the application instead of being downloaded separately. The single-engine hit on the Setup packages is a false positive report to the vendor, not a reason to rebuild.</p>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">The short version</h2></div>
    <p class="prose-body">1–2 engines out of 70 is a false positive, not a detection. Sign it, report it, check what exactly they flagged — and don't chase the scanners with a rebuild.</p>
  </div></section>`
}));

// ---------- Cikk: config.txt - 7-Zip SFX stub parameters (2026-12-30) ----------
write('7zip-sfx-config-txt.html', page({
  title: 'config.txt: 7-Zip SFX stub parameters, explained — CPC Utils',
  description: 'The stock 7zS/7zSD config.txt keys, the traps (BOM, end marker, no config), and what the Modified 7zSD module adds on top.',
  canonical: SITE + '/7zip-sfx-config-txt',
  content: `<section class="page-head"><div class="wrap">
    <h1>config.txt: 7-Zip SFX stub parameters, explained</h1>
    <p class="lead">Three files and one copy command — and a text file that decides what the package does.</p>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">The three pieces</h2></div>
    <pre class="codeblock"><code>copy /b 7zSD.sfx + config.txt + archive.7z package.exe</code></pre>
    <ul class="ticks">
      <li>the stub (<code>7zS.sfx</code> or <code>7zSD.sfx</code>)</li>
      <li>the config (<code>config.txt</code>, optional)</li>
      <li>the archive</li>
    </ul>
    <p class="prose-body">The order is the command: stub, then config, then archive. Swap any two and the package won't start.</p>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">The config file</h2></div>
    <p class="prose-body">Plain UTF-8 text, starting with <code>;!@Install@!UTF-8!</code> and ending with <code>;!@InstallEnd@!</code>:</p>
    <pre class="codeblock"><code>;!@Install@!UTF-8!
Title="My Setup"
BeginPrompt="Install MyApp?"
Progress="yes"
RunProgram="setup.exe"
;!@InstallEnd@!</code></pre>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">The keys that matter</h2></div>
    <p class="prose-body">The stock stub reads seven keys:</p>
    <ul class="ticks">
      <li><strong>Title</strong> — the caption of the dialog.</li>
      <li><strong>BeginPrompt</strong> — the question shown before extraction. Leave it out and the package just starts.</li>
      <li><strong>Progress</strong> — <code>yes</code> / <code>no</code>: show a progress bar during extraction.</li>
      <li><strong>RunProgram</strong> — what runs after extraction. <code>%%T</code> is the temp folder the files were extracted to.</li>
      <li><strong>Directory</strong> — a subfolder prefix for <code>RunProgram</code> / <code>ExecuteFile</code> inside the extracted folder; the files themselves always extract to the temp folder.</li>
      <li><strong>ExecuteFile</strong> / <strong>ExecuteParameters</strong> — run a file with parameters (the simple form of RunProgram).</li>
    </ul>
    <p class="prose-body">The Modified 7zSD module (a third-party build, not the LZMA SDK one) adds keys like <code>GUIMode</code>, <code>ExtractDialogText</code>, <code>ExtractTitle</code>, <code>ExtractCancelText</code> and <code>InstallPath</code> (a fixed target folder). Those do nothing in the stock stub — check which module your package is built on.</p>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">The traps</h2></div>
    <ul class="ticks">
      <li><strong>BOM.</strong> If your editor saves the file as UTF-8 with a BOM, the first line is no longer <code>;!@Install@!UTF-8!</code> and the stub won't read the config. Save without BOM.</li>
      <li><strong>Missing end marker.</strong> The last line must be <code>;!@InstallEnd@!</code>.</li>
      <li><strong>No config at all.</strong> With the installer stubs (<code>7zS.sfx</code> / <code>7zSD.sfx</code>) the package extracts and then tries to run <code>setup.exe</code> by default — and errors if the archive doesn't contain one. Only the plain extractor stub (<code>7z.sfx</code>) works with no config and no program.</li>
      <li><code>%%T</code> is the temp folder, not the current directory.</li>
    </ul>
  </div></section>
  <section class="section"><div class="wrap">
    <figure class="guide-fig"><img src="/assets/img/builder-preinstall.webp" alt="CPC 7z SFX Builder — Run page: program to run, parameters, extraction folder, pre-install files"><figcaption>CPC 7z SFX Builder, Run page — the config fields from the GUI.</figcaption></figure>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">Why use a GUI instead</h2></div>
    <p class="prose-body">Hand-writing <code>config.txt</code> works, but every rebuild is a new chance for a typo in a key name. CPC 7z SFX Builder sets the same fields from a GUI — title, prompt, run program, extraction folder, progress — and builds the package in one step with its own built-in stub instead of the stock <code>7zSD.sfx</code>. The Verify tab checks the finished package before you ship it.</p>
  </div></section>`
}));

// ---------- Cikk: SFX vs MSI vs NSIS (2026-12-30) ----------
write('sfx-vs-msi-vs-nsis.html', page({
  title: 'SFX vs MSI vs NSIS: which packaging for internal IT — CPC Utils',
  description: 'MSI, NSIS or a self-extracting archive: what each one does, where it wins, and which one internal IT should pick.',
  canonical: SITE + '/sfx-vs-msi-vs-nsis',
  content: `<section class="page-head"><div class="wrap">
    <h1>SFX vs MSI vs NSIS: which packaging for internal IT</h1>
    <p class="lead">Three names, three different jobs. Picking by habit is how a managed deployment turns into a support ticket.</p>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">What each one is</h2></div>
    <ul class="ticks">
      <li><strong>MSI</strong> — the Windows Installer package. Microsoft's own format: install, repair, uninstall, per-machine or per-user, standard command line (<code>msiexec /i package.msi /qn</code>).</li>
      <li><strong>NSIS</strong> — Nullsoft Scriptable Install System: an open-source installer builder that compiles a script into a single <code>.exe</code>. Silent with <code>/S</code>.</li>
      <li><strong>SFX</strong> — a self-extracting archive: a 7-Zip stub plus the archive. It unpacks, maybe starts a program. A plain SFX has no registry, no uninstall entry, no repair — installer mode adds those.</li>
    </ul>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">Where they win</h2></div>
    <ul class="ticks">
      <li><strong>MSI:</strong> native Group Policy, SCCM, Intune — the one format a policy can push without a wrapper. One file, standard switches, one way to uninstall.</li>
      <li><strong>NSIS:</strong> a wizard-style <code>.exe</code> installer for a product. Full control over pages, shortcuts, registry keys, silent switch.</li>
      <li><strong>SFX:</strong> a bench stick, a portable toolkit, an internal script bundle. No install — unpack and go.</li>
    </ul>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">Where they hurt</h2></div>
    <ul class="ticks">
      <li><strong>MSI:</strong> authoring is heavy (WiX, Advanced Installer); and an MSI that needs admin still asks for UAC.</li>
      <li><strong>NSIS:</strong> you maintain a script, and a native GPO won't deploy it.</li>
      <li><strong>SFX:</strong> a plain SFX has no uninstall entry, no registry, no repair — it is not a managed package.</li>
    </ul>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">Quick comparison</h2></div>
    <ul class="ticks">
      <li><strong>Native GPO deployment:</strong> MSI yes · NSIS no · SFX no</li>
      <li><strong>Intune / SCCM:</strong> any of them as a Win32 app — a <code>.exe</code> goes wrapped as <code>.intunewin</code></li>
      <li><strong>Silent switch:</strong> MSI <code>msiexec /qn</code> · NSIS <code>/S</code> · SFX via config</li>
      <li><strong>Uninstall entry:</strong> MSI yes · NSIS yes · plain SFX no (installer mode yes)</li>
      <li><strong>Registry:</strong> MSI yes · NSIS yes · plain SFX no</li>
      <li><strong>Portable, no install:</strong> MSI no · NSIS no · SFX yes</li>
      <li><strong>Per-user, no admin:</strong> MSI possible · NSIS possible · SFX yes</li>
    </ul>
  </div></section>
  <section class="section"><div class="wrap">
    <figure class="guide-fig"><img src="/assets/img/shot-builder-94.webp" alt="CPC 7z SFX Builder — Source page with the package contents and the build log"><figcaption>CPC 7z SFX Builder — the 7-Zip SFX route from a GUI.</figcaption></figure>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">The "internal IT" answer</h2></div>
    <ol class="article-list">
      <li>Deploying to many machines with native Group Policy → <strong>MSI</strong>.</li>
      <li>One installer for customers → <strong>NSIS</strong> (or Inno Setup).</li>
      <li>Tools on a USB stick or in WinPE → <strong>SFX</strong>.</li>
    </ol>
    <p class="prose-body">If you go the 7-Zip SFX route: CPC 7z SFX Builder builds the package from a GUI — portable, or in installer mode with wizard, shortcuts and uninstall entry.</p>
  </div></section>`
}));

// ---------- Cikk: 7-Zip SFX vs Inno Setup vs IExpress (2026-12-30) ----------
write('7zip-sfx-vs-inno-setup-vs-iexpress.html', page({
  title: '7-Zip SFX vs Inno Setup vs IExpress — CPC Utils',
  description: 'Three ways to make a self-extracting EXE: 7-Zip SFX (config.txt), Inno Setup (ISS script) and IExpress (SED) — what each is good for.',
  canonical: SITE + '/7zip-sfx-vs-inno-setup-vs-iexpress',
  content: `<section class="page-head"><div class="wrap">
    <h1>7-Zip SFX vs Inno Setup vs IExpress: which one for a self-extracting EXE?</h1>
    <p class="lead">Three tools come up every time someone asks how to make a self-extracting EXE. They look like the same job. They are not.</p>
  </div></section>
  <section class="section"><div class="wrap">
    <p class="prose-body">The question is not "which is best" — it's what you're shipping. A folder of tools for the bench, a one-file installer for a customer, or a quick wrapper for a script: three different answers.</p>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">The split: archive or installer</h2></div>
    <p class="prose-body">A plain 7-Zip SFX is an archive with a stub. It unpacks, maybe starts something, and that's it — no registry, no uninstall entry, no shortcuts. (Installer mode adds those.)</p>
    <p class="prose-body">Inno Setup is an installer. It writes registry keys, creates shortcuts, registers an uninstaller, and shows a wizard.</p>
    <p class="prose-body">IExpress is Microsoft's own wrapper: a CAB inside an EXE with a small wizard.</p>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">7-Zip SFX</h2></div>
    <p class="prose-body"><strong>What it is:</strong> 7-Zip's SFX module (<code>7zSD.sfx</code> / <code>7zS.sfx</code>) plus a <code>config.txt</code>, joined to the archive. The result is one EXE that unpacks itself on a machine with no archiver.</p>
    <p class="prose-body"><strong>Good for:</strong> portable toolkits, bench sticks, anything that should not touch the system.</p>
    <p class="prose-body"><strong>Watch out for:</strong> the <code>config.txt</code> is hand-written, the module and the archive are assembled from the command line (<code>copy /b</code>), and a plain SFX has no wizard and no uninstall.</p>
    <p class="prose-body"><strong>If you go this route:</strong> CPC 7z SFX Builder does the same job in a GUI — source, launch options, installer mode, Verify tab — with its own built-in stub instead of the hand-written config.</p>
  </div></section>
  <section class="section"><div class="wrap">
    <figure class="guide-fig"><img src="/assets/img/builder-filelist.webp" alt="CPC 7z SFX Builder — Source file list with the package contents"><figcaption>CPC 7z SFX Builder — the source list that goes into the package.</figcaption></figure>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">Inno Setup</h2></div>
    <p class="prose-body"><strong>What it is:</strong> a script-driven installer (ISS) with INI-style sections and optional Pascal scripting.</p>
    <p class="prose-body"><strong>Good for:</strong> customer-facing installers with shortcuts, uninstall, registry, license page.</p>
    <p class="prose-body"><strong>Watch out for:</strong> you write and maintain a script; the result is an installer, not a portable archive.</p>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">IExpress</h2></div>
    <p class="prose-body"><strong>What it is:</strong> the built-in Windows wizard (SED directive), CAB-based.</p>
    <p class="prose-body"><strong>Good for:</strong> a quick wrapper around a script or a couple of files; nothing to install.</p>
    <p class="prose-body"><strong>Watch out for:</strong> old UI, limited options, no uninstall — not something to ship as a product.</p>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">Side by side</h2></div>
    <ul class="ticks">
      <li><strong>Registry / uninstall:</strong> plain 7-Zip SFX — no (installer mode yes) · Inno Setup — yes · IExpress — no</li>
      <li><strong>Wizard:</strong> plain 7-Zip SFX — no (installer mode yes) · Inno Setup — yes · IExpress — yes (basic)</li>
      <li><strong>Config:</strong> 7-Zip SFX — <code>config.txt</code> · Inno Setup — ISS script · IExpress — SED</li>
      <li><strong>GUI build:</strong> 7-Zip SFX — not by default (CPC 7z SFX Builder: yes) · Inno Setup — IDE · IExpress — wizard</li>
      <li><strong>Stub overhead:</strong> 7-Zip SFX — small · Inno Setup — bigger · IExpress — small</li>
      <li><strong>Best for:</strong> portable toolkits / real installers / quick wrappers</li>
    </ul>
  </div></section>
  <section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal">Which one</h2></div>
    <ol class="article-list">
      <li>"I need a folder of tools in one EXE, no install" → 7-Zip SFX (or the Builder).</li>
      <li>"I need a proper installer with shortcuts and uninstall" → Inno Setup.</li>
      <li>"I need to wrap a script quickly on a stock Windows" → IExpress.</li>
    </ol>
  </div></section>`
}));

// --- kiadastortenet: a fajl elejen betoltott changelog ---
const chlog = changelog;
// 2026-11-28 (PAI): kezzel karbantartott osszefoglalo blokkok (data/highlights.json).
// A tablazat buildenkenti pontos, ez a resz temak szerint osszegez.
const highlights = (() => {
  try { return JSON.parse(fs.readFileSync(path.join(DATA, 'highlights.json'), 'utf8')); } catch { return null; }
})();
const highlightsOf = (id) => (highlights && Array.isArray(highlights[id])) ? highlights[id] : [];
const relTable = p => p.releases.length
  ? `<div class="rel-wrap"><table class="rel-table"><thead><tr><th>Version</th><th>Date</th><th>Size</th><th>SHA-256</th></tr></thead><tbody>
${p.releases.map(r => `<tr><td class="mono">${esc(r.version)}</td><td>${esc(r.date)}</td><td>${fmtSize(r.size)}</td><td class="mono">${esc(r.sha.slice(0, 16))}…</td></tr>`).join('\n')}
</tbody></table></div>`
  : '<p class="hint">No public release recorded yet.</p>';

write('changelog.html', page({
  title: 'Changelog — CPC Utils',
  description: HU
    ? 'Kiadástörténet a CPC 7z SFX Builderhez és a CPC MInst Launcherhez: megjelent verziók és fejlesztési mérföldkövek dátummal, mérettel és SHA-256-tal.'
    : 'Release history for CPC 7z SFX Builder and CPC MInst Launcher: published versions and development milestones with date, size and SHA-256.',
  canonical: SITE + '/changelog',
  content: `<section class="page-head"><div class="wrap"><h1>Changelog</h1><p class="lead">Published releases and development milestones are listed with date, size and SHA-256. Several builds from the same day are grouped under the final build of that day. The download page always shows the current one.</p></div></section>
  ${chlog ? chlog.products.map(p => `<section class="section"><div class="wrap">
    <div class="section-head"><h2 class="reveal with-ico">${appImg(appOf(p.name))}<span>${esc(p.name)}</span></h2></div>
    ${highlightsOf(p.id).map(h => `<article class="card hl-card"><div class="hl-head"><h3>${esc(h.title)}</h3><span class="hl-range mono">${esc(h.range)} · ${esc(h.date)}</span></div><ul>${h.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul></article>`).join('\n    ')}
    ${relTable(p)}
  </div></section>`).join('\n  ') : `<section class="section"><div class="wrap"><p class="hint">Release history is being assembled. <a href="/download">Current version and checksum</a></p></div></section>`}
  <section class="section section-alt"><div class="wrap"><p class="hint">The table lists published milestones; several builds from the same day are grouped under the final build of that day. The summaries above group the changes by theme, not by build number.</p></div></section>`
}));

write('about.html', page({
  title: 'About — CPC Utils',
  description: 'CPC Utils brings together the in-house software of Central PC, a repair shop in Pécs, Hungary: portable Windows tools for technicians since 2013.',
  canonical: SITE + '/about',
  content: `<section class="page-head"><div class="wrap"><h1>Born out of repair work – not for marketing</h1>
  <p class="lead">CPC Utils brings together the in-house software developed by Central PC in Pécs. The repair shop has been operating since 2013, and we repair, build, and set up computers and laptops.</p></div></section>
  <section class="section"><div class="wrap prose-grid">
    <article class="card prose-card"><h2>Who we are</h2><p><strong>Central PC</strong> has been running its brand-independent computer and laptop repair shop at the same location in Pécs since 2013, with more than 25 years of professional experience.</p>
    <p>Our background goes beyond classic hardware repair: we previously worked in sound engineering and IT in television and radio (Pécs TV &amp; Radio), handled server operations (InfoComplex ServerPark), and provided system administration and network support for small and medium-sized businesses. These programs grew out of that daily practice — hardware repair, server operations, system deployment, and corporate IT support.</p>
    <button class="about-short" type="button" data-yt="u4gNWQIrNX0" aria-label="Play the short video about our repair shop: common faults customers bring to us"><img src="/assets/img/about-short-poster.webp" alt="Central PC repair shop – short video about the repairs we do"><span class="about-short-play" aria-hidden="true">&#9654;</span></button>
    <p>More about the shop and its services: <a href="https://www.centralpc.hu/english/" rel="noopener" target="_blank">centralpc.hu/english</a>.</p></article>
    <article class="card prose-card prose-flow"><h2>Why we built them</h2><p>Good utilities don't come from office brainstorming; they come from having a broken machine on the bench that needs fixing. Software development started here as a hobby to make our own repair work faster and simpler. Our first major internal project was a custom mini ERP system (CPC StockGo) for managing partners, inventory, and delivery notes.</p>
    <p>These two public programs are two halves of the same repair workflow. When a machine won't boot, we start WinPE from an external SSD and need our diagnostic and data recovery programs immediately, without installers or .NET, organized the exact same way as on our Windows shop PCs. That is why CPC MInst Launcher exists. Those portable packages also have to be built quickly without manual scripts or config.txt files. That is where CPC 7z SFX Builder comes in.</p>
    <p>The first versions ran exclusively on our own shop PCs and external SSDs for diagnosing and repairing customer machines. Later, we realized these two programs had outgrown our own workshop and could be useful to other technicians and power users. Once they reached a state ready for public release, we published them. We still build them primarily for ourselves: every external service SSD and WinPE image we use is built with them. If something gets in the way of daily work, we fix it. We don't add unnecessary features.</p></article>
  </div>
  </section>
  <section class="section section-alt"><div class="wrap">
    <div class="section-head"><h2 class="reveal">Built for real repair work</h2><p class="section-sub reveal">What these programs do in our own repair shop every day.</p></div>
    <div class="prose-grid">
      <article class="card prose-card"><h2>Self-extracting packages and installers</h2><p>We use 7z SFX Builder to create portable program packages and self-extracting installers. Installer mode, pre-execution commands, icon and version metadata, and the Verify tab for checking finished packages are all there because daily repair work required them.</p></article>
      <article class="card prose-card"><h2>One program list for Windows and WinPE</h2><p>MInst Launcher runs the same program list under both Windows and WinPE. The profile file can live anywhere, on a local drive or external media, and the single EXE next to it launches from anywhere. Grouped folders open cleanly, quick search finds any program out of hundreds instantly, and the PE profile loads the exact same list inside the recovery environment.</p></article>
      <article class="card prose-card"><h2>Consistent, repeatable workflows</h2><p>System images, driver packs, backup tasks, and service media are all built within a unified workflow, making machine setup repeatable instead of relying on manual notes. These programs grew directly out of that practice.</p></article>
      <article class="card prose-card"><h2>What this means for you</h2><ul><li>A single portable EXE file: no installation, no .NET, no external runtime.</li><li>Settings are stored next to the program, not in the Windows Registry.</li><li>No registration, no telemetry, and no email address required to download.</li><li>Built-in verification: the finished package can be inspected before release.</li><li>Digitally signed releases using Microsoft Trusted Signing.</li></ul></article>
    </div>
    <article class="card prose-card" style="margin-top:18px"><h2>What's next</h2><p>We are working on additional small, single-purpose utilities for technicians and power users, following the same principles: portable, with no installer and no external runtime. Some will be free, and some will require a license.</p><p>We only publish them once they run reliably in our daily repair work and we are confident releasing them. Each one gets its own page and an entry in the <a href="/changelog">changelog</a>.</p></article>
  </div></section>
  <section class="section"><div class="wrap prose-grid">
    <article class="card prose-card"><h2>Company details</h2>
      <ul>
        <li><strong>Central PC Service Bt.</strong> (Central PC Service Szolgáltató Betéti Társaság)</li>
        <li>Registered office: 7632 Pécs, Anikó utca 12. 9. em. 28., Hungary</li>
        <li>Workshop: 7632 Pécs, Nagy Imre út 32., Hungary</li>
        <li>Company registration number: 02-06-074448 · Tax ID: 25504934-1-02 · EU VAT ID: HU25504934</li>
        <li>Repair shop: <a href="https://centralpc.hu/" rel="noopener" target="_blank">centralpc.hu</a></li>
        ${copy.about.supportHtml}
      </ul>
    </article>
    <article class="card prose-card"><h2>Questions or feedback</h2>
      ${copy.about.feedbackHtml}
      <p>Developed in Hungary by an independent repair shop in Pécs.</p>
      <p><a class="btn btn-ghost" href="/contact">Contact ${icon('arrow-right', 15)}</a></p>
    </article>
  </div></section>`
}));

write('contact.html', page({
  title: copy.contact.title,
  description: copy.contact.description,
  canonical: SITE + '/contact',
  content: `<section class="page-head"><div class="wrap"><h1>${esc(copy.contact.h1)}</h1><p class="lead">${esc(copy.contact.lead)}</p></div></section>
  <section class="section" id="report"><div class="wrap">
    <h2>${esc(copy.contact.reportTitle)}</h2>
    <p>${esc(copy.contact.reportLead)}</p>
    <p class="cta-links">${copy.contact.reportLinks.map(([label, href]) => `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(label)}</a>`).join('<span>·</span>')}</p>
    <p class="hint">${copy.contact.reportFallbackHtml}</p>
  </div></section>
  <section class="section"><div class="wrap prose-grid">
    <article class="card prose-card"><h2>${esc(copy.contact.licenseTitle)}</h2><p><strong>${esc(copy.contact.licenseEmail)}</strong></p><ul>${copy.contact.licenseItems.map(x => `<li>${esc(x)}</li>`).join('')}</ul></article>
    <article class="card prose-card"><h2>${esc(copy.contact.generalTitle)}</h2><p><strong>${esc(copy.contact.generalEmail)}</strong></p><ul>${copy.contact.generalItems.map(x => `<li>${esc(x)}</li>`).join('')}</ul></article>
  </div></section>
  <section class="section"><div class="wrap"><h2>${esc(copy.contact.bugTitle)}</h2><p>${esc(copy.contact.bugBody)}</p></div></section>`
}));
write('404.html', page({
  title: 'Page not found — CPC Utils',
  description: 'This page does not exist.',
  content: `<section class="page-head"><div class="wrap"><h1>This page unpacked somewhere else</h1><p class="lead">The link you followed points at a page that is not here. The front page, the download and the docs are a good place to restart.</p><div class="hero-actions"><a class="btn btn-primary" href="/">Back to the start</a><a class="btn btn-ghost" href="/download">Free download</a></div></div></section>`
}));
write('legal/eula.html', page({
  title: 'End user license — CPC Utils',
  description: 'Licence summary for CPC Utils products: perpetual licence, 12 months of updates and support, one workstation, no redistribution.',
  canonical: SITE + '/legal/eula',
  content: `<section class="page-head"><div class="wrap"><h1>End user license</h1><p class="lead">A plain summary. The binding text ships with every release and is shown on the License page inside the program.</p></div></section>
  <section class="section"><div class="wrap prose-grid">
    <article class="card prose-card"><h2>What you get</h2><ul><li>The licence is <strong>perpetual</strong>: the version you buy keeps working.</li><li><strong>CPC 7z SFX Builder Pro:</strong> one workstation, includes 12 months of updates and support. When that period ends the program still works; it simply stops receiving updates.</li><li><strong>CPC MInst Launcher PRO:</strong> a lifetime licence, personal to the licensed user (one technician); it covers their primary workstation and the portable USB drives and WinPE rescue environments operated by that user on client machines. Simultaneous use by multiple technicians requires one licence per user.</li><li>Activation needs an internet connection once.</li></ul></article>
    <article class="card prose-card"><h2>What you may not do</h2><ul><li>Redistribute or resell the licensed edition as your own product.</li><li>Share one key between users or use it outside the scope of the licence.</li><li>Remove the licence or branding notices from the program itself.</li></ul></article>
  </div>
  <p class="hint" style="margin-top:26px">Moving to another machine? The program exports the licence to a password-protected key file - <a href="/docs/">see the documentation</a>. Questions about a specific case: <a href="/contact">contact</a>.</p></section>`
}));

write('legal/privacy.html', page({
  title: 'Privacy — CPC Utils',
  description: 'What the website and the programs store: no advertising trackers, no account, no telemetry from the tools.',
  canonical: SITE + '/legal/privacy',
  content: `<section class="page-head"><div class="wrap"><h1>Privacy</h1><p class="lead">Short version: the website does not follow you, and the programs do not report on you.</p></div></section>
  <section class="section"><div class="wrap prose-grid">
    <article class="card prose-card"><h2>The website</h2><ul><li>No advertising trackers and no profiling cookies.</li><li>No account and no newsletter: downloading requires no email address.</li><li>The download page asks our release endpoint for the current version, which records the request like any web server does.</li><li>When you buy a licence, the order is handled by <strong>Polar Software, Inc.</strong> (polar.sh), our Merchant of Record: your name, email address and payment details are processed by Polar as described in <a href="https://polar.sh/legal/privacy">Polar's privacy policy</a>. We receive the order confirmation (name, email, product, licence key) to deliver the key and support; we do not receive your card details.</li></ul></article>
    <article class="card prose-card"><h2>The programs</h2><ul><li>No telemetry, no usage statistics, no crash uploading.</li><li>Settings are stored next to the executable, not in the cloud.</li><li>Activation contacts our licence server once and sends the key plus a machine-bound identifier; nothing else.</li></ul></article>
  </div>
  <p class="hint" style="margin-top:26px">Data controller: <strong>Central PC Service Bt.</strong>, 7632 Pécs, Anikó utca 12. 9. em. 28., Hungary. Data requests, deletion, anything unclear: <a href="/contact">info@cpcutils.com</a>.</p></section>`
}));

write('legal/terms.html', page({
  title: 'Terms of service — CPC Utils',
  description: 'Terms of service for CPC Utils software licences: who sells them, how payment works through Polar, what the licence allows and how refunds work.',
  canonical: SITE + '/legal/terms',
  content: `<section class="page-head"><div class="wrap"><h1>Terms of service</h1><p class="lead">Who sells what, under which terms, and where to ask if something is unclear.</p></div></section>
  <section class="section"><div class="wrap prose-grid">
    <article class="card prose-card"><h2>Who we are</h2><p>CPC Utils is the software brand of <strong>Central PC Service Bt.</strong>, registered seat: 7632 Pécs, Anikó utca 12. 9. em. 28., Hungary; shop and service site: 7632 Pécs, Nagy Imre út 32., Hungary (company registration no. 02-06-074448, tax no. 25504934-1-02).</p><p>Contact: <strong>support@cpcutils.com</strong> (licences and product support) and <strong>info@cpcutils.com</strong> (everything else).</p></article>
    <article class="card prose-card"><h2>What we sell</h2><p>We sell licences to use our Windows desktop programs: <strong>CPC 7z SFX Builder</strong> (a self-extracting archive builder) and <strong>CPC MInst Launcher</strong> (an application launcher for Windows and WinPE). The free editions are free to use. The paid editions are software licences: not a physical product, and not a service.</p></article>
  </div>
  <div class="prose-grid" style="margin-top:18px">
    <article class="card prose-card"><h2>Orders and payment</h2><p>Our order process is conducted by our online reseller <strong>Polar Software, Inc.</strong>, 3500 South DuPont Highway, Dover, DE 19901, United States (polar.sh). Polar is the <strong>Merchant of Record</strong> for all our orders: it takes the payment, issues the invoice and handles the applicable taxes. Polar also provides customer service inquiries and handles returns.</p><p>Prices are shown in US dollars. The currency and the applicable taxes are shown on the Polar checkout before you confirm the order.</p></article>
    <article class="card prose-card"><h2>The licence</h2><ul><li>Every paid licence is a <strong>perpetual, non-exclusive</strong> licence, delivered as a licence key.</li><li><strong>CPC 7z SFX Builder Pro</strong> covers one workstation and includes 12 months of updates and support. The optional renewal adds another 12 months; without it the program keeps working.</li><li><strong>CPC MInst Launcher PRO</strong> is a lifetime licence for the current and future versions of the launcher, and includes automatic updates, the Continuous channel and technical support. It is personal to the licensed user (one technician) and covers their primary workstation as well as the portable USB drives and WinPE rescue environments operated by that user on client machines. Simultaneous use by multiple technicians requires one licence per user. The PRO licence is a one-time $9.90 payment.</li><li>You may not resell, redistribute or share the licence key, or remove licence notices from the program.</li></ul></article>
  </div>
  <div class="prose-grid" style="margin-top:18px">
    <article class="card prose-card"><h2>Changes, availability, liability</h2><p>We keep improving the programs and this website; features may change, and a release may be replaced by a newer one. The programs are provided as they are. Nothing in these terms limits the rights you have as a consumer under the law applicable in your country.</p><p>These terms are governed by Hungarian law.</p></article>
    <article class="card prose-card"><h2>Refunds</h2><p>Every purchase is covered by our 14-day refund policy — see the <a href="/legal/refunds">refund policy</a>. A refund request can be sent to <strong>support@cpcutils.com</strong> or through Polar.</p></article>
  </div>
  <p class="hint" style="margin-top:26px">Last updated: 21 December 2026.</p></section>`
}));

write('legal/refunds.html', page({
  title: 'Refund policy — CPC Utils',
  description: 'CPC Utils refund policy: 14 days from purchase, no argument needed. Refunds are paid back by Polar, our Merchant of Record.',
  canonical: SITE + '/legal/refunds',
  content: `<section class="page-head"><div class="wrap"><h1>Refund policy</h1><p class="lead">14 days, no argument needed: if the licence does not work for you, or you bought it by mistake, we refund it.</p></div></section>
  <section class="section"><div class="wrap prose-grid">
    <article class="card prose-card"><h2>The short version</h2><ul><li>You have <strong>14 days</strong> from the purchase to ask for a refund.</li><li>Write to <strong>support@cpcutils.com</strong> with the order number or the licence key, or open the request with Polar.</li><li>Once approved, the refund goes back to the original payment method.</li></ul></article>
    <article class="card prose-card"><h2>Digital content and the 14-day right of withdrawal</h2><p>A licence key is delivered immediately after payment. By completing the purchase you ask us to start delivery at once and acknowledge that you lose the statutory 14-day right of withdrawal for digital content. Independently of that, we still offer the 14-day refund policy described here as our own commitment.</p></article>
  </div>
  <div class="prose-grid" style="margin-top:18px">
    <article class="card prose-card"><h2>What happens to the licence</h2><p>When a purchase is refunded, the licence key is deactivated. If you bought a new licence instead of an upgrade, remove the key from the program before requesting the refund.</p></article>
    <article class="card prose-card"><h2>Who processes the refund</h2><p>Every order is handled by our payment partner Polar Software, Inc. (the Merchant of Record), so the refund is paid back by Polar. Polar also handles returns and customer service inquiries for the transaction.</p></article>
  </div>
  <p class="hint" style="margin-top:26px">If something looks wrong with a purchase, write to us first: <a href="/contact">support@cpcutils.com</a>. Last updated: 21 December 2026.</p></section>`
}));

write('legal/third-party.html', page({
  title: 'Third-party licenses — CPC Utils',
  description: 'Open source components used by CPC Utils: Lucide icons (ISC), 7-Zip (LGPL), LZMA SDK (public domain), TweetNaCl (public domain).',
  canonical: SITE + '/legal/third-party',
  content: `<section class="page-head"><div class="wrap"><h1>Third-party licenses</h1><p class="lead">The components we build on, and the licence each one carries.</p></div></section>
  <section class="section"><div class="wrap prose-grid">
    <article class="card prose-card"><h2>In the programs</h2><ul><li><strong>LZMA SDK</strong> — public domain. The extractor inside every built package is our own build of it.</li><li><strong>7-Zip</strong> — GNU LGPL. The compression engine; its licence text ships with the program.</li><li><strong>TweetNaCl</strong> — public domain. Ed25519 signature primitives.</li></ul></article>
    <article class="card prose-card"><h2>On the website</h2><ul><li><strong>Lucide</strong> icons — ISC licence.</li><li><strong>Oxanium</strong> and <strong>Inter</strong> typefaces — SIL Open Font License, self-hosted.</li><li>No CDN, no third-party script, no external font request.</li></ul></article>
  </div>
  <p class="hint" style="margin-top:26px">The complete licence texts ship with each release and are linked from the program's License page.</p></section>`
}));
if (INKEY && !HU) write(INKEY + '.txt', INKEY + '\n');
write('robots.txt', 'User-agent: *\nAllow: /\nSitemap: https://cpcutils.com/sitemap.xml\n');
/* ---------- docs: a meglevo sugo bebontezese ---------- */
/* 2026-11-16: a repoba tett masolat elsobbseget kap (docs-src), hogy a build
   ne fuggjon a G: meghajtotol. Az eredeti szerkesztheto forras a G: marad. */
const HELP_LOCAL = path.join(__dirname, '..', 'docs-src', 'sfx-builder');
const HELP_SRC = process.env.CPC_HELP_SRC || (fs.existsSync(path.join(HELP_LOCAL, 'en')) ? HELP_LOCAL : 'G:\\7zip_project\\help');
function buildDocs() {
  const en = path.join(HELP_SRC, 'en');
  if (!fs.existsSync(en)) { console.warn('Docs: help forras nem talalhato ->', en); return []; }
  const idx = fs.readFileSync(path.join(en, 'index.html'), 'utf8');
  const chapters = [];
  const re = /<a href="(\d\d-[^"]+\.html)"><span class="n">(\d+)<\/span>([^<]+)<\/a>/g;
  let m;
  while ((m = re.exec(idx))) chapters.push({ href: m[1], n: m[2], title: m[3] });
  fs.mkdirSync(path.join(OUT, 'docs/assets/img'), { recursive: true });
  fs.copyFileSync(path.join(HELP_SRC, 'assets/help.css'), path.join(OUT, 'docs/assets/help.css'));
  fs.cpSync(path.join(HELP_SRC, 'assets/img/en'), path.join(OUT, 'docs/assets/img/en'), { recursive: true });
  for (const f of fs.readdirSync(en).filter(x => x.endsWith('.html') && x !== 'index.html')) {
    let html = fs.readFileSync(path.join(en, f), 'utf8');
    html = docNav(html);
    if (!/rel="canonical"/.test(html)) html = html.replace('</head>', `<link rel="canonical" href="${SITE}/docs/en/${f.replace(/\.html$/, '')}">\n</head>`);
    write('docs/en/' + f, html);
  }
  return chapters;
}

const chapters = buildDocs();

/* ---------- launcher docs ---------- */
const HELP_LOCAL_LAUNCHER = path.join(__dirname, '..', 'docs-src', 'launcher');
// 2026-11-28 (PAI): EGY forras. A telepiteshez csomagolt help (G:\CPC_Soft\launcher\help)
// az igazsag - a docs-src masolat elavult (8 fejezet, hianyzott a 09). A docs-src csak
// akkor hasznaljuk, ha a telepitesi help nem erheto el (pl. mas gepen buildelunk).
const HELP_SHIPPED_LAUNCHER = 'G:\\CPC_Soft\\launcher\\help';
const HELP_SRC_LAUNCHER = process.env.CPC_HELP_SRC_LAUNCHER ||
  (fs.existsSync(path.join(HELP_SHIPPED_LAUNCHER, 'en', 'index.html')) ? HELP_SHIPPED_LAUNCHER : HELP_LOCAL_LAUNCHER);
function buildLauncherDocs() {
  const en = path.join(HELP_SRC_LAUNCHER, 'en');
  if (!fs.existsSync(en)) { console.warn('Docs: launcher help nem talalhato ->', en); return []; }
  const idx = fs.readFileSync(path.join(en, 'index.html'), 'utf8');
  const list = [];
  const re = /<a href="(\d\d-[^"]+\.html)"><span class="n">(\d+)<\/span>([^<]+)<\/a>/g;
  let mm;
  while ((mm = re.exec(idx))) list.push({ href: mm[1], n: mm[2], title: mm[3] });
  for (const f of fs.readdirSync(en).filter(x => x.endsWith('.html') && x !== 'index.html')) {
    let html = fs.readFileSync(path.join(en, f), 'utf8');
    html = docNav(html);
    if (!/rel="canonical"/.test(html)) html = html.replace('</head>', '<link rel="canonical" href="' + SITE + '/docs/launcher/en/' + f.replace(/\.html$/, '') + '">\n</head>');
    write('docs/launcher/en/' + f, html);
  }
  const imgSrc = path.join(HELP_SRC_LAUNCHER, 'assets', 'img', 'en');
  const imgOut = path.join(OUT, 'docs', 'launcher', 'assets', 'img', 'en');
  if (fs.existsSync(imgSrc)) { fs.mkdirSync(imgOut, { recursive: true }); fs.cpSync(imgSrc, imgOut, { recursive: true }); }
  return list;
}
const launcherChapters = buildLauncherDocs();

if (!HU) write('docs/index.html', page({
  title: 'Documentation — CPC Utils',
  description: 'User guides for CPC 7z SFX Builder and CPC MInst Launcher: interface, sources, installer mode, profiles, WinPE and command line.',
  active: 'docs',
  canonical: SITE + '/docs/',
  content: `<section class="page-head"><div class="wrap">
    <h1>Documentation</h1>
    <p class="lead">The complete user guide for both tools. English only on the web; the programs ship with their own interface languages.</p>
  </div></section>
  <section class="section"><div class="wrap">
    <h2 class="with-ico">${appImg(appOf('CPC 7z SFX Builder'))}<span>CPC 7z SFX Builder</span></h2>
    <div class="doc-grid">${chapters.map(c => `<a class="card doc-card reveal" href="/docs/en/${c.href.replace(/\.html$/, '')}"><span class="step-no">${c.n}</span><h3>${esc(c.title)}</h3></a>`).join('')}</div>
    <h2 class="with-ico" style="margin-top:38px">${appImg(appOf('CPC MInst Launcher'))}<span>CPC MInst Launcher</span></h2>
    <div class="doc-grid">${launcherChapters.map(c => `<a class="card doc-card reveal" href="/docs/launcher/en/${c.href.replace(/\.html$/, '')}"><span class="step-no">${c.n}</span><h3>${esc(c.title)}</h3></a>`).join('')}</div>
    <p class="hint" style="margin-top:26px">The guide is English only on the web; the program itself ships with English and Hungarian help.</p>
  </div></section>`
}));

/* ---------- HU docs (2026-12-28, Viktor): TOROLVE ----------
   Nincs magyar sugo. A HU oldalak kozvetlenul a /docs/ (angol) oldalakra mutatnak,
   a korabbi /hu/docs/ tukor megszunt, a _redirects 301-gyel a /docs/-ra visz. */
const HU_DOC_NOTE = 'A műszaki dokumentáció jelenleg angol nyelven érhető el.';
const urls = ['', 'sfx-builder', 'launcher', '7zip-to-exe', 'winpe-launcher', 'lightweight-windows-launcher', 'portable-windows-launcher', 'windows-launcher', 'winpe-launcher-ten-minutes', 'extract-7zip-sfx', 'silent-install-without-admin', 'antivirus-flags-sfx-exe', '7zip-sfx-config-txt', 'sfx-vs-msi-vs-nsis', '7zip-sfx-vs-inno-setup-vs-iexpress', 'download', 'buy', 'faq', 'about', 'contact', 'changelog', 'docs/',
    'legal/eula', 'legal/privacy', 'legal/terms', 'legal/refunds', 'legal/third-party']
  .concat(chapters.map(c => 'docs/en/' + c.href.replace(/\.html$/, '')))
  .concat(launcherChapters.map(c => 'docs/launcher/en/' + c.href.replace(/\.html$/, '')));
const huUrls = urls.filter(u => !u.startsWith('docs') && !u.startsWith('legal') && !['7zip-to-exe', 'winpe-launcher', 'lightweight-windows-launcher', 'portable-windows-launcher', 'windows-launcher'].includes(u) && !EN_ONLY_ARTICLES.includes(u)).map(u => 'hu/' + u);
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.concat(huUrls).map(u => `  <url><loc>https://cpcutils.com/${u}</loc></url>`).join('\n')}\n</urlset>\n`);
write('_redirects', ['/docs/en /docs/en/01-what-is-it 301', '/docs/en/ /docs/en/01-what-is-it 301', '/docs/launcher/en /docs/launcher/en/01-what-is-it 301', '/docs/launcher/en/ /docs/launcher/en/01-what-is-it 301', '/hu/7zip-bol-exe /7zip-to-exe 301', '/hu/winpe-gyorsindito /winpe-launcher 301', '/hu/konnyu-windows-gyorsindito /lightweight-windows-launcher 301', '/hu/hordozhato-windows-gyorsindito /portable-windows-launcher 301', '/hu/legal /legal/ 301', '/hu/legal/* /legal/:splat 301', '/hu/docs /docs/ 301', '/hu/docs/* /docs/:splat 301'].concat(EN_ONLY_ARTICLES.flatMap(s => ['/hu/' + s + ' /' + s + ' 301', '/hu/' + s + '/ /' + s + ' 301'])).join('\n') + '\n');
write('_headers', `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: SAMEORIGIN
  Cache-Control: public, max-age=0, must-revalidate
/assets/img/*
  Cache-Control: public, max-age=2592000
/docs/assets/img/*
  Cache-Control: public, max-age=2592000
/docs/launcher/assets/img/*
  Cache-Control: public, max-age=2592000
/assets/fonts/*
  Cache-Control: public, max-age=2592000
/assets/brand-mark.svg
  Cache-Control: public, max-age=2592000
/assets/favicon-16.png
  Cache-Control: public, max-age=2592000
/assets/favicon-32.png
  Cache-Control: public, max-age=2592000
/assets/apple-touch-icon.png
  Cache-Control: public, max-age=2592000
/favicon.ico
  Cache-Control: public, max-age=2592000
/assets/site.css
  Cache-Control: public, max-age=31536000, immutable
/assets/app.js
  Cache-Control: public, max-age=31536000, immutable
/assets/download.js
  Cache-Control: public, max-age=31536000, immutable
`);

console.log('Kesz:', fs.readdirSync(OUT).join(', '));
