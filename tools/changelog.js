// data/changelog.json generalasa a ket build-history.tsv-bol.
// Futtatas: node tools/changelog.js  (a repon kivuli, helyi build-torteneteket olvassa)
//
// 2026-12-18: csak a tenylegesen kiadott verziok kerulnek a nyilvanos listaba
// (data/released-builds.json - a release-sync.ps1 irja), es az aznapi tobb
// apró release egy sorba van osszevonva (a nap legfrissebb verziója).
const fs = require('fs');
const path = require('path');

const BUILDER = process.argv[2] || 'G:\\7zip_project\\builder\\build-history.tsv';
const LAUNCHER = process.argv[3] || 'G:\\CPC_Soft\\launcher\\build-history.tsv';
const OUT = path.join(__dirname, '..', 'data', 'changelog.json');
const RELEASED = path.join(__dirname, '..', 'data', 'released-builds.json');
const ARTIFACTS = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'release-artifacts.json'), 'utf8')); } catch (e) { return {}; } })();
const LIMIT = 40;

// 2026-12-20: a changelogban a tenylegesen kiadott csomag merete/hash-e legyen, ne a nyers build artifacte
const useArtifact = (key, list) => list.map(r => {
  const a = ARTIFACTS[key] && ARTIFACTS[key][r.version];
  return a ? Object.assign({}, r, { size: Number(a.size), sha: String(a.sha).toLowerCase() }) : r;
});

const released = (() => {
  try {
    const j = JSON.parse(fs.readFileSync(RELEASED, 'utf8'));
    return j && typeof j === 'object' ? j : null;
  } catch (e) {
    return null;
  }
})();

const isReleased = (key, version) => {
  if (!released || !Array.isArray(released[key])) return true; // fallback: regi viselkedes
  return released[key].includes(version);
};

const rows = p => {
  if (!fs.existsSync(p)) { console.error('nincs ilyen fajl:', p); return []; }
  return fs.readFileSync(p, 'utf8').split(/\r?\n/).filter(l => l.trim()).map(l => l.split('\t'));
};

// builder: datum, verzio, build, meret, sha, note
const builder = rows(BUILDER).map(r => ({
  date: (r[0] || '').slice(0, 10),
  version: r[1] || '',
  build: Number(r[2] || 0),
  size: Number(r[3] || 0),
  sha: (r[4] || '').toLowerCase()
})).filter(x => x.version && x.sha && isReleased('sfx-builder', x.version));

// launcher: datum, build, meret, sha, note  -> verzio a build szambol: 1.0.<build/100>.<build%100>
const launcher = rows(LAUNCHER).map(r => {
  const b = Number(r[1] || 0);
  return {
    date: (r[0] || '').slice(0, 10),
    version: b ? `1.0.${Math.floor(b / 100)}.${b % 100}` : '',
    build: b,
    size: Number(r[2] || 0),
    sha: (r[3] || '').toLowerCase()
  };
}).filter(x => x.version && x.sha && isReleased('launcher', x.version));

// egy nap tobb apró release-e -> a nap legfrissebb buildje (a tobbi felette van)
const groupByDate = list => {
  const by = new Map();
  for (const r of list) {
    const old = by.get(r.date);
    if (!old || r.build > old.build) by.set(r.date, r);
  }
  return [...by.values()].sort((a, b) => a.build - b.build);
};

const take = list => list.slice(-LIMIT).reverse();

const out = {
  generated: new Date().toISOString().slice(0, 19).replace('T', ' '),
  products: [
    { id: 'sfx-builder', name: 'CPC 7z SFX Builder', releases: take(groupByDate(useArtifact('sfx-builder', builder))) },
    { id: 'launcher', name: 'CPC MInst Launcher', releases: take(groupByDate(useArtifact('launcher', launcher))) }
  ]
};

fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n', 'utf8');
console.log('kesz:', path.relative(process.cwd(), OUT));
for (const p of out.products) console.log(' ', p.name, '->', p.releases.length, 'kiadas, legujabb:', p.releases[0] ? p.releases[0].version : '-');
