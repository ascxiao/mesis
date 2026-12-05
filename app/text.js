// Text artwork: layout, shapes, outline and block shadow, drawn to a picture. Colours are fixed inks, so recolouring and colourways work exactly as for images.
import {clamp} from './core.js'

/** fonts that come with the app (open licences, see fonts/README.md): name -> [file, look] */
export const FONTS = {Anton: 'anton', 'Bebas Neue': 'bebas-neue', 'Archivo Black': 'archivo-black', Oswald: 'oswald', Montserrat: 'montserrat', 'Alfa Slab One': 'alfa-slab-one', Graduate: 'graduate', 'Black Ops One': 'black-ops-one', 'Saira Stencil One': 'saira-stencil-one', Bungee: 'bungee', Righteous: 'righteous', Monoton: 'monoton', UnifrakturCook: 'unifrakturcook', 'Pirata One': 'pirata-one', Cinzel: 'cinzel', 'Playfair Display': 'playfair-display', Lobster: 'lobster', Pacifico: 'pacifico', Yellowtail: 'yellowtail', 'Permanent Marker': 'permanent-marker', 'Rock Salt': 'rock-salt', 'Rubik Wet Paint': 'rubik-wet-paint', 'Special Elite': 'special-elite', 'Space Mono': 'space-mono', 'Press Start 2P': 'press-start-2p'}
export const SHAPES = {none: 'Straight', arc: 'Arc', arch: 'Arch', bridge: 'Bridge', bulge: 'Bulge', rise: 'Rise', wave: 'Wave'}
export const ALIGN = {center: 'Centre', left: 'Left', right: 'Right'}
const INK = {fill: ['Text', '#161616'], line: ['Outline', '#ffffff'], shade: ['Shadow', '#b3392f']}
export const blankText = dark => ({s: 'YOUR TEXT', font: 'Anton', bold: false, italic: false, track: 0, lead: 100, align: 'center', shape: 'none', bend: 40, line: 0, shade: 0, sang: 45, fill: dark ? '#ffffff' : '#161616', ink2: dark ? '#161616' : '#ffffff', k: 1, cap: .7})
/** checks text that came from a file */
export function cleanText(t) {
  if (!t || typeof t.s !== 'string') return null
  const b = blankText(), n = (k, lo, hi) => Number.isFinite(t[k]) ? clamp(t[k], lo, hi) : b[k], hex = v => /^#[0-9a-f]{6}$/i.test(v)
  return {s: t.s.slice(0, 400), font: typeof t.font === 'string' && /^[^"'\\;{}<>]{1,80}$/.test(t.font) ? t.font : b.font, bold: !!t.bold, italic: !!t.italic, track: n('track', -30, 200), lead: n('lead', 40, 300), align: Object.hasOwn(ALIGN, t.align) ? t.align : b.align, shape: Object.hasOwn(SHAPES, t.shape) ? t.shape : 'none', bend: n('bend', -100, 100), line: n('line', 0, 30), shade: n('shade', 0, 60), sang: n('sang', -180, 180), fill: hex(t.fill) ? t.fill : b.fill, ink2: hex(t.ink2) ? t.ink2 : b.ink2, k: n('k', .001, 1000), cap: n('cap', .05, 3)}
}
/** the inks this text uses, for the Colour tab */
export const textInks = t => [{hex: t.fill, label: INK.fill[0], share: 1}, ...(t.line > 0 ? [{hex: t.ink2, label: INK.line[0], share: 1}] : []), ...(t.shade > 0 ? [{hex: INK.shade[1], label: INK.shade[0], share: 1}] : [])]
const fontOf = (t, px) => `${t.italic ? 'italic ' : ''}${t.bold ? '700 ' : ''}${px}px "${t.font}", sans-serif`
/** resolves when the font can be drawn */
export const loadFont = t => document.fonts.load(fontOf(t, 40), t.s || 'A').catch(() => [])
const marks = s => [...new Intl.Segmenter().segment(s)].map(q => q.segment)

/** draws the text as large as makes sense. t.sq < 1 squeezes the letters sideways (a long player name), before any bend. Returns {cv, em: pixels per em, cap: capital height in em} */
export function drawText(t, max = 3200) {
  const probe = new OffscreenCanvas(8, 8).getContext('2d'), E0 = 100, lines = (t.s.trim() ? t.s : ' ').replace(/\r/g, '').split('\n'); probe.font = fontOf(t, E0)
  const cap = probe.measureText('H').actualBoundingBoxAscent / E0 || .7
  const W0 = Math.max(...lines.map(s => { probe.letterSpacing = t.track + 'px'; return probe.measureText(s).width })), H0 = E0 * (1 + (lines.length - 1) * t.lead / 100)
  const sq = clamp(t.sq || 1, .3, 1), E = clamp(Math.floor(E0 * max / Math.max(W0 * sq, H0, 1)), 24, 1100), r = E / E0, step = E * t.lead / 100, gap = t.track / 100 * E, lw = t.line / 100 * E, sh = t.shade / 100 * E
  const ctx = new OffscreenCanvas(8, 8).getContext('2d'); ctx.font = fontOf(t, E)
  const width = s => { ctx.letterSpacing = gap + 'px'; return Math.max(1, (ctx.measureText(s).width - gap) * sq) }, wide = lines.map(width), W = Math.max(...wide)
  const a = Math.abs(t.bend) / 100, up = t.bend >= 0, arc = t.shape === 'arc' && a > .01, theta = arc ? a * 5.9 : 0, R = arc ? W / theta : 0
  /** pieces of text with where they sit, baseline centre */
  const runs = []
  lines.forEach((s, i) => {
    if (!arc) { const x = t.align === 'left' ? -W / 2 + wide[i] / 2 : t.align === 'right' ? W / 2 - wide[i] / 2 : 0; runs.push({s, x, y: i * step, rot: 0, w: wide[i]}); return }
    const rad = up ? R + (lines.length - 1 - i) * step : R + i * step, g = marks(s); let before = ''
    for (const c of g) { const x0 = before ? width(before) + gap * sq : 0, w = width(before + c) - x0; before += c; const ang = (x0 + w / 2 - wide[i] / 2) / Math.max(rad, E * .2); runs.push({s: c, x: Math.sin(ang) * rad, y: up ? -Math.cos(ang) * rad : Math.cos(ang) * rad, rot: up ? ang : -ang, w}) }
  })
  const pad = E * .6 + lw + sh, X = runs.map(q => q.x), Y = runs.map(q => q.y), ext = arc ? E : 0
  const x0 = Math.min(...runs.map(q => q.x - (arc ? E : q.w / 2))) - pad, x1 = Math.max(...runs.map(q => q.x + (arc ? E : q.w / 2))) + pad, y0 = Math.min(...Y) - E * 1.1 - pad - ext, y1 = Math.max(...Y) + E * .4 + pad + ext
  const k = Math.min(1, 8000 / Math.max(x1 - x0, y1 - y0)), A = new OffscreenCanvas(Math.ceil((x1 - x0) * k), Math.ceil((y1 - y0) * k)), x = A.getContext('2d')
  x.setTransform(k, 0, 0, k, -x0 * k, -y0 * k); x.font = fontOf(t, E); x.letterSpacing = arc ? '0px' : gap + 'px'; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.lineJoin = 'round'; x.miterLimit = 2
  const each = (dx, dy, f) => { for (const q of runs) { x.save(); x.translate(q.x + dx, q.y + dy); x.rotate(q.rot); x.scale(sq, 1); f(q.s, -q.w / 2 / sq); x.restore() } }
  const body = (dx, dy, c) => { x.fillStyle = x.strokeStyle = c; if (lw) { x.lineWidth = lw * 2; each(dx, dy, (s, w) => x.strokeText(s, w, 0)) } each(dx, dy, (s, w) => x.fillText(s, w, 0)) }
  if (sh) { const n = Math.max(2, Math.min(90, Math.ceil(sh * k / 1.5))), g = t.sang * Math.PI / 180; for (let i = n; i > 0; i--) body(Math.cos(g) * sh * i / n, Math.sin(g) * sh * i / n, INK.shade[1]) }
  if (lw) body(0, 0, t.ink2)
  x.fillStyle = t.fill; each(0, 0, (s, w) => x.fillText(s, w, 0))
  const warped = arc || t.shape === 'none' || t.shape === 'arc' || !t.bend ? A : warp(A, t.shape, t.bend / 100, E * k)
  return {cv: crop(warped), em: E * k, cap}
}
/** bends a picture column by column */
function warp(A, shape, b, E) {
  const W = A.width, H = A.height, span = W * .2 * Math.abs(b) + E, B = new OffscreenCanvas(W, Math.ceil(H + span * 2)), x = B.getContext('2d'); x.imageSmoothingQuality = 'high'
  for (let i = 0; i < W; i++) {
    const u = (i + .5) / W * 2 - 1, c = 1 - u * u; let dy = 0, s = 1, anchor = .5
    if (shape === 'arch') dy = -b * W * .18 * (c - .5)
    else if (shape === 'rise') dy = -b * W * .18 * u
    else if (shape === 'wave') dy = Math.sin(u * Math.PI) * b * E * .7
    else if (shape === 'bulge') s = b > 0 ? 1 + b * (c - .25) * 1.1 : 1 + b * .62 * (c - .1)
    else if (shape === 'bridge') { s = b > 0 ? 1 - b * .6 * c : 1 + b * .6 * (1 - c); anchor = .24 }      // flat top, curved underneath
    x.drawImage(A, i, 0, 1, H, i, span + dy + H * anchor * (1 - s), 1, H * s)
  }
  return B
}
/** cuts the empty edge off, so the size on the garment is the size of the ink */
function crop(c) {
  const d = new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer), W = c.width, H = c.height; let x0 = W, x1 = -1, y0 = H, y1 = -1
  for (let j = 0; j < H; j++) for (let i = 0, o = j * W; i < W; i++) if (d[o + i] >>> 24 > 8) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; y1 = j }
  if (x1 < x0) { x0 = y0 = 0; x1 = y1 = 7 }
  const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d').drawImage(c, -x0, -y0); return o
}
/** names and numbers: text with {name} or {number} in it */
export const FIELDS = ['name', 'number']
export const fillIn = (s, row) => s.replace(/\{(name|number)\}/gi, (_, k) => row?.[k.toLowerCase()] ?? '')
export const hasFields = s => /\{(name|number)\}/i.test(s)
/** "REYES, 10, M" lines -> [{name, number, size}] */
export const readRoster = t => t.split(/\r?\n/).map(l => l.split(/[,;\t]/).map(s => s.trim())).filter(a => a[0] || a[1]).slice(0, 200).map(([name = '', number = '', size = '']) => ({name: name.slice(0, 40), number: number.slice(0, 6), size: size.slice(0, 8)}))
/** what a print shop would trip over in the list of players: [text] */
export function rosterIssues(rows) {
  const r = [], by = {}, who = p => p.name || '#' + p.number
  for (const p of rows) if (p.number) (by[p.number] ||= []).push(who(p))
  for (const [n, a] of Object.entries(by)) if (a.length > 1) r.push(`Number ${n} is used ${a.length} times: ${a.join(', ')}`)
  for (const p of rows) if (p.number && !/^\d{1,3}$/.test(p.number)) r.push(`${who(p)}: the number "${p.number}" is not 1 to 3 digits`)
  for (const p of rows) if (/[#\d]/.test(p.name)) r.push(`"${p.name}": a number in the name, put it after a comma`)
  const none = rows.filter(p => !p.size); if (none.length && none.length < rows.length) r.push(`No size for ${none.map(who).join(', ')}`)
  return r
}
