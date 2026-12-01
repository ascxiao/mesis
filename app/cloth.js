// Fabric finishes: dye and wash effects (painted into the cloth colour) and surface textures (the bumps the light catches).
import {wash} from './fast.js'
import {toRgb} from './color.js'
import {clamp} from './core.js'

/** key: [label, number in rust/src/wash.rs, name of the 2nd colour, of the 3rd, their first values, worn seams, tech pack wording]. */
export const WASHES = {
  heather: ['Heather', 1, 'Fibre 1', 'Fibre 2', ['#f4f2ee', '#4a4a4c'], 0, 'Heather yarn, fibres blended before knitting'],
  speckle: ['Speckled', 10, 'Fleck 1', 'Fleck 2', ['#f4f2ee', '#2b2b2b'], 0, 'Speckled (neppy) yarn'],
  pigment: ['Pigment dye', 2, null, null, [], 1, 'Pigment garment dyed, then washed'],
  stone: ['Stone wash', 3, null, null, [], 1, 'Stone washed with pumice or enzyme'],
  acid: ['Acid wash', 4, 'Bleached', null, ['#e9e6de'], 1, 'Acid washed, pumice soaked in bleach'],
  sun: ['Sun faded', 9, null, null, [], 1, 'Sun faded, sprayed from the shoulders'],
  spiral: ['Tie-dye spiral', 5, 'Dye 2', 'Dye 3', ['#e8b23a', '#c4413a'], 0, 'Tie-dye, spiral from the chest. Each piece differs'],
  crumple: ['Tie-dye crumple', 6, 'Dye 2', 'Dye 3', ['#e7e3da', '#5d7fa8'], 0, 'Tie-dye, crumpled. Each piece differs'],
  dip: ['Dip dye', 7, 'Dip', null, ['#1f2f4f'], 0, 'Dip dyed from the hem'],
  bleach: ['Bleach splatter', 8, 'Bleached', null, ['#ead9c2'], 0, 'Bleach splattered by hand. Each piece differs'],
}
export const newWash = k => ({k, a: k === 'dip' ? .4 : .7, seed: 1, c2: WASHES[k][4][0] || null, c3: WASHES[k][4][1] || null})
export function cleanWash(w) { const hex = v => /^#[0-9a-f]{6}$/i.test(v) ? v : null; if (!w || !Object.hasOwn(WASHES, w.k)) return null; const d = newWash(w.k); return {k: w.k, a: Number.isFinite(w.a) ? clamp(w.a, 0, 1) : d.a, seed: Number.isInteger(w.seed) ? clamp(w.seed, 0, 9999) : 1, c2: hex(w.c2) || d.c2, c3: hex(w.c3) || d.c3} }

const up = n => n === 'waistband' || /^cuff/.test(n) ? [-.15, -.05] : /^pocket$/.test(n) ? [.04, .3] : /^(collar|hood|stand)/.test(n) ? [1.05, 1.25] : /^(flap|welt|pocket)/.test(n) ? [.45, .6] : [0, 1]
const tiles = new Map()
/** the washed cloth of one panel as a picture covering its box plus 1 cm. base = that panel's colour */
export function washed(meta, n, w, base, ppc) {
  const p = meta.panels[n], W = WASHES[w.k], m = 1; ppc = Math.min(ppc, /stone|bleach/.test(w.k) ? 14 : 10)
  const id = meta.name + '/' + n + (ppc < 5 ? '/s' : ppc < 13 ? '/m' : ''), key = [w.k, w.a, w.seed, w.c2, w.c3, base, ppc].join(), had = tiles.get(id); if (had?.key === key) return had.cv
  const iw = Math.max(2, Math.ceil((p.w + 2 * m) * ppc)), ih = Math.max(2, Math.ceil((p.h + 2 * m) * ppc)), body = n === 'front' || n === 'back', seed = w.seed * 31 + [...n].reduce((s, c) => s * 7 + c.charCodeAt(0) & 1023, 1), top = body ? p.neckY : p.box[3]
  const c = toRgb(base), px = wash(iw, ih, [W[1], w.a, seed, p.box[0] - m, p.box[3] + m, ppc, (p.box[0] + p.box[2]) / 2 * (p.box[0] < 0 && p.box[2] > 0 ? 0 : 1), body ? top - 20 : (p.box[1] + p.box[3]) / 2, p.box[1], p.box[3], ...up(n), ...c, ...toRgb(w.c2 || base), ...toRgb(w.c3 || base)])
  const cv = new OffscreenCanvas(iw, ih), x = cv.getContext('2d'); x.putImageData(new ImageData(px, iw, ih), 0, 0)
  if (W[5]) {      // seams and edges wear first
    x.translate(-(p.box[0] - m) * ppc, (p.box[3] + m) * ppc); x.beginPath(); p.out.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a * ppc, -b * ppc)); x.closePath(); x.lineJoin = 'round'
    for (const [s, al] of [[1.5, .07], [1, .08], [.6, .1], [.28, .12]]) { x.lineWidth = s * 2 * ppc * .6; x.strokeStyle = `rgba(238,234,226,${al * w.a})`; x.stroke() }
  }
  tiles.set(id, {key, cv}); return cv
}
export const clearWash = () => tiles.clear()
/** yarn effects look the same everywhere: one square of YARN cm, its far edges blended into the near ones so it repeats without seams */
const YARN = 28, LAP = 3
function yarn(w, base, ppc) {
  ppc = Math.min(ppc, 28); const key = [w.k, w.a, w.seed, w.c2, w.c3, base, ppc].join(), had = tiles.get('yarn' + base); if (had?.key === key) return had.cv
  const N = Math.round(YARN * ppc), M = Math.round(LAP * ppc), T = N + M, px = wash(T, T, [WASHES[w.k][1], w.a, w.seed, 0, YARN + LAP, ppc, 0, 0, 0, YARN, 0, 1, ...toRgb(base), ...toRgb(w.c2), ...toRgb(w.c3)]), cv = new OffscreenCanvas(T, T), x = cv.getContext('2d'); x.putImageData(new ImageData(px, T, T), 0, 0)
  for (const v of [0, 1]) { const e = v ? new OffscreenCanvas(T, M) : new OffscreenCanvas(M, T), y = e.getContext('2d'), g = y.createLinearGradient(0, 0, v ? 0 : M, v ? M : 0); y.drawImage(cv, v ? 0 : -N, v ? -N : 0); g.addColorStop(0, '#000'); g.addColorStop(1, '#0000'); y.globalCompositeOperation = 'destination-in'; y.fillStyle = g; y.fillRect(0, 0, T, T); x.drawImage(e, 0, 0) }
  const out = new OffscreenCanvas(N, N); out.getContext('2d').drawImage(cv, 0, 0); tiles.set('yarn' + base, {key, cv: out}); return out
}
/** draws it with the origin at the panel's (0,0), y down, k px per cm */
export function drawWash(x, meta, n, w, base, k) {
  if (/heather|speckle/.test(w.k)) { if (k < 4) return; const p = meta.panels[n], cv = yarn(w, base, k), q = x.createPattern(cv, 'repeat'), s = YARN * k / cv.width; q.setTransform(new DOMMatrix([s, 0, 0, s, 0, 0])); x.fillStyle = q; x.fillRect((p.box[0] - 1) * k, (-p.box[3] - 1) * k, (p.w + 2) * k, (p.h + 2) * k); return }
  const p = meta.panels[n], cv = washed(meta, n, w, base, k); x.drawImage(cv, (p.box[0] - 1) * k, (-p.box[3] - 1) * k, (p.w + 2) * k, (p.h + 2) * k) }

// ---------- surfaces
/** key: [label, tile cm, strength, roughness, fabric text, height(u, v, noise) on a seamless unit tile] */
const S = Math.sin, TAU = Math.PI * 2, abs = Math.abs
export const SURFACES = {
  jersey: ['Smooth jersey', 1.5, .4, .92, '100% cotton, single jersey', (u, v) => abs(S((u * 10) * TAU / 2)) * .6 + abs(S((v * 14 + abs((u * 10) % 1 - .5) * 1.2) * TAU / 2)) * .4],
  terry: ['French terry', 2.4, 1, .97, '100% cotton, French terry', (u, v, n) => abs(S(u * 11 * Math.PI)) * abs(S((v * 15 + abs((u * 11) % 1 - .5)) * Math.PI)) * .7 + n * .5],
  waffle: ['Waffle knit', 2.4, 1.5, .95, '100% cotton, waffle knit', (u, v) => { const a = abs((u * 4) % 1 - .5) * 2, b = abs((v * 4) % 1 - .5) * 2; return Math.max(a, b) ** 2.4 + .08 * abs(S(u * 48 * Math.PI)) }],
  corduroy: ['Corduroy', 1.8, 1.8, .97, '100% cotton corduroy, 11 wale', (u, v, n) => Math.sqrt(Math.max(0, S(u * 6 * TAU) * .5 + .5)) + .16 * abs(S(v * 22 * Math.PI)) + n * .12],
  canvas: ['Canvas', 1.2, 1.1, .94, '100% cotton canvas', (u, v) => { const i = Math.floor(u * 8), j = Math.floor(v * 8), f = (u * 8) % 1, g = (v * 8) % 1; return (i + j) % 2 ? S(f * Math.PI) * .9 + .25 * S(g * Math.PI) : S(g * Math.PI) * .9 + .25 * S(f * Math.PI) }],
  denim: ['Denim twill', 1.2, 2, .92, '100% cotton denim', (u, v, n) => abs(S((u * 5 + v * 7) * Math.PI)) * .9 + n * .3],
  nylon: ['Nylon', 2.4, .35, .46, '100% nylon taffeta', (u, v) => abs(S(u * 40 * Math.PI)) * .5 + abs(S(v * 40 * Math.PI)) * .5],
  satin: ['Satin', 2.4, .22, .3, '100% polyester satin', (u, v) => abs(S((u * 24 + v * 6) * Math.PI)) * .6 + abs(S(v * 48 * Math.PI)) * .2],
  leather: ['Leather', 2.6, 1.1, .42, 'Leather', null],
  wool: ['Wool melton', 2.2, 1, .98, '80% wool / 20% polyester melton', (u, v, n) => n * 1.6],
}
const made = new Map()
/** height field as a normal map: {data, size}, red = right, green = up */
export function surfaceNormals(key) {
  if (made.has(key)) return made.get(key)
  const N = 384, f = SURFACES[key][5], H = new Float32Array(N * N); let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const lat = [12, 31, 64].map(n => ({n, g: Float32Array.from({length: n * n}, rnd)})), noise = (u, v) => lat.reduce((s, {n, g}, i) => { const x = u * n, y = v * n, a = Math.floor(x), b = Math.floor(y), p = x - a, q = y - b, at = (i, j) => g[(j % n) * n + i % n]; return s + ((at(a, b) * (1 - p) + at(a + 1, b) * p) * (1 - q) + (at(a, b + 1) * (1 - p) + at(a + 1, b + 1) * p) * q) * [.3, .4, .3][i] }, 0)
  const C = 15, pts = Array.from({length: C * C}, () => [rnd(), rnd(), rnd()])
  const pebble = (u, v) => { const x = u * C, y = v * C, a = Math.floor(x), b = Math.floor(y); let d1 = 9, d2 = 9; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const k = pts[((b + q + C) % C) * C + (a + p + C) % C], d = Math.hypot(a + p + k[0] - x, b + q + k[1] - y); if (d < d1) { d2 = d1; d1 = d } else if (d < d2) d2 = d } return Math.min(1, (d2 - d1) * 2.2) ** .5 }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = i / N, v = j / N; H[j * N + i] = f ? f(u, v, noise(u, v)) : pebble(u, v) + noise(u, v) * .3 }
  const data = new Uint8ClampedArray(N * N * 4), k = 5
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const dx = (H[j * N + (i + 1) % N] - H[j * N + (i + N - 1) % N]) * k, dy = (H[((j + 1) % N) * N + i] - H[((j + N - 1) % N) * N + i]) * k, l = Math.hypot(dx, dy, 1), o = (j * N + i) * 4; data[o] = 127.5 - dx / l * 127.5; data[o + 1] = 127.5 + dy / l * 127.5; data[o + 2] = 127.5 + 127.5 / l; data[o + 3] = 255 }
  const r = {data, size: N}; made.set(key, r); return r
}
