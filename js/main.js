// Entry point: wires the settings panel, the 3D view, export and the preset menu together.
//
// js/settings.js     parameter table and defaults
// js/core/*          geometry and checks, pure functions (no DOM, no three.js; tested headless)
// js/meshes.js       three.js geometries for every printed part
// js/ui/*            page: settings panel, 3D view, fold/lid controls, info box, export, presets
// presets/*.json     setup presets for the header menu (listed in presets/index.json)
import { presetFromText } from './settings.js';
import { initControls } from './ui/controls.js';
import { $, toast } from './ui/dom.js';
import { bundle, download } from './ui/export.js';
import { animate, initFoldControls } from './ui/fold-controls.js';
import { DEFAULT_PRESET, loadPresets } from './ui/presets.js';
import { showStats } from './ui/status.js';
import { applyPreset, p } from './ui/store.js';
import { rebuild, startRendering, view } from './ui/viewer.js';

function update() {
  const cur = rebuild(p);
  $('lidbar').hidden = !cur.lid;
  showStats(p, cur);
}

// rebuild at most once per frame, however many inputs change
let pending = 0;
function scheduleUpdate() {
  if (!pending) {
    pending = requestAnimationFrame(() => {
      pending = 0;
      update();
    });
  }
}

const controls = initControls(scheduleUpdate);
initFoldControls();

$('exp').addEventListener('click', () => {
  const cur = view.current;
  if (!cur) return;
  const ok = download(bundle(p, cur), `card-tray-${cur.g.N}x${p.n}.zip`);
  toast(ok ? 'Download started' : 'Download not available here');
});

// presets: picking one in the header menu asks first, in an in-page dialog (no confirm(), so it
// works in sandboxed iframes); Default is built in, the others come from presets/*.json
const setup = $('setup');
const dialog = $('dlg');
let presets = [DEFAULT_PRESET];
const FROM_FILE = '#file'; // menu value of "From file…"
let chosen = null;
const closeDialog = () => {
  dialog.hidden = true;
  chosen = null;
  setup.value = ''; // back to "Load preset…", so the same preset can be picked again
  setup.focus();
};
const askToLoad = preset => {
  chosen = preset;
  $('dlgT').textContent = `Load preset "${preset.name}"?`;
  $('dlgD').textContent = preset.description;
  dialog.hidden = false;
  $('dlgNo').focus();
};
setup.addEventListener('change', () => {
  if (setup.value === FROM_FILE) {
    setup.value = '';
    $('presetFile').click();
    return;
  }
  const preset = presets.find(x => x.id === setup.value);
  if (preset) askToLoad(preset);
});
// a preset.json or the README.txt from an earlier export
$('presetFile').addEventListener('change', async e => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const preset = presetFromText(await file.text());
    askToLoad({ ...preset, name: preset.name || file.name });
  } catch (err) {
    toast(`Could not load ${file.name}: ${err.message}`);
  }
  e.target.value = ''; // after reading: so the same file can be picked again
});
loadPresets().then(list => {
  presets = list;
  setup.replaceChildren(
    new Option('Load preset…', ''),
    ...list.map(x => {
      const option = new Option(x.name, x.id);
      option.title = x.description;
      return option;
    }),
    Object.assign(new Option('From file…', FROM_FILE), { title: 'A preset.json or the README.txt from an earlier download' }),
  );
});
$('dlgNo').addEventListener('click', closeDialog);
dialog.addEventListener('click', e => {
  if (e.target === dialog) closeDialog();
});
dialog.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeDialog();
  // keep Tab inside the dialog: it only has the two buttons
  if (e.key === 'Tab') {
    e.preventDefault();
    (document.activeElement === $('dlgNo') ? $('dlgYes') : $('dlgNo')).focus();
  }
});
$('dlgYes').addEventListener('click', () => {
  if (!chosen) return closeDialog();
  const name = chosen.name;
  applyPreset(chosen.settings);
  controls.syncAll();
  view.needsFit = true;
  scheduleUpdate();
  closeDialog();
  toast(`Preset "${name}" loaded`);
});

update();
window.__trayOK = true; // tells the loading fallback in index.html that the viewer started
$('loading').remove();
startRendering(animate);
