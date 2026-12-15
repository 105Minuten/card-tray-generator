// The settings panel: builds the sliders and checkboxes from settings.js and keeps them in line
// with the settings object p. Each slider has a number box (id n_<id>) and a range (id r_<id>).
import { GROUPS, PRESETS, SLIDERS } from '../settings.js';
import { $ } from './dom.js';
import { p, save } from './store.js';

// checkboxes and selects bound one-to-one to a setting: [element id, setting]
const BOUND = [
  ['land', 'land'],
  ['both', 'both'],
  ['edge', 'edge'],
  ['lidOn', 'lid'],
  ['lidStyle', 'lidStyle'],
  ['lidFlex', 'lidFlex'],
];

// extra controls named in GROUPS (extrasBefore / extrasAfter)
const EXTRAS = {
  preset: () =>
    '<label for="preset" class="note" style="display:block;margin:0">Card size preset</label>' +
    `<select id="preset">${PRESETS.map(
      (x, i) => `<option value="${i}">${x.name} (${x.width}×${x.length})</option>`,
    ).join('')}<option value="c">Custom</option></select>`,
  land: () => checkbox('land', 'Cards lie sideways (long edge across)'),
  edge: () => checkbox('edge', 'Add an edge plate at the back of each layer'),
  both: () => checkbox('both', 'Links on both sides'),
  lid: () =>
    checkbox('lidOn', 'Add a lid for the folded tray') +
    '<label for="lidStyle" class="note" style="display:block;margin:4px 0 0">Lid style</label>' +
    '<select id="lidStyle">' +
    '<option value="sleeve">Sleeve: front, top with finger notch, bottom over the scoops; slides on from the front</option>' +
    '<option value="clip">Clip-on: front and top, slides on along the links</option>' +
    '</select>' +
    checkbox('lidFlex', 'Click nubs (experimental, still stiff): the lid snaps into the free pin holes; off = friction fit'),
};

const NOTE =
  'Sizes are in millimetres. A red stretch on a slider means the folding mechanism stops working there. ' +
  'The link length and hole spacing are worked out from the layer height and step, so the tray always folds ' +
  'flat to the same height. Edge rounding applies to the end plates, dividers, links and the front edges of ' +
  'floor and edge plate; pin holes stay straight. Each STL holds overlapping solids, which Bambu Studio, Orca, ' +
  'PrusaSlicer and Cura merge when slicing.';

function checkbox(id, text) {
  return `<label class="chk"><input type="checkbox" id="${id}"> ${text}</label>`;
}

function sliderRow(d) {
  const range = `min="${d.min}" max="${d.max}" step="${d.step}" value="${p[d.id]}"`;
  const match = d.match
    ? `<label class="chk sm"><input type="checkbox" id="m_${d.id}"> Match floor scoop ${d.matchLabel}</label>`
    : '';
  return (
    '<div class="row">' +
    `<label for="n_${d.id}">${d.label}</label>` +
    `<span class="num"><input type="number" id="n_${d.id}" ${range}><i>${d.unit ?? 'mm'}</i></span>` +
    `<input type="range" id="r_${d.id}" ${range} aria-label="${d.label}">` +
    match +
    '</div>'
  );
}

function groupHTML(group) {
  const extras = names => (names || []).map(name => EXTRAS[name]()).join('');
  const sub = group.sub ? `<small>${group.sub}</small>` : '';
  return (
    `<details ${group.open ? 'open' : ''}><summary>${group.title}${sub}</summary>` +
    extras(group.extrasBefore) +
    group.items.map(sliderRow).join('') +
    extras(group.extrasAfter) +
    '</details>'
  );
}

/**
 * Builds the panel into #ctl and wires it up. onChange() is called after every change (the
 * settings are saved first). Returns syncAll(), which puts every control in line with p.
 */
export function initControls(onChange) {
  $('ctl').innerHTML = GROUPS.map(groupHTML).join('') + `<p class="note">${NOTE}</p>`;

  const matched = SLIDERS.filter(d => d.match);
  // "Match floor scoop": the slider is disabled and shows the floor scoop value
  function syncMatch() {
    for (const d of matched) {
      const on = !!p[d.id + 'm'];
      const range = $('r_' + d.id);
      const num = $('n_' + d.id);
      $('m_' + d.id).checked = on;
      range.disabled = num.disabled = on;
      range.closest('.row').classList.toggle('off', on);
      range.value = num.value = on ? Math.min(d.max, Math.max(d.min, p[d.match])) : p[d.id];
    }
  }
  const syncPreset = () => {
    const i = PRESETS.findIndex(x => x.width == p.cardW && x.length == p.cardL);
    $('preset').value = i < 0 ? 'c' : String(i);
  };
  const setValue = (id, v) => {
    p[id] = v;
    $('n_' + id).value = v;
    $('r_' + id).value = v;
  };
  function syncAll() {
    for (const d of SLIDERS) setValue(d.id, p[d.id]);
    for (const [id, key] of BOUND) {
      const el = $(id);
      if (el.type === 'checkbox') el.checked = p[key];
      else el.value = p[key];
    }
    syncMatch();
    syncPreset();
  }
  function changed(id) {
    if (id === 'cardW' || id === 'cardL') syncPreset();
    if (id === 'scoop' || id === 'scoopW') syncMatch();
    save();
    onChange();
  }

  syncAll();
  for (const d of SLIDERS) {
    const range = $('r_' + d.id);
    const num = $('n_' + d.id);
    range.addEventListener('input', () => {
      p[d.id] = +range.value;
      num.value = range.value;
      changed(d.id);
    });
    // an empty or invalid entry falls back to the minimum; a typed 0 stays 0 (e.g. for the pivot)
    num.addEventListener('change', () => {
      const typed = num.value.trim() === '' ? NaN : +num.value;
      setValue(d.id, Math.min(d.max, Math.max(d.min, Number.isFinite(typed) ? typed : d.min)));
      changed(d.id);
    });
  }
  for (const d of matched) {
    $('m_' + d.id).addEventListener('change', e => {
      p[d.id + 'm'] = e.target.checked;
      syncMatch();
      changed();
    });
  }
  for (const [id, key] of BOUND) {
    $(id).addEventListener('change', e => {
      p[key] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
      changed();
    });
  }
  $('preset').addEventListener('change', e => {
    const preset = PRESETS[+e.target.value];
    if (!preset) return;
    setValue('cardW', preset.width);
    setValue('cardL', preset.length);
    setValue('cardT', preset.thickness);
    changed();
  });

  return { syncAll };
}
