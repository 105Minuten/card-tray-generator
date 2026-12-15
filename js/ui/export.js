// Export: binary STL files plus a README, packed into a store-only (uncompressed) zip that is
// built in the page and downloaded with a plain <a download> (works in sandboxed iframes too).
import * as THREE from 'three';
import { fmt1, partCounts } from '../core/mechanism.js';
import { presetSettings } from '../settings.js';

/** Binary STL of a list of { geo, m } (m: optional Matrix4 applied first). */
export function stl(list) {
  let triangles = 0;
  for (const { geo } of list) triangles += (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
  const buf = new ArrayBuffer(84 + triangles * 50); // 80-byte header, count, 50 bytes per triangle
  const dv = new DataView(buf);
  dv.setUint32(80, triangles, true);
  let off = 84;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  for (const { geo, m } of list) {
    const pos = geo.attributes.position;
    const idx = geo.index;
    const count = idx ? idx.count : pos.count;
    for (let i = 0; i < count; i += 3) {
      a.fromBufferAttribute(pos, idx ? idx.getX(i) : i);
      b.fromBufferAttribute(pos, idx ? idx.getX(i + 1) : i + 1);
      c.fromBufferAttribute(pos, idx ? idx.getX(i + 2) : i + 2);
      if (m) {
        a.applyMatrix4(m);
        b.applyMatrix4(m);
        c.applyMatrix4(m);
      }
      normal.subVectors(c, b).cross(tmp.subVectors(a, b)).normalize();
      for (const v of [normal, a, b, c]) {
        dv.setFloat32(off, v.x, true);
        dv.setFloat32(off + 4, v.y, true);
        dv.setFloat32(off + 8, v.z, true);
        off += 12;
      }
      off += 2; // attribute byte count
    }
  }
  return new Uint8Array(buf);
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let c = ~0;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return ~c >>> 0;
}

/** Store-only zip of [{ name, data: Uint8Array }] as a Blob. */
export function zip(files) {
  const enc = new TextEncoder();
  const parts = [];
  const central = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name);
    const data = f.data;
    const crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true); // local file header
    local.setUint16(4, 20, true); // version needed
    local.setUint16(12, 0x21, true); // DOS date (1980-01-01)
    local.setUint32(14, crc, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, name.length, true);
    parts.push(new Uint8Array(local.buffer), name, data);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true); // central directory entry
    entry.setUint16(4, 20, true);
    entry.setUint16(6, 20, true);
    entry.setUint16(14, 0x21, true);
    entry.setUint32(16, crc, true);
    entry.setUint32(20, data.length, true);
    entry.setUint32(24, data.length, true);
    entry.setUint16(28, name.length, true);
    entry.setUint32(42, offset, true);
    central.push(new Uint8Array(entry.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const centralSize = central.reduce((sum, x) => sum + x.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); // end of central directory
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, new Uint8Array(end.buffer)]);
}

/** Assembly and print notes for the README in the zip. */
function readme(p, cur) {
  const { g, lid } = cur;
  const { longN, shortN, pins } = partCounts(p, g);
  let lidNote = '';
  if (lid && lid.data.style === 'sleeve') {
    lidNote =
      'Print 1 x lid.stl (front plate down, no supports). Fold the tray, lift it slightly and slide the lid on ' +
      (lid.data.flex
        ? "from the front until the nub clicks into the bottom layer's free front hole. Pinch it at the finger notch to take it off."
        : 'from the front; it holds by friction.');
  } else if (lid) {
    lidNote =
      'Print 1 x lid.stl (top plate down). Fold the tray and slide the lid on from the top front, parallel to the ' +
      (lid.data.nubs.length
        ? 'links, until the nubs click into the free holes (bottom front and top back).'
        : 'links; it holds by friction.');
  }
  const lines = [
    `Card sort tray: ${g.N} layers x ${p.n} pockets`,
    '',
    `Print ${g.N} x layer.stl (all layers are identical)`,
    longN ? `Print ${longN} x link_long.stl (3 holes)` : '',
    shortN ? `Print ${shortN} x link_short.stl (2 holes)` : '',
    pins
      ? `Pins: ${pins} for the ${p.pin} mm holes, length about ${fmt1(p.endT + p.barT + 1.5)} mm (M3 screws cut their own thread in 3 mm holes; smooth pins need holes a little larger than the pin)`
      : '',
    lidNote,
    '',
    'Assembly: on every layer the holes are A (back), B (middle), C (front).',
    'Short link: top layer B to next layer A. Long links: layer k C to layer k+1 B to layer k+2 A.',
    'The last short link: second-to-last layer C to bottom layer B.',
    '',
    `Pocket ${fmt1(g.pw)} x ${fmt1(g.pd)} x ${p.stack} mm, link ${fmt1(g.L)} mm centre to centre, hole spacing ${fmt1(g.s)} mm.`,
    'Each STL holds overlapping solids; slicers merge them automatically.',
    'To change this tray later: in the generator, Load preset... > From file..., then pick preset.json or this README.txt.',
    '',
    'Parameters:',
    JSON.stringify(p, null, 1),
  ];
  // drop empty lines that follow another empty line
  return lines.filter((x, i, all) => x !== '' || all[i - 1] !== '').join('\n');
}

/**
 * These settings as a preset file: load it again with "Load preset… → From file…", or add it to
 * the presets/ folder. Only the settings that differ from the defaults, like the files there.
 */
function presetJSON(p, cur) {
  const { g } = cur;
  const preset = {
    name: `Card tray ${g.N} x ${p.n}`,
    description: `${g.N} layers of ${p.n} pockets, ${fmt1(g.pw)} x ${fmt1(g.pd)} x ${p.stack} mm each.`,
    settings: presetSettings(p),
  };
  return JSON.stringify(preset, null, 2) + '\n';
}

/** The zip with every part to print, for settings p and the model just built (cur = view.current). */
export function bundle(p, cur) {
  const { g, layerGeos, linkGeos, lid } = cur;
  const { longN, shortN } = partCounts(p, g);
  const files = [{ name: 'layer.stl', data: stl(layerGeos.map(geo => ({ geo }))) }];
  if (longN) files.push({ name: 'link_long.stl', data: stl([{ geo: linkGeos.long }]) });
  if (shortN) files.push({ name: 'link_short.stl', data: stl([{ geo: linkGeos.short }]) });
  if (lid) {
    // turn the lid over into its print orientation
    const M = lid.data.printM
      ? new THREE.Matrix4().set(...lid.data.printM)
      : new THREE.Matrix4().set(0, 1, 0, 0, 1, 0, 0, 0, 0, 0, -1, lid.data.zTop, 0, 0, 0, 1);
    files.push({ name: 'lid.stl', data: stl(lid.geos.map(geo => ({ geo, m: M }))) });
  }
  files.push({ name: 'README.txt', data: new TextEncoder().encode(readme(p, cur)) });
  files.push({ name: 'preset.json', data: new TextEncoder().encode(presetJSON(p, cur)) });
  return zip(files);
}

/** Starts a download of blob as `name`. Returns false where downloads are not possible. */
export function download(blob, name) {
  try {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    return true;
  } catch (e) {
    return false;
  }
}
