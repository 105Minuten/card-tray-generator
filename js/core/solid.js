// Triangle soups (flat arrays x,y,z, x,y,z, ...) for solids built from stacked outlines.
// Pure functions: the 2D triangulator is passed in as `tri2d(points, holes) -> [[a,b,c], ...]`
// (three.js ShapeUtils in the page, a small ear-clipper in the tests).
import { area2, rCap } from './polygon.js';

/** Side walls between consecutive rings; every ring is a list of [x,y,z] with the same vertex count. */
export function loftWalls(out, rings) {
  const n = rings[0].length;
  const tri = (a, b, c) => out.push(...a, ...b, ...c);
  for (let i = 0; i < rings.length - 1; i++) {
    const lower = rings[i];
    const upper = rings[i + 1];
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n;
      tri(lower[j], lower[k], upper[k]);
      tri(lower[j], upper[k], upper[j]);
    }
  }
}

/** Flat cap at height z, facing up or down. Degenerate triangles are dropped. */
export function capTris(out, pts, holes, z, up, tri2d) {
  const verts = [...pts, ...holes.flat()];
  for (const [a, b, c] of tri2d(pts, holes)) {
    const A = verts[a];
    const B = verts[b];
    const C = verts[c];
    const cross = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
    if (Math.abs(cross) < 1e-12) continue;
    const P = [
      [A[0], A[1], z],
      [B[0], B[1], z],
      [C[0], C[1], z],
    ];
    if (cross > 0 === up) out.push(...P[0], ...P[1], ...P[2]);
    else out.push(...P[0], ...P[2], ...P[1]);
  }
}

/**
 * Solid plate of thickness `depth` (along z) with rounded outer edges and straight holes.
 * ring0(d) returns the outline offset inward by d; it must return the same number of points for
 * every d. Near both faces the outline is pulled in along a quarter circle of radius r.
 * Holes must be clockwise; the outline may be either way round (it is normalised to CCW).
 */
export function rsolidPos(ring0, holes, depth, r, tri2d) {
  const ring = area2(ring0(0)) < 0 ? d => ring0(d).slice().reverse() : ring0;
  r = rCap(r, depth);
  const steps = r > 0.05 ? 6 : 0;
  const levels = []; // [z, inward offset]
  if (steps) {
    for (let k = steps; k >= 0; k--) {
      const f = ((k / steps) * Math.PI) / 2;
      levels.push([r - r * Math.sin(f), r - r * Math.cos(f)]);
    }
    for (let k = 0; k <= steps; k++) {
      const f = ((k / steps) * Math.PI) / 2;
      levels.push([depth - r + r * Math.sin(f), r - r * Math.cos(f)]);
    }
  } else {
    levels.push([0, 0], [depth, 0]);
  }
  const rings = levels.map(([z, d]) => ring(d).map(q => [q[0], q[1], z]));
  const out = [];
  loftWalls(out, rings);
  // straight hole walls
  for (const hole of holes) {
    const m = hole.length;
    for (let j = 0; j < m; j++) {
      const [ax, ay] = hole[j];
      const [bx, by] = hole[(j + 1) % m];
      out.push(ax, ay, 0, bx, by, 0, bx, by, depth);
      out.push(ax, ay, 0, bx, by, depth, ax, ay, depth);
    }
  }
  const flat = ring3 => ring3.map(q => [q[0], q[1]]);
  capTris(out, flat(rings[0]), holes, 0, false, tri2d);
  capTris(out, flat(rings[rings.length - 1]), holes, depth, true, tri2d);
  return new Float32Array(out);
}

/**
 * Solid from stacked horizontal slices: levels = [{ z, P }], each P a plan outline with the same
 * vertex count (pulled back where the edges are rounded). No twisting between slices.
 */
export function stackPos(levels, tri2d) {
  const out = [];
  const rings = levels.map(l => l.P.map(q => [q[0], q[1], l.z]));
  const top = levels[levels.length - 1];
  loftWalls(out, rings);
  capTris(out, levels[0].P, [], levels[0].z, false, tri2d);
  capTris(out, top.P, [], top.z, true, tri2d);
  return new Float32Array(out);
}
