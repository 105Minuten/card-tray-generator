// The live settings object `p`, saved in localStorage. Every module shares this one object and
// changes it in place. Saved values are checked on loading (see fromSaved in settings.js).
import { defaults, fromSaved } from '../settings.js';

const KEY = 'cardtray.v2';

export const p = defaults();
try {
  Object.assign(p, fromSaved(JSON.parse(localStorage.getItem(KEY) || '{}')));
} catch (e) {
  // no storage (private mode, sandboxed iframe) or broken JSON: keep the defaults
}

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch (e) {
    // storage not available: settings just aren't remembered
  }
}

/** Puts every setting back to its default and forgets the saved ones. */
export function resetToDefaults() {
  Object.assign(p, defaults());
  try {
    localStorage.removeItem(KEY);
  } catch (e) {
    // storage not available
  }
}
