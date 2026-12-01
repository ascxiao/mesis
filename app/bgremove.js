// Background remover for plain, checkerboard ("fake transparency") and line-grid backgrounds. Pure: works on RGBA arrays, tested by test.mjs.
const d2 = (px, i, c) => { const a = px[i] - c[0], b = px[i + 1] - c[1], e = px[i + 2] - c[2]; return a * a + b * b + e * e }
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
/** squared distance from a pixel to the line between two colours (covers blurred edges between squares or around grid lines) */
function seg2(px, i, A, B) {
  const v = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L = v[0] ** 2 + v[1] ** 2 + v[2] ** 2 || 1
  const t = Math.min(1, Math.max(0, ((px[i] - A[0]) * v[0] + (px[i + 1] - A[1]) * v[1] + (px[i + 2] - A[2]) * v[2]) / L))
  return (px[i] - A[0] - v[0] * t) ** 2 + (px[i + 1] - A[1] - v[1] * t) ** 2 + (px[i + 2] - A[2] - v[2] * t) ** 2
}
/** looks at the picture's border: {colors:[[r,g,b]..], cover, transparent, checker} */
export function detect(px, w, h) {
  const m = new Map(), band = Math.max(2, Math.min(24, Math.round(Math.min(w, h) * .02))); let n = 0, clear = 0
  const step = Math.max(1, Math.floor(Math.sqrt(w * h / 4e6)))
  const add = (x, y) => { const i = (y * w + x) * 4; n++; if (px[i + 3] < 128) { clear++; return } const k = px[i] >> 3 << 10 | px[i + 1] >> 3 << 5 | px[i + 2] >> 3; let e = m.get(k); if (!e) m.set(k, e = [0, 0, 0, 0]); e[0]++; e[1] += px[i]; e[2] += px[i + 1]; e[3] += px[i + 2] }
  for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) { if (y < band || y >= h - band) add(x, y); else { if (x < band || x >= w - band) add(x, y) } }
  if (clear / n > .5) return {colors: [], cover: 0, transparent: true, checker: null}
  const G = []
  for (const [c, r, g, b] of [...m.values()].sort((a, b) => b[0] - a[0])) { const q = [r / c, g / c, b / c], o = G.find(k => dist(k.c, q) < 14); if (o) o.n += c; else G.push({c: q, n: c}) }
  const top = G.sort((a, b) => b.n - a.n).slice(0, 3).filter((k, i) => i === 0 || k.n / (n - clear) > .03)
  let cs = top.map(k => k.c); if (cs.length === 3 && seg2(cs[2], 0, cs[0], cs[1]) < 200) cs = cs.slice(0, 2)      // third was only the blur between the first two
  const ok = i => cs.some(c => d2(px, i, c) < 900) || (cs.length > 1 && seg2(px, i, cs[0], cs[1]) < 600)
  let hit = 0, all = 0; for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) if (y < band || y >= h - band || x < band || x >= w - band) { all++; if (ok((y * w + x) * 4)) hit++ }
  return {colors: cs, cover: hit / all, transparent: false, checker: cs.length >= 2 ? fitChecker(px, w, h, cs[0], cs[1]) : null}
}
/** finds square size and offset of a checkerboard from the colour changes along the edges; null if it is not one */
function fitChecker(px, w, h, A, B) {
  const tol = Math.max(64, dist(A, B) ** 2 / 4), cls = (x, y) => { const i = (y * w + x) * 4, a = d2(px, i, A), b = d2(px, i, B); return Math.min(a, b) > tol ? -1 : a < b ? 0 : 1 }
  const axis = (len, at) => {       // at(line, p) -> class; returns {s, o} from the best-fitting lines
    const fits = []
    for (const line of at.lines) {
      const e = []; let last = -1, lastP = 0
      for (let p = 0; p < len; p++) { const c = at(line, p); if (c < 0) continue; if (last >= 0 && c !== last) e.push((lastP + p) / 2); last = c; lastP = p }
      if (e.length < 4) continue
      const gaps = e.slice(1).map((v, i) => v - e[i]).sort((a, b) => a - b); let s = gaps[gaps.length >> 1]; if (s < 2) continue
      let o = e[0], sx = 0, sy = 0, sxx = 0, sxy = 0, n = 0, j = 0      // number the edges by counting whole squares along the line, then fit a straight line
      for (let i = 0; i < e.length; i++) { if (i) { const g = (e[i] - e[i - 1]) / s; if (Math.abs(g - Math.round(g)) > .34) { j = NaN; break } j += Math.round(g) } n++; sx += j; sy += e[i]; sxx += j * j; sxy += j * e[i] }
      const D = n * sxx - sx * sx; if (Number.isNaN(j) || !D) continue
      s = (n * sxy - sx * sy) / D; o = (sy - s * sx) / n
      const good = e.filter(v => Math.abs(v - o - Math.round((v - o) / s) * s) < s * .2 + .6).length / e.length
      fits.push({s, o: ((o + .5) % s + s) % s, q: good * Math.min(e.length, 12)})
    }
    return fits.sort((a, b) => b.q - a.q)[0]
  }
  const linesOf = n => { const r = []; for (const f of [.004, .012, .025, .04, .5, .96, .975, .988, .996]) r.push(Math.min(n - 1, Math.max(0, Math.round(f * n)))); return [...new Set(r)] }
  const row = (y, x) => cls(x, y), col = (x, y) => cls(x, y); row.lines = linesOf(h); col.lines = linesOf(w)
  const fx = axis(w, row), fy = axis(h, col); if (!fx || !fy || fx.s / fy.s > 1.25 || fy.s / fx.s > 1.25) return null
  const cell = (x, y) => (Math.floor((x + .5 - fx.o) / fx.s) + Math.floor((y + .5 - fy.o) / fy.s)) & 1
  let same = 0, n = 0; const b = Math.max(2, Math.round(Math.min(w, h) * .02)), st = Math.max(1, Math.floor((w + h) / 1500))
  for (let y = 0; y < h; y += st) for (let x = 0; x < w; x += st) if (y < b || y >= h - b || x < b || x >= w - b) { const c = cls(x, y); if (c < 0) continue; n++; if (c === cell(x, y)) same++ }
  if (!n) return null; const q = same / n, flip = q < .5
  return Math.max(q, 1 - q) < .88 ? null : {sx: fx.s, sy: fy.s, ox: fx.o, oy: fy.o, first: flip ? [B, A] : [A, B], gap: dist(A, B)}
}
/**
 * Returns {data, removed, box}: a new RGBA array with the background transparent.
 * tol 0-100; holes: also clear enclosed areas; clicks: [x,y] points as 0-1 fractions: a cleared enclosed area comes back, a leftover area is cleared; det: result of detect()
 */
export function removeBackground(px, w, h, det, {tol = 30, holes = true, clicks = []} = {}) {
  const N = w * h, out = new Uint8ClampedArray(px), cs = [...det.colors], T = (6 + tol * .9) ** 2, ck = det.checker
  if (!cs.length && !clicks.length) return {data: out, removed: 0, box: [0, 0, w, h]}
  // 1. which pixels look like background
  const like = new Uint8Array(N), pair = det.colors.length > 1 ? [det.colors[0], det.colors[1]] : null, segT = T * .55
  for (let k = 0, i = 0; k < N; k++, i += 4) {
    if (px[i + 3] < 16) { like[k] = 1; continue }
    if (ck) {      // a checkerboard says which of its two colours belongs at each spot, so white artwork on a grey square is kept
      const x = k % w, y = k / w | 0, fx = (x + .5 - ck.ox) / ck.sx, fy = (y + .5 - ck.oy) / ck.sy, ix = Math.floor(fx), iy = Math.floor(fy), want = ck.first[(ix + iy) & 1]
      if (d2(px, i, want) < T) { like[k] = 1; continue }
      const ex = Math.min(fx - ix, ix + 1 - fx) * ck.sx, ey = Math.min(fy - iy, iy + 1 - fy) * ck.sy
      if (Math.min(ex, ey) < 1.6 && seg2(px, i, ck.first[0], ck.first[1]) < segT) like[k] = 1      // blur where two squares meet
      continue
    }
    for (const c of cs) if (d2(px, i, c) < T) { like[k] = 1; break }
    if (!like[k] && pair && seg2(px, i, pair[0], pair[1]) < segT) like[k] = 1
  }
  // 2. keep only what is joined to the border, plus enclosed areas when asked
  const mask = new Uint8Array(N), q = new Int32Array(N); let head = 0, tail = 0
  const push = k => { if (like[k] && !mask[k]) { mask[k] = 1; q[tail++] = k } }
  const run = () => { while (head < tail) { const k = q[head++], x = k % w; if (x) push(k - 1); if (x < w - 1) push(k + 1); if (k >= w) push(k - w); if (k < N - w) push(k + w) } }
  for (let x = 0; x < w; x++) { push(x); push(N - w + x) } for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1) } run()
  if (holes) {
    const minArea = Math.max(12, N * 2e-5)
    for (let k = 0; k < N; k++) if (like[k] && !mask[k]) {
      const from = tail; head = tail; push(k); run(); const area = tail - from; let keep = area < minArea
      if (!keep && (ck || pair)) {      // an enclosed area counts only if it shows the pattern too, otherwise it is plain white artwork
        const [A, B] = ck ? ck.first : pair
        let a = 0, b = 0; for (let j = from; j < tail; j++) { const i = q[j] * 4; d2(px, i, A) < d2(px, i, B) ? a++ : b++ }
        if (!ck) keep = Math.min(a, b) < area * .02
        else if (Math.min(a, b) < area * .12) {      // one square colour only: a small real hole, or white artwork broken up along the squares. Artwork is edged by the wrong square colour.
          let edge = 0, wrong = 0; for (let j = from; j < tail; j++) for (const n of [q[j] - 1, q[j] + 1, q[j] - w, q[j] + w]) if (!like[n]) { edge++; if (Math.min(d2(px, n * 4, A), d2(px, n * 4, B)) < T) wrong++ }
          keep = wrong > edge * .2
        }
      }
      if (keep) for (let j = from; j < tail; j++) mask[q[j]] = 2      // visited but kept
    }
    for (let k = 0; k < N; k++) if (mask[k] === 2) mask[k] = 0
  }
  const tints = []
  for (const [fx, fy] of clicks) {
    const k0 = Math.min(h - 1, fy * h | 0) * w + Math.min(w - 1, fx * w | 0), was = mask[k0], c = [px[k0 * 4], px[k0 * 4 + 1], px[k0 * 4 + 2]], seen = new Uint8Array(N), hit = k => was ? mask[k] : !mask[k] && d2(px, k * 4, c) < T
    let edge = false; head = tail = 0; const add = k => { if (!seen[k] && hit(k)) { seen[k] = 1; q[tail++] = k } }; add(k0)
    while (head < tail) { const k = q[head++], x = k % w; if (!x || x === w - 1 || k < w || k >= N - w) edge = true; if (x) add(k - 1); if (x < w - 1) add(k + 1); if (k >= w) add(k - w); if (k < N - w) add(k + w) }
    if (was && edge) continue      // that is the outside, not an enclosed area
    for (let j = 0; j < tail; j++) mask[q[j]] = was ? 0 : 1; if (!was) tints.push(c)
  }
  cs.push(...tints)
  // 3. clear, and turn the rim into soft edges: alpha from how far the pixel still is from the background towards the artwork inside it
  let removed = 0; for (let k = 0; k < N; k++) if (mask[k]) { out[k * 4 + 3] = 0; removed++ }
  const nearBg = (x, y, i) => { if (ck) { const c = [...ck.first].sort((a, b) => d2(px, i, a) - d2(px, i, b)); return c[0] } return cs.reduce((b, c) => d2(px, i, c) < d2(px, i, b) ? c : b) }
  for (let k = 0; k < N; k++) {
    if (mask[k]) continue; const x = k % w, y = k / w | 0; let rim = 0
    for (let r = 1; r <= 2 && !rim; r++) if ((x >= r && mask[k - r]) || (x < w - r && mask[k + r]) || (y >= r && mask[k - r * w]) || (y < h - r && mask[k + r * w])) rim = r
    if (!rim) continue
    const i = k * 4, bg = nearBg(x, y, i); let far = null, fd = -1      // the cleanest artwork colour close by
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = Y * w + X; if (mask[j]) continue; const D = d2(px, j * 4, bg); if (D > fd) { fd = D; far = j * 4 } }
    const fg = Math.sqrt(fd), a = fg < 20 ? 1 : Math.min(1, Math.sqrt(d2(px, i, bg)) / (fg * .96))
    if (a > .98) continue
    if (a < .05) { out[i + 3] = 0; continue }
    for (let c = 0; c < 3; c++) out[i + c] = (px[i + c] - (1 - a) * bg[c]) / a      // take the background tint out of the edge
    out[i + 3] = Math.round(px[i + 3] * a)
  }
  let x0 = w, y0 = h, x1 = 0, y1 = 0; for (let k = 0; k < N; k++) if (out[k * 4 + 3] > 8) { const x = k % w, y = k / w | 0; if (x < x0) x0 = x; if (x >= x1) x1 = x + 1; if (y < y0) y0 = y; if (y >= y1) y1 = y + 1 }
  return {data: out, removed: removed / N, box: x1 > x0 ? [x0, y0, x1, y1] : [0, 0, w, h], empty: x1 <= x0}
}
