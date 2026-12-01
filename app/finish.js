// Print finishes: what each one is, and the two surface maps (shine, height, sparkle) the 3D view lights them with.
import {heightOf, layersOn} from './core.js'
import {drawLayer} from './paint.js'

/** key: [label, method it sets, look, what the tech pack says]. look: rough, metal, h = raised cm, r = how rounded the edge is in cm, spark, retro, cover = how much it hides the knit */
export const FINISH = {
  puffink: ['Puff print', 'Puff print', {rough: .86, h: .3, r: .34, cover: .95}, 'Puff ink, raised about 2 mm'],
  hd: ['High density', 'High-density print', {rough: .5, h: .13, r: .03, cover: 1}, 'High-density ink, sharp raised edge, about 1 mm'],
  gloss: ['Gloss', 'Heat transfer vinyl', {rough: .13, h: .02, r: .03, cover: .92}, 'Gloss, smooth'],
  foil: ['Foil', 'Foil', {rough: .2, metal: 1, h: .015, r: .03, cover: .8}, 'Metallic foil over adhesive'],
  holo: ['Holographic', 'Holographic foil', {rough: .18, metal: 1, spark: .5, h: .015, r: .03, cover: .9}, 'Holographic foil over adhesive'],
  reflective: ['Reflective', 'Reflective', {rough: .45, retro: 1, h: .015, r: .03, cover: .95}, 'Retroreflective, bright under direct light'],
  glitter: ['Glitter', 'Glitter', {rough: .35, metal: .55, spark: 1, h: .05, r: .05, cover: .9}, 'Glitter ink or film'],
  flock: ['Flock', 'Flock', {rough: 1, h: .1, r: .05, cover: 1, fuzz: 1}, 'Flock, velvet touch, raised about 1 mm'],
  crack: ['Cracked', 'Screen print, plastisol', null, 'Cracked vintage ink. The cracks are in the print file'],
}
export const raised = f => f && FINISH[f]?.[2]?.h > .08
export const hasFx = P => P.layers.some(l => l.visible && !l.stitch && FINISH[l.finish]?.[2])

let crackTile = null
/** worn-through pattern, 8 cm square, seamless: opaque where ink is missing */
function cracks() {
  if (crackTile) return crackTile
  const N = 768, c = new OffscreenCanvas(N, N), x = c.getContext('2d'), I = x.createImageData(N, N), n = 26, P = []
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647
  for (let i = 0; i < n * n; i++) P.push([rnd(), rnd(), rnd()])
  const grid = [...Array(64)].map(() => [...Array(64)].map(rnd)), soft = (u, v) => { const a = Math.floor(u), b = Math.floor(v), f = u - a, g = v - b, q = (i, j) => grid[(i + 64) % 64][(j + 64) % 64]; return (q(a, b) * (1 - f) + q(a + 1, b) * f) * (1 - g) + (q(a, b + 1) * (1 - f) + q(a + 1, b + 1) * f) * g }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const wx = (soft(i / N * 32, j / N * 32) - .5) * .9, wy = (soft(i / N * 32 + 13, j / N * 32 + 7) - .5) * .9, u = i / N * n + wx, v = j / N * n + wy, a = Math.floor(u), b = Math.floor(v); let d1 = 9, d2 = 9
    for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const k = P[((b + q + n) % n) * n + (a + p + n) % n], d = Math.hypot(a + p + k[0] - u, b + q + k[1] - v); if (d < d1) { d2 = d1; d1 = d } else if (d < d2) d2 = d }
    const worn = soft(i / N * 8, j / N * 8) * .65 + soft(i / N * 16 + 5, j / N * 16) * .35, line = Math.max(0, 1 - (d2 - d1) / (.02 + .11 * Math.max(0, worn - .3) * 1.6)), speck = soft(i / N * 64, j / N * 64) > .9 - worn * .12 ? .8 : 0
    I.data[(j * N + i) * 4 + 3] = Math.min(255, 255 * Math.max(Math.min(1, line * 2.2) * (worn > .33 ? 1 : .35), speck))
  }
  x.putImageData(I, 0, 0); return crackTile = c
}
/** takes cracks out of artwork that is w cm wide */
export function crack(c, w) { const x = c.getContext('2d'), k = c.width / w * 8 / 768, p = x.createPattern(cracks(), 'repeat'); p.setTransform(new DOMMatrix([k, 0, 0, k, 0, 0])); x.globalCompositeOperation = 'destination-out'; x.fillStyle = p; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'source-over'; return c }

const cache = new Map()
export const clearFx = () => cache.clear()
/** one layer's two maps: [shine: rough, metal, cover] and [height, spark, retro], shaped like its artwork */
function maps(l, img, h, ppc0) {
  const L = !l.stitch && FINISH[l.finish]?.[2], key = JSON.stringify([l.finish, L && Math.round(l.w * 20), ppc0]), k = l.id, had = cache.get(k); if (had?.img === img && had.key === key) return had
  const ppc = Math.min(ppc0, 1600 / Math.max(l.w, h)), W = Math.max(2, Math.round(l.w * ppc)), H = Math.max(2, Math.round(h * ppc)), sil = new OffscreenCanvas(W, H), x = sil.getContext('2d', {willReadFrequently: true}); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, W, H)
  const tint = c => { const o = new OffscreenCanvas(W, H), y = o.getContext('2d'); y.drawImage(sil, 0, 0); y.globalCompositeOperation = 'source-in'; y.fillStyle = c; y.fillRect(0, 0, W, H); return o }
  let A, B
  if (!L) A = B = tint('#000')
  else {
    const v = n => Math.round(255 * (n || 0)); A = tint(`rgb(${v(L.rough * L.cover)},${v((L.metal || 0) * L.cover)},${v(L.cover)})`)
    const soft = new OffscreenCanvas(W, H), y = soft.getContext('2d', {willReadFrequently: true}); y.filter = `blur(${Math.max(.6, L.r * ppc * .7)}px)`; y.drawImage(sil, 0, 0); if (L.r > .1) { y.filter = `blur(${L.r * ppc * .25}px)`; y.globalAlpha = .4; y.drawImage(sil, 0, 0) }
    const D = y.getImageData(0, 0, W, H), S = x.getImageData(0, 0, W, H), d = D.data, s = S.data, g = v(L.spark), b = v(L.retro), hh = L.h / .3 * 255
    for (let i = 0; i < d.length; i += 4) { const p = d[i + 3] / 255; s[i] = hh * (L.r > .1 ? Math.sqrt(Math.max(0, Math.min(1, (p - .42) / .5))) : p * (2 - p)) * (L.fuzz ? .75 + .25 * Math.random() : 1); s[i + 1] = g; s[i + 2] = b }
    B = new OffscreenCanvas(W, H); B.getContext('2d').putImageData(S, 0, 0)
  }
  const r = {img, key, A, B}; cache.set(k, r); if (cache.size > 80) cache.delete(cache.keys().next().value); return r
}
/** paints both maps of the whole garment. images: the artwork actually printed */
export function paintFx(cvA, cvB, P, meta, images) {
  const N = cvA.width, k = N / meta.atlas_cm
  for (const cv of [cvA, cvB]) { const x = cv.getContext('2d'); x.globalAlpha = 1; x.fillStyle = '#000'; x.fillRect(0, 0, N, N); x.imageSmoothingQuality = 'high' }
  for (const [n, p] of Object.entries(meta.panels)) {
    if (p.material !== 'fabric') continue
    const ls = layersOn(P.layers, n, meta).filter(l => images[l.asset]); let i = ls.findIndex(l => !l.stitch && FINISH[l.finish]?.[2]); if (i < 0) continue
    for (; i < ls.length; i++) {      // a plain print on top of a foil hides the foil
      const l = ls[i], h = heightOf(l, P.assets), m = maps(l, images[l.asset], h, Math.min(44, k))
      for (const [cv, pic] of [[cvA, m.A], [cvB, m.B]]) { const x = cv.getContext('2d'), [a, b, c, d] = p.bbox_cm, q = .9; x.save(); x.beginPath(); x.rect((a - q) * k, N - (d + q) * k, (c - a + 2 * q) * k, (d - b + 2 * q) * k); x.clip(); x.translate(p.offset_cm[0] * k, N - p.offset_cm[1] * k); drawLayer(x, {...l, stitch: null, finish: null}, pic, h, k, p.box); x.restore() }
    }
  }
}
