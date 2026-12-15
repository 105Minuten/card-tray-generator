// Validity checks. hard = the mechanism or a part does not work (shown red, and painted as red
// ranges on the sliders); soft = it works, but worth knowing. Pure function (no DOM, no three.js).
import { cornerMin } from './body.js';
import { fmt1, inPlate } from './mechanism.js';

export function check(p, g) {
  const hard = [];
  const soft = [];

  if (g.N > 1) {
    const r = p.barW / 2;
    if (p.barW > g.H) {
      hard.push('Links are wider than the end plate is tall.');
    } else {
      if (!inPlate(g.hy[0], g.hz, r, g)) {
        const by = g.hy[0] < r ? ` by ${fmt1(r - g.hy[0])} mm` : '';
        hard.push(`Back link end overshoots the end plate${by}. Move the pivot forward or reduce the step.`);
      }
      if (!inPlate(g.hy[2], g.hz, r, g)) {
        const by = g.hy[2] + r > g.D ? ` by ${fmt1(g.hy[2] + r - g.D)} mm` : '';
        hard.push(`Front link end overshoots the end plate${by}. Move the pivot back or reduce the step.`);
      }
    }
    if (p.barW < p.pin + 2) hard.push('Link is too narrow around the pin hole (needs at least 1 mm each side).');
    const spacing = (g.s * g.T) / g.L; // distance between neighbouring folded links
    if (spacing < p.barW + 0.8) {
      hard.push(
        `Neighbouring links collide (${fmt1(spacing)} mm apart, need ${fmt1(p.barW + 0.8)}). ` +
          'Increase the step or make the links narrower.',
      );
    }
  }

  if (p.edge && p.edgeD > g.D - g.rf) hard.push('The top edge reaches into the front corner rounding.');
  if (p.edge && p.edgeD < g.rb + 1) hard.push('The top edge is shallower than the back corner radius.');
  if (p.edge && p.edgeT > p.stack) hard.push('The top edge is thicker than the pocket is tall.');

  // wall thicknesses, including the thinnest spot of the rounded back corners
  const minW = p.minW;
  const minBottom = cornerMin(g.rb, p.back, p.floor, p.backRi);
  if (minBottom < minW) {
    hard.push(
      `Back-bottom corner is only ${fmt1(Math.max(0, minBottom))} mm thick (minimum ${fmt1(minW)}). ` +
        'Raise the inside radius or the wall thickness.',
    );
  }
  if (p.edge) {
    const minTop = cornerMin(g.rb, p.back, Math.min(p.edgeT, p.stack), p.backRi);
    if (minTop < minW) {
      hard.push(
        `Back-top corner is only ${fmt1(Math.max(0, minTop))} mm thick (minimum ${fmt1(minW)}). ` +
          'Raise the inside radius or the edge thickness.',
      );
    }
  }
  const walls = [
    ['wall', 'Divider'],
    ['floor', 'Floor'],
    ['back', 'Back wall'],
    ['endT', 'End plate'],
    ['barT', 'Link'],
  ];
  for (const [key, name] of walls) {
    if (p[key] < minW) hard.push(`${name} thickness is below the minimum wall thickness.`);
  }
  if (p.edge && p.edgeT < minW) hard.push('Edge plate thickness is below the minimum wall thickness.');

  if (g.N === 1 && g.hy.some(y => !inPlate(y, g.hz, p.barW / 2, g))) {
    hard.push('A pivot hole (for adding layers later) runs off the end plate. Move the pivot or reduce the step.');
  }
  if (p.lid && p.lidT < p.minW) hard.push('Lid plate thickness is below the minimum wall thickness.');

  if (p.setback >= g.D) soft.push('The step is longer than the tray depth, so layers will not overlap when open.');
  return { hard, soft };
}

/** Notes about the lid that was built (ld from sleeveData or lidData): it works, but differently. */
export function lidNotes(p, ld) {
  const notes = [];
  if (ld.style === 'sleeve') {
    if (p.lidFlex && !ld.nubPossible) {
      notes.push("No click nub: the side triangle cannot reach the bottom layer's front hole past the links, so the lid holds by friction.");
    } else if (p.lidFlex && !ld.flex) {
      notes.push('No room for the flexible clip tongue here, so the lid has no click nub and holds by friction.');
    }
    if (p.n > 1 && !ld.notches.length) notes.push('No finger notch in the lid top: the pockets are too narrow for one.');
  }
  if (ld.nubsLeftOut > 0) {
    notes.push('One of the free holes is not covered by the lid side panel, so that clip is left out. A smaller gap around the links may help.');
  }
  return notes;
}
