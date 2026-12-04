// The info box over the 3D view (sizes, card capacity, parts list, warnings) and the red ranges
// painted on the sliders.
import { check, lidNotes } from '../core/check.js';
import { derive, fmt1, partCounts } from '../core/mechanism.js';
import { SLIDERS } from '../settings.js';
import { $ } from './dom.js';

const SAMPLES = 90; // per slider

/** Paints the ranges where the mechanism stops working onto each slider track (red). */
export function shadeSliders(p) {
  const currentOk = check(p, derive(p)).hard.length === 0;
  for (const d of SLIDERS) {
    if (d.noShade) continue;
    const range = $('r_' + d.id);
    const row = range.closest('.row');
    const K = Math.min(SAMPLES, Math.round((d.max - d.min) / d.step) + 1);
    const ok = [];
    for (let i = 0; i < K; i++) {
      const q = { ...p, [d.id]: d.min + ((d.max - d.min) * i) / (K - 1) };
      ok.push(check(q, derive(q)).hard.length === 0);
    }
    if (!(ok.includes(true) && ok.includes(false))) {
      range.style.removeProperty('--trk');
      row.classList.remove('bad');
      continue;
    }
    const stops = [];
    for (let i = 0; i < K; i++) {
      const from = i ? ((i - 0.5) / (K - 1)) * 100 : 0;
      const to = i < K - 1 ? ((i + 0.5) / (K - 1)) * 100 : 100;
      stops.push(`${ok[i] ? 'var(--trkb)' : 'var(--badt)'} ${from.toFixed(2)}% ${to.toFixed(2)}%`);
    }
    range.style.setProperty('--trk', `linear-gradient(90deg,${stops.join(',')})`);
    row.classList.toggle('bad', !currentOk);
  }
}

/** Fills the info box for settings p and the model just built (cur = view.current). */
export function showStats(p, cur) {
  const g = cur.g;
  const { sides, longN, shortN } = partCounts(p, g);
  const width = g.W + 2 * p.endT + (g.N > 1 ? sides * g.linkLayer : 0);
  const height = g.N * g.T - p.gap;
  const depthOpen = g.D + (g.N - 1) * 2 * g.s;
  // cards lie flat; the edge plate and 0.5 mm headroom come off the pocket height
  const clear = p.stack - (p.edge ? Math.min(p.edgeT, p.stack) : 0) - 0.5;
  const perPocket = Math.max(0, Math.floor(clear / p.cardT));
  const parts = `${g.N} × layer${longN ? `, ${longN} × long link` : ''}${shortN ? `, ${shortN} × short link` : ''}${p.lid ? ', 1 × lid' : ''}`;
  $('sv').innerHTML = [
    `<span class="k">Open</span> <b>${fmt1(width)} × ${fmt1(depthOpen)} × ${fmt1(height)}</b> mm`,
    `<span class="k">Folded</span> <b>${fmt1(width)} × ${fmt1(g.D)} × ${fmt1(height)}</b> mm`,
    `<span class="k">Pocket</span> ${fmt1(g.pw)} × ${fmt1(g.pd)} × ${p.stack} · ` +
      `<span class="k">Link</span> ${fmt1(g.L)} c-c, holes ${fmt1(g.s)} apart`,
    `<span class="k">Cards</span> <b>≈ ${perPocket}</b> per pocket, ≈ ${perPocket * p.n * g.N} in the tray ` +
      `<span class="k">(${fmt1(clear)} mm clear ÷ ${p.cardT} mm)</span>`,
    `<span class="k">Print</span> ${parts}`,
  ]
    .map(line => `<div>${line}</div>`)
    .join('');

  const { hard, soft } = check(p, g);
  if (cur.lid) soft.push(...lidNotes(p, cur.lid.data));
  $('warn').innerHTML =
    hard.map(x => `<div class="hard">✕ ${x}</div>`).join('') + soft.map(x => `<div>⚠ ${x}</div>`).join('');
  shadeSliders(p);
}
