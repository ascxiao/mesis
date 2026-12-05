// Pure logic: no DOM, tested by test.mjs. Panel coordinates are cm on the sewing pattern: x right, y up, (0,0) = the panel's own origin
// (front/back: centre line at high-shoulder-point level). Layer rotation is degrees clockwise as seen on the garment.
export const rad = d => d * Math.PI / 180
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c])
export const fileSafe = s => Array.from(String(s ?? '').replace(/[<>:"/\\|?*\x00-\x1f]+/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, 60).join('').replace(/[. ]+$/, '').replace(/^(con|prn|aux|nul|com\d|lpt\d)$/i, '$1_') || 'untitled'

const NAMES = {sleeve_l: 'Left sleeve', sleeve_r: 'Right sleeve', hood_l: 'Hood left', hood_r: 'Hood right', side_l: 'Left side', side_r: 'Right side', back_l: 'Back left', back_r: 'Back right', left: 'Left sock', right: 'Right sock', strap_l: 'Left strap', strap_r: 'Right strap', tab: 'Short strap', inside_l: 'Left underside', inside_r: 'Right underside', pocket_l: 'Left pocket', pocket_r: 'Right pocket', flap_l: 'Left flap', flap_r: 'Right flap', welt_l: 'Left welt', welt_r: 'Right welt', cuff_l: 'Left cuff', cuff_r: 'Right cuff', binding_l: 'Left binding', binding_r: 'Right binding'}
export const panelLabel = n => NAMES[n] || n.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase())

/** adds local outline, box and neck point to every panel of a model's sidecar */
export function prepMeta(meta) {
  for (const [n, p] of Object.entries(meta.panels)) {
    const [ox, oy] = p.offset_cm, A = meta.atlas_cm
    p.out = p.outline_uv.map(([u, v]) => [u * A - ox, v * A - oy])
    const [a, b, c, d] = p.bbox_cm; p.box = [a - ox, b - oy, c - ox, d - oy]
    p.w = c - a; p.h = d - b
    p.printable = p.material === 'fabric' && (Math.min(p.w, p.h) > 4 || /^(strap|tab|inside)/.test(n)) && !/^(welt|flap)/.test(n)
    p.neckY = crossings(p.out, 0).at(-1) ?? p.box[3]      // top of the panel on its centre line = neck seam on front/back
  }
  return meta
}
/** y values where a closed outline crosses x, ascending */
export function crossings(out, x) {
  const r = []
  out.forEach(([ax, ay], i) => { const [bx, by] = out[(i + 1) % out.length]; if ((ax <= x) !== (bx <= x)) r.push(ay + (x - ax) / (bx - ax) * (by - ay)) })
  return r.sort((a, b) => a - b)
}
/** x of a panel's centre line */
export const centreX = p => p.box[0] < 0 && p.box[2] > 0 ? 0 : (p.box[0] + p.box[2]) / 2
export const heightOf = (l, assets) => l.w * assets[l.asset].h / assets[l.asset].w * (l.sy || 1)      // sy: stretched up and down to fill a part
export function toLocal(l, [x, y]) { const r = rad(l.rot), dx = x - l.x, dy = y - l.y; return [dx * Math.cos(r) - dy * Math.sin(r), dx * Math.sin(r) + dy * Math.cos(r)] }
export function fromLocal(l, [x, y]) { const r = rad(l.rot); return [l.x + x * Math.cos(r) + y * Math.sin(r), l.y - x * Math.sin(r) + y * Math.cos(r)] }
export function corners(l, h) { return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => fromLocal(l, [a * l.w / 2, b * h / 2])) }
/** axis-aligned bounds of a rotated layer */
export function bounds(l, h) { const c = corners(l, h), X = c.map(p => p[0]), Y = c.map(p => p[1]); return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)] }
export const rotHandle = (l, h, tol) => fromLocal(l, [0, h / 2 + tol * 3])

/** what is under pt on this panel: {layer, mode: move|scale|rotate}. Layers are bottom-to-top. tol = handle radius in cm */
export function hit(layers, assets, panel, pt, selId, tol) {
  const on = layers.filter(l => l.panel === panel && l.visible && !l.locked), sel = on.find(l => l.id === selId)
  const near = p => Math.hypot(p[0] - pt[0], p[1] - pt[1]) <= tol
  if (sel) {
    const h = heightOf(sel, assets)
    if (near(rotHandle(sel, h, tol))) return {layer: sel, mode: 'rotate'}
    if (corners(sel, h).some(near)) return {layer: sel, mode: 'scale'}
  }
  const inside = l => { const [x, y] = toLocal(l, pt); return Math.abs(x) <= l.w / 2 && Math.abs(y) <= heightOf(l, assets) / 2 }
  if (sel && inside(sel)) return {layer: sel, mode: 'move'}
  const layer = on.findLast(inside)
  return layer ? {layer, mode: 'move'} : null
}
/** starts a drag; returns fn(panel, pt, {shift, alt}) that mutates the layer */
export function drag(layer, mode, pt0, cxOf = () => 0) {
  const s = {...layer}, d0 = Math.hypot(pt0[0] - s.x, pt0[1] - s.y) || 1e-6, a0 = Math.atan2(pt0[1] - s.y, pt0[0] - s.x)
  return (panel, pt, {shift, alt} = {}) => {
    if (mode !== 'move' && panel !== s.panel) return
    if (mode === 'scale') layer.w = clamp(s.w * Math.hypot(pt[0] - s.x, pt[1] - s.y) / d0, .05, 150)
    else if (mode === 'rotate') {
      let r = s.rot - (Math.atan2(pt[1] - s.y, pt[0] - s.x) - a0) * 180 / Math.PI
      if (shift) r = Math.round(r / 15) * 15; else if (!alt && Math.abs(r - Math.round(r / 90) * 90) < 3) r = Math.round(r / 90) * 90
      layer.rot = Math.round((((r + 180) % 360 + 360) % 360 - 180) * 10) / 10
    } else {
      const same = panel === s.panel
      layer.panel = panel; layer.x = same ? s.x + pt[0] - pt0[0] : pt[0] - (pt0[0] - s.x); layer.y = pt[1] - (pt0[1] - s.y)
      if (shift && same) Math.abs(pt[0] - pt0[0]) > Math.abs(pt[1] - pt0[1]) ? layer.y = s.y : layer.x = s.x
      const cx = cxOf(panel); if (!alt && Math.abs(layer.x - cx) < .5) layer.x = cx      // snap to the panel's centre line
    }
  }
}
const PLACE = ['panel', 'x', 'y', 'w', 'rot', 'sy', 'fit', 'span', 'turn'], pick = l => Object.fromEntries(PLACE.map(k => [k, l[k]]))
/** garment change: each layer remembers where it sat on every garment. A new garment starts from the last one of the same family (body or cap). */
export const family = n => n === 'cap' || n === 'socks' ? n : /^lanyard/.test(n) ? 'lanyard' : 'body'
export function moveLayer(l, from, to, lastBody, meta, assets) {
  l.at = {...l.at, [from]: pick(l)}
  if (from.replace(/_v$/, '') === to.replace(/_v$/, '')) return      // only the neckline changed
  if (l.at[to]) { Object.assign(l, l.at[to]); return }
  if (family(to) === 'body' && l.at[lastBody]) Object.assign(l, l.at[lastBody])
  else if (family(from) !== family(to)) { if (l.fit || l.span) l.repeat = null; l.sy = 1; l.fit = null; l.span = l.turn = false }
  if (family(from) !== family(to) && !meta.panels[l.panel]?.printable) { l.panel = Object.keys(meta.panels).find(n => meta.panels[n].printable); applyPreset(l, presets(l.panel, meta.panels[l.panel], meta.name)[0][1], assets) }
  fitLayer(l, meta, assets)
}
/** picture cropped or uncropped: keep what is left exactly where it was. box = kept part of a W x H picture; back = undo it */
export function reframe(l, [x0, y0, x1, y1], W, H, back) {
  const one = q => {
    const full = back ? q.w * W / (x1 - x0) : q.w, h = full * H / W, c = [((x0 + x1) / 2 / W - .5) * full * (l.flip ? -1 : 1), (.5 - (y0 + y1) / 2 / H) * h], s = back ? -1 : 1
    const p = fromLocal(q, [c[0] * s, c[1] * s]); q.x = p[0]; q.y = p[1]; q.w = back ? full : q.w * (x1 - x0) / W
  }
  one(l); for (const k in l.at || {}) { l.at[k] = {...l.at[k]}; one(l.at[k]) }
}
/** pulls a layer inside its panel; a panel this garment lacks (tank sleeves) is left alone, so the layer just hides */
/** the two lanyard straps are one ribbon: how long each is, and the same spot seen from the other one */
const STRAP = /^(strap|inside)_[lr]$/, half = n => n.slice(-1), strapLen = meta => 2 * meta.panels.strap_l.box[2]
export const otherStrap = ({panel, pt: [x, y]}, meta, turn) => half(panel) === 'r' ? {panel: panel.slice(0, -1) + 'l', pt: turn ? [strapLen(meta) - x, -y] : [x + strapLen(meta), y]} : {panel: panel.slice(0, -1) + 'r', pt: turn ? [strapLen(meta) - x, -y] : [x - strapLen(meta), y]}
/** sizes a layer to its whole part. fit: cover (keeps its shape, cut at the edges) or stretch. span = across both straps of a lanyard */
export function fitTo(l, meta, assets) {
  if (l.span && meta.panels.strap_l && STRAP.test(l.panel)) l.panel = l.panel.slice(0, -1) + 'l'; else l.span = false
  const p = meta.panels[l.panel]; if (!p?.printable || !l.fit) return
  let [x0, y0, x1, y1] = p.box; const bleed = .6
  if (meta.panels.strap_l) { const h = strapLen(meta) / 2; if (l.span) { x0 = -h - bleed; x1 = 3 * h + bleed } else if (l.panel === 'strap_l') { x0 = -h - bleed; x1 = h } else if (l.panel === 'strap_r') { x0 = -h; x1 = h + bleed } else if (l.panel === 'inside_l') { x0 = -h; x1 = h + bleed } else if (l.panel === 'inside_r') { x0 = -h - bleed; x1 = h } else if (l.panel === 'tab') { const t = p.w / 2 + bleed; x0 = -t; x1 = t } }
  const W = x1 - x0, H = y1 - y0, a = assets[l.asset], tall = a.h / a.w, upright = l.panel === 'strap_l' || l.panel === 'inside_r' ? 90 : -90      // art drawn as a tall strip has its top at the neck
  if (meta.panels.strap_l && !l.span) l.rot = tall > 1.6 ? upright : Math.abs(l.rot) === 180 ? 180 : 0; else if (l.span) l.rot = tall > 1.6 ? 90 : Math.abs(l.rot) === 180 ? 180 : 0; else l.rot = Math.round(l.rot / 90) * 90
  const turned = Math.abs(l.rot) === 90, rw = turned ? H : W, rh = turned ? W : H
  l.x = (x0 + x1) / 2; l.y = (y0 + y1) / 2; l.repeat = null
  if (l.fit === 'stretch') { l.w = rw; l.sy = rh / (rw * tall) } else { l.w = Math.max(rw, rh / tall); l.sy = 1 }
}
export function fitLayer(l, meta, assets) {
  if (l.fit) return fitTo(l, meta, assets)
  if (!meta.panels[l.panel]?.printable) return
  const p = meta.panels[l.panel], cap = meta.name === 'cap' && l.panel === 'front', k = Math.min(1, (cap ? 11 : p.w * .9) / l.w, (cap ? 5.5 : p.h * .9) / heightOf(l, assets))      // a cap front is curved: only its middle takes artwork
  if (k < 1) l.w *= k
  const m = .15; l.x = clamp(l.x, p.box[0] + p.w * m, p.box[2] - p.w * m); l.y = clamp(l.y, p.box[1] + p.h * m, p.box[3] - p.h * m)
  if (cap && k < 1) { l.x = centreX(p); l.y = p.box[1] + 5.6 } else if (k < 1) { l.x = 0; l.y = (p.box[1] + (l.panel === 'front' || l.panel === 'back' ? p.neckY : p.box[3])) / 2 }
}
/** common print positions; y = top edge below the neck seam */
export function presets(panel, p, name) {
  if (/^lanyard/.test(name)) return [['Once', {w: Math.min(12, p.w * .7), maxH: 1.9, x: 0, cy: 0, repeat: null}], ['Repeat along the strap', {w: 8, maxH: 1.7, x: 0, cy: 0, repeat: {type: 'grid', gx: 4, gy: 20, all: true}}]]
  if (name === 'socks') return [['Leg', {w: 5.5, x: 0, cy: p.neckY - 7.5}], ['Below cuff', {w: 3.5, x: 0, cy: p.neckY - 3.5}], ['Foot', {w: 6, x: 0, cy: p.neckY - 25, rot: panel === 'left' ? -90 : 90}]]
  if (name === 'cap') return panel === 'front' ? [['Front logo', {w: 9, x: 0, cy: p.box[0 + 1] + 5.6}]] : [['Centre', {w: Math.min(6, p.w * .6), x: centreX(p), cy: (p.box[1] + p.box[3]) / 2}]]
  if (panel === 'front') return [['Left chest', {w: 9, x: 9.5, top: p.neckY - 7}], ['Centre chest', {w: 25, x: 0, top: p.neckY - 7}], ['Full front', {w: 34, x: 0, top: p.neckY - 7}]]
  if (panel === 'back') return [['Nape', {w: 7, x: 0, top: p.neckY - 3}], ['Upper back', {w: 28, x: 0, top: p.neckY - 8}], ['Full back', {w: 35, x: 0, top: p.neckY - 8}]]
  return [['Centre', {w: Math.min(9, p.w * .5), x: centreX(p), cy: (p.box[1] + p.box[3]) / 2}]]
}
/** a new layer goes below the art already in its place (along a lanyard strap: after it), so the two do not pile up. Stays put when there is no room */
export function freeSpot(l, list, meta, assets) {
  const p = meta.panels[l.panel], h = heightOf(l, assets), along = /^lanyard/.test(meta.name), was = [l.x, l.y], gap = along ? 2 : 1.5
  const meet = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]
  for (let i = 0; i < 12; i++) {
    const b = bounds(l, h), o = list.find(q => q !== l && q.panel === l.panel && q.visible && !q.repeat && !q.fit && !q.span && meet(b, bounds(q, heightOf(q, assets)))); if (!o) return
    const ob = bounds(o, heightOf(o, assets))
    if (along) { l.x = ob[2] + gap + (b[2] - b[0]) / 2; if (b[2] - b[0] + ob[2] + gap > p.box[2]) break } else { l.y = ob[1] - gap - (b[3] - b[1]) / 2; if (l.y - (b[3] - b[1]) / 2 < p.box[1] + 2) break }
  }
  [l.x, l.y] = was
}
export function applyPreset(l, q, assets) { l.sy = 1; l.fit = null; l.span = l.turn = false; l.w = q.maxH ? Math.min(q.w, q.maxH * assets[l.asset].w / assets[l.asset].h) : q.w; if (q.repeat !== undefined) l.repeat = q.repeat && {...q.repeat}; l.rot = q.rot || 0; l.x = q.x; const h = heightOf(l, assets); l.y = q.cy ?? q.top - h / 2 }

/** how a factory locates this print. Front/back from the neck seam + centre line, everything else from the panel's lower edge + centre line. */
export function placement(l, meta, assets) {
  const p = meta.panels[l.panel], h = heightOf(l, assets), b = bounds(l, h), neck = meta.name === 'socks' || (l.panel === 'front' || l.panel === 'back' ? meta.name !== 'cap' : false)
  const cx = centreX(p), dx = l.x - cx, r = v => Math.round(v * 10) / 10 + 0
  const px = assets[l.asset], svg = /svg/.test(px.mime)
  const side = Math.abs(dx) < .05 ? 'centred' : `${dx > 0 ? (l.panel === 'front' ? "wearer's left" : l.panel === 'back' ? "wearer's right" : 'right of centre') : (l.panel === 'front' ? "wearer's right" : l.panel === 'back' ? "wearer's left" : 'left of centre')}`
  const inBox = b[0] >= p.box[0] && b[1] >= p.box[1] && b[2] <= p.box[2] && b[3] <= p.box[3]
  const inside = !!l.fit || l.span || (inBox && corners(l, h).every(c => insidePoly(p.out, c)))
  const off = b[2] < p.box[0] || b[0] > p.box[2] || b[3] < p.box[1] || b[1] > p.box[3]
  const pk = meta.panels.pocket && l.panel === 'front' && b[1] < -45.8 && b[0] < 17 && b[2] > -17      // hoodie pocket is sewn over the front
  return {off, pocket: !!pk, w: r(l.w), h: r(h), bounds: b, neck, cx, dx: r(dx), side, vert: r(neck ? p.neckY - b[3] : b[1] - p.box[1]), dpi: svg ? null : Math.round(Math.min(px.w / l.w, px.h / h) * 2.54), inside}
}
export function insidePoly(out, [x, y]) { let n = 0; for (const c of crossings(out, x)) if (c > y) n++; return n % 2 === 1 }

/** dominant colours of RGBA pixels: [{hex, share}], plus `flat` = the listed colours cover nearly everything */
export function palette(px, max = 6) {
  const m = new Map(); let n = 0
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 128) continue
    n++; const k = px[i] >> 4 << 8 | px[i + 1] >> 4 << 4 | px[i + 2] >> 4; let e = m.get(k); if (!e) m.set(k, e = [0, 0, 0, 0]); e[0]++; e[1] += px[i]; e[2] += px[i + 1]; e[3] += px[i + 2]
  }
  if (!n) return {colors: [], flat: true}
  const groups = []
  for (const [c, r, g, b] of [...m.values()].sort((a, b) => b[0] - a[0])) {
    const q = [r / c, g / c, b / c], o = groups.find(G => Math.hypot(G.c[0] - q[0], G.c[1] - q[1], G.c[2] - q[2]) < 44)
    if (o) o.n += c; else groups.push({c: q, n: c})
  }
  // the soft edge between two colours is not a colour of its own
  const mix = (G, big) => G.n / n < .07 && big.some((A, i) => big.some((B, j) => { if (j <= i) return false; const v = [0, 1, 2].map(k => B.c[k] - A.c[k]), L = v[0] ** 2 + v[1] ** 2 + v[2] ** 2, t = [0, 1, 2].reduce((s, k) => s + (G.c[k] - A.c[k]) * v[k], 0) / (L || 1); return t > .04 && t < .96 && Math.hypot(...[0, 1, 2].map(k => G.c[k] - A.c[k] - v[k] * t)) < 30 }))
  const big = []; let soft = 0; for (const G of groups.sort((a, b) => b.n - a.n)) if (G.n / n > .012) { if (mix(G, big)) soft += G.n; else if (big.length < max) big.push(G) }
  return {colors: big.map(G => ({hex: '#' + G.c.map(v => Math.round(v).toString(16).padStart(2, '0')).join(''), share: G.n / n})), flat: (soft + big.reduce((s, G) => s + G.n, 0)) / n > .93}
}
export const csv = rows => '﻿' + rows.map(r => r.map(v => { v = String(v ?? ''); if (/^[=+@\t\r]|^-(?![\d.])/.test(v)) v = "'" + v; return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v }).join(',')).join('\r\n')
/** what someone typed in a number field: "28", "28/2+1", "3 in", "27 1/2", "(40-28)/2". Lengths with their own unit are converted. null = not a number */
export function calc(t, unit = 'cm') {
  const CM = {mm: .1, cm: 1, m: 100, in: 2.54, '"': 2.54}, s = String(t ?? '').toLowerCase().replace(/,/g, '.').replace(/[%°]/g, ''); let i = 0
  const ws = () => { while (s[i] === ' ') i++; return s[i] }
  const one = d => {
    if (d > 20) throw 0
    const c = ws(); if (c === '(') { i++; const v = sum(d + 1); if (ws() !== ')') throw 0; i++; return v }
    if (c === '-' || c === '+') { i++; return (c === '-' ? -1 : 1) * one(d + 1) }
    const m = /^(?:(\d+)\s+(\d+)\/(\d+)|(\d+\.?\d*|\.\d+))\s*(mm|cm|in|m|")?/.exec(s.slice(i)); if (!m) throw 0
    i += m[0].length; return (m[4] ? +m[4] : +m[1] + m[2] / m[3]) * (m[5] ? CM[m[5]] / CM[unit] : 1)
  }
  const mul = d => { let v = one(d); for (let c; (c = ws()) === '*' || c === '/';) { i++; const w = one(d); v = c === '*' ? v * w : v / w } return v }
  const sum = d => { let v = mul(d); for (let c; (c = ws()) === '+' || c === '-';) { i++; const w = mul(d); v = c === '+' ? v + w : v - w } return v }
  try { const v = sum(0); ws(); return i >= s.length && Number.isFinite(v) ? v : null } catch { return null }
}
/** the matching panel on the other side of the garment, or null */
export const otherSide = (n, meta) => { const o = n.replace(/_([lr])$/, (_, s) => s === 'l' ? '_r' : '_l'); return o !== n && meta.panels[o]?.printable ? o : null }
/** the same spot on the other side: mirrored about each panel's centre line */
export const mirrorTo = (l, to, meta) => ({...l, panel: to, x: centreX(meta.panels[to]) - (l.x - centreX(meta.panels[l.panel])), rot: -l.rot || 0})
/** tile positions of a repeat, in the layer's own turned frame (x right, y up), covering a panel box */
export const REPEATS = {grid: 'Straight', brick: 'Brick', half: 'Half drop'}
export function tiles(l, h, [x0, y0, x1, y1]) {
  const r = l.repeat, px = Math.max(.5, l.w + r.gx), py = Math.max(.5, h + r.gy), c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(p => toLocal(l, p)), X = c.map(p => p[0]), Y = c.map(p => p[1])
  const i0 = Math.floor((Math.min(...X) - l.w / 2) / px) - 1, i1 = Math.ceil((Math.max(...X) + l.w / 2) / px) + 1, j0 = Math.floor((Math.min(...Y) - h / 2) / py) - 1, j1 = Math.ceil((Math.max(...Y) + h / 2) / py) + 1, out = []
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const a = i * px + (r.type === 'brick' && j & 1 ? px / 2 : 0), b = j * py + (r.type === 'half' && i & 1 ? py / 2 : 0); if (a > Math.min(...X) - l.w && a < Math.max(...X) + l.w && b > Math.min(...Y) - h && b < Math.max(...Y) + h) out.push([a, b]); if (out.length >= 3000) return out }
  return out
}
/** everything drawn on a panel, bottom to top: its own layers plus repeats that cover the whole garment */
/** the underside of a lanyard: the same as the front, or (own) with its own colour and artwork. Returns the part that is shown on part n */
export const shownOn = (n, meta) => /^inside_/.test(n) && !meta.ownUnder ? n.replace('inside', 'strap') : n
export function setUnder(meta, own) { meta.ownUnder = !!own; for (const n of ['inside_l', 'inside_r']) if (meta.panels[n]) meta.panels[n].printable = !!own }
/** every part's colour, with the underside filled in */
export const panelColors = (c, meta) => { const o = {...c.panels}; for (const s of ['l', 'r']) if (meta.panels['inside_' + s]) o['inside_' + s] = meta.ownUnder ? c.panels?.['inside_' + s] || c.under || c.base : c.panels?.['strap_' + s] || c.base; return o }
const faces = (a, b) => /^inside/.test(a) === /^inside/.test(b)      // front artwork never wraps onto an underside that has its own
export const layersOn = (list, n0, meta) => layersAt(list, shownOn(n0, meta), meta)
const layersAt = (list, n, meta) => list.filter(l => l.visible && (l.panel === n || (l.repeat?.all && meta.panels[n].material === 'fabric' && meta.panels[l.panel] && faces(n, l.panel)) || (l.span && STRAP.test(n) && STRAP.test(l.panel) && faces(n, l.panel)))).map(l => {
  if (l.panel === n) return l
  if (STRAP.test(n) && STRAP.test(l.panel)) { const d = (half(n) === 'r' ? -1 : 1) * (l.span || !/^inside/.test(n) ? 1 : -1) * strapLen(meta); return l.span && l.turn ? {...l, panel: n, x: -(l.x + d), y: -l.y, rot: l.rot + 180} : {...l, panel: n, x: l.x + d} }      // the print runs on over the neck
  return {...l, panel: n, x: l.x - centreX(meta.panels[l.panel]) + centreX(meta.panels[n])}
})
/** one repeat unit for the printer: size in cm and where the artwork sits in it (from the top left) */
export function repeatUnit(l, h) {
  const w = l.w + l.repeat.gx, t = h + l.repeat.gy, c = [w / 2, t / 2]
  if (l.repeat.type === 'brick') return {w, h: t * 2, at: [c, [0, t * 1.5], [w, t * 1.5]]}
  if (l.repeat.type === 'half') return {w: w * 2, h: t, at: [c, [w * 1.5, 0], [w * 1.5, t]]}
  return {w, h: t, at: [c]}
}
