// The folding mechanism: sizes derived from the settings, which links exist, part counts.
// Pure functions (no DOM, no three.js).
//
// Coordinates are millimetres, built Z-up: x = across the pockets, y = depth (front is +y, back wall
// at y = 0), z = up. Layer k = 0 is the top layer; the bottom layer stays put and folding moves the others.

/** Rounds to one decimal for display ("12.3"). */
export const fmt1 = x => (Math.round(x * 10) / 10).toString();

/**
 * Derived sizes for settings p. Short names follow the maths in CLAUDE.md:
 *  pw, pd  pocket width and depth (inside)       D, H, W  layer depth, height and width
 *  T       pitch: layer height + gap              s        hole spacing (= half the step forward)
 *  L       link length between holes              psi0     link angle when open (folded: π − psi0)
 *  rb, rf  back and front corner radius of the end plate
 *  hy, hz  pivot holes: y of the back, middle and front hole, and their height
 *  N       number of layers
 *  linkLayer  thickness of the link layer beside each end plate (link + 0.5 mm play); the lid side
 *             panels sit in it too
 *  linkOut    from a layer side (x = 0 or x = W) to the outer face of the links
 */
export function derive(p) {
  const pw = (p.land ? p.cardL : p.cardW) + 2 * p.clr;
  const pd = (p.land ? p.cardW : p.cardL) + 2 * p.clr;
  const D = pd + p.back;
  const H = p.floor + p.stack;
  const W = p.n * pw + (p.n - 1) * p.wall;
  const T = H + p.gap;
  const s = p.setback / 2;
  const L = Math.hypot(s, T);
  const psi0 = Math.atan2(T, s);
  const centre = D / 2 + p.pivot;
  const linkLayer = p.barT + 0.5;
  const cornerR = r => Math.max(0, Math.min(r, H / 2 - 0.05, D / 2 - 1));
  return {
    pw,
    pd,
    D,
    H,
    W,
    T,
    s,
    L,
    psi0,
    rb: cornerR(p.endRb),
    rf: cornerR(p.endRf),
    hy: [centre - s, centre, centre + s],
    hz: H / 2,
    N: p.layers | 0,
    linkLayer,
    linkOut: p.endT + linkLayer,
  };
}

/**
 * The links of one side as [startLayer, startHole, spans]; holes are 0 = back (A), 1 = middle (B),
 * 2 = front (C). Short links span one layer (2 holes), long links span two layers (3 holes).
 */
export function barList(N) {
  if (N < 2) return [];
  const links = [[0, 1, 1]];
  for (let k = 0; k <= N - 2; k++) links.push([k, 2, Math.min(2, N - 1 - k)]);
  return links;
}

/** Whether a circle (y, z, radius r) lies inside the end-plate outline (rounded rectangle D × H). */
export function inPlate(y, z, r, g) {
  const { D, H, rb, rf } = g;
  if (y - r < -1e-6 || y + r > D + 1e-6 || z - r < -1e-6 || z + r > H + 1e-6) return false;
  const corners = [
    // [centre y, centre z, radius, direction y, direction z]
    [rb, rb, rb, -1, -1],
    [rb, H - rb, rb, -1, 1],
    [D - rf, rf, rf, 1, -1],
    [D - rf, H - rf, rf, 1, 1],
  ];
  for (const [cy, cz, rc, sy, sz] of corners) {
    const inCornerZone = rc > r && (y - cy) * sy > 0 && (z - cz) * sz > 0;
    if (inCornerZone && Math.hypot(y - cy, z - cz) + r > rc + 1e-6) return false;
  }
  return true;
}

/** How many of each part to print. Links on one or both sides; one pin per link end. */
export function partCounts(p, g) {
  const sides = p.both ? 2 : 1;
  const longN = Math.max(0, g.N - 2) * sides;
  const shortN = (g.N > 1 ? 2 : 0) * sides;
  const pins = (g.N > 1 ? 3 * Math.max(0, g.N - 2) + 4 : 0) * sides;
  return { sides, longN, shortN, pins };
}
