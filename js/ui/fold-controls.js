// Fold and lid sliders, their play buttons, and the view options under the 3D view.
// The lid only goes on a fully folded tray: putting it on folds the tray first, and unfolding
// takes the lid off first.
import { $ } from './dom.js';
import { fit, place, view } from './viewer.js';

const FOLD_SPEED = 0.45; // per second
const LID_SPEED = 0.5;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches; // jump in about a second

const foldSlider = $('fold');
const lidSlider = $('lidr');
let folding = false; // fold animation running
let foldDir = 1;
let lidMoving = false; // lid animation running
let lidDir = 1;

function updateLabels() {
  $('play').textContent = folding ? 'Pause' : 'Play fold';
  $('playLid').textContent = lidMoving ? 'Pause' : view.lidT >= 1 ? 'Take off lid' : 'Clip on lid';
}
function setFold(v) {
  view.fold = v;
  foldSlider.value = v;
}
function setLid(v) {
  view.lidT = v;
  lidSlider.value = v;
}
function takeLidOff() {
  if (view.lidT > 0) {
    setLid(0);
    lidMoving = false;
  }
}
function foldShut() {
  if (view.fold < 1) {
    setFold(1);
    folding = false;
  }
}

export function initFoldControls() {
  foldSlider.addEventListener('input', () => {
    folding = false;
    view.fold = +foldSlider.value;
    if (view.fold < 1) takeLidOff();
    updateLabels();
    place();
  });
  lidSlider.addEventListener('input', () => {
    lidMoving = false;
    view.lidT = +lidSlider.value;
    if (view.lidT > 0) foldShut();
    updateLabels();
    place();
  });
  $('play').addEventListener('click', () => {
    folding = !folding;
    if (folding) {
      if (view.fold >= 1) foldDir = -1;
      else if (view.fold <= 0) foldDir = 1;
      takeLidOff();
    }
    updateLabels();
  });
  $('playLid').addEventListener('click', () => {
    lidMoving = !lidMoving;
    if (lidMoving) {
      lidDir = view.lidT >= 1 ? -1 : 1;
      foldShut();
    }
    updateLabels();
  });
  view.standOnEdges = $('stand').checked;
  view.showLid = $('lidVis').checked;
  $('stand').addEventListener('change', e => {
    view.standOnEdges = e.target.checked;
    place();
    fit();
  });
  $('lidVis').addEventListener('change', e => {
    view.showLid = e.target.checked;
    place();
  });
  $('fit').addEventListener('click', fit);
}

/** Advances the running animations by dt seconds (called every frame). */
export function animate(dt) {
  if (folding) {
    let f = view.fold + foldDir * dt * (reduceMotion ? 1 : FOLD_SPEED);
    if (f >= 1) {
      f = 1;
      foldDir = -1;
      folding = false;
    } else if (f <= 0) {
      f = 0;
      foldDir = 1;
      folding = false;
    }
    setFold(f);
    if (!folding) updateLabels();
    place();
  }
  if (lidMoving) {
    let v = view.lidT + lidDir * dt * (reduceMotion ? 1 : LID_SPEED);
    if (v >= 1 || v <= 0) {
      v = Math.min(1, Math.max(0, v));
      lidMoving = false;
    }
    setLid(v);
    if (!lidMoving) updateLabels();
    place();
  }
}
