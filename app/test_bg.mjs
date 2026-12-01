import assert from 'node:assert/strict'
import {detect, removeBackground} from './bgremove.js'
// draws a supersampled scene so edges are anti-aliased like a real export
function scene(w, h, bg, art, noise = 0) {
  const px = new Uint8ClampedArray(w * h * 4); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647 - .5
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let r = [0, 0, 0]; for (let j = 0; j < 9; j++) { const X = x + (j % 3 + .5) / 3, Y = y + ((j / 3 | 0) + .5) / 3, c = art(X, Y) || bg(X, Y); r = r.map((v, k) => v + c[k] / 9) } const i = (y * w + x) * 4, n = rnd() * noise; px.set([...r.map(v => v + n), 255], i) }
  return px
}
const alpha = (r, w, x, y) => r.data[(y * w + x) * 4 + 3]
const ring = (X, Y, cx, cy, a, b) => { const d = Math.hypot(X - cx, Y - cy); return d < b && d > a }
const W = 300, H = 260, red = [200, 30, 40], white = [255, 255, 255], blk = [15, 15, 15]
const art = (X, Y) => ring(X, Y, 150, 130, 40, 70) ? red : Math.hypot(X - 60, Y - 60) < 22 ? blk : null
const common = (r, name) => {
  assert.equal(alpha(r, W, 3, 3), 0, name + ' corner'); assert.equal(alpha(r, W, 290, 250), 0, name + ' corner 2'); assert.equal(alpha(r, W, 205, 130), 255, name + ' ring kept'); assert.equal(alpha(r, W, 60, 60), 255, name + ' dot kept')
  let left = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!art(x + .5, y + .5) && Math.hypot(x - 150, y - 130) > 74 && Math.hypot(x - 60, y - 60) > 26 && alpha(r, W, x, y) > 0) left++
  assert.ok(left < 5, `${name}: ${left} background pixels left`)
  let halo = 0; for (let i = 0; i < r.data.length; i += 4) if (r.data[i + 3] > 60 && r.data[i + 1] > 190 && r.data[i + 2] > 190) halo++
  assert.ok(halo < 12, `${name}: ${halo} halo pixels`)
}
{ // plain white, with jpeg-like noise
  const px = scene(W, H, () => white, art, 6), d = detect(px, W, H); assert.equal(d.colors.length, 1); assert.ok(d.cover > .98)
  let r = removeBackground(px, W, H, d, {}); common(r, 'white'); assert.equal(alpha(r, W, 150, 130), 0, 'hole cleared'); assert.deepEqual(r.box.map(v => Math.round(v / 4)), [38, 38, 220, 200].map(v => Math.round(v / 4)))
  r = removeBackground(px, W, H, d, {holes: false}); assert.equal(alpha(r, W, 150, 130), 255, 'hole kept when asked')
  r = removeBackground(px, W, H, d, {clicks: [[.5, .5]]}); assert.equal(alpha(r, W, 150, 130), 255, 'clicked area comes back'); assert.equal(alpha(r, W, 3, 3), 0)
  r = removeBackground(px, W, H, d, {clicks: [[.2, 60 / H], [.01, .01]]}); assert.equal(alpha(r, W, 60, 60), 0, 'clicked leftover cleared'); assert.equal(alpha(r, W, 205, 130), 255); assert.equal(alpha(r, W, 3, 3), 0, 'outside stays cleared')
}
common(removeBackground(...(p => [p, W, H, detect(p, W, H)])(scene(W, H, () => [244, 236, 214], art, 4)), {}), 'cream')
for (const [s, ox, oy, nz] of [[8, 0, 0, 0], [10.4, 3, 5, 5], [16, 2, 9, 3], [25.7, 11, 4, 4]]) { // checkerboards, whole and fractional squares
  const bg = (X, Y) => (Math.floor((X + ox) / s) + Math.floor((Y + oy) / s)) & 1 ? [204, 204, 204] : white
  const px = scene(W, H, bg, (X, Y) => art(X, Y) || (Math.abs(X - 240) < 26 && Math.abs(Y - 210) < 21 ? (Math.abs(X - 240) < 20 && Math.abs(Y - 210) < 15 ? white : blk) : null), nz), d = detect(px, W, H)
  assert.ok(d.checker, `checker ${s} found`); const r = removeBackground(px, W, H, d, {})
  assert.equal(alpha(r, W, 3, 3), 0); assert.equal(alpha(r, W, 150, 130), 0, `checker ${s} hole`); assert.equal(alpha(r, W, 205, 130), 255)
  let kept = 0; for (let y = 198; y < 222; y++) for (let x = 224; x < 256; x++) if (alpha(r, W, x, y) > 200) kept++
  assert.ok(kept / (24 * 32) > .97, `checker ${s}: white artwork inside an outline kept (${kept}/768)`)
  let left = 0; for (let y = 0; y < 60; y++) for (let x = 100; x < W; x++) if (Math.hypot(x - 150, y - 130) > 74 && alpha(r, W, x, y) > 0) left++; assert.ok(left < 12, `checker ${s}: ${left} left`)
}
{ // graph paper: white with thin blue lines
  const px = scene(W, H, (X, Y) => X % 20 < 1.3 || Y % 20 < 1.3 ? [170, 200, 230] : white, art, 3), d = detect(px, W, H), r = removeBackground(px, W, H, d, {}); common(r, 'grid'); assert.equal(alpha(r, W, 150, 130), 0, 'grid hole')
}
{ // a photo-like border is reported, not guessed
  const px = scene(W, H, (X, Y) => [X % 251, Y * .9 % 256, (X * 3 + Y * 5) % 256], () => null); assert.ok(detect(px, W, H).cover < .6) }
{ const px = new Uint8ClampedArray(W * H * 4); assert.ok(detect(px, W, H).transparent) }
console.log('background remover good')
