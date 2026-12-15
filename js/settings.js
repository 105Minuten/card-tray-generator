// The settings: parameter table for the sliders, presets and defaults.
// The ids are the keys of the settings object `p` and of the saved settings, so don't rename them.

/** Card size presets; the thickness varies by sleeve brand, so it stays editable. */
export const PRESETS = [
  { name: 'Standard unsleeved', width: 63, length: 88, thickness: 0.31 },
  { name: 'Standard single-sleeved', width: 66, length: 91, thickness: 0.55 },
  { name: 'Standard double-sleeved', width: 67, length: 92, thickness: 0.7 },
  { name: 'Japanese size', width: 59, length: 86, thickness: 0.31 },
];

/**
 * Slider groups. Per slider: id, label, min, max, step, default value, unit (default 'mm').
 * match/matchLabel: a "Match floor scoop" checkbox that copies the value of another slider
 * (stored as p[id + 'm']). noShade: don't paint red ranges on this slider.
 * extras: names of the extra controls shown in the group (see controls.js).
 */
export const GROUPS = [
  {
    title: 'Cards & pockets',
    open: true,
    extrasBefore: ['preset'],
    extrasAfter: ['land'],
    items: [
      { id: 'cardW', label: 'Card width', min: 40, max: 100, step: 0.5, value: 67 },
      { id: 'cardL', label: 'Card length', min: 60, max: 130, step: 0.5, value: 92 },
      { id: 'clr', label: 'Clearance per side', min: 0, max: 5, step: 0.1, value: 1 },
      { id: 'cardT', label: 'Card thickness (with sleeves)', min: 0.2, max: 1.2, step: 0.01, value: 0.7 },
      { id: 'stack', label: 'Pocket height', min: 8, max: 80, step: 1, value: 20 },
      { id: 'n', label: 'Pockets per layer', min: 1, max: 8, step: 1, value: 3, unit: '' },
    ],
  },
  {
    title: 'Layers & alignment',
    open: true,
    items: [
      { id: 'layers', label: 'Layers', min: 1, max: 8, step: 1, value: 3, unit: '', noShade: true },
      { id: 'setback', label: 'Step forward per layer', min: 10, max: 140, step: 1, value: 57 },
      { id: 'pivot', label: 'Pivot offset from centre (±)', min: -70, max: 70, step: 0.5, value: 0 },
      { id: 'gap', label: 'Gap between layers', min: 0, max: 3, step: 0.1, value: 0.1 },
    ],
  },
  {
    title: 'Curves',
    sub: 'advanced',
    items: [
      { id: 'scoop', label: 'Finger scoop depth', min: 0, max: 45, step: 0.5, value: 45 },
      { id: 'scoopW', label: 'Finger scoop width', min: 20, max: 200, step: 1, value: 99, unit: '%' },
      { id: 'divR', label: 'Divider front radius', min: 0, max: 45, step: 0.5, value: 30 },
      { id: 'endRb', label: 'Back corner radius (outside)', min: 0, max: 40, step: 0.5, value: 5 },
      { id: 'backRi', label: 'Back corner radius (inside)', min: 0, max: 40, step: 0.5, value: 1 },
      { id: 'endRf', label: 'Front corner radius', min: 0, max: 40, step: 0.5, value: 10 },
    ],
  },
  {
    title: 'Top edge',
    sub: 'advanced',
    extrasBefore: ['edge'],
    items: [
      { id: 'edgeD', label: 'Edge depth from back', min: 3, max: 140, step: 0.5, value: 30 },
      { id: 'edgeT', label: 'Edge thickness', min: 0.4, max: 6, step: 0.1, value: 2 },
      { id: 'edgeS', label: 'Edge scoop depth', min: 0, max: 45, step: 0.5, value: 0, match: 'scoop', matchLabel: 'depth' },
      { id: 'edgeW', label: 'Edge scoop width', min: 20, max: 200, step: 1, value: 80, unit: '%', match: 'scoopW', matchLabel: 'width' },
    ],
  },
  {
    title: 'Lid',
    sub: 'advanced',
    extrasBefore: ['lid'],
    items: [
      { id: 'lidT', label: 'Lid plate thickness', min: 0.4, max: 6, step: 0.1, value: 2 },
      { id: 'lidGap', label: 'Lid clearance', min: 0, max: 3, step: 0.05, value: 0.1 },
      { id: 'lidLink', label: 'Lid gap around links', min: 0.3, max: 6, step: 0.1, value: 2 },
      { id: 'nubH', label: 'Click nub height (into the hole)', min: 0.2, max: 1.5, step: 0.05, value: 0.5, noShade: true },
    ],
  },
  {
    title: 'Walls & hardware',
    sub: 'advanced',
    extrasAfter: ['both'],
    items: [
      { id: 'minW', label: 'Minimum wall thickness', min: 0.4, max: 3, step: 0.1, value: 0.8 },
      { id: 'wall', label: 'Divider thickness', min: 0.4, max: 4, step: 0.1, value: 2 },
      { id: 'floor', label: 'Floor thickness', min: 0.4, max: 5, step: 0.1, value: 2 },
      { id: 'back', label: 'Back wall thickness', min: 0.4, max: 5, step: 0.1, value: 2 },
      { id: 'endT', label: 'End plate thickness', min: 3, max: 15, step: 0.5, value: 6 },
      { id: 'pin', label: 'Pin hole diameter', min: 1.5, max: 8, step: 0.1, value: 3 },
      { id: 'barW', label: 'Link width', min: 5, max: 16, step: 0.5, value: 10 },
      { id: 'barT', label: 'Link thickness', min: 2, max: 6, step: 0.5, value: 3 },
      { id: 'round', label: 'Edge rounding', min: 0, max: 3, step: 0.1, value: 1 },
    ],
  },
];

/** Every slider, flat. */
export const SLIDERS = GROUPS.flatMap(group => group.items);

/** The value to use for slider `id`: the matched slider's value while its "Match floor scoop" box is on. */
export function sliderValue(p, id) {
  const d = SLIDERS.find(x => x.id === id);
  return d?.match && p[id + 'm'] ? p[d.match] : p[id];
}

/** The lid styles (values of the lidStyle select). */
export const LID_STYLES = ['sleeve', 'clip'];

/**
 * Settings that are not sliders, with their defaults.
 * land: cards lie sideways; both: links on both sides; edge: edge plate at the back of each layer;
 * edgeSm/edgeWm: edge scoop depth/width match the floor scoop; lid, lidStyle (one of LID_STYLES),
 * lidFlex: click nubs on the lid (sleeve: on a spring tongue; clip-on: in the free holes), off = friction fit.
 */
export const FLAGS = {
  land: false,
  both: true,
  edge: true,
  edgeSm: true,
  edgeWm: true,
  lid: true,
  lidStyle: 'sleeve',
  lidFlex: false, // click nubs on the lid (both styles): off by default until tested in print
};

/** A fresh settings object with every default. */
export const defaults = () => ({ ...Object.fromEntries(SLIDERS.map(d => [d.id, d.value])), ...FLAGS });

/**
 * Settings loaded from storage, made safe: numbers are clamped to their slider range, flags must
 * have the right type, and unknown keys (left over from older versions) are dropped. Anything
 * missing or invalid gets its default.
 */
export function fromSaved(saved) {
  const p = defaults();
  if (!saved || typeof saved !== 'object') return p;
  for (const d of SLIDERS) {
    const v = saved[d.id];
    if (typeof v === 'number' && Number.isFinite(v)) p[d.id] = Math.min(d.max, Math.max(d.min, v));
  }
  for (const key of Object.keys(FLAGS)) {
    if (typeof saved[key] === typeof FLAGS[key]) p[key] = saved[key];
  }
  if (!LID_STYLES.includes(p.lidStyle)) p.lidStyle = FLAGS.lidStyle;
  return p;
}

/**
 * Problems in the settings of a preset file (presets/*.json): unknown keys, wrong types, numbers
 * outside their slider range, an unknown lid style. Empty when everything is fine. Presets are
 * loaded with fromSaved, which would fix these silently; this list is for the tests and the console.
 */
export function presetProblems(settings) {
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) return ['"settings" must be an object'];
  const problems = [];
  for (const [key, v] of Object.entries(settings)) {
    const d = SLIDERS.find(x => x.id === key);
    if (d) {
      if (typeof v !== 'number' || !Number.isFinite(v)) problems.push(`${key}: must be a number`);
      else if (v < d.min || v > d.max) problems.push(`${key}: ${v} is outside ${d.min}…${d.max}`);
    } else if (key in FLAGS) {
      if (typeof v !== typeof FLAGS[key]) problems.push(`${key}: must be ${typeof FLAGS[key]}`);
      else if (key === 'lidStyle' && !LID_STYLES.includes(v)) problems.push(`lidStyle: one of ${LID_STYLES.join(', ')}`);
    } else {
      problems.push(`${key}: unknown setting`);
    }
  }
  return problems;
}

/** The settings of p that differ from the defaults: the "settings" of a preset file. */
export function presetSettings(p) {
  const d = defaults();
  return Object.fromEntries(Object.keys(d).filter(k => p[k] !== d[k]).map(k => [k, p[k]]));
}

/**
 * A preset from text a user loads: a preset file ({ name, description, settings }), a plain
 * settings object, or the README.txt of an exported zip (its "Parameters:" block). Returns
 * { name, description, settings }; throws an Error with a short reason if nothing fits.
 */
export function presetFromText(text) {
  const asSettings = obj => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
    if (obj.settings && typeof obj.settings === 'object') {
      return { name: String(obj.name || ''), description: String(obj.description || ''), settings: obj.settings };
    }
    const known = Object.keys(obj).filter(k => k in defaults());
    return known.length ? { name: '', description: '', settings: obj } : null;
  };
  let preset = null;
  try {
    preset = asSettings(JSON.parse(text));
  } catch (e) {
    // not plain JSON: look for the parameter block of an exported README.txt
    const at = text.indexOf('Parameters:');
    const start = text.indexOf('{', at);
    const end = text.lastIndexOf('}');
    if (at >= 0 && start > at && end > start) {
      try {
        preset = asSettings(JSON.parse(text.slice(start, end + 1)));
        if (preset && !preset.name) preset.name = text.slice(0, text.indexOf('\n')).trim().slice(0, 80); // "Card sort tray: 3 layers x 3 pockets"
      } catch (e2) {
        throw new Error('the parameter block in this README is damaged');
      }
    }
  }
  if (!preset) throw new Error('no tray settings found (expected a preset .json or the README.txt of an export)');
  return preset;
}
