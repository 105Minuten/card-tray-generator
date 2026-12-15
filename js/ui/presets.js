// Setup presets: "Default" (built in) plus the files listed in presets/index.json. Each preset
// file holds { name, description, settings }, where settings only lists what differs from the
// defaults (see presets/README.md). Loaded with fromSaved, so a broken file cannot break the page.
import { presetProblems } from '../settings.js';

export const DEFAULT_PRESET = {
  id: 'default',
  name: 'Default',
  description: 'The standard setup: 3 layers of 3 pockets for double-sleeved standard-size cards.',
  settings: {},
};

/** All presets, Default first. Files that cannot be loaded are left out (with a console warning). */
export async function loadPresets() {
  const list = [DEFAULT_PRESET];
  let files = [];
  try {
    const res = await fetch('presets/index.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    files = await res.json();
    if (!Array.isArray(files)) throw new Error('index.json must be a list of file names');
  } catch (e) {
    console.warn('presets/index.json could not be loaded:', e.message);
    return list;
  }
  const loaded = await Promise.all(
    files.map(async file => {
      try {
        const res = await fetch('presets/' + file, { cache: 'no-cache' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const preset = await res.json();
        if (typeof preset.name !== 'string' || !preset.name) throw new Error('"name" is missing');
        const problems = presetProblems(preset.settings);
        if (problems.length) console.warn(`presets/${file}:`, problems.join('; '));
        return { id: file, name: preset.name, description: String(preset.description || ''), settings: preset.settings || {} };
      } catch (e) {
        console.warn(`presets/${file} could not be loaded:`, e.message);
        return null;
      }
    }),
  );
  return list.concat(loaded.filter(Boolean));
}
