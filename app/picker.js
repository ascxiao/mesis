// Garment picker: one tile per kind of garment. A kind with several variants opens to show them, one kind at a time.
import {esc} from './core.js'
import {icon} from './icons.js'

export const GROUPS = [['T-shirts', ['tee', 'tee_oversized', 'longsleeve', 'tank']], ['Polo', ['polo']], ['Sweats', ['crewneck', 'hoodie']], ['Jackets', ['windbreaker', 'bomber', 'varsity', 'coach', 'denim_jacket']], ['Cap', ['cap']], ['Socks', ['socks']], ['Lanyards', ['lanyard', 'lanyard_double', 'lanyard_detach']]]
export const ORDER = GROUPS.flatMap(g => g[1])

/** list: [[key, label]]; pick(key); cols = tiles per row, or null to follow the box width. Returns {show(current)} */
export function garmentPicker(box, list, pick, cols) {
  const label = new Map(list), known = new Set(ORDER), groups = [...GROUPS.map(([n, ks]) => [n, ks.filter(k => label.has(k))]).filter(g => g[1].length), ...list.filter(([k]) => !known.has(k)).map(([k, t]) => [t, [k]])]      // a model nobody grouped still gets a tile
  const pic = k => `<img alt="" src="thumbs/${esc(k)}.webp" width="56" height="49">`, tiles = []; let open = null, cur = null
  box.classList.add('picker')
  const one = (k, html) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.g = k; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false'); b.innerHTML = html; b.onclick = () => pick(k); const im = b.querySelector('img'); if (im) im.onerror = () => im.remove(); return b }
  groups.forEach(([name, ks], i) => {
    if (ks.length === 1) { const b = one(ks[0], pic(ks[0]) + esc(name)); b.style.order = i * 2; box.append(b); tiles.push({b, ks}); return }
    const b = document.createElement('button'), v = document.createElement('div'); b.type = 'button'; b.className = 'grp'; b.style.order = i * 2; b.setAttribute('aria-expanded', 'false'); b.innerHTML = pic(ks[0]) + `<span>${esc(name)}${icon('right')}</span>`
    v.className = 'vars'; v.hidden = true; v.setAttribute('role', 'radiogroup'); v.setAttribute('aria-label', name); v.append(...ks.map(k => one(k, pic(k) + esc(label.get(k)))))
    b.onclick = () => expand(open === i ? null : i); box.append(b, v); tiles.push({b, v, ks, i})
  })
  function expand(i) {
    open = i; const n = cols || Math.max(1, getComputedStyle(box).gridTemplateColumns.split(' ').length)
    for (const t of tiles) if (t.v) { t.v.hidden = t.i !== i; t.b.setAttribute('aria-expanded', t.i === i); t.v.style.order = (Math.floor(t.i / n) * n + n - 1) * 2 + 1 }      // right under the row it belongs to
  }
  new ResizeObserver(() => expand(open)).observe(box)      // wider panel, more tiles in a row
  box.addEventListener('keydown', e => { const d = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); const row = e.target.closest('.vars') || box, a = [...row.children].filter(b => b.tagName === 'BUTTON'); a[(a.indexOf(document.activeElement) + d + a.length) % a.length]?.focus() })
  return {show(k) {
    const changed = k !== cur; cur = k
    for (const t of tiles) { const on = t.ks.includes(k); t.b.classList.toggle('on', on); if (!t.v) t.b.setAttribute('aria-checked', on); else { for (const q of t.v.children) q.setAttribute('aria-checked', q.dataset.g === k); const im = t.b.querySelector('img'), want = `thumbs/${on ? k : t.ks[0]}.webp`; if (im && im.getAttribute('src') !== want) im.src = want; if (on && changed) expand(t.i) } if (on && !t.v && changed) expand(null) }
  }}
}
