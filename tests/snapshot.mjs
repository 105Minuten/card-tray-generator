// Geometry regression test: builds every printed part for 83 setups and compares a hash of each
// mesh, plus the validity checks, with tests/snapshot.json.
//
// Usage:  npm install            (once: three.js 0.160 for the mesh code)
//         node tests/snapshot.mjs            compare
//         node tests/snapshot.mjs --update   accept the current output as the new snapshot
//
// A refactor should change nothing here. If you change the geometry on purpose, check the result in
// the browser, then run with --update and commit the new snapshot together with the change.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

let meshes;
try {
  meshes = await import('../js/meshes.js');
} catch (e) {
  console.log('three.js is missing: run `npm install` first.\n' + e.message);
  process.exit(1);
}
const { barGeo, lidGeos, tierGeos } = meshes;
const { check } = await import('../js/core/check.js');
const { lidData } = await import('../js/core/lid-clip.js');
const { sleeveData } = await import('../js/core/lid-sleeve.js');
const { derive } = await import('../js/core/mechanism.js');
const { FLAGS, SLIDERS, defaults } = await import('../js/settings.js');

const FILE = new URL('./snapshot.json', import.meta.url);

/** Short hash of a geometry's vertex positions (rounded to 0.1 µm). */
function hash(geo) {
  const values = Array.from(geo.attributes.position.array, v => v.toFixed(4));
  return createHash('sha1').update(values.join(',')).digest('hex').slice(0, 16);
}

// hand-picked setups ...
const cases = {
  defaults: {},
  pockets4: { n: 4 },
  layers5: { layers: 5 },
  steep: { setback: 30, stack: 40 },
  oneLayer: { layers: 1 },
  clipLid: { lidStyle: 'clip' },
  clip5: { lidStyle: 'clip', layers: 5 },
  clip2: { lidStyle: 'clip', layers: 2, n: 1 },
  noEdge: { edge: false },
  land: { land: true },
  noBoth: { both: false },
  noLid: { lid: false },
  flex: { lidFlex: true },
  clipNubs: { lidStyle: 'clip', lidFlex: true },
  highNubs: { lidFlex: true, nubH: 1.2 },
  wideScoop: { scoopW: 200, scoop: 45 },
  round0: { round: 0 },
  sharp: { endRf: 0, endRb: 0, divR: 0 },
  edgeCustom: { edgeSm: false, edgeWm: false, edgeS: 20, edgeW: 150 },
  pivotF: { pivot: 30 },
  pivotB: { pivot: -30 },
  n1: { n: 1 },
  n8: { n: 8, layers: 8 },
  thick: { floor: 5, back: 5, endT: 15, barT: 6, barW: 16, round: 3 },
  thin: { floor: 0.4, back: 0.4, minW: 0.4, wall: 0.4, edgeT: 0.4 },
};
// ... plus 60 random ones (fixed seed, so they are the same every run). Sliders added later draw
// from a second random stream, so adding one does not reshuffle the existing random setups:
// append new slider ids to LATER.
const LATER = ['nubH'];
const generator = seed => () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const random = generator(12345);
const randomLater = generator(54321);
const pick = (d, rnd) => +(d.min + Math.round((rnd() * (d.max - d.min)) / d.step) * d.step).toFixed(4);
const toggles = Object.keys(FLAGS).filter(k => typeof FLAGS[k] === 'boolean');
for (let i = 0; i < 60; i++) {
  const o = {};
  for (const d of SLIDERS) {
    if (!LATER.includes(d.id) && random() < 0.35) o[d.id] = pick(d, random);
  }
  for (const k of toggles) if (random() < 0.2) o[k] = !FLAGS[k];
  if (random() < 0.4) o.lidStyle = 'clip';
  for (const id of LATER) {
    if (randomLater() < 0.35) o[id] = pick(SLIDERS.find(d => d.id === id), randomLater);
  }
  cases['random' + i] = o;
}

const result = {};
for (const [name, overrides] of Object.entries(cases)) {
  const p = { ...defaults(), ...overrides };
  const g = derive(p);
  const r = { check: check(p, g) };
  r.layer = tierGeos(p, g).map(hash);
  r.links = [1, 2].map(spans => hash(barGeo(p, g, spans)));
  if (p.lid) {
    const ld = p.lidStyle === 'sleeve' ? sleeveData(p, g) : lidData(p, g);
    r.lid = lidGeos(p, g, ld).map(hash);
  }
  result[name] = r;
}

if (process.argv.includes('--update')) {
  writeFileSync(FILE, JSON.stringify(result, null, 1) + '\n');
  console.log(`snapshot written: ${Object.keys(result).length} setups`);
  process.exit(0);
}

const expected = JSON.parse(readFileSync(FILE, 'utf8'));
let differences = 0;
for (const name of new Set([...Object.keys(expected), ...Object.keys(result)])) {
  for (const field of ['check', 'layer', 'links', 'lid']) {
    const a = JSON.stringify(expected[name]?.[field]);
    const b = JSON.stringify(result[name]?.[field]);
    if (a !== b) {
      differences++;
      if (differences <= 10) console.log(`${name} ${field}\n  expected ${a}\n  got      ${b}`);
    }
  }
}
if (differences) {
  console.log(`\n${differences} difference(s) from tests/snapshot.json`);
  process.exit(1);
}
console.log(`snapshot matches (${Object.keys(result).length} setups)`);
