// Edges you can drag to make a panel larger or smaller. Sizes are kept between sessions; double-click puts one back.
const load = () => { try { const o = JSON.parse(localStorage.sizes || '{}'); return o && typeof o === 'object' ? o : {} } catch { return {} } }
const save = (k, v) => { try { const o = load(); if (v === null) delete o[k]; else o[k] = v; localStorage.sizes = JSON.stringify(o) } catch { /* private */ } }
export const sizeOf = k => { const v = load()[k]; return Number.isFinite(v) ? v : null }
/**
 * key: where the size is kept. dir: 'x' or 'y'. get(): size now in px. set(px | null): apply it, null = automatic. sign: -1 when dragging left/up makes the panel larger.
 * min, max: numbers or functions. Returns the handle; put it where the edge is.
 */
export function splitter({key, dir, label, get, set, sign = 1, min = 60, max = 2000}) {
  const h = document.createElement('div'), num = v => typeof v === 'function' ? v() : v, fit = v => Math.round(Math.max(num(min), Math.min(Math.max(num(min), num(max)), v)))
  h.className = 'split ' + dir; h.tabIndex = 0; h.setAttribute('role', 'separator'); h.setAttribute('aria-orientation', dir === 'x' ? 'vertical' : 'horizontal'); h.setAttribute('aria-label', label); h.title = `Drag to resize. Double-click resets`
  const at = e => dir === 'x' ? e.clientX : e.clientY, put = v => { set(v); h.setAttribute('aria-valuenow', Math.round(get())) }
  let g = null
  h.onpointerdown = e => { if (e.button) return; e.preventDefault(); e.stopPropagation(); h.setPointerCapture(e.pointerId); g = {p: at(e), v: get(), now: null}; h.classList.add('on'); document.body.classList.add('rs' + dir) }
  h.onpointermove = e => { if (g) put(g.now = fit(g.v + (at(e) - g.p) * sign)) }
  h.onpointerup = h.onpointercancel = () => { if (!g) return; if (g.now !== null) save(key, g.now); g = null; h.classList.remove('on'); document.body.classList.remove('rsx', 'rsy') }
  h.ondblclick = e => { e.stopPropagation(); save(key, null); put(null) }
  h.onkeydown = e => { const d = {x: {ArrowLeft: -1, ArrowRight: 1}, y: {ArrowUp: -1, ArrowDown: 1}}[dir][e.key]; if (d) { const v = fit(get() + d * sign * (e.shiftKey ? 50 : 10)); put(v); save(key, v) } else if (e.key === 'Enter' || e.key === 'Escape') { save(key, null); put(null) } else return; e.preventDefault(); e.stopPropagation() }
  const v = sizeOf(key); if (v !== null) set(Math.max(num(min), v))
  return h
}
