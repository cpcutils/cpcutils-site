#!/usr/bin/env node
// tools/record-release.js - a kiadott csomag merete + SHA-256 bejegyzese a data/release-artifacts.json-be
// Hasznalat: node tools/record-release.js <sfx-builder|minst-launcher> <version>
// A Worker manifest /v1/latest/<api> tokenjet olvassa (size, sha256 = a tenylegesen kiadott csomag).
'use strict';
const fs = require('fs');
const path = require('path');
const https = require('https');

const product = process.argv[2] || '';
const version = process.argv[3] || '';
const MAP = {
  'sfx-builder': { key: 'sfx-builder', api: 'sfx-builder' },
  'minst-launcher': { key: 'launcher', api: 'minst-launcher' }
};
const m = MAP[product];
if (!m || !version) {
  console.error('hasznalat: node tools/record-release.js <sfx-builder|minst-launcher> <version>');
  process.exit(1);
}
const WORKER = 'https://cpc-activate-dev.odd-wood-edb6.workers.dev';

function get(u) {
  return new Promise((res, rej) => {
    https.get(u, { headers: { 'User-Agent': 'cpcutils-release-sync' } }, r => {
      if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location) { r.resume(); return res(get(r.headers.location)); }
      if (r.statusCode !== 200) { r.resume(); return rej(new Error('HTTP ' + r.statusCode)); }
      let d = '';
      r.on('data', c => { d += c; });
      r.on('end', () => res(d));
    }).on('error', rej);
  });
}

(async () => {
  const raw = await get(WORKER + '/v1/latest/' + m.api + '?cb=' + Date.now());
  const j = JSON.parse(raw);
  if (!j.token) throw new Error('nincs token a manifestben');
  const p = j.token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  const pad = p + '='.repeat((4 - p.length % 4) % 4);
  const man = JSON.parse(Buffer.from(pad, 'base64').toString('utf8'));
  if (man.version !== version) throw new Error('manifest verzio ' + man.version + ' != ' + version);
  if (!man.size || !man.sha256) throw new Error('a manifestben nincs csomag-meret/hash');
  const file = path.join(__dirname, '..', 'data', 'release-artifacts.json');
  let data = {};
  try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { data = {}; }
  if (!data[m.key]) data[m.key] = {};
  data[m.key][version] = { size: Number(man.size), sha: String(man.sha256).toLowerCase() };
  const parts = v => v.split('.').map(Number);
  const keys = Object.keys(data[m.key]).sort((a, b) => {
    const A = parts(a), B = parts(b);
    for (let i = 0; i < Math.max(A.length, B.length); i++) { const d = (B[i] || 0) - (A[i] || 0); if (d) return d; }
    return 0;
  });
  const sorted = {};
  for (const k of keys) sorted[k] = data[m.key][k];
  data[m.key] = sorted;
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n', 'utf8');
  console.log('artifact recorded:', m.key, version, man.size, man.sha256.slice(0, 16) + '...');
})().catch(e => { console.error('record-release HIBA:', e.message); process.exit(1); });
