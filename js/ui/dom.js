// Small DOM helpers shared by the UI modules.

export const $ = id => document.getElementById(id);

let toastTimer;
/** Shows a short message in the corner of the 3D view. */
export function toast(text) {
  const el = $('msg');
  el.textContent = text;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), 2600);
}
