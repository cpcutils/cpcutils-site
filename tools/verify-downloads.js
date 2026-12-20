#!/usr/bin/env node
// tools/verify-downloads.js - publicly reachable download path check (2026-12-20)
// Checks, per available product in data/products.json:
//   1) Worker manifest from the product API (JWT token payload)
//   2) the URL the site button uses: download_url || exe_url (same order as download.js)
//   3) GET that URL: HTTP 200, size == manifest.size, sha256 == manifest.sha256
//   4) manifest size/sha == data/release-artifacts.json for that version
//   5) live https://cpcutils.com/assets/download.js uses download_url before exe_url
// Usage: node tools/verify-downloads.js
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const SITE_URL = 'https://cpcutils.com';
// assets are immutable-cached; the page references download.js?v=<hash>, so check that exact URL
async function resolveLiveDownloadJs() {
  const { res, buf } = await getBuffer(SITE_URL + '/');
  if (!res.ok) throw new Error(`home page HTTP ${res.status}`);
  const html = buf.toString('utf8');
  const m = html.match(/["']([^"']*download\.js\?v=[^"']+)["']/);
  const rel = m ? m[1] : '/assets/download.js';
  return rel.startsWith('http') ? rel : SITE_URL + (rel.startsWith('/') ? rel : '/' + rel);
}

function decodeJwt(token) {
  const parts = String(token || '').split('.');
  if (parts.length < 2) throw new Error('manifest token is not a JWT');
  return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
}

async function getBuffer(url) {
  const res = await fetch(url, { redirect: 'follow', cache: 'no-store' });
  const buf = Buffer.from(await res.arrayBuffer());
  return { res, buf };
}

async function main() {
  const products = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'products.json'), 'utf8')).products || [];
  const artifacts = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'release-artifacts.json'), 'utf8'));
  const errors = [];

  const available = products.filter((p) => p.status === 'available' && p.api);
  if (!available.length) {
    console.error('No available product with api in data/products.json');
    process.exit(1);
  }

  for (const p of available) {
    const label = `${p.id} (${p.name})`;
    try {
      const { buf: mj } = await getBuffer(p.api);
      const manifest = decodeJwt(JSON.parse(mj.toString('utf8')).token);
      const url = manifest.download_url || manifest.exe_url;
      if (!url) throw new Error('manifest has neither download_url nor exe_url');
      const size = manifest.size || manifest.exe_size;
      const sha = manifest.sha256 || manifest.exe_sha256;
      if (!size || !sha) throw new Error('manifest missing size/sha256');

      const { res, buf } = await getBuffer(url);
      if (!res.ok) throw new Error(`download URL HTTP ${res.status}: ${url}`);
      if (buf.length !== Number(size)) throw new Error(`size mismatch: downloaded ${buf.length}, manifest ${size}`);
      const actualSha = crypto.createHash('sha256').update(buf).digest('hex');
      if (actualSha !== sha) throw new Error(`sha256 mismatch: downloaded ${actualSha}, manifest ${sha}`);

      const art = artifacts[p.id] && artifacts[p.id][manifest.version];
      if (!art) {
        errors.push(`${label}: no release-artifacts.json entry for version ${manifest.version}`);
      } else if (Number(art.size) !== Number(size) || String(art.sha).toLowerCase() !== String(sha).toLowerCase()) {
        errors.push(`${label}: release-artifacts.json differs from manifest for ${manifest.version}`);
      }

      console.log(`OK   ${label} v${manifest.version}: ${buf.length} B, sha256 ${sha.slice(0, 12)}… -> ${url}`);
    } catch (e) {
      errors.push(`${label}: ${e.message}`);
    }
  }

  try {
    const liveJs = await resolveLiveDownloadJs();
    const { res, buf } = await getBuffer(liveJs);
    const js = buf.toString('utf8');
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${liveJs}`);
    if (!/var\s+url\s*=\s*m\.download_url\s*\|\|\s*m\.exe_url/.test(js)) {
      throw new Error(`live download.js does not use download_url || exe_url (${liveJs})`);
    }
    if (/var\s+url\s*=\s*m\.exe_url/.test(js)) {
      throw new Error(`live download.js prefers exe_url (${liveJs})`);
    }
    console.log(`OK   live download.js (${liveJs}): download_url preferred over exe_url`);
  } catch (e) {
    errors.push(`live download.js: ${e.message}`);
  }

  if (errors.length) {
    console.error('\nFAIL');
    for (const e of errors) console.error(' - ' + e);
    process.exit(1);
  }
  console.log('\nPASS: every available product downloads the full package (size + sha256) and matches release-artifacts.json');
}

main().catch((e) => { console.error('FAIL: ' + e.stack); process.exit(1); });
