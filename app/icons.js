// One icon family: 16 px grid, 1.5 px round strokes.
const P = {
  undo: 'M6 3 2.5 6.5 6 10M2.5 6.5H10a3.5 3.5 0 0 1 0 7H6.5', redo: 'M10 3l3.5 3.5L10 10M13.5 6.5H6a3.5 3.5 0 0 0 0 7h3.5',
  eye: 'M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8ZM8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z', eyeoff: 'M6.4 3.7A7 7 0 0 1 8 3.5C12 3.5 14.5 8 14.5 8a11 11 0 0 1-1.7 2.2M9.4 9.4A2 2 0 0 1 6.6 6.6M4.3 4.6A10.700 10.700 0 0 0 1.500 8S4 12.500 8 12.500c1.200 0 2.300-.400 3.200-.900M2 2l12 12',
  lock: 'M4 7.500h8v6H4zM5.500 7.500V5a2.500 2.500 0 0 1 5 0v2.500', unlock: 'M4 7.500h8v6H4zM5.500 7.500V5a2.500 2.500 0 0 1 4.800-1',
  up: 'M8 13V3M4 7l4-4 4 4', down: 'M8 3v10M4 9l4 4 4-4', mirror: 'M8 2v12M6 4.500 2 12h4zM10 4.500 14 12h-4z', copy: 'M6 6h7.500v7.500H6zM10 6V2.500H2.500V10H6', trash: 'M2.500 4.500h11M6 4.500V2.500h4v2M4 4.500l.600 9h6.800l.600-9M6.700 7v4M9.300 7v4',
  plus: 'M8 3v10M3 8h10', minus: 'M3 8h10', frame: 'M2.500 5.500v-3h3M10.500 2.500h3v3M13.500 10.500v3h-3M5.500 13.500h-3v-3M6 6h4v4H6z', text: 'M3 5V3h10v2M8 3v10M6 13h4', image: 'M2.500 3h11v10h-11zM2.500 11l3.200-3.200L8.500 10.500l2-2 3 3M10 6.300h.010', reset: 'M3 3v3.500h3.500M3.200 6.500A5 5 0 1 1 3 9', warn: 'M8 2 1.500 13.500h13zM8 6.500v3.200M8 11.700v.010', check: 'M3 8.500 6.500 12 13 4.500', help: 'M8 14.500a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13ZM6.200 6.200A1.900 1.900 0 1 1 8 8.700v.800M8 11.600v.010',
  right: 'M6 3.500 10.500 8 6 12.500', dropper: 'M9.500 4 12 6.500M10.500 5.300 5.500 10.300 3 13l2.700-.300 5.600-5.600M11 5l1.600-1.600a1.400 1.400 0 0 0-2-2L9 3M8 4l4 4', fill: 'M8 2s4.500 4.700 4.500 7.500a4.500 4.500 0 0 1-9 0C3.500 6.700 8 2 8 2Z', aL: 'M2.500 2v12M5 4h8v3H5zM5 9.500h5v3H5z', aR: 'M13.500 2v12M3 4h8v3H3zM6 9.500h5v3H6z', aT: 'M2 2.500h12M4 5h3v8H4zM9.500 5h3v5h-3z', aB: 'M2 13.500h12M4 3h3v8H4zM9.500 6h3v5h-3z', dh: 'M2 2v12M14 2v12M6 4.500h4v7H6z', dv: 'M2 2h12M2 14h12M4.500 6h7v4h-7z', sun: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM8 1.500v1.300M8 13.200v1.300M1.500 8h1.300M13.200 8h1.300M3.400 3.400l.900.900M11.700 11.700l.900.900M12.600 3.400l-.900.900M4.300 11.700l-.900.900', cx: 'M8 1.500v13M3.500 5.500h9v5h-9z', cy: 'M1.500 8h13M5.500 3.500h5v9h-5z',
  wand: 'M3 13 10 6M11.500 1.500v3M10 3h3M13.500 7.500v2M12.500 8.500h2M5.500 2.500v2M4.500 3.500h2', back: 'M6.500 3.500 2 8l4.500 4.500M2 8h12', edit: 'M2.500 13.500 3.300 10 11 2.300l2.700 2.700L6 12.700zM9.500 3.800l2.700 2.700', callout: 'M2 3h9v5.500H6.500L3.500 11V8.500H2zM11 10l3 3.500', x: 'M3.500 3.500l9 9M12.500 3.500l-9 9', export: 'M8 10V2M5 5l3-3 3 3M3 9.500v4h10v-4',
}
export const icon = n => `<svg class="i" viewBox="0 0 16 16" aria-hidden="true"><path d="${P[n]}"/></svg>`
/** icon-only button with a name and tooltip */
export const iconBtn = (n, label, cls = '') => `<button type="button" class="ib ${cls}" aria-label="${label}" title="${label}">${icon(n)}</button>`
export const fillIcons = root => { for (const e of root.querySelectorAll('[data-icon]')) e.insertAdjacentHTML('afterbegin', icon(e.dataset.icon)) }

const FOCUS = 'input,select,textarea,button,summary,li[tabindex]'
/** redraws a box and puts the keyboard focus back on the same control, or the nearest one that still works */
export function keepFocus(box, f) {
  const i = box.contains(document.activeElement) ? [...box.querySelectorAll(FOCUS)].indexOf(document.activeElement) : -1; f(); if (i < 0) return
  const a = [...box.querySelectorAll(FOCUS)], ok = e => e && !e.disabled; (ok(a[i]) ? a[i] : a.slice(i).find(ok) || a.findLast(ok))?.focus({preventScroll: true})
}
