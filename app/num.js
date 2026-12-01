// Number fields (input.num): drag sideways to change, arrow keys to step. Shift = fine, Ctrl = coarse.
import {clamp} from './core.js'
const fire = (n, t) => n.dispatchEvent(new Event(t, {bubbles: true})), step = n => +n.dataset.step || 1
function put(n, v, e) { const k = step(n) * (e.shiftKey ? .1 : 1); v = clamp(Math.round(v / k) * k, n.dataset.min ? +n.dataset.min : -1e6, n.dataset.max ? +n.dataset.max : 1e6); n.value = String(+v.toFixed(3)) }
export function numberFields() {
  let g = null
  const at = e => { const n = !e.button && e.target.closest?.('input.num'); return n && !n.disabled && n !== document.activeElement ? n : null }
  addEventListener('mousedown', e => { if (at(e)) e.preventDefault() })      // focus waits until we know it is not a drag
  addEventListener('pointerdown', e => { const n = at(e); if (!n) return; document.activeElement?.blur?.(); g = {n, x: e.clientX, v: parseFloat(n.value) || 0, moved: false, id: e.pointerId} })
  addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id) return; const dx = e.clientX - g.x; if (!g.moved && Math.abs(dx) < 4) return
    if (!g.n.isConnected) { g = null; document.documentElement.classList.remove('scrub'); return }
    if (!g.moved) { g.moved = true; g.n.setPointerCapture(g.id); document.documentElement.classList.add('scrub') }
    put(g.n, g.v + Math.round(dx / 3) * step(g.n) * (e.shiftKey ? .1 : e.ctrlKey ? 10 : 1), e); fire(g.n, 'input')
  })
  const end = e => { if (!g || e.pointerId !== g.id) return; const q = g; g = null; document.documentElement.classList.remove('scrub'); if (q.moved) fire(q.n, 'change'); else if (e.type === 'pointerup' && q.n.isConnected) { q.n.focus(); q.n.select() } }
  addEventListener('pointerup', end); addEventListener('pointercancel', end)
  addEventListener('keydown', e => { const n = e.target.closest?.('input.num'), d = {ArrowUp: 1, ArrowDown: -1}[e.key]; if (!n || !d) return; e.preventDefault(); put(n, (parseFloat(n.value) || 0) + d * step(n) * (e.shiftKey ? .1 : e.ctrlKey ? 10 : 1), e); fire(n, 'input'); fire(n, 'change') })
}
