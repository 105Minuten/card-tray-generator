// Entry point: wires the settings panel, the 3D view, export and the reset dialog together.
//
// js/settings.js     parameter table and defaults
// js/core/*          geometry and checks, pure functions (no DOM, no three.js; tested headless)
// js/meshes.js       three.js geometries for every printed part
// js/ui/*            page: settings panel, 3D view, fold/lid controls, info box, export
import { initControls } from './ui/controls.js';
import { $, toast } from './ui/dom.js';
import { bundle, download } from './ui/export.js';
import { animate, initFoldControls } from './ui/fold-controls.js';
import { showStats } from './ui/status.js';
import { p, resetToDefaults, save } from './ui/store.js';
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

// reset to defaults, after an in-page confirmation (no confirm(), so it works in sandboxed iframes)
const dialog = $('dlg');
const closeDialog = () => {
  dialog.hidden = true;
  $('reset').focus();
};
$('reset').addEventListener('click', () => {
  dialog.hidden = false;
  $('dlgNo').focus();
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
  resetToDefaults();
  save(); // as before: the defaults are stored again right away
  controls.syncAll();
  view.needsFit = true;
  scheduleUpdate();
  closeDialog();
  toast('Settings reset to defaults');
});

update();
window.__trayOK = true; // tells the loading fallback in index.html that the viewer started
$('loading').remove();
startRendering(animate);
