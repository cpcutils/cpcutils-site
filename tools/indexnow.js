#!/usr/bin/env node
/*
 * indexnow.js - IndexNow bejelentés (Bing, Yandex, Seznam, Naver, ...)
 *
 * A site/sitemap.xml URL-jeit küldi be a https://api.indexnow.org/indexnow végpontnak.
 * A kulcs a data/indexnow-key.txt-ben van; a kulcsfájl a site gyökerében: https://cpcutils.com/<kulcs>.txt
 *
 * Használat:
 *   node tools/indexnow.js            # minden URL a sitemap.xml-ből
 *   node tools/indexnow.js --dry      # csak kiírja, mit küldene
 *   node tools/indexnow.js <url>...   # csak a megadott URL-ek
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const KEY = fs.readFileSync(path.join(ROOT, 'data', 'indexnow-key.txt'), 'utf8').trim();
const HOST = 'cpcutils.com';
const KEYLOC = `https://${HOST}/${KEY}.txt`;
const ENDPOINT = 'https://api.indexnow.org/indexnow';

const args = process.argv.slice(2);
const dry = args.includes('--dry');
let urls = args.filter(a => !a.startsWith('--'));
if (!urls.length) {
  const sm = fs.readFileSync(path.join(ROOT, 'site', 'sitemap.xml'), 'utf8');
  urls = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].trim());
}
if (!urls.length) { console.error('nincs URL'); process.exit(1); }

const body = { host: HOST, key: KEY, keyLocation: KEYLOC, urlList: urls };
if (dry) { console.log(JSON.stringify(body, null, 2)); process.exit(0); }

(async () => {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(body),
  });
  console.log('IndexNow:', res.status, res.statusText, '- URLs:', urls.length);
  if (![200, 202].includes(res.status)) process.exit(1);
})().catch(e => { console.error('IndexNow hiba:', e.message); process.exit(1); });
