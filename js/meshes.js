// three.js geometries for every printed part, built from the outlines in js/core.
// Profiles in the (y, z) side plane are made in their own (u, v) plane and turned into place
// with yz(x0), which maps (u, v, w) → (x0 + w, u, v).
import * as THREE from 'three';
import { bodyParts, divPoly, edgeLevels, floorLevels, roundings, shellPts } from './core/body.js';
import { circ, offMask, offPoly, rCap, rrRing, stadRing } from './core/polygon.js';
import { rsolidPos, stackPos } from './core/solid.js';

/** 2D triangulation (indices into [...points, ...holes.flat()]). */
const tri2d = (pts, holes) =>
  THREE.ShapeUtils.triangulateShape(
    pts.map(q => new THREE.Vector2(q[0], q[1])),
    holes.map(hole => hole.map(q => new THREE.Vector2(q[0], q[1]))),
  );

/** BufferGeometry from a flat position array. */
function posGeo(pos) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Rounded solid (see rsolidPos): plate along z with rounded outer edges and straight holes. */
const rsolid = (ring, holes, depth, r) => posGeo(rsolidPos(ring, holes, depth, r, tri2d));
const stackGeo = levels => posGeo(stackPos(levels, tri2d));

/** Plain extrusion of a polygon along z (no bevel: its offset breaks with holes and tight corners). */
function extrude(points, depth) {
  const shape = new THREE.Shape();
  shape.moveTo(...points[0]);
  for (const q of points.slice(1)) shape.lineTo(...q);
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 24 });
}

/** Maps (u, v, w) → (x0 + w, u, v): a (y, z) profile extruded along x from x0. */
export const yz = x0 => new THREE.Matrix4().set(0, 0, 1, x0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1);

const placed = (geo, x0) => {
  geo.applyMatrix4(yz(x0));
  return geo;
};

/** All geometries of one layer (every layer is the same part). */
export function tierGeos(p, g) {
  const { D, H, W, rb, rf } = g;
  const body = bodyParts(p, g);
  const { overlap, floor, yF, yS, edgeDepth, edge, ySe, R, qF } = body;
  const tEdge = Math.min(p.edgeT, p.stack);
  const out = [];

  // back part: floor + back wall + edge plate as one extruded shell
  const qE = Math.max(0, R.edge);
  const yS2 = Math.max(rb + 0.05, yS - qF - 0.1);
  const ySe2 = Math.max(rb + 0.05, ySe - qE - 0.1);
  out.push(placed(extrude(shellPts(p, g, yS2, ySe2), W + 2 * overlap), -overlap));

  // floor front with scoops and rounded nose
  out.push(stackGeo(floorLevels(g, p.floor, Math.max(rb, yS2 - 0.3), Math.max(0, p.round), floor.X, yF)));

  // scooped front of the edge plate
  if (p.edge) {
    const yb = Math.max(rb, ySe2 - 0.3);
    out.push(stackGeo(edgeLevels(yb, H - tEdge, tEdge, R.edge, edge.X, x => edgeDepth - edge.dip(x))));
  }

  // dividers: own front radius, but never outside the end-plate outline
  for (const [x0, , front] of body.divs) {
    let div;
    if (front >= D - 1e-6) {
      const fit = r => Math.max(0, Math.min(r, D / 2 - 0.05, H / 2 - 0.05));
      const rad = [fit(rb), fit(rf), fit(Math.max(p.divR, rf)), fit(rb)];
      div = rsolid(d => rrRing(0, 0, D, H, rad, d), [], p.wall, R.div);
    } else {
      // cut back by a wide scoop: ends flush with the floor front and follows its rounded edge
      const Dd = Math.max(rb + p.back + 2, Math.min(front, body.yCut) - 0.02);
      const rTop = Math.max(0, Math.min(Math.max(p.divR, rf), H / 2 - 0.05, Dd - rb - 0.1));
      div = rsolid(d => divPoly(Dd, H, rb, rTop, g, qF, d), [], p.wall, Math.min(R.div, Math.max(0, qF - 0.01)));
    }
    out.push(placed(div, x0));
  }

  // end plates with three pivot holes (always there, so layers can be added later)
  for (const x0 of [-p.endT, W]) {
    const holes = g.hy.map(y => circ(y, g.hz, p.pin / 2));
    out.push(placed(rsolid(d => rrRing(0, 0, D, H, [rb, rf, rf, rb], d), holes, p.endT, R.end), x0));
  }
  return out;
}

/** A link spanning `spans` layers (spans + 1 holes), in its own plane, first hole at the origin. */
export function barGeo(p, g, spans) {
  const len = spans * g.L;
  const holes = [];
  for (let k = 0; k <= spans; k++) holes.push(circ(k * g.L, 0, p.pin / 2));
  return rsolid(d => stadRing(len, p.barW / 2, d), holes, p.barT, Math.max(0, roundings(p).bar));
}

/** Geometries of the lid (ld from sleeveData or lidData), in its closed position. */
export function lidGeos(p, g, ld) {
  const gap = p.lidGap;
  const t = p.lidT;
  const xL = -ld.xs; // outer face of the left side panel
  const width = g.W + ld.xs - xL; // full width of the lid
  const sideT = g.linkLayer; // side panels fill the link layer
  const sides = [xL, g.W + p.endT + gap];
  const out = [];
  const put = (geo, x0) => out.push(placed(geo, x0));
  const masked = R => d => (d > 0 ? offMask(R.pts, R.free, d) : R.pts); // offset only the free edges
  // small domed pegs that snap into the pin holes, on both sides (optional, p.lidFlex). Kept small
  // and well rounded so they snap in gently: 0.4 mm narrower than the hole on each side, reaching
  // p.nubH into it, and sunk up to 1 mm into the panel or tongue they sit on so the dome can be round.
  const nubs = (list, baseT) => {
    const r = Math.max(0.5, p.pin / 2 - 0.4);
    const reach = p.nubH;
    const sunk = Math.max(0.2, Math.min(1, baseT - 0.2));
    const len = sunk + gap + reach;
    const rRound = Math.max(0, Math.min(0.8, r - 0.2, len / 2 - 0.05));
    for (const [y, z] of list) {
      for (const x0 of [-p.endT - gap - sunk, g.W + p.endT - reach]) {
        put(rsolid(d => circ(y, z, r - d, 24, 1), [], len, rRound), x0);
      }
    }
  };

  if (ld.style === 'sleeve') {
    // one C-profile across the full width, rounded at the sides (leaving the thin plate ends some material)
    put(rsolid(masked(ld.prof), [], width, Math.max(0, Math.min(p.round, t / 2 - 0.25))), xL);
    const top = rsolid(masked(ld.topB), [], t, rCap(p.round, t));
    top.translate(0, 0, ld.zTop - t);
    out.push(top);
    for (const x0 of sides) put(rsolid(masked(ld.side), ld.flex ? [ld.flex.hole] : [], sideT, rCap(p.round, sideT)), x0);
    if (ld.flex) {
      // thin spring tongue on the inner face
      const tT = ld.flex.tT;
      const tongue = d => (d > 0 ? offPoly(ld.flex.tongue, d) : ld.flex.tongue);
      for (const x0 of [-p.endT - gap - tT, g.W + p.endT + gap]) put(rsolid(tongue, [], tT, rCap(p.round, tT)), x0);
    }
    nubs(ld.nubs, ld.flex ? ld.flex.tT : sideT);
  } else {
    for (const [y0, z0, y1, z1, radii] of ld.plates) {
      put(rsolid(d => rrRing(y0, z0, y1, z1, radii, d, 6), [], width, rCap(p.round, t)), xL);
    }
    for (const { outer, holes } of ld.panel.parts) {
      for (const x0 of sides) put(rsolid(() => outer, holes, sideT, 0), x0);
    }
    nubs(ld.nubs, sideT); // only the free holes that the side panel covers
  }
  return out;
}
