// Rust code (rust/src/lib.rs, compiled to fast.wasm) for the heavy pixel work.
let X = null
export async function loadFast(bytes) { X = (await WebAssembly.instantiate(await bytes, {})).instance.exports }
/** runs f with the arrays copied into wasm memory; returns the first ones copied back */
function call(arrays, back, f) {
  const A = arrays.map(a => [X.alloc(a.byteLength), a])
  try {
    const put = () => { for (const [p, a] of A) new Uint8Array(X.memory.buffer, p, a.byteLength).set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)) }
    put(); f(...A.map(q => q[0])); return A.slice(0, back).map(([p, a]) => new a.constructor(X.memory.buffer.slice(p, p + a.byteLength)))
  } finally { for (const [p, a] of A) X.dealloc(p, a.byteLength) }
}
const flat = cs => new Float32Array(cs.flat())
/** px RGBA; from, to: lists of [r,g,b] */
export const inks = (px, from, to) => call([px, flat(from), flat(to)], 1, (p, f, t) => X.inks(p, px.length / 4, f, t, from.length))[0]
/** px RGBA of the artwork, pal = thread colours [[r,g,b]], ppc = pixels per cm, puff, angle in degrees */
export function stitch(px, w, h, pal, ppc, puff, angle, quick) {
  const [st, data] = call([new Float32Array(8 + pal.length), px, flat(pal)], 2, (s, p, c) => X.stitch(p, w, h, c, pal.length, ppc, (puff ? 1 : 0) | (quick ? 2 : 0), angle, s))
  return {data, area: st[0], outline: st[1], thin: st[2], stitches: st[3], satin: st[4], areas: [...st.slice(8)]}
}
/** cloth colours of one panel after a dye or wash. p = the 21 numbers listed in rust/src/wash.rs */
export const wash = (w, h, p) => call([new Uint8ClampedArray(w * h * 4), new Float32Array(p)], 1, (o, q) => X.wash(o, w, h, q))[0]
/** px RGBA enlarged f times with clean edges. pal = its flat colours [[r,g,b]], or [] for a photo */
export const crisp = (px, w, h, f, pal) => call([new Uint8ClampedArray(w * h * f * f * 4), px, pal.length ? flat(pal) : new Float32Array(3)], 1, (o, p, c) => X.crisp(o, p, w, h, f, c, pal.length))[0]
