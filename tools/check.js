#!/usr/bin/env node
// tools/check.js - PAI lokalis ellenorzo (2026-12-19)
// Sorrend: 1) EN + HU build  2) JSON-LD  3) belso linkek + horgonyok  4) kepek (fajl + width/height)
// Hasznalat: node tools/check.js
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SITE = path.join(ROOT, 'site');

function fail(step, msg) {
  console.error(`\nHIBA [${step}]: ${msg}`);
  process.exit(1);
}

function runBuild(step, args) {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'build.js'), ...args], { cwd: ROOT, encoding: 'utf8' });
  if (r.status !== 0) {
    const out = [r.stdout, r.stderr].filter(Boolean).join('\n').trim();
    if (out) console.error(out.split('\n').slice(-15).join('\n'));
    fail(step, `build exit ${r.status} (${args.join(' ') || 'EN'})`);
  }
  console.log(`[1/4] ${step}: OK`);
}

function walkHtml(dir, arr = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkHtml(p, arr);
    else if (e.name.endsWith('.html')) arr.push(p);
  }
  return arr;
}

function relSite(f) { return path.relative(SITE, f).replace(/\\/g, '/'); }

/* ---------- 1. build ---------- */
runBuild('EN build', []);
runBuild('HU build', ['--hu']);

const htmlFiles = walkHtml(SITE);
if (!htmlFiles.length) fail('build', 'nincs html a site/ alatt');

/* ---------- 2. JSON-LD ---------- */
{
  let scripts = 0; const errs = [];
  for (const f of htmlFiles) {
    const t = fs.readFileSync(f, 'utf8');
    let m, i = 0;
    const re = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
    while ((m = re.exec(t))) {
      scripts++; i++;
      try { JSON.parse(m[1]); }
      catch (e) { errs.push(`${relSite(f)} (script #${i}): ${e.message}`); }
    }
  }
  if (errs.length) {
    console.error(errs.slice(0, 20).join('\n'));
    fail('JSON-LD', `${errs.length} hibas JSON-LD (osszesen ${scripts} script)`);
  }
  console.log(`[2/4] JSON-LD: ${scripts} script, 0 hiba`);
}

/* ---------- kozos: cel feloldas (Cloudflare Pages clean URL utanzas) ---------- */
function candidates(baseFile, urlPath) {
  const clean = urlPath.replace(/^\/+/, '');
  const abs = urlPath.startsWith('/') ? path.join(SITE, clean) : path.join(path.dirname(baseFile), clean);
  const list = [];
  if (urlPath.endsWith('/') || clean === '') list.push(path.join(abs, 'index.html'));
  else { list.push(abs); list.push(abs + '.html'); list.push(path.join(abs, 'index.html')); }
  return list;
}
function resolveTarget(baseFile, urlPath) {
  for (const c of candidates(baseFile, urlPath)) {
    try { if (fs.existsSync(c) && fs.statSync(c).isFile()) return c; } catch {}
  }
  return null;
}
const idCache = new Map();
function idsOf(file) {
  if (idCache.has(file)) return idCache.get(file);
  const t = fs.readFileSync(file, 'utf8');
  const set = new Set();
  for (const m of t.matchAll(/\sid="([^"]+)"/g)) set.add(m[1]);
  for (const m of t.matchAll(/<a\b[^>]*\bname="([^"]+)"/g)) set.add(m[1]);
  idCache.set(file, set);
  return set;
}

/* ---------- 3. belso linkek + horgonyok ---------- */
{
  const skip = /^(?:https?:|mailto:|tel:|data:|javascript:|\/\/)/i;
  let checked = 0, anchors = 0; const errs = [];
  for (const f of htmlFiles) {
    const t = fs.readFileSync(f, 'utf8');
    for (const m of t.matchAll(/\b(?:href|src|data-zoom)="([^"]+)"/g)) {
      const raw = m[1].trim();
      if (!raw || raw === '#' || skip.test(raw)) continue;
      const noQuery = raw.split('?')[0];
      const hashIdx = noQuery.indexOf('#');
      const frag = hashIdx === -1 ? '' : noQuery.slice(hashIdx + 1);
      const pth = hashIdx === -1 ? noQuery : noQuery.slice(0, hashIdx);
      let target;
      if (!pth) target = f;
      else {
        // root-relativ vagy relativ ut; a html-entitast nem hasznalunk
        const p = pth.startsWith('/') ? pth : pth.replace(/^\.\//, '');
        target = resolveTarget(f, p);
        if (!target) { errs.push(`BROKEN ${raw} <- ${relSite(f)}`); continue; }
        if (fs.statSync(target).isDirectory()) {
          const idx = path.join(target, 'index.html');
          if (fs.existsSync(idx)) target = idx;
          else { errs.push(`BROKEN DIR ${raw} <- ${relSite(f)}`); continue; }
        }
      }
      checked++;
      if (frag) {
        anchors++;
        if (!target.endsWith('.html')) { errs.push(`ANCHOR nem html celre: ${raw} <- ${relSite(f)}`); continue; }
        let okFrag = frag;
        try { okFrag = decodeURIComponent(frag); } catch {}
        const ids = idsOf(target);
        if (!ids.has(frag) && !ids.has(okFrag)) errs.push(`ANCHOR #${frag} nincs meg: ${raw} <- ${relSite(f)}`);
      }
    }
  }
  if (errs.length) {
    console.error(errs.slice(0, 30).join('\n'));
    fail('linkcheck', `${errs.length} link/horgony hiba (${htmlFiles.length} oldal, ${checked} cel, ${anchors} horgony)`);
  }
  console.log(`[3/4] Linkcheck: ${htmlFiles.length} oldal, ${checked} belso cel, ${anchors} horgony, 0 hiba`);
}

/* ---------- 4. kepek: fajl + width/height ---------- */
{
  let imgs = 0; const errs = [];
  for (const f of htmlFiles) {
    const t = fs.readFileSync(f, 'utf8');
    for (const m of t.matchAll(/<img\b[^>]*>/g)) {
      const tag = m[0];
      if (/\bid="lb-img"/.test(tag)) continue;
      const sm = tag.match(/\bsrc="([^"]+)"/);
      if (!sm) continue; // src nelkuli placeholder (pl. CSS kommentben levo pelda)
      const src = sm[1].split('?')[0];
      if (/^(?:https?:|data:)/i.test(src)) continue;
      imgs++;
      const p = src.startsWith('/') ? src : src;
      const target = resolveTarget(f, p);
      if (!target || !fs.statSync(target).isFile()) { errs.push(`MISSING IMG ${src} <- ${relSite(f)}`); continue; }
      if (!/\bwidth="\d+"/.test(tag)) errs.push(`NINCS width: ${src} <- ${relSite(f)}`);
      if (!/\bheight="\d+"/.test(tag)) errs.push(`NINCS height: ${src} <- ${relSite(f)}`);
    }
  }
  if (errs.length) {
    console.error(errs.slice(0, 30).join('\n'));
    fail('images', `${errs.length} kep hiba (${imgs} img)`);
  }
  console.log(`[4/4] Kepek: ${imgs} img, 0 hiba`);
}

console.log('\nOK - minden ellenorzes zold.');
