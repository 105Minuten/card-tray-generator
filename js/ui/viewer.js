// The 3D view: scene, camera, building the model from the settings and posing it for the
// current fold and lid position.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { lidData } from '../core/lid-clip.js';
import { sleeveData } from '../core/lid-sleeve.js';
import { barList, derive } from '../core/mechanism.js';
import { barGeo, lidGeos, tierGeos } from '../meshes.js';

/**
 * View state. fold: 0 = open … 1 = folded; lidT: 0 = lid off … 1 = on.
 * current: the model built last, used by export too:
 *   g           derived sizes (derive)
 *   layerGeos   geometries of one layer (every layer is the same part)
 *   linkGeos    { short, long } link geometries
 *   layers      one three.js group per layer
 *   links       [{ object, link: [startLayer, startHole, spans], x0 }], one per placed link
 *   lid         { group, data (sleeveData or lidData), geos } or null
 *   dispose     everything to free on the next rebuild
 */
export const view = {
  fold: 0,
  lidT: 0,
  standOnEdges: false,
  showLid: true,
  needsFit: true,
  current: null,
};

const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
stage.prepend(renderer.domElement);

const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(35, 1, 1, 8000);
cam.up.set(0, 0, 1); // Z-up
const controls = new OrbitControls(cam, renderer.domElement);
controls.enableDamping = true;

scene.add(new THREE.HemisphereLight(0xf2f6ff, 0x2a3444, 1.15));
const sun = new THREE.DirectionalLight(0xffffff, 1.7);
sun.position.set(-200, 300, 420);
scene.add(sun);
const fillLight = new THREE.DirectionalLight(0xbcd2ff, 0.5);
fillLight.position.set(300, -200, 150);
scene.add(fillLight);
const grid = new THREE.GridHelper(800, 80, 0x3a4a62, 0x2a3648);
grid.rotation.x = Math.PI / 2;
grid.position.z = -0.3;
scene.add(grid);

const materials = {
  layers: [
    new THREE.MeshStandardMaterial({ color: 0x9cc4e8, roughness: 0.65, metalness: 0 }),
    new THREE.MeshStandardMaterial({ color: 0x8db7df, roughness: 0.65, metalness: 0 }),
  ],
  longLink: new THREE.MeshStandardMaterial({ color: 0x7d848e, roughness: 0.5 }),
  shortLink: new THREE.MeshStandardMaterial({ color: 0x2f52aa, roughness: 0.5 }),
  lid: new THREE.MeshStandardMaterial({ color: 0xe3ddd0, roughness: 0.6, side: THREE.DoubleSide }),
  edges: new THREE.LineBasicMaterial({ color: 0x1d3550, transparent: true, opacity: 0.55 }),
};

let root = new THREE.Group();
scene.add(root);

/** Mesh plus outline edges, as one group. */
function part(geo, material, edges) {
  const group = new THREE.Group();
  group.add(new THREE.Mesh(geo, material));
  group.add(new THREE.LineSegments(edges, materials.edges));
  return group;
}

/** Rebuilds the whole model for settings p. Returns the new view.current. */
export function rebuild(p) {
  if (view.current) view.current.dispose.forEach(x => x.dispose());
  scene.remove(root);
  root = new THREE.Group();
  scene.add(root);

  const g = derive(p);
  const layerGeos = tierGeos(p, g);
  const dispose = [...layerGeos];
  const edgesOf = geo => {
    const e = new THREE.EdgesGeometry(geo, 20);
    dispose.push(e);
    return e;
  };

  // layers: the same geometries for every layer, alternating colours
  const layerEdges = layerGeos.map(edgesOf);
  const layers = [];
  for (let k = 0; k < g.N; k++) {
    const group = new THREE.Group();
    layerGeos.forEach((geo, i) => group.add(part(geo, materials.layers[k % 2], layerEdges[i])));
    root.add(group);
    layers.push(group);
  }

  // links: one geometry per length, placed on one or both sides
  const linkGeos = { short: barGeo(p, g, 1), long: barGeo(p, g, 2) };
  dispose.push(linkGeos.short, linkGeos.long);
  const linkEdges = { short: edgesOf(linkGeos.short), long: edgesOf(linkGeos.long) };
  const left = -g.linkOut;
  const right = g.W + g.linkOut - p.barT;
  const links = [];
  for (const x0 of p.both ? [left, right] : [left]) {
    for (const link of barList(g.N)) {
      const kind = link[2] === 2 ? 'long' : 'short';
      const object = part(linkGeos[kind], materials[kind + 'Link'], linkEdges[kind]);
      object.matrixAutoUpdate = false; // posed in place()
      root.add(object);
      links.push({ object, link, x0 });
    }
  }

  let lid = null;
  if (p.lid) {
    const data = p.lidStyle === 'sleeve' ? sleeveData(p, g) : lidData(p, g);
    const geos = lidGeos(p, g, data);
    const group = new THREE.Group();
    for (const geo of geos) {
      dispose.push(geo);
      group.add(part(geo, materials.lid, edgesOf(geo)));
    }
    group.matrixAutoUpdate = false;
    root.add(group);
    lid = { group, data, geos };
  }

  view.current = { g, layerGeos, linkGeos, layers, links, lid, dispose };
  // centre the open tray on the table (grid origin)
  root.position.set(-g.W / 2, -(g.D - (g.N - 1) * 2 * g.s) / 2, 0);
  place();
  if (view.needsFit) {
    fit();
    view.needsFit = false;
  }
  return view.current;
}

/** Poses layers, links and lid for view.fold and view.lidT. */
export function place() {
  const cur = view.current;
  if (!cur) return;
  const { g, layers, links } = cur;
  const N = g.N;
  const { fold, lidT } = view;

  // link angle psi goes from psi0 (open) to π − psi0 (folded); each layer moves by (dy, dz)
  const psi = g.psi0 + fold * (Math.PI - 2 * g.psi0);
  const dy = g.s + g.L * Math.cos(psi);
  const dz = -g.L * Math.sin(psi);
  const layerOrigin = k => [-(N - 1 - k) * dy, -(N - 1 - k) * dz]; // the bottom layer stays put
  layers.forEach((layer, k) => {
    const [y, z] = layerOrigin(k);
    layer.position.set(0, y, z);
  });
  const c = Math.cos(-psi);
  const s = Math.sin(-psi);
  for (const { object, link, x0 } of links) {
    const [startLayer, startHole] = link;
    const [y, z] = layerOrigin(startLayer);
    object.matrix.set(0, 0, 1, x0, c, -s, 0, y + g.hy[startHole], s, c, 0, z + g.hz, 0, 0, 0, 1);
    object.matrixWorldNeedsUpdate = true;
  }

  // stand on edges: tilt back until the layers' back-bottom edges rest on the table (eases to
  // flat while folding)
  const tilt = view.standOnEdges && N > 1 ? (1 - fold) * Math.atan2(g.T, 2 * g.s) : 0;
  root.rotation.x = tilt;
  root.position.z = 0;
  root.updateMatrixWorld(true);
  let minZ = 0;
  if (tilt) {
    const box = new THREE.Box3();
    for (const layer of layers) box.expandByObject(layer, true);
    for (const { object } of links) box.expandByObject(object, true);
    minZ = box.min.z;
  }
  // the sleeve lid's bottom strip lifts the tray while the lid goes on
  const lift = cur.lid?.data.lift && fold > 0.999 && lidT > 0 ? cur.lid.data.lift : 0;
  root.position.z = -minZ + lift;
  root.updateMatrixWorld(true);

  if (cur.lid) {
    const { group, data } = cur.lid;
    const away = (1 - lidT) * data.dist;
    group.visible = fold > 0.999 && view.showLid;
    group.matrix.makeTranslation(0, away * data.dir[0], away * data.dir[1]);
    group.matrixWorldNeedsUpdate = true;
  }
}

/** Points the camera at the whole open tray. */
export function fit() {
  const { fold, lidT } = view;
  view.fold = 0;
  view.lidT = 0;
  place();
  const sphere = new THREE.Box3().setFromObject(root).getBoundingSphere(new THREE.Sphere());
  view.fold = fold;
  view.lidT = lidT;
  place();
  const dist = (sphere.radius / Math.sin(THREE.MathUtils.degToRad(cam.fov / 2))) * 1.02;
  controls.target.copy(sphere.center);
  cam.position.copy(sphere.center).add(new THREE.Vector3(-0.62, 0.62, 0.48).normalize().multiplyScalar(dist));
  cam.near = dist / 100;
  cam.far = dist * 20;
  cam.updateProjectionMatrix();
  controls.update();
}

/** Starts the render loop; onFrame(dt) runs before each frame (dt in seconds, at most 0.05). */
export function startRendering(onFrame) {
  let last = 0;
  const frame = t => {
    const dt = Math.min(0.05, (t - last) / 1000 || 0);
    last = t;
    onFrame(dt);
    controls.update();
    renderer.render(scene, cam);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

new ResizeObserver(() => {
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  renderer.setSize(w, h, false);
  cam.aspect = w / Math.max(1, h);
  cam.updateProjectionMatrix();
}).observe(stage);
