// Headless geometry checks for the generator (no browser, no three.js needed).
// Usage: node tests/check.mjs
// Imports the pure modules from js/core and runs them for a few setups: the defaults must be
// valid, the sleeve lid parts must be closed (watertight) solids, saved settings are cleaned up,
// and every preset in presets/ is valid and documented.
import { check } from '../js/core/check.js';
import { lidData } from '../js/core/lid-clip.js';
import { sleeveData } from '../js/core/lid-sleeve.js';
import { derive } from '../js/core/mechanism.js';
import { offMask } from '../js/core/polygon.js';
import { rsolidPos } from '../js/core/solid.js';
import { readFileSync } from 'node:fs';
import { defaults, fromSaved, presetFromText, presetProblems, presetSettings } from '../js/settings.js';

/** Simple ear clipping (any simple polygon, no holes); stands in for three.js ShapeUtils. */
function ear(pts) {
  const idx = pts.map((_, i) => i);
  const tris = [];
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    area += p[0] * q[1] - q[0] * p[1];
  }
  const sign = Math.sign(area) || 1;
  const cross = (a, b, c) => ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) * sign;
  const inTri = (p, a, b, c) => cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0;
  let guard = 0;
  while (idx.length > 3 && guard++ < 100000) {
    let clipped = false;
    for (let i = 0; i < idx.length; i++) {
      const a = idx[(i + idx.length - 1) % idx.length];
      const b = idx[i];
      const c = idx[(i + 1) % idx.length];
      const cr = cross(pts[a], pts[b], pts[c]);
      if (cr <= 1e-12) {
        if (Math.abs(cr) <= 1e-12) {
          idx.splice(i, 1); // collinear: drop the point
          clipped = true;
          break;
        }
        continue; // reflex corner
      }
      let isEar = true;
      for (const j of idx) {
        if (j === a || j === b || j === c) continue;
        const same = pts[j][0] === pts[b][0] && pts[j][1] === pts[b][1];
        if (inTri(pts[j], pts[a], pts[b], pts[c]) && !same) {
          isEar = false;
          break;
        }
      }
      if (isEar) {
        tris.push([a, b, c]);
        idx.splice(i, 1);
        clipped = true;
        break;
      }
    }
    if (!clipped) break;
  }
  if (idx.length === 3) tris.push(idx.slice());
  return tris;
}

/** Volume and number of open (non-manifold) edges of a triangle soup. */
function watertight(P) {
  const key = i => [P[i], P[i + 1], P[i + 2]].map(v => v.toFixed(5)).join(',');
  const edges = new Map();
  let volume = 0;
  for (let i = 0; i < P.length; i += 9) {
    const k = [key(i), key(i + 3), key(i + 6)];
    if (k[0] === k[1] || k[1] === k[2] || k[0] === k[2]) continue;
    for (let j = 0; j < 3; j++) {
      const e = k[j] + '|' + k[(j + 1) % 3];
      edges.set(e, (edges.get(e) || 0) + 1);
    }
    const a = [P[i], P[i + 1], P[i + 2]];
    const b = [P[i + 3], P[i + 4], P[i + 5]];
    const c = [P[i + 6], P[i + 7], P[i + 8]];
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  let open = 0;
  for (const [e, n] of edges) {
    const [x, y] = e.split('|');
    if (n !== 1 || edges.get(y + '|' + x) !== 1) open++;
  }
  return [volume, open];
}

const cases = {
  defaults: {},
  pockets4: { n: 4 },
  layers5: { layers: 5 },
  steep: { setback: 30, stack: 40 },
  oneLayer: { layers: 1 },
  clipLid: { lidStyle: 'clip' },
};

let failures = 0;
for (const [name, overrides] of Object.entries(cases)) {
  const p = { ...defaults(), ...overrides };
  const g = derive(p);
  const c = check(p, g);
  const out = [`hard:${c.hard.length}`];
  if (c.hard.length && name === 'defaults') {
    failures++;
    out.push('DEFAULTS INVALID: ' + c.hard.join(' | '));
  }
  if (p.lid && p.lidStyle === 'sleeve') {
    const L = sleeveData(p, g);
    const t = p.lidT;
    const masked = R => d => (d > 0 ? offMask(R.pts, R.free, d) : R.pts);
    const rA = Math.max(0, Math.min(p.round, t / 2 - 0.25));
    const rP = Math.max(0, Math.min(p.round, t / 2 - 0.05));
    const rS = Math.max(0, Math.min(p.round, (p.barT + 0.5) / 2 - 0.05));
    const parts = {
      profile: rsolidPos(masked(L.prof), [], 50, rA, ear),
      top: rsolidPos(masked(L.topB), [], t, rP, ear),
      side: rsolidPos(masked(L.side), [], p.barT + 0.5, rS, ear),
    };
    for (const [part, P] of Object.entries(parts)) {
      const [volume, open] = watertight(P);
      if (open || volume <= 0) {
        failures++;
        out.push(`${part} NOT WATERTIGHT (${open} open edges)`);
      }
    }
    out.push(`sleeve ok, notches ${L.notches.length}, nub ${L.nubs.length}`);
  }
  if (p.lid && p.lidStyle === 'clip') {
    const ld = lidData(p, g);
    out.push(`clip lid panel parts ${ld.panel.parts.length}, nubs ${ld.nubs.length}`);
  }
  console.log(name.padEnd(9), out.join(' · '));
}
// saved settings are cleaned up on loading
const loaded = fromSaved({ layers: 99, pivot: 0, gap: 'x', lid: 'yes', lidStyle: 'box', lidArm: 3, edge: false });
const expectSaved = { layers: 8, pivot: 0, gap: defaults().gap, lid: true, lidStyle: 'sleeve', lidArm: undefined, edge: false };
for (const [key, value] of Object.entries(expectSaved)) {
  if (loaded[key] !== value) {
    failures++;
    console.log(`fromSaved: ${key} is ${loaded[key]}, expected ${value}`);
  }
}
if (JSON.stringify(fromSaved(null)) !== JSON.stringify(defaults())) {
  failures++;
  console.log('fromSaved(null) should give the defaults');
}

// loading a preset from a file: a preset.json, a plain settings object, or an exported README.txt
{
  const tray = { ...defaults(), n: 5, layers: 4, stack: 10, lidFlex: true };
  const expectFrom = (label, text, ok) => {
    try {
      const preset = presetFromText(text);
      const p = fromSaved(preset.settings);
      if (!ok(p, preset)) throw new Error('wrong settings ' + JSON.stringify(presetSettings(p)));
    } catch (e) {
      failures++;
      console.log(`presetFromText (${label}): ${e.message}`);
    }
  };
  const same = p => JSON.stringify(p) === JSON.stringify(tray);
  const presetFile = JSON.stringify({ name: 'Mine', description: 'x', settings: presetSettings(tray) });
  expectFrom('preset.json', presetFile, (p, preset) => same(p) && preset.name === 'Mine');
  expectFrom('settings object', JSON.stringify(tray), same);
  const readmeTxt = `Card sort tray: 4 layers x 5 pockets\n\nPrint 4 x layer.stl\n\nParameters:\n${JSON.stringify({ ...tray, lidArm: 3 }, null, 1)}`;
  expectFrom('README.txt', readmeTxt, (p, preset) => same(p) && preset.name === 'Card sort tray: 4 layers x 5 pockets');
  for (const bad of ['', 'hello', '{"foo": 1}', 'Parameters:\n{ broken']) {
    try {
      presetFromText(bad);
      failures++;
      console.log(`presetFromText should reject ${JSON.stringify(bad)}`);
    } catch (e) {
      // expected
    }
  }
  if (Object.keys(presetSettings(defaults())).length) {
    failures++;
    console.log('presetSettings(defaults()) should be empty');
  }
}

// every preset in presets/index.json: readable, only known keys with valid values, and a working tray
const readJSON = path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url), 'utf8'));
let presetFiles = [];
try {
  presetFiles = readJSON('presets/index.json');
} catch (e) {
  failures++;
  console.log('presets/index.json:', e.message);
}
for (const file of presetFiles) {
  try {
    const preset = readJSON('presets/' + file);
    const problems = typeof preset.name === 'string' && preset.name ? [] : ['"name" is missing'];
    problems.push(...presetProblems(preset.settings));
    const p = fromSaved(preset.settings);
    problems.push(...check(p, derive(p)).hard);
    if (problems.length) {
      failures++;
      console.log(`preset ${file}: ${problems.join(' | ')}`);
    } else {
      console.log(`preset ${file.padEnd(16)} ok · ${preset.name}`);
    }
  } catch (e) {
    failures++;
    console.log(`preset ${file}: ${e.message}`);
  }
}
// the settings table in presets/README.md lists every key
const presetDoc = readFileSync(new URL('../presets/README.md', import.meta.url), 'utf8');
for (const key of Object.keys(defaults())) {
  if (!presetDoc.includes('| `' + key + '` |')) {
    failures++;
    console.log(`presets/README.md: setting \`${key}\` is missing from the table`);
  }
}

if (failures) {
  console.log(`\n${failures} problem(s)`);
  process.exit(1);
} else {
  console.log('\nall checks passed');
}
