// Sleeve lid for the folded tray, built as one box that slides on from the front:
//  - a C-profile across the full width (front plate, front part of the top, bottom strip over the
//    scoops) with rounded outer corners,
//  - the notched back part of the top (finger notches at the divider ends),
//  - side panels in the link layer: top band, front band and a short triangle parallel to the front
//    link that holds the click nub (on a flexible tongue, if enabled).
// The top and side panels are rounded only on their free edges, so the joints stay flush.
// Pure functions (no DOM, no three.js).
import { bodyParts } from './body.js';
import { arc, area2, decol2, fillet2, inPoly, segDist } from './polygon.js';

export function sleeveData(p, g) {
  const { N, T, D, W } = g;
  const gap = p.lidGap;
  const t = p.lidT;
  const zTopLayer = (N - 1) * T + g.H; // top of the folded stack
  const xs = g.linkOut + gap; // side panels sit this far outside the layer
  const yFront = D + gap + t;
  const zBottom = -gap - t;
  const zTop = zTopLayer + gap + t;
  const yMid = D + gap + t / 2; // middle of the front plate
  const x0 = -xs;
  const x1 = W + xs;
  const yBack = g.rb;
  const rOuter = Math.max(0, Math.min(p.round * 2, t));
  const rEnd = Math.max(0, t / 2 - 0.05);

  // finger notches in the back edge of the top, one at the end of every inner divider
  const divX = [...Array(p.n - 1).keys()].map(i => (i + 1) * g.pw + i * p.wall + p.wall / 2);
  const notchW = Math.min(22, (g.pw + p.wall) / 2 - 2);
  const notchH = Math.min(12, (D - yBack) / 3);
  const notches = notchW >= 8 && notchH >= 5 ? divX : [];
  const bump = x => {
    let v = 0;
    for (const xc of notches) {
      const u = (x - xc) / notchW;
      if (Math.abs(u) < 1) v = Math.max(v, notchH * 0.5 * (1 + Math.cos(Math.PI * u)));
    }
    return v;
  };
  const yJoint = Math.min(D - 2, yBack + (notches.length ? notchH : 0) + 3); // where top back meets the profile

  // bottom strip starts just behind the deepest scoop
  const body = bodyParts(p, g);
  const yStrip = Math.max(0, Math.min(D - 4, Math.min(...body.floor.X.map(body.yF)) - 4));

  // C-profile (y, z), counter-clockwise
  const prof = decol2(
    fillet2(
      [
        [yStrip, zBottom],
        [yFront, zBottom],
        [yFront, zTop],
        [yJoint, zTop],
        [yJoint, zTopLayer + gap],
        [D + gap, zTopLayer + gap],
        [D + gap, -gap],
        [yStrip, -gap],
      ],
      [rEnd, rOuter, rOuter, 0, 0, 0.5, 0.5, rEnd],
      [true, true, true, false, true, true, true, true],
    ),
  );

  // notched back part of the top (x, y); overlaps the profile by 0.5 mm
  const tp = [[x0, yBack]];
  const steps = Math.ceil(notchW);
  for (const xc of notches) {
    for (let k = -steps; k <= steps; k++) {
      const x = xc + (k * notchW) / steps;
      const v = bump(x);
      if (v > 0.15) tp.push([x, yBack + v]);
    }
  }
  tp.push([x1, yBack], [x1, yJoint + 0.5], [x0, yJoint + 0.5]);
  const topB = decol2({ pts: tp, free: tp.map((q, i) => i !== tp.length - 2) }); // only the joint stays square

  // side panel (y, z): clear of the folded links
  const linkGap = p.lidLink;
  const linkTop = (N - 1) * T + g.hz + p.barW / 2;
  const linkFront = g.hy[2] + p.barW / 2;
  const topBand = Math.max(0, Math.min(12, zTopLayer - linkTop - linkGap));
  const frontBand = Math.max(0, D - linkFront - linkGap);
  const zb0 = -gap - t / 2;
  const zt1 = zTopLayer + gap + t / 2;
  const yBand = D - frontBand;
  const clipHole = [g.hy[2], g.hz]; // bottom layer's free front hole
  const rConvex = Math.max(1.5, Math.min(p.round, g.linkLayer / 2 - 0.05) + 0.4); // at least as round as the edge rounding
  const top3 =
    topBand >= 1
      ? {
          p: [
            [yMid, zt1],
            [yBack, zt1],
            [yBack, zTopLayer - topBand],
            [yBand, zTopLayer - topBand],
          ],
          r: [0, 0, rConvex, 2],
          f: [false, true, true, true],
        }
      : { p: [[yMid, zt1], [yBand, zt1]], r: [0, rConvex], f: [false, true] };
  let pts;
  let rad;
  let free;
  if (N === 1) {
    pts = [
      [yBack, zb0],
      [yMid, zb0],
      [yMid, zt1],
      [yBack, zt1],
    ];
    rad = [rConvex, 0, 0, rConvex];
    free = [false, false, false, true];
  } else {
    const ny = T / g.L; // normal of the folded links
    const nz = -g.s / g.L;
    const K = ny * g.hy[1] + nz * g.hz + p.barW / 2 + linkGap; // in front of the front-most link (+gap)
    const zi = Math.min((K - ny * yBand) / nz, zTopLayer - topBand - 2);
    // the triangle ends where the bottom strip ends (keeps the click hole covered)
    const yCut = Math.max((K - nz * zb0) / ny + 1, Math.min(yStrip, clipHole[0] - p.pin / 2 - 3));
    const zc = (K - ny * yCut) / nz;
    if (zi > zb0 + 1 && yCut < yBand - 1 && zc > zb0 + 0.5) {
      pts = [[yCut, zb0], [yMid, zb0], ...top3.p, [yBand, zi], [yCut, zc]];
      rad = [0, 0, ...top3.r, 2, rConvex]; // square where it meets the strip's rounded end
      free = [false, false, ...top3.f, true, true];
    } else {
      pts = [[yBand, zb0], [yMid, zb0], ...top3.p];
      rad = [0, 0, ...top3.r];
      free = [false, false, ...top3.f];
    }
  }
  const side = decol2(fillet2(pts, rad, free));
  const edgeDist = q => Math.min(...side.pts.map((a, i) => segDist(q, a, side.pts[(i + 1) % side.pts.length])));
  const nubOK = inPoly(clipHole, side.pts) && edgeDist(clipHole) >= p.pin / 2 + 1;

  // flexible clip: a U-slot leaves a tongue fixed at the front; the nub sits on its free end over
  // the hole. The panel gets a hole around the tongue; the tongue itself is a thinner separate
  // strip on the inner face.
  let flex = null;
  if (p.lidFlex && nubOK) {
    const tongueW = p.pin + 3;
    const slotW = 1;
    const h2 = tongueW / 2 + slotW;
    const yRoot = Math.min(yMid - 3, D - 1);
    const zc = clipHole[1];
    const roundEnd = r => arc(clipHole[0], zc, r, Math.PI / 2, 1.5 * Math.PI, 16);
    let hole = [[yRoot, zc + h2], ...roundEnd(h2), [yRoot, zc - h2]];
    if (area2(hole) > 0) hole = hole.reverse(); // holes run clockwise
    const tongue = [[yRoot + 3, zc - tongueW / 2], [yRoot + 3, zc + tongueW / 2], ...roundEnd(tongueW / 2)].reverse();
    const margin = Math.min(...hole.map(edgeDist));
    if (yRoot - clipHole[0] >= 8 && hole.every(q => inPoly(q, side.pts)) && margin >= 1.2) {
      flex = {
        hole,
        tongue: area2(tongue) > 0 ? tongue : tongue.reverse(), // counter-clockwise
        tT: Math.max(p.minW, Math.min(1.6, g.linkLayer - 0.8)), // tongue thickness
      };
    }
  }

  return {
    style: 'sleeve',
    prof,
    topB,
    side,
    flex,
    notches,
    nubs: flex ? [clipHole] : [], // a nub only on a flexible tongue; a rigid one would not click
    nubPossible: nubOK,
    xs,
    zTop,
    dist: yFront + 10, // slide-on distance
    dir: [1, 0], // slides on along +y
    lift: gap + t, // the tray is lifted by the bottom strip while the lid is on
    printM: [1, 0, 0, 0, 0, 0, 1, gap + t, 0, -1, 0, yFront, 0, 0, 0, 1], // front plate down for printing
  };
}
