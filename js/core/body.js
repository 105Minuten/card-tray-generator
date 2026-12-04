// Outlines for one layer: floor, back wall, edge plate and dividers.
// The end-plate outline (back radius rb, front radius rf) is the outer limit of every part.
// Many profiles are in the (y, z) side plane; meshes.js extrudes them along x.
// Pure functions (no DOM, no three.js). `g` is the result of derive().
import { arc, rCap } from './polygon.js';
import { sliderValue } from '../settings.js';

/** Edge rounding per part, capped so every part keeps its shape. */
export function roundings(p) {
  const edgeT = Math.min(p.edgeT, p.stack);
  return {
    end: Math.max(0, Math.min(p.round, p.endT / 2 - 0.2)),
    div: Math.min(p.round, p.wall / 2 - 0.05),
    edge: Math.min(p.round, edgeT / 2 - 0.05),
    bar: Math.min(p.round, p.barT / 2 - 0.05, p.barW / 2 - p.pin / 2 - 0.3),
  };
}

/**
 * Finger scoops: one circular dip per pocket, `pct` % of the pocket width wide and up to `depth`
 * deep (never more than `cap`). Returns dip(x) (how far the edge is cut back at x) and X, the
 * sorted x positions to sample the outline at, from −overlap to W + overlap.
 */
export function scoopFn(p, g, pct, depth, cap, overlap = 0.4) {
  const { pw, W } = g;
  const dips = [];
  const xs = [-overlap, W + overlap];
  for (let i = 0; i < p.n; i++) {
    const xc = i * (pw + p.wall) + pw / 2;
    const chord = (pw * pct) / 100;
    const h = Math.min(depth, cap, chord / 2 - 0.1);
    if (h < 0.2 || chord < 2) continue;
    const r = ((chord * chord) / 4 + h * h) / (2 * h); // circle through both chord ends and the deepest point
    dips.push({ xc, chord, h, r });
    for (let k = 0; k <= 48; k++) xs.push(xc - chord / 2 + (chord * k) / 48);
  }
  const dip = x => {
    let m = 0;
    for (const q of dips) {
      const dx = x - q.xc;
      if (Math.abs(dx) < q.chord / 2) m = Math.max(m, Math.sqrt(q.r * q.r - dx * dx) - (q.r - q.h));
    }
    return m;
  };
  const rounded = xs.filter(x => x >= -overlap && x <= W + overlap).map(x => Math.round(x * 1000) / 1000);
  const X = [...new Set(rounded)].sort((a, b) => a - b);
  return { dip, X };
}

/**
 * Thinnest spot of a rounded wall corner: outer radius ro at the origin corner, walls t1 (back)
 * and t2 (floor or top), inner radius ri.
 * Cached: the slider shading calls it thousands of times per update, mostly with the same values.
 */
const cornerCache = new Map();
export function cornerMin(ro, t1, t2, ri) {
  const key = `${ro},${t1},${t2},${ri}`;
  let m = cornerCache.get(key);
  if (m === undefined) {
    if (cornerCache.size > 5000) cornerCache.clear();
    m = cornerMinUncached(ro, t1, t2, ri);
    cornerCache.set(key, m);
  }
  return m;
}

function cornerMinUncached(ro, t1, t2, ri) {
  const distToOutside = q =>
    q[0] < ro && q[1] < ro ? ro - Math.hypot(q[0] - ro, q[1] - ro) : Math.min(q[0], q[1]);
  const cy = t1 + ri;
  const cz = t2 + ri;
  const reach = Math.max(ro, ri) + Math.max(t1, t2) + 2;
  let m = 1e9;
  for (let i = 0; i <= 48; i++) {
    const a = Math.PI + ((Math.PI / 2) * i) / 48;
    m = Math.min(m, distToOutside([cy + ri * Math.cos(a), cz + ri * Math.sin(a)]));
  }
  for (let i = 0; i <= 48; i++) {
    const s = (reach * i) / 48;
    m = Math.min(m, distToOutside([t1, cz + s]), distToOutside([cy + s, t2]));
  }
  return m;
}

/**
 * Inner back radii used for the model: the requested one, raised (by bisection) where the wall
 * would otherwise get thinner than 0.2 mm. rib = back-bottom, rit = back-top (under the edge plate).
 */
export function backInner(p, g) {
  const { rb } = g;
  const tBack = p.back;
  const fix = t2 => {
    if (cornerMin(rb, tBack, t2, p.backRi) >= 0.2) return p.backRi;
    let lo = p.backRi;
    let hi = rb + 5;
    for (let i = 0; i < 30; i++) {
      const m = (lo + hi) / 2;
      if (cornerMin(rb, tBack, t2, m) >= 0.2) hi = m;
      else lo = m;
    }
    return hi;
  };
  return { rib: fix(p.floor), rit: fix(Math.min(p.edgeT, p.stack)) };
}

/**
 * (y, z) outline of the back part: floor + back wall (+ edge plate), inner corners concentric with
 * the outer ones. The floor runs forward to yS, the edge plate to ySe.
 */
export function shellPts(p, g, yS, ySe) {
  const { H, rb } = g;
  const PI = Math.PI;
  const tBack = p.back;
  const tFloor = p.floor;
  const tEdge = Math.min(p.edgeT, p.stack);
  const inner = backInner(p, g);
  const limit = (H - tEdge - tFloor) / 2 - 0.05;
  const rib = Math.max(0, Math.min(inner.rib, yS - tBack - 0.05, p.edge ? limit : H - tFloor - 0.05));
  const P = [];
  P.push([yS, 0], [yS, tFloor], ...arc(tBack + rib, tFloor + rib, rib, -PI / 2, -PI));
  if (p.edge) {
    const rit = Math.max(0, Math.min(inner.rit, ySe - tBack - 0.05, limit));
    P.push(
      ...arc(tBack + rit, H - tEdge - rit, rit, PI, PI / 2),
      [ySe, H - tEdge],
      [ySe, H],
      ...arc(rb, H - rb, rb, PI / 2, PI),
    );
  } else if (rb > tBack) {
    P.push(...arc(rb, H - rb, rb, Math.acos((tBack - rb) / rb), PI));
  } else {
    P.push([tBack, H], ...arc(rb, H - rb, rb, PI / 2, PI));
  }
  P.push(...arc(rb, rb, rb, PI, 1.5 * PI));
  return P.filter((a, i) => !i || Math.hypot(a[0] - P[i - 1][0], a[1] - P[i - 1][1]) > 1e-6);
}

/** How far a fillet of radius q pulls the face back at height u from the face. */
const filletPullback = (q, u) => q - Math.sqrt(Math.max(0, q * q - (q - u) ** 2));

/**
 * Front-bottom rounding (radius q) of a front face at y = yf: tangent to the flat bottom or to the
 * end plate's rounded front corner. zc = height of the rounding's centre; below zT (from y = yT)
 * the outline follows the corner instead.
 */
export function noseFil(g, q, yf) {
  const { D, rf } = g;
  const cornerBottom = y => (y > D - rf ? rf - Math.sqrt(Math.max(0, rf * rf - (y - (D - rf)) ** 2)) : 0);
  if (q <= 0) {
    const z = cornerBottom(yf);
    return { zc: z, zT: z };
  }
  if (yf - q <= D - rf || rf <= q) return { zc: q, zT: 0 };
  const dy = yf - q - (D - rf);
  const zc = rf - Math.sqrt(Math.max(0, (rf - q) ** 2 - dy * dy));
  return { zc, zT: rf + ((zc - rf) * rf) / (rf - q), yT: D - rf + (dy * rf) / (rf - q) };
}

/** Furthest front position (y) that still leaves room for rounding the top and bottom edges. */
export function frontCut(g, tFloor, q) {
  const fits = y => noseFil(g, q, y).zc <= tFloor - q - 0.02;
  if (fits(g.D)) return g.D;
  let lo = g.D - g.rf;
  let hi = g.D;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (fits(m)) lo = m;
    else hi = m;
  }
  return lo;
}

/**
 * Floor front as stacked slices: plan outline with the scoops (front at yF(x)), bottom follows the
 * rounded front corner, front edge rounded top and bottom with radius r. yL = back edge.
 */
export function floorLevels(g, tFloor, yL, r, X, yF) {
  const { D, rf } = g;
  const q = Math.max(0, Math.min(r, tFloor / 2 - 0.05));
  const yCut = frontCut(g, tFloor, q);
  const yNose = z => (z >= rf ? D : D - rf + Math.sqrt(Math.max(0, rf * rf - (rf - z) ** 2)));
  const fronts = X.map(x => {
    const yf = Math.min(yF(x), yCut);
    return [x, yf, noseFil(g, q, yf)];
  });
  const x0 = X[0];
  const x1 = X[X.length - 1];
  const slices = Math.max(14, Math.ceil(tFloor / 0.1));
  const levels = [];
  for (let k = 0; k <= slices; k++) {
    const z = (tFloor * k) / slices;
    const front = fronts
      .map(([x, yf, { zc, zT }]) => {
        let y;
        if (z < zT) y = yNose(z);
        else if (z < zc) y = yf - q + Math.sqrt(Math.max(0, q * q - (z - zc) ** 2));
        else if (z > tFloor - q) y = yf - filletPullback(q, tFloor - z);
        else y = yf;
        return [x, Math.max(yL + 0.05, Math.min(y, yNose(z)))];
      })
      .reverse();
    levels.push({ z, P: [[x0, yL], [x1, yL], ...front] });
  }
  return levels;
}

/**
 * Edge plate as stacked slices: a flat plate from yb to the scooped front edge edgeFront(x),
 * rounded top and bottom with radius r. Bottom at z0, thickness tEdge.
 */
export function edgeLevels(yb, z0, tEdge, r, X, edgeFront) {
  const q = Math.max(0, Math.min(r, tEdge / 2 - 0.05));
  const slices = Math.max(10, Math.ceil(tEdge / 0.1));
  const x0 = X[0];
  const x1 = X[X.length - 1];
  const levels = [];
  for (let k = 0; k <= slices; k++) {
    const u = (tEdge * k) / slices;
    let pull = 0;
    if (q > 0) {
      if (u < q) pull = filletPullback(q, u);
      else if (u > tEdge - q) pull = filletPullback(q, tEdge - u);
    }
    const front = X.map(x => [x, Math.max(yb + 0.05, edgeFront(x) - pull)]).reverse();
    levels.push({ z: z0 + u, P: [[x0, yb], [x1, yb], ...front] });
  }
  return levels;
}

/**
 * Side outline (y, z) of a divider cut back to Dd by a wide scoop; its front-bottom follows the
 * floor's rounded front edge (radius q). d = exact inward offset (d <= q); same vertex count for every d.
 */
export function divPoly(Dd, H, rb, rTop, g, q, d = 0) {
  const { D, rf } = g;
  const PI = Math.PI;
  const P = [];
  const addArc = (cx, cy, r, a0, a1) => P.push(...arc(cx, cy, r, a0, a1, 10));
  const nose = noseFil(g, q, Dd);
  const mb = Math.max(rb, d);
  const mt = Math.max(rTop, d);
  addArc(mb, mb, Math.max(0, rb - d), PI, 1.5 * PI);
  if (nose.zT > 1e-9) {
    const aT = Math.atan2(nose.zT - rf, (nose.yT ?? Dd) - (D - rf));
    addArc(D - rf, rf, rf - d, -PI / 2, aT);
    addArc(Dd - q, nose.zc, Math.max(0, q - d), aT, 0);
  } else {
    P.push([Dd - q, d]);
    addArc(Dd - q, q, Math.max(0, q - d), -PI / 2, 0);
  }
  addArc(Dd - mt, H - mt, Math.max(0, rTop - d), 0, PI / 2);
  addArc(mb, H - mb, Math.max(0, rb - d), PI / 2, PI);
  return P;
}

/**
 * Shared layout of one layer's body, used by the layer mesh and the sleeve lid:
 *  overlap  how far parts reach into the end plates     floor  floor scoops ({ dip, X })
 *  yF(x)    floor front at x                              yS     floor front at its deepest scoop
 *  edgeDepth, edge, ySe   the same for the edge plate (if any)
 *  divs     [x0, x1, front] per divider                   qF, yCut   floor front rounding and limit
 */
export function bodyParts(p, g) {
  const { D, rb, rf } = g;
  const R = roundings(p);
  // parts that meet an end plate reach into it far enough to fill its rounded inner edge
  const overlap = Math.min(Math.max(0.4, R.end + 0.2, R.edge + 0.1), p.endT - R.end - 0.05);
  const floor = scoopFn(p, g, p.scoopW, p.scoop, Math.min(g.pd - 6, D - rb - 2), overlap);
  const divs = [];
  for (let i = 1; i < p.n; i++) {
    const x0 = i * g.pw + (i - 1) * p.wall;
    const x1 = x0 + p.wall;
    divs.push([x0, x1, Math.min(...[0, 0.25, 0.5, 0.75, 1].map(t => D - floor.dip(x0 + t * p.wall)))]);
  }
  // across a divider the floor front runs straight (no cusp where two wide scoops meet)
  const yF = x => {
    for (const [a, b, m] of divs) if (x >= a - 1e-9 && x <= b + 1e-9 && m < D - 1e-6) return m;
    return D - floor.dip(x);
  };
  const withDividers = [...floor.X, ...divs.flatMap(v => [v[0], v[1]])].map(x => Math.round(x * 1000) / 1000);
  floor.X = [...new Set(withDividers)].sort((a, b) => a - b);
  const qF = rCap(p.round, p.floor);
  const yCut = frontCut(g, p.floor, qF);
  const yS = Math.min(D - rf, ...floor.X.map(yF));
  let ySe = 0;
  let edgeDepth = 0;
  let edge = null;
  if (p.edge) {
    edgeDepth = Math.min(Math.max(p.edgeD, rb + 1), D - rf);
    edge = scoopFn(p, g, sliderValue(p, 'edgeW'), sliderValue(p, 'edgeS'), edgeDepth - rb - 1.5, overlap);
    ySe = Math.min(...edge.X.map(x => edgeDepth - edge.dip(x)));
  }
  return { overlap, floor, yF, yS, edgeDepth, edge, ySe, R, divs, qF, yCut };
}
