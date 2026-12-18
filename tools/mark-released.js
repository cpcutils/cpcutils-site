#!/usr/bin/env node
// mark-released.js - a kiadott termek-verzio felvetele a data/released-builds.json-be
// Hasznalat: node tools/mark-released.js <product> <version>
// product: sfx-builder | minst-launcher
'use strict';
const fs = require('fs');
const path = require('path');

const product = process.argv[2] || '';
const version = process.argv[3] || '';
if (!product || !version) {
  console.error('hasznalat: node tools/mark-released.js <product> <version>');
  process.exit(1);
}
const key = product === 'minst-launcher' ? 'launcher' : product;
if (!['sfx-builder', 'launcher'].includes(key)) {
  console.error('ismeretlen product:', product);
  process.exit(1);
}
const file = path.join(__dirname, '..', 'data', 'released-builds.json');
let data = {};
try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { data = {}; }
if (!Array.isArray(data[key])) data[key] = [];
if (!data[key].includes(version)) {
  data[key].push(version);
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n', 'utf8');
  console.log('released:', key, version);
} else {
  console.log('already released:', key, version);
}
