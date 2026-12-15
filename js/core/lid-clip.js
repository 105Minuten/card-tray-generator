// Clip-on lid for the folded tray, built in its closed position: a front and a top plate across
// the full width, side panels in the link layer, and nubs that snap into the free pin holes
// (bottom layer front hole, top layer back hole). The lid slides on parallel to the links.
// The side panel is found on a raster: a field (> 0 = material) → distance transforms → outlines.
// Pure functions (no DOM, no three.js).
import { barList } from './mechanism.js';
import { area2, inPoly, segDist, thin } from './polygon.js';

/**
 * Plates, side panel, nub positions and slide-on path of the clip-on lid.
 * nubs: the free holes that the side panel covers (a nub snaps into each), none unless the click
 * nubs are on (p.lidFlex); nubsLeftOut: how many free holes the panel misses, so their clip is left out.
 */
export function lidData(p, g) {
  const ld = lidLayout(p, g);
  const panel = sidePanel(p, g, ld);
  if (!p.lidFlex) return { ...ld, panel, nubs: [], nubsLeftOut: 0 }; // friction fit
  const covered = ld.holes.filter(q => panel.inside(q));
  return { ...ld, panel, nubs: covered, nubsLeftOut: ld.holes.length - covered.length };
}

/** The plates and free holes of the clip-on lid, before the side panel is worked out. */
function lidLayout(p, g) {
  const { N, T, D, L } = g;
  const gap = p.lidGap;
  const t = p.lidT;
  const zTopLayer = (N - 1) * T + g.H; // top of the folded stack
  const cornerR = Math.min(3, t / 2);
  const zlo = 0.5;
  const yFront = D + gap + t;
  const zTop = zTopLayer + gap + t;
  const plates = [
    // [y0, z0, y1, z1, corner radii] in the (y, z) plane
    [D + gap, zlo, yFront, zTop, [cornerR, cornerR, cornerR, 0]],
    [0, zTopLayer + gap, yFront, zTop, [cornerR, 0, cornerR, cornerR]],
  ];
  const frontHole = [g.hy[2], g.hz]; // bottom layer
  const backHole = [g.hy[0], (N - 1) * T + g.hz]; // top layer
  return {
    style: 'clip',
    plates,
    holes: [frontHole, backHole], // the free holes the nubs can snap into
    xs: g.linkOut + gap, // side panels sit this far outside the layer
    zTop,
    dist: Math.min((D + gap + t) / (g.s / L), (zTop - zlo) / (T / L)) + 10, // slide-on distance
    dir: [g.s / L, T / L], // slide-on direction (y, z), parallel to the folded links
    yM: D + gap + t / 2, // middle of the front plate
    zlo,
    zm: zTopLayer + gap + t / 2, // middle of the top plate
  };
}

/**
 * Marching squares: closed outline loops of the region F > 0 on an nx × nz grid (cell size cs,
 * origin y0, z0). Outer loops come out counter-clockwise, holes clockwise.
 */
export function marching(F, nx, nz, y0, z0, cs) {
  // pad the grid with a border of -1 so every loop closes
  const W = nx + 2;
  const Hh = nz + 2;
  const G = new Float32Array(W * Hh).fill(-1);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) G[(j + 1) * W + i + 1] = F[j * nx + i];
  const v = (i, j) => G[j * W + i];
  // an edge crossing is [vertical?, i, j]; its point is interpolated along that cell edge
  const point = ([vertical, i, j]) => {
    const a = v(i, j);
    const b = vertical ? v(i, j + 1) : v(i + 1, j);
    const f = a / (a - b);
    const y = y0 + (i - 1) * cs;
    const z = z0 + (j - 1) * cs;
    return vertical ? [y, z + f * cs] : [y + f * cs, z];
  };
  const next = new Map();
  const key = (t, i, j) => t + ',' + i + ',' + j;
  const add = (a, b) => next.set(key(...a), [a, b]);
  for (let j = 0; j < Hh - 1; j++) {
    for (let i = 0; i < W - 1; i++) {
      const c =
        (v(i, j) > 0 ? 1 : 0) |
        (v(i + 1, j) > 0 ? 2 : 0) |
        (v(i + 1, j + 1) > 0 ? 4 : 0) |
        (v(i, j + 1) > 0 ? 8 : 0);
      if (!c || c === 15) continue;
      // the four edges of the cell: bottom, top, left, right
      const bottom = [0, i, j];
      const top = [0, i, j + 1];
      const left = [1, i, j];
      const right = [1, i + 1, j];
      const centreInside = v(i, j) + v(i + 1, j) + v(i + 1, j + 1) + v(i, j + 1) > 0;
      switch (c) {
        case 1: add(bottom, left); break;
        case 2: add(right, bottom); break;
        case 4: add(top, right); break;
        case 8: add(left, top); break;
        case 3: add(right, left); break;
        case 6: add(top, bottom); break;
        case 12: add(left, right); break;
        case 9: add(bottom, top); break;
        case 7: add(top, left); break;
        case 11: add(right, top); break;
        case 13: add(bottom, right); break;
        case 14: add(left, bottom); break;
        case 5: // saddles: decided by the cell centre
          if (centreInside) { add(bottom, right); add(top, left); } else { add(bottom, left); add(top, right); }
          break;
        case 10:
          if (centreInside) { add(left, bottom); add(right, top); } else { add(right, bottom); add(left, top); }
          break;
      }
    }
  }
  const loops = [];
  const used = new Set();
  for (const start of next.keys()) {
    if (used.has(start)) continue;
    const loop = [];
    let k = start;
    while (!used.has(k)) {
      used.add(k);
      const e = next.get(k);
      if (!e) break;
      loop.push(point(e[0]));
      k = key(...e[1]);
    }
    if (loop.length >= 3) loops.push(loop);
  }
  return loops;
}

/**
 * Exact Euclidean distance transform (Felzenszwalb & Huttenlocher): for every cell the distance,
 * in cells, to the nearest cell where mask is true.
 */
export function edt2(mask, nx, nz) {
  const BIG = 1e20;
  const size = Math.max(nx, nz);
  const f = new Float64Array(size);
  const d = new Float64Array(size);
  const v = new Int32Array(size);
  const zz = new Float64Array(size + 1);
  const out = new Float64Array(nx * nz);
  // 1D squared distance transform of f[0..n) into d (lower envelope of parabolas)
  const pass = n => {
    let k = 0;
    v[0] = 0;
    zz[0] = -1e30;
    zz[1] = 1e30;
    for (let q = 1; q < n; q++) {
      let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= zz[k] && k > 0) {
        k--;
        s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      }
      if (s <= zz[k]) {
        v[k] = q;
        zz[k + 1] = 1e30;
        continue;
      }
      k++;
      v[k] = q;
      zz[k] = s;
      zz[k + 1] = 1e30;
    }
    k = 0;
    for (let q = 0; q < n; q++) {
      while (zz[k + 1] < q) k++;
      d[q] = (q - v[k]) ** 2 + f[v[k]];
    }
  };
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) f[i] = mask[j * nx + i] ? 0 : BIG;
    pass(nx);
    for (let i = 0; i < nx; i++) out[j * nx + i] = d[i];
  }
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) f[j] = out[j * nx + i];
    pass(nz);
    for (let j = 0; j < nz; j++) out[j * nx + i] = Math.sqrt(d[j]);
  }
  return out;
}

/** Removes nearly collinear points (keeps at least 3). */
function straighten(P) {
  let Q = P;
  let changed = true;
  while (changed && Q.length > 3) {
    changed = false;
    const out = [];
    for (let i = 0; i < Q.length; i++) {
      const a = out.length ? out[out.length - 1] : Q[Q.length - 1];
      const q = Q[i];
      const c = Q[(i + 1) % Q.length];
      const cross = (q[0] - a[0]) * (c[1] - q[1]) - (q[1] - a[1]) * (c[0] - q[0]);
      if (Math.abs(cross) < 0.02 && Q.length - (i - out.length) > 3) {
        changed = true;
        continue;
      }
      out.push(q);
    }
    Q = out;
  }
  return Q;
}

/** One round of Chaikin corner cutting (smooths a closed polygon). */
function chaikin(P) {
  const out = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[i];
    const b = P[(i + 1) % P.length];
    out.push(
      [0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]],
      [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]],
    );
  }
  return out;
}

/**
 * Side panel (y, z) of the clip-on lid: covers the end plate except a gap around the folded links.
 * Keeps only points that are clear of the links, reachable while sliding on parallel to the links,
 * and open towards the top or the front. Returns { parts: [{ outer, holes }], inside(point) }.
 */
function sidePanel(p, g, ld) {
  const { N, T } = g;
  const clearance = p.barW / 2 + p.lidLink + 0.06; // from a link's centre line
  const cs = 0.5; // raster cell size, mm
  const psi = Math.PI - g.psi0; // folded link angle
  const linkDir = [Math.cos(psi), -Math.sin(psi)];
  // folded links as segments between their end holes
  const segs = barList(N).map(([k, hole, spans]) => {
    const A = [g.hy[hole], (N - 1 - k) * T + g.hz];
    return [A, [A[0] + linkDir[0] * g.L * spans, A[1] + linkDir[1] * g.L * spans]];
  });
  const y0 = 0;
  const z0 = ld.zlo;
  const nx = Math.ceil((ld.yM - y0) / cs) + 1;
  const nz = Math.ceil((ld.zm - z0) / cs) + 1;
  const n = nx * nz;
  const forEachCell = fn => {
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) fn(i, j, j * nx + i);
  };
  const mask = test => {
    const m = new Uint8Array(n);
    for (let k = 0; k < n; k++) m[k] = test(k);
    return m;
  };

  // linkClear: distance to the nearest folded link, minus the clearance (> 0 = free)
  const linkClear = new Float32Array(n);
  forEachCell((i, j, k) => {
    const q = [y0 + i * cs, z0 + j * cs];
    let m = 1e9;
    for (const [A, B] of segs) m = Math.min(m, segDist(q, A, B));
    linkClear[k] = m - clearance;
  });
  const trueClear = linkClear.slice(); // before the symmetric fill below

  // close the link cut-outs at the top (grow, then shrink back) so neighbouring link ends are
  // bridged by an even U
  if (segs.length) {
    const width = (g.s * T) / g.L - 2 * clearance;
    const rClose = Math.max(2, width / 2 + 1.5);
    const distToLinks = edt2(mask(k => linkClear[k] <= 0), nx, nz);
    const farFromLinks = mask(k => distToLinks[k] * cs > rClose);
    const distToFar = edt2(farFromLinks, nx, nz);
    const zBridge = (N - 1) * T + g.hz - 2 * clearance; // only bridge the link ends at the top
    forEachCell((i, j, k) => {
      if (z0 + j * cs >= zBridge) linkClear[k] = Math.min(linkClear[k], rClose - distToFar[k] * cs);
    });
  }

  // open towards the top (fromTop) or the front (fromFront): nothing in the way up to that edge
  const fromTop = new Float32Array(n);
  const fromFront = new Float32Array(n);
  for (let i = 0; i < nx; i++) {
    let m = 1e9;
    for (let j = nz - 1; j >= 0; j--) {
      m = Math.min(m, linkClear[j * nx + i]);
      fromTop[j * nx + i] = m;
    }
  }
  for (let j = 0; j < nz; j++) {
    let m = 1e9;
    for (let i = nx - 1; i >= 0; i--) {
      m = Math.min(m, linkClear[j * nx + i]);
      fromFront[j * nx + i] = m;
    }
  }

  // slidePath: trace each point's path while the lid slides on; any link on the way removes it
  const slidePath = new Float32Array(n);
  const back = [-linkDir[0], -linkDir[1]];
  forEachCell((i, j, k) => {
    let m = linkClear[k];
    let y = i;
    let z = j;
    while (m > 0) {
      y += 0.5 * back[0];
      z += 0.5 * back[1];
      const ii = Math.round(y);
      const jj = Math.round(z);
      if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) break;
      const c = linkClear[jj * nx + ii];
      if (c < m) m = c;
    }
    slidePath[k] = m;
  });

  const F0 = new Float32Array(n);
  for (let k = 0; k < n; k++) F0[k] = Math.min(linkClear[k], slidePath[k], Math.max(fromTop[k], fromFront[k]));

  // Top back: behind the rear-most link, stop just below the clip hole with a curved lower edge.
  // Bottom front: curve away from the front-most link towards the table (below the hinge-side clip).
  if (segs.length) {
    const ny = T / g.L; // normal of the folded links
    const nz2 = -g.s / g.L;
    const topLink = [g.hy[1], (N - 1) * T + g.hz];
    const limTop = ny * topLink[0] + nz2 * topLink[1] - clearance;
    const zEdge = topLink[1] - clearance;
    const yEnd = Math.max(1, (limTop - nz2 * zEdge) / ny);
    const sag = 0.45 * T; // deepest in the middle
    const bottomLink = [g.hy[1], g.hz];
    const limBottom = ny * bottomLink[0] + nz2 * bottomLink[1] + clearance;
    const hCut = Math.max(1, g.hz - clearance);
    const cutDepth = 0.4 * T; // concave cut-back
    forEachCell((i, j, k) => {
      const y = y0 + i * cs;
      const z = z0 + j * cs;
      const s = ny * y + nz2 * z;
      if (s < limTop) {
        const curve = zEdge - sag * Math.sin(Math.PI * Math.min(1, Math.max(0, y / yEnd)));
        F0[k] = Math.min(F0[k], z - curve);
      }
      if (s > limBottom && z < hCut) F0[k] = Math.min(F0[k], s - limBottom - cutDepth * (1 - z / hCut) ** 2);
    });
  }

  // 1) fill small inward notches (closing with radius rNotch), but never into the link gap or the
  //    sliding path; the outer edges stay as they are
  const rRound = 2.5;
  const rNotch = 7;
  const distToPanel = edt2(mask(k => F0[k] > 0), nx, nz);
  const distToGap = edt2(mask(k => distToPanel[k] * cs > rNotch), nx, nz);
  const F1 = new Float32Array(n);
  forEachCell((i, j, k) => {
    const nearEdge = j * cs < rNotch + rRound || i * cs < rNotch + rRound;
    F1[k] = nearEdge ? F0[k] : Math.min(Math.max(F0[k], distToGap[k] * cs - rNotch), trueClear[k], slidePath[k]);
  });

  // 2) round the outward corners: opening with radius rRound (shrink, then grow back); only removes
  //    material. Back and bottom edges round; front and top stay joined to the plates.
  const outside = mask(k => F1[k] <= 0);
  for (let i = 0; i < nx; i++) outside[i] = 1;
  for (let j = 0; j < nz; j++) outside[j * nx] = 1;
  const distToOutside = edt2(outside, nx, nz);
  const distToCore = edt2(mask(k => distToOutside[k] * cs >= rRound), nx, nz);
  const F = new Float32Array(n);
  for (let k = 0; k < n; k++) F[k] = Math.min(F1[k], rRound - distToCore[k] * cs);

  const loops = marching(F, nx, nz, y0, z0, cs)
    .map(loop => straighten(thin(chaikin(chaikin(thin(loop, 0.6))), 0.35)))
    .filter(loop => loop.length >= 3 && Math.abs(area2(loop)) > 1);
  // keep only pieces that are attached to the front or top plate
  const outers = loops.filter(loop => area2(loop) > 0 && loop.some(q => q[0] >= ld.yM - 1 || q[1] >= ld.zm - 1));
  const holes = loops.filter(loop => area2(loop) < 0);
  return {
    parts: outers.map(outer => ({ outer, holes: holes.filter(h => inPoly(h[0], outer)) })),
    inside: q => {
      const i = Math.round((q[0] - y0) / cs);
      const j = Math.round((q[1] - z0) / cs);
      return i >= 0 && j >= 0 && i < nx && j < nz && F[j * nx + i] > 0;
    },
  };
}
