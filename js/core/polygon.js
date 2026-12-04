// 2D polygon helpers. A point is an array [u, v]; a polygon is an array of points.
// Counter-clockwise (CCW) polygons are outlines, clockwise (CW) ones are holes.
// Pure functions: no DOM, no three.js (the headless tests import this file directly).

/** Edge rounding radius that still fits a part of thickness t. */
export const rCap = (r, t) => Math.max(0, Math.min(r, t / 2 - 0.05));

/** Points along a circular arc from angle a0 to a1 (n segments, so n + 1 points). */
export function arc(cx, cy, r, a0, a1, n = 16) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return out;
}

/** Full circle with n points. dir -1 = clockwise (a hole), +1 = counter-clockwise (an outline). */
export function circ(cx, cy, r, n = 24, dir = -1) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (dir * 2 * Math.PI * i) / n;
    out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return out;
}

/** Signed area; > 0 means counter-clockwise. */
export function area2(P) {
  let a = 0;
  for (let i = 0; i < P.length; i++) {
    const q = P[i];
    const w = P[(i + 1) % P.length];
    a += q[0] * w[1] - w[0] * q[1];
  }
  return a / 2;
}

/** Distance from point q to the segment A–B. */
export function segDist(q, A, B) {
  const vx = B[0] - A[0];
  const vy = B[1] - A[1];
  const lenSq = vx * vx + vy * vy;
  const u = Math.max(0, Math.min(1, ((q[0] - A[0]) * vx + (q[1] - A[1]) * vy) / lenSq));
  return Math.hypot(q[0] - A[0] - u * vx, q[1] - A[1] - u * vy);
}

/** Point-in-polygon test (even-odd rule). */
export function inPoly(q, P) {
  let inside = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const a = P[i];
    const b = P[j];
    const crosses = a[1] > q[1] !== b[1] > q[1];
    if (crosses && q[0] < ((b[0] - a[0]) * (q[1] - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}

/** Drops points closer than d to the previous kept point (and to the first one, where the loop closes). */
export function thin(P, d) {
  const out = [];
  const last = () => out[out.length - 1];
  for (const q of P) {
    if (!out.length || Math.hypot(q[0] - last()[0], q[1] - last()[1]) >= d) out.push(q);
  }
  while (out.length > 3 && Math.hypot(out[0][0] - last()[0], out[0][1] - last()[1]) < d) out.pop();
  return out;
}

// ---- outlines for rounded solids: the ring is offset inward by d (see rsolidPos) ----

/**
 * Rounded rectangle (x0,y0)–(x1,y1), offset inward by d.
 * rad = [bottom-left, bottom-right, top-right, top-left] corner radii.
 * The vertex count is the same for every d (needed for lofting).
 */
export function rrRing(x0, y0, x1, y1, rad, d, N = 12) {
  const [bl, br, tr, tl] = rad;
  const P = [];
  const corner = (rc, cx, cy, a0) => {
    const n = rc > 0 ? N : 0;
    const r = Math.max(0, rc - d);
    for (let i = 0; i <= n; i++) {
      const a = a0 + (Math.PI / 2) * (n ? i / n : 0);
      P.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  };
  corner(br, x1 - Math.max(br, d), y0 + Math.max(br, d), -Math.PI / 2);
  corner(tr, x1 - Math.max(tr, d), y1 - Math.max(tr, d), 0);
  corner(tl, x0 + Math.max(tl, d), y1 - Math.max(tl, d), Math.PI / 2);
  corner(bl, x0 + Math.max(bl, d), y0 + Math.max(bl, d), Math.PI);
  return P;
}

/** Stadium (link outline): half circles of radius r0 around (0,0) and (len,0), offset inward by d. */
export function stadRing(len, r0, d, N = 20) {
  const r = r0 - d;
  const P = [];
  for (let i = 0; i <= N; i++) {
    const a = -Math.PI / 2 + (Math.PI * i) / N;
    P.push([len + r * Math.cos(a), r * Math.sin(a)]);
  }
  for (let i = 0; i <= N; i++) {
    const a = Math.PI / 2 + (Math.PI * i) / N;
    P.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  return P;
}

// ---- polygons with a 'free edge' flag per edge: free[i] is the edge from point i to point i + 1.
// Only free edges get rounded/offset, so faces that join another part stay flush. ----

/**
 * Rounds the corners of P (convex or concave) with radii rads[i]; radius 0 keeps the corner.
 * Returns { pts, free } with the free flags carried over to the new edges.
 */
export function fillet2(P, rads, free) {
  const pts = [];
  const flags = [];
  const n = P.length;
  for (let i = 0; i < n; i++) {
    const A = P[(i + n - 1) % n];
    const B = P[i];
    const C = P[(i + 1) % n];
    const r = rads[i] || 0;
    const freePrev = free[(i + n - 1) % n];
    const freeNext = free[i];
    const u1 = [A[0] - B[0], A[1] - B[1]];
    const u2 = [C[0] - B[0], C[1] - B[1]];
    const l1 = Math.hypot(...u1);
    const l2 = Math.hypot(...u2);
    const angle =
      l1 && l2 ? Math.acos(Math.max(-1, Math.min(1, (u1[0] * u2[0] + u1[1] * u2[1]) / (l1 * l2)))) : 0;
    if (r <= 0 || angle < 1e-3 || angle > Math.PI - 1e-3) {
      pts.push(B);
      flags.push(freeNext);
      continue;
    }
    u1[0] /= l1;
    u1[1] /= l1;
    u2[0] /= l2;
    u2[1] /= l2;
    // distance from the corner to the tangent points; shrink the radius if the edges are too short
    let d = r / Math.tan(angle / 2);
    let rr = r;
    const dMax = Math.min(l1, l2) * 0.45;
    if (d > dMax) {
      d = dMax;
      rr = d * Math.tan(angle / 2);
    }
    const T1 = [B[0] + u1[0] * d, B[1] + u1[1] * d];
    const T2 = [B[0] + u2[0] * d, B[1] + u2[1] * d];
    const bisector = [u1[0] + u2[0], u1[1] + u2[1]];
    const lb = Math.hypot(...bisector);
    const centreDist = rr / Math.sin(angle / 2);
    const centre = [B[0] + (bisector[0] / lb) * centreDist, B[1] + (bisector[1] / lb) * centreDist];
    const a1 = Math.atan2(T1[1] - centre[1], T1[0] - centre[0]);
    let da = Math.atan2(T2[1] - centre[1], T2[0] - centre[0]) - a1;
    while (da > Math.PI) da -= 2 * Math.PI;
    while (da < -Math.PI) da += 2 * Math.PI;
    for (let k = 0; k <= 8; k++) {
      const a = a1 + (da * k) / 8;
      pts.push([centre[0] + rr * Math.cos(a), centre[1] + rr * Math.sin(a)]);
      flags.push(k < 8 ? freePrev || freeNext : freeNext);
    }
  }
  return { pts, free: flags };
}

/**
 * Removes collinear and duplicate points ({ pts, free } in, same out).
 * Needed before extruding: the triangulator would drop them and leave T-junction seams.
 */
export function decol2(R) {
  let P = R.pts;
  let F = R.free;
  let changed = true;
  while (changed && P.length > 3) {
    changed = false;
    for (let i = 0; i < P.length; i++) {
      const a = P[(i - 1 + P.length) % P.length];
      const b = P[i];
      const c = P[(i + 1) % P.length];
      const cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
      if (Math.abs(cross) < 1e-6 || Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-6) {
        const prev = (i - 1 + P.length) % P.length;
        F = F.slice();
        F[prev] = F[prev] || F[i];
        P = P.filter((_, j) => j !== i);
        F = F.filter((_, j) => j !== i);
        changed = true;
        break;
      }
    }
  }
  return { pts: P, free: F };
}

/**
 * Inward offset by d of a CCW polygon that only moves its free edges.
 * Fixed edges stay where they are; their end points slide along them. Same vertex count as P.
 */
export function offMask(P, free, d) {
  const n = P.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = P[(i + n - 1) % n];
    const b = P[i];
    const c = P[(i + 1) % n];
    const freePrev = free[(i + n - 1) % n];
    const freeNext = free[i];
    if (!freePrev && !freeNext) {
      out.push(b);
      continue;
    }
    const t1 = [b[0] - a[0], b[1] - a[1]];
    const t2 = [c[0] - b[0], c[1] - b[1]];
    const l1 = Math.hypot(...t1) || 1;
    const l2 = Math.hypot(...t2) || 1;
    const n1 = [-t1[1] / l1, t1[0] / l1]; // inward normals of the two edges
    const n2 = [-t2[1] / l2, t2[0] / l2];
    if (freePrev && freeNext) {
      // both edges move: go along the bisector (miter), limited to 3 d at sharp corners
      let m = [n1[0] + n2[0], n1[1] + n2[1]];
      const lm = Math.hypot(...m) || 1;
      m = [m[0] / lm, m[1] / lm];
      const k = Math.min(3 * d, d / Math.max(0.2, m[0] * n1[0] + m[1] * n1[1]));
      out.push([b[0] + m[0] * k, b[1] + m[1] * k]);
      continue;
    }
    // one edge moves: slide the point along the fixed edge
    const nFree = freePrev ? n1 : n2;
    const along = freePrev ? [t2[0] / l2, t2[1] / l2] : [-t1[0] / l1, -t1[1] / l1];
    const dot = nFree[0] * along[0] + nFree[1] * along[1];
    if (Math.abs(dot) < 0.2) {
      out.push([b[0] + nFree[0] * d, b[1] + nFree[1] * d]);
      continue;
    }
    const s = d / dot;
    out.push([b[0] + along[0] * s, b[1] + along[1] * s]);
  }
  return out;
}

/** Inward offset of a CCW polygon with all edges free (same vertex count). */
export const offPoly = (P, d) => offMask(P, P.map(() => true), d);
