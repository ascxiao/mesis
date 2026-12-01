// Draws the sewing-pattern atlas (the garment's texture) and the flat panel editor.
import {edges, partColors, HEM_CM} from './specs.js'
import {drawWash} from './cloth.js'
import {heightOf, corners, rotHandle, rad, fromLocal, tiles, layersOn, panelColors} from './core.js'

export function drawLayer(x, l, img, h, k, box) {      // origin already at the panel's (0,0), y down, k px per cm; box = the panel, for repeats
  x.save(); x.translate(l.x * k, -l.y * k); x.rotate(rad(l.rot)); x.globalAlpha = l.opacity
  if (l.stitch || l.finish === 'puffink' || l.finish === 'hd') { const s = l.stitch === 'puff' || l.finish === 'puffink' ? 2 : 1; x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = .09 * k * s; x.shadowOffsetY = .035 * k * s }      // thread stands above the cloth
  for (const [a, b] of l.repeat && box ? tiles(l, h, box) : [[0, 0]]) { x.save(); x.translate(a * k, -b * k); if (l.flip) x.scale(-1, 1); x.drawImage(img, -l.w * k / 2, -h * k / 2, l.w * k, h * k); x.restore() }
  x.restore()
}
export function handles(x, l, h, k, tol, px = 1) {
  const pt = ([a, b]) => [a * k, -b * k], C = corners(l, h).map(pt), top = pt(fromLocal(l, [0, h / 2])), R = pt(rotHandle(l, h, tol)), rr = tol * k * .62
  const path = () => { x.beginPath(); C.forEach((c, i) => x[i ? 'lineTo' : 'moveTo'](...c)); x.closePath(); x.moveTo(...top); x.lineTo(...R) }
  path(); x.strokeStyle = 'rgba(0,0,0,.55)'; x.lineWidth = 3.4 * px; x.stroke(); path(); x.strokeStyle = '#fff'; x.lineWidth = 1.7 * px; x.stroke()
  for (const c of [...C, R]) { x.beginPath(); c === R ? x.arc(...c, rr, 0, 7) : x.rect(c[0] - rr * .8, c[1] - rr * .8, rr * 1.6, rr * 1.6); x.fillStyle = c === R ? '#5b9bff' : '#fff'; x.fill(); x.strokeStyle = 'rgba(0,0,0,.65)'; x.lineWidth = 1.4 * px; x.stroke() }
}
/** folded hem in its own colour on this panel, or null */
function foldOf(n, P, E, p) {
  const k = p.regions ? 'hem' : ['cuff', 'hem'].find(q => E[q]?.panel?.test(n)) || (n === 'front' || n === 'back' ? 'hem' : /^sleeve/.test(n) ? 'cuff' : null); if (!k || !E[k] || E[k].rib || !P.colors[k]) return null
  const whole = E[k].panel; if (whole && !whole.test(n)) return null
  return (x, s) => { x.fillStyle = P.colors[k]; if (!p.regions) return x.fillRect((p.box[0] - 2) * s, whole ? (-p.box[3] - 2) * s : -(p.box[1] + HEM_CM[k]) * s, (p.w + 4) * s, whole ? (p.h + 4) * s : (HEM_CM[k] + 2) * s); for (const g of p.regions) { x.beginPath(); g.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a * s, -b * s)); x.fill() } }
}
/** outline only, for the other selected layers */
function outline(x, l, h, k, px = 1) { x.beginPath(); corners(l, h).forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a * k, -b * k)); x.closePath(); x.setLineDash([6 * px, 4 * px]); x.strokeStyle = '#5b9bff'; x.lineWidth = 2 * px; x.stroke(); x.setLineDash([]) }
export function paintAtlas(cv, P, meta, images, o = {}) {
  const N = cv.width, x = cv.getContext('2d'), k = N / meta.atlas_cm, ov = panelColors(P.colors, meta)
  x.imageSmoothingQuality = 'high'; x.globalAlpha = 1; x.fillStyle = P.colors.base; x.fillRect(0, 0, N, N)
  const pc = partColors(P.garment, P.colors), E = edges(P.garment), w = P.colors.wash
  for (const [n, p] of Object.entries(meta.panels)) {
    if (p.material === 'rib') { const [a, b, c, d] = p.bbox_cm, col = /^(cuff|binding)/.test(n) ? pc.cuff : n === 'waistband' ? pc.hem : pc.rib; x.fillStyle = col; x.fillRect((a - .9) * k, N - (d + .9) * k, (c - a + 1.8) * k, (d - b + 1.8) * k); if (w) { x.save(); x.beginPath(); x.rect((a - .9) * k, N - (d + .9) * k, (c - a + 1.8) * k, (d - b + 1.8) * k); x.clip(); x.translate(p.offset_cm[0] * k, N - p.offset_cm[1] * k); drawWash(x, meta, n, w, col, k); x.restore() } continue }
    if (p.material !== 'fabric') continue
    const fold = foldOf(n, P, E, p)
    const ls = layersOn(P.layers, n, meta).filter(l => images[l.asset]), sel = o.sel && P.layers.find(l => l.id === o.sel && l.panel === n && l.visible && images[l.asset])
    if (!ov[n] && !ls.length && !o.grid && !fold && !w) continue
    const [a, b, c, d] = p.bbox_cm, m = .9      // bleed past the seam; panels sit 2 cm apart
    x.save(); x.beginPath(); x.rect((a - m) * k, N - (d + m) * k, (c - a + 2 * m) * k, (d - b + 2 * m) * k); x.clip()
    if (ov[n]) { x.fillStyle = ov[n]; x.fillRect(0, 0, N, N) }
    x.translate(p.offset_cm[0] * k, N - p.offset_cm[1] * k)
    if (w) drawWash(x, meta, n, w, ov[n] || P.colors.base, k)
    fold?.(x, k)
    for (const l of ls) drawLayer(x, l, images[l.asset], heightOf(l, P.assets), k, p.box)
    if (o.grid) { x.strokeStyle = 'rgba(128,128,128,.6)'; x.lineWidth = Math.max(1, k * .05); x.beginPath(); for (let i = Math.ceil(p.box[0] / 5) * 5; i <= p.box[2]; i += 5) { x.moveTo(i * k, -p.box[3] * k); x.lineTo(i * k, -p.box[1] * k) } for (let j = Math.ceil(p.box[1] / 5) * 5; j <= p.box[3]; j += 5) { x.moveTo(p.box[0] * k, -j * k); x.lineTo(p.box[2] * k, -j * k) } x.stroke() }
    for (const l of P.layers) if (o.also?.has(l.id) && l.panel === n && l.visible) outline(x, l, heightOf(l, P.assets), k, Math.max(1, k * .07))
    if (sel) handles(x, sel, heightOf(sel, P.assets), k, o.tol, Math.max(1, k * .07))
    x.restore()
  }
}
/** flat editor: returns the transform so pointers can be mapped back */
export function paintPanel(cv, P, meta, images, n, sel, also, limit, v = {z: 1, x: 0, y: 0}) {      // v = zoom and how far the view was slid, px
  const dpr = devicePixelRatio, W = cv.clientWidth, Hh = cv.clientHeight; if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(Hh * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr) }
  const x = cv.getContext('2d'), p = meta.panels[n], m = 26, k0 = Math.min((W - m * 2) / p.w, (Hh - m * 2) / p.h), k = Math.max(.01, k0) * v.z, ox = W / 2 + v.x - (p.box[0] + p.box[2]) / 2 * k, oy = Hh / 2 + v.y + (p.box[1] + p.box[3]) / 2 * k, tol = 7 / k
  x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, Hh); x.imageSmoothingQuality = 'high'; x.translate(ox, oy)
  const out = new Path2D(); p.out.forEach(([a, b], i) => out[i ? 'lineTo' : 'moveTo'](a * k, -b * k)); out.closePath()
  x.save(); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 10; x.shadowOffsetY = 2; const col = panelColors(P.colors, meta)[n] || P.colors.base; x.fillStyle = col; x.fill(out); x.restore()
  if (P.colors.wash) { x.save(); x.clip(out); drawWash(x, meta, n, P.colors.wash, col, k); x.restore() }
  const fold = foldOf(n, P, edges(P.garment), p); if (fold) { x.save(); x.clip(out); fold(x, k); x.restore() }
  const ls = layersOn(P.layers, n, meta).filter(l => images[l.asset])
  x.save(); x.globalAlpha = .18; for (const l of ls) if (!l.repeat) drawLayer(x, {...l, opacity: l.opacity * .22}, images[l.asset], heightOf(l, P.assets), k); x.restore()   // faint outside the cut line
  x.save(); x.clip(out); for (const l of ls) drawLayer(x, l, images[l.asset], heightOf(l, P.assets), k, p.box); x.restore()
  x.strokeStyle = '#8d8d8d'; x.lineWidth = 1; x.stroke(out)
  const cx = p.box[0] < 0 && p.box[2] > 0 ? 0 : (p.box[0] + p.box[2]) / 2, s = P.layers.find(l => l.id === sel && l.panel === n && l.visible && images[l.asset])
  x.setLineDash([4, 4]); x.beginPath(); x.moveTo(cx * k, -p.box[3] * k); x.lineTo(cx * k, -p.box[1] * k); x.strokeStyle = s && Math.abs(s.x - cx) < .01 ? '#5b9bff' : 'rgba(150,150,150,.8)'; x.stroke(); x.setLineDash([])
  // rulers, cm from the centre line and from the panel's top
  x.font = '10px system-ui'; x.fillStyle = '#9d9d9d'; x.textAlign = 'center'; const st = [.5, 1, 2, 5, 10, 20].find(q => q * k >= 34) || 50, ry = Math.min(-p.box[1] * k + 16, Hh - oy - 5), rx = Math.max(p.box[0] * k - 6, 26 - ox), num = q => Math.round(q * 10) / 10      // the numbers stay in sight when zoomed in
  for (let i = Math.ceil((p.box[0] - cx) / st) * st; i <= p.box[2] - cx; i += st) { const px = (cx + i) * k + ox; if (px > 12 && px < W - 8) x.fillText(num(Math.abs(i)), (cx + i) * k, ry) }
  x.textAlign = 'right'; for (let j = 0; j <= p.h; j += st) { const py = -(p.box[3] - j) * k + oy; if (py > 8 && py < Hh - 14) x.fillText(num(j), rx, -(p.box[3] - j) * k + 3) }
  for (const l of P.layers) if (also?.has(l.id) && l.panel === n && l.visible) outline(x, l, heightOf(l, P.assets), k, .8)
  if (s && limit) { x.setLineDash([3, 3]); x.strokeStyle = '#f0c987'; x.lineWidth = 1; x.strokeRect((s.x - limit.w / 2) * k, (-s.y - limit.h / 2) * k, limit.w * k, limit.h * k); x.setLineDash([]) }
  if (s) handles(x, s, heightOf(s, P.assets), k, tol)
  return {tol, k, k0, W, H: Hh, ox, oy, toCm: (px, py) => [(px - ox) / k, (oy - py) / k]}
}
