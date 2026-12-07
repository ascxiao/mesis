import {prepMeta, panelLabel, heightOf, hit, drag, moveLayer, fitLayer, presets, applyPreset, centreX, reframe, placement, palette, esc, fileSafe, csv, clamp, calc, otherSide, mirrorTo, bounds, repeatUnit, REPEATS, family, fitTo, otherStrap, setUnder, panelColors, freeSpot} from './core.js'
import {SIZES, garment, specRows, baseValues, fmtLen, FABRICS, METHODS, limitOf, edges, hasRib, partColors} from './specs.js'
import {createView, LIGHTS} from './view3d.js'
import {paintAtlas, paintPanel} from './paint.js'
import {techPack, blankPack, openItems, used, printName, fileKind, specCsvRows} from './techpack.js'
import {flat, pomMarks, svgWrap, sides, unfit} from './flats.js'
import {png} from './png.js'
import {icon, iconBtn, fillIcons, keepFocus} from './icons.js'
import {openPackEditor} from './packedit.js'
import {openBgDialog, backgroundOf, pixels} from './bgui.js'
import {colorPanel, HEX, toRgb} from './color.js'
import {loadFast, inks as recolor, stitch, crisp} from './fast.js'
import {encode} from './mp4.js'
import {numberFields} from './num.js'
import {commands, MAC} from './menu.js'
import {FONTS, SHAPES, ALIGN, blankText, cleanText, textInks, loadFont, drawText, fillIn, hasFields, readRoster} from './text.js'
import {FINISH, hasFx, paintFx, crack, clearFx} from './finish.js'
import {WASHES, SURFACES, newWash, cleanWash, clearWash} from './cloth.js'
import {batchDialog, rosterDialog, STORES} from './batch.js'
import {homePage} from './home.js'
import {tour, toured} from './tour.js'
import {splitter} from './split.js'
import {garmentPicker, ORDER as GARMENTS} from './picker.js'
if (MAC && /Electron/.test(navigator.userAgent)) document.documentElement.classList.add('mac')      // the desktop app on a Mac: room for the window buttons at the top left

const $ = id => document.getElementById(id), host = window.host, uid = () => crypto.randomUUID()
const savedLimits = () => { try { return cleanLimits(JSON.parse(localStorage.limits || '{}')) } catch { return {} } }, cleanLimits = o => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => k in METHODS && (v === null || (Array.isArray(v) && v.length === 2 && v.every(n => n > 0 && n < 500)))))
const blank = () => ({v: 1, garment: 'tee', lastBody: 'tee', colors: {base: '#e8e6e1', rib: null, cuff: null, hem: null, thread: null, cord: null, under: null, panels: {}, wash: null}, surface: 'auto', under: 'same', roster: '', bg: '#e4e3df', light: {p: 'studio', b: 1, a: 0}, limits: savedLimits(), layers: [], assets: {}, way: 'w1', ways: [{id: 'w1', name: 'Colorway 1', colors: {}, tints: {}, colorName: '', pantone: ''}],      // ways = saved sets of colors; the one in use is copied here on every change
  spec: {unit: 'cm', basis: 'retail', base: 'M', sizes: ['S', 'M', 'L', 'XL', '2XL'], rows: {}},
  info: {style: '', number: '', brand: '', season: '', designer: '', supplier: '', ...FABRICS.tee, colorName: '', pantone: '', label: '', care: '', packaging: '', notes: ''}, pack: blankPack()})
let P = blank(), meta, images = {}, proxies = {}, sel = null, panel = 'front', grid = false, flatMap, undoStack = [], redoStack = [], last = '', garments = [], filePath = null, savedSnap = ''
const view = createView($('stage')), big = document.createElement('canvas'), small = document.createElement('canvas')
big.width = big.height = Math.min(4096, view.maxTexture); small.width = small.height = 2048; for (const c of [big, small]) c.getContext('2d', {alpha: false})      // opaque + no sRGB conversion = straight GPU copy, 7 ms instead of 100
const lining = document.createElement('canvas'); lining.width = lining.height = 256; lining.getContext('2d', {alpha: false})      // inside of the fabric: panel colors, no prints
const shrink = img => { const k = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight)); return createImageBitmap(img, {resizeWidth: Math.max(1, Math.round(img.naturalWidth * k)), resizeHeight: Math.max(1, Math.round(img.naturalHeight * k)), resizeQuality: 'high'}) }
const proxy = async (id, img) => { proxies[id] = await shrink(img); images[id] = img }
const layer = () => P.layers.find(l => l.id === sel), also = new Set(), picked = () => P.layers.filter(l => l.id === sel || also.has(l.id)), one = id => { sel = id; also.clear() }      // sel = the main selected layer, also = the others
/** add or take away one layer from the selection */
function toggle(id) { if (id === sel) { const n = [...also].pop() || null; also.delete(n); sel = n } else if (also.has(id)) also.delete(id); else { if (sel) also.add(sel); sel = id } }

// ---------- messages
let mt; function say(t, bad, action) { const m = $('msg'); m.replaceChildren(Object.assign(document.createElement('span'), {textContent: t})); m.className = 'on' + (bad ? ' bad' : ''); if (bad) m.insertAdjacentHTML('afterbegin', icon('warn')); if (action) { const b = document.createElement('button'); b.textContent = action[0]; b.onclick = () => { m.className = ''; action[1]() }; m.append(b) } clearTimeout(mt); mt = setTimeout(() => m.className = '', action ? 12000 : bad ? 7000 : 2600) }
const tell = (p, what) => p.catch(e => { console.error(e); say(`${what}: ${e.message}`, true) })
addEventListener('unhandledrejection', e => say(e.reason?.message || 'Something went wrong', true))

// ---------- drawing
let raf = 0, want = {}
function redraw(o = {}) { Object.assign(want, {live: !!o.live}); raf ||= requestAnimationFrame(() => { raf = 0; paint(want.live) }) }
const tol3d = () => Math.max(.3, Math.min(meta.panels[panel]?.w || 50, (meta.panels[panel]?.h || 50) * 6, 60) * .016)
const colsOf = c => partColors(P.garment, c)
const dyes = new Map()      // recolored copies of artwork, one small and one full size per layer
const recolors = l => l.tint || Object.keys(l.inks || {}).length, worn = l => l.finish === 'crack' && !l.stitch, dyedLayer = l => recolors(l) || l.stitch || worn(l)
const canvasOf = (img, w, h) => { const c = new OffscreenCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h))), x = c.getContext('2d', {willReadFrequently: true}); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height); return c }
const rgbs = cs => cs.map(c => toRgb(c.hex)), inkCache = new WeakMap(), inksOf = l => { if (l.text) return textInks(l.text); const i = proxies[l.asset]; if (!i) return []; if (!inkCache.has(i)) inkCache.set(i, colorsOf(i, 8).colors); return inkCache.get(i) }      // the colors found in a picture
/** artwork after recoloring, before any stitching */
function tinted(l, img, full) {
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, up = full && /svg/.test(P.assets[l.asset].mime) ? Math.max(1, 3000 / Math.max(w, h)) : Math.min(1, 6000 / Math.max(w, h)), c = canvasOf(img, w * up, h * up), x = c.getContext('2d')
  if (l.tint) { x.globalCompositeOperation = 'source-in'; x.fillStyle = l.tint; x.fillRect(0, 0, c.width, c.height) }
  else if (recolors(l)) { const D = x.getImageData(0, 0, c.width, c.height), from = inksOf(l); x.putImageData(new ImageData(recolor(D.data, rgbs(from), from.map(q => toRgb(l.inks[q.hex] || q.hex))), c.width, c.height), 0, 0) }
  return c
}
function sewn(l, c, full) {      // thread needs real size: pixels per cm on the garment
  const h = l.w * c.height / c.width, ppc = Math.min(56, (full ? 1500 : 700) / Math.max(l.w, h)), s = canvasOf(c, Math.max(8, l.w * ppc), Math.max(8, h * ppc)), x = s.getContext('2d'), D = x.getImageData(0, 0, s.width, s.height), pal = l.tint ? {colors: [{hex: l.tint}], flat: true} : palette(D.data, 8)
  if (!pal.colors.length) return s
  const r = stitch(D.data, s.width, s.height, rgbs(pal.colors), s.width / l.w, l.stitch === 'puff', l.angle ?? 35, !full); x.putImageData(new ImageData(r.data, s.width, s.height), 0, 0); s.sew = {stitches: r.stitches, thin: r.thin, area: r.area, flat: pal.flat, colors: pal.colors}; return s
}
/** how many times to enlarge a small file so it stays sharp at its size on the garment; 1 = it is fine as it is */
function enlarge(l) {
  const i = images[l.asset], a = P.assets[l.asset]; if (!i || !a || l.crisp === false || l.stitch || /svg/.test(a.mime)) return 1
  const w = i.naturalWidth || i.width, h = i.naturalHeight || i.height, ppc = Math.min(w / l.w, h / heightOf(l, P.assets)); if (ppc >= 74) return 1
  let f = Math.min(8, Math.ceil(104 / ppc)); while (f > 1 && w * h * f * f > 1.2e7) f--; return f
}
const enlarged = new Map()
function crispOf(l, img, f) {
  const had = enlarged.get(l.asset); if (had?.img === img && had.f === f) return had.cv
  const c = canvasOf(img, img.naturalWidth || img.width, img.naturalHeight || img.height), D = c.getContext('2d').getImageData(0, 0, c.width, c.height), pal = l.text ? {colors: textInks(l.text), flat: true} : palette(D.data, 8), o = new OffscreenCanvas(c.width * f, c.height * f)
  o.getContext('2d').putImageData(new ImageData(crisp(D.data, c.width, c.height, f, pal.flat ? rgbs(pal.colors) : []), o.width, o.height), 0, 0); enlarged.set(l.asset, {img, f, cv: o}); if (enlarged.size > 12) enlarged.delete(enlarged.keys().next().value); return o
}
function dye(l, img, full, fine) {
  const f = full && fine ? enlarge(l) : 1; if (f > 1) img = crispOf(l, img, f)
  const k = l.id + (full ? '/full' : ''), key = JSON.stringify([l.tint, l.tint ? 0 : l.inks, l.stitch, l.stitch && l.angle, (l.stitch || worn(l)) && full && Math.round(l.w * 10), worn(l)]), had = dyes.get(k); if (had?.img === img && had.key === key) return had.cv
  let cv = recolors(l) ? tinted(l, img, full) : null; if (l.stitch) cv = sewn(l, cv || img, full); if (worn(l)) { const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, k = Math.min(1, 3600 / Math.max(w, h)); cv = crack(cv || canvasOf(img, w * k, h * k), l.w) } cv ||= img; dyes.set(k, {img, key, cv}); return cv
}
/** the design as drawn: recolored and embroidered layers point at their changed picture */
function dyed(Q, fine) {
  const own = l => images[l.asset] && (dyedLayer(l) || (fine && enlarge(l) > 1))
  if (!Q.layers.some(own)) return {P: Q, images, proxies}
  const im = Object.create(images), px = Object.create(proxies), assets = Object.create(Q.assets)
  return {P: {...Q, assets, layers: Q.layers.map(l => { if (!own(l)) return l; const k = l.asset + '~' + l.id; assets[k] = Q.assets[l.asset]; Object.defineProperty(im, k, {get: () => dye(l, images[l.asset], true, fine)}); Object.defineProperty(px, k, {get: () => dye(l, proxies[l.asset])}); return {...l, asset: k} })}, images: im, proxies: px}
}
let fv = {id: '', z: 1, x: 0, y: 0}      // how the flat panel is zoomed and slid
/** zooms the flat panel; the point px, py on the canvas stays where it is */
function zoomFlat(to, px, py) {
  if (!flatMap || $('tab-art').hidden) return; const z = clamp(to, 1, 40), W = flatMap.W, H = flatMap.H; px ??= W / 2; py ??= H / 2; const r = z / fv.z
  fv.x = z === 1 ? 0 : (px - W / 2) - ((px - W / 2) - fv.x) * r; fv.y = z === 1 ? 0 : (py - H / 2) - ((py - H / 2) - fv.y) * r; fv.z = z; slideFlat(0, 0)
}
/** slides the flat panel, never so far that it leaves the view */
function slideFlat(dx, dy) { const p = meta?.panels[panel]; if (!p || !flatMap) return; const X = Math.max(0, (p.w * flatMap.k0 * fv.z + flatMap.W) / 2 - 60), Y = Math.max(0, (p.h * flatMap.k0 * fv.z + flatMap.H) / 2 - 60); fv.x = clamp(fv.x + dx, -X, X); fv.y = clamp(fv.y + dy, -Y, Y); redraw() }
function zoomToSel() { const l = layer(), p = l && meta.panels[l.panel]; if (!p?.printable || !flatMap) return; panel = l.panel; const b = bounds(l, heightOf(l, P.assets)), cx = (b[0] + b[2]) / 2 - (p.box[0] + p.box[2]) / 2, cy = (b[1] + b[3]) / 2 - (p.box[1] + p.box[3]) / 2, k0 = Math.min((flatMap.W - 52) / p.w, (flatMap.H - 52) / p.h), z = clamp(Math.min(flatMap.W * .72 / (b[2] - b[0]), flatMap.H * .72 / (b[3] - b[1])) / k0, 1, 40); fv = {id: meta.name + '/' + panel, z, x: -cx * k0 * z, y: cy * k0 * z}; ui(); redraw() }
let fxBuf = {}
/** the shine and height of the prints; size = how fine */
function finishes(D, size) {
  if (!hasFx(D.P)) return view.fx(null)
  const [a, b] = fxBuf[size] ||= [0, 1].map(() => { const c = document.createElement('canvas'); c.width = c.height = size; c.getContext('2d', {alpha: false}); return c })
  paintFx(a, b, D.P, meta, size > 2048 ? D.images : D.proxies); view.fx(a, b, meta.atlas_cm)
}
let fineT = 0
const huge = document.createElement('canvas'); huge.width = huge.height = 1
/** once nothing has changed for a moment: full detail, with small artwork enlarged cleanly */
function refine() {
  const need = Math.min(8192, view.maxTexture, Math.ceil((meta?.atlas_cm || 0) * 70 / 1024) * 1024)
  if (!meta || (!P.layers.some(l => l.visible && enlarge(l) > 1) && (need <= big.width || !P.layers.some(l => l.visible)))) return
  if (need > big.width && huge.width !== need) { huge.__tex?.dispose(); delete huge.__tex; huge.width = huge.height = need; huge.getContext('2d', {alpha: false}) }
  try { paint(false, need > big.width ? huge : big) } catch (e) { console.warn(e); paint(false, big) }
}
/** the underside parts of a lanyard can only be used when they have their own look */
function syncUnder() { if (!meta?.panels.inside_l) return; setUnder(meta, P.under === 'own'); if (!meta.panels[panel]?.printable) panel = Object.keys(meta.panels).find(n => meta.panels[n].printable) }
function setUnderside(own) { P.under = own ? 'own' : 'same'; syncUnder(); if (own) { panel = 'inside_l'; if (layer()?.panel !== panel) one(null); view.look(180) } commit() }
function paint(live, fine) {
  if (!meta) return; syncUnder()
  clearTimeout(fineT); if (!live && !fine && !busy && !wanted) fineT = setTimeout(refine, 320)
  const cv = fine || (live ? small : big), D = dyed(P, !!fine), im = live ? D.proxies : D.images
  if (!live) paintAtlas(lining, P, meta, {})
  paintAtlas(cv, D.P, meta, im, {sel, also, grid, tol: tol3d()})
  view.surface(P.surface, meta.atlas_cm); view.material(cv, colsOf(P.colors), live ? null : lining); finishes(D, fine ? Math.min(4096, view.maxTexture) : 2048)
  if (!live && layer()?.stitch) propValues()      // the stitch numbers are known once it is sewn
  if (!$('tab-art').hidden) { const id = meta.name + '/' + panel; if (fv.id !== id) fv = {id, z: 1, x: 0, y: 0}; flatMap = paintPanel($('flat'), D.P, meta, fv.z > 1.6 && !live ? D.images : D.proxies, panel, sel, also, layer() && !layer().repeat && limitOf(layer(), P), fv); $('zfit').textContent = Math.round(fv.z * 100) + '%'; $('zsel').disabled = layer()?.panel !== panel }
}
new ResizeObserver(() => redraw()).observe($('flat'))

// ---------- history
const keepWay = () => Object.assign(P.ways.find(w => w.id === P.way), {colors: structuredClone(P.colors), tints: Object.fromEntries(P.layers.filter(l => l.tint).map(l => [l.id, l.tint])), inks: Object.fromEntries(P.layers.filter(l => Object.keys(l.inks || {}).length).map(l => [l.id, {...l.inks}])), colorName: P.info.colorName, pantone: P.info.pantone})
const artInks = l => inksOf(P.layers.find(q => q.id === l.id) || l)      // a tech pack layer may carry a recolored copy of the picture
const asWay = w => ({...P, colors: w.colors, layers: P.layers.map(l => ({...l, tint: w.tints[l.id] || null, inks: w.inks?.[l.id] || {}}))})      // the design in another colorway, without switching to it
function useWay(id) { keepWay(); loadWay(id); commit() }
function loadWay(id) { const w = P.ways.find(q => q.id === id); P.way = id; P.colors = structuredClone(w.colors); for (const l of P.layers) { l.tint = w.tints[l.id] || null; l.inks = {...w.inks?.[l.id]} } P.info.colorName = w.colorName; P.info.pantone = w.pantone }
function addWay() { keepWay(); let n = P.ways.length + 1; while (P.ways.some(w => w.name === 'Colorway ' + n)) n++; const w = {...structuredClone(P.ways.find(q => q.id === P.way)), id: uid().slice(0, 8), name: 'Colorway ' + n, colorName: '', pantone: ''}; P.ways.push(w); loadWay(w.id); commit() }
function delWay(id) { if (P.ways.length < 2) return; const i = P.ways.findIndex(w => w.id === id), name = P.ways[i].name; P.ways.splice(i, 1); if (P.way === id) loadWay(P.ways[Math.max(0, i - 1)].id); commit(); say(name + ' deleted', false, ['Undo', () => $('undo').click()]) }
const snap = () => { keepWay(); return JSON.stringify({...P, assets: undefined}) }
let at
const pristine = () => last === savedSnap
const flush = () => { clearTimeout(at); at = 0; return host.autosave(serialize()) }
const typing = () => host.dirty(true)      // something is being typed but not committed yet
const finishTyping = () => { document.querySelector('#packdlg iframe')?.contentDocument?.activeElement?.blur?.(); document.activeElement?.blur?.(); commit(true) }
window.flush = () => { finishTyping(); return flush() }      // the window asks for this before it closes
function touched() { host.dirty(!pristine()); clearTimeout(at); at = setTimeout(() => { at = 0; host.autosave(serialize()).catch(e => say('Autosave failed: ' + e.message, true)) }, 1200) }
function commit(noUi) {
  const s = snap(); if (s === last) return; undoStack.push(last); if (undoStack.length > 200) undoStack.shift(); redoStack = []; labels.set(s, describe(JSON.parse(last), JSON.parse(s))); last = s
  touched(); noUi ? (undoUi(), docUi(), historyUi()) : ui(); redraw()
}
const undoUi = () => { $('undo').disabled = !undoStack.length; $('redo').disabled = !redoStack.length }
async function travel(from, to, n = 1) { if (!from.length) return; for (; n > 0 && from.length; n--) { to.push(last); last = from.pop() } const a = P.assets, g = P.garment; P = {...JSON.parse(last), assets: a}; for (const i of also) if (!P.layers.some(l => l.id === i)) also.delete(i); if (!layer()) sel = null; view.light(P.light); if (P.garment !== g) await setGarment(P.garment, true); backdrop(); touched(); ui(); redraw() }
const serialize = () => { const ids = new Set([...P.layers.map(l => l.asset), ...P.pack.pages.map(p => p.asset)]); for (const id of ids) if (P.assets[id]?.from) ids.add(P.assets[id].from)
  return JSON.stringify({...P, assets: Object.fromEntries(Object.entries(P.assets).filter(([k]) => ids.has(k)))}) }

const labels = new Map()      // snapshot -> what made it
const MOVED = {panel: 'Move', x: 'Move', y: 'Move', w: 'Resize', rot: 'Rotate', flip: 'Mirror', opacity: 'Opacity of', visible: 'Show or hide', locked: 'Lock or unlock', tint: 'Recolor', inks: 'Recolor', fit: 'Fit of', span: 'Fit of', turn: 'Fit of', sy: 'Fit of', crisp: 'Sharpness of', stitch: 'Finish of', finish: 'Finish of', text: 'Edit text of', angle: 'Stitch angle of', repeat: 'Repeat of', method: 'Method of', pantone: 'Pantone of', note: 'Note on', name: 'Rename', asset: 'Background of'}
function describe(a, b) {
  const same = (x, y) => JSON.stringify(x) === JSON.stringify(y)
  if (a.garment !== b.garment) return 'Change to ' + garment(b.garment).label.toLowerCase()
  if (a.ways.length !== b.ways.length) return b.ways.length > a.ways.length ? 'Add colorway' : 'Delete colorway'
  if (a.way !== b.way) return 'Switch to ' + b.ways.find(w => w.id === b.way)?.name
  if (!same(a.ways.map(w => w.name), b.ways.map(w => w.name))) return 'Rename colorway'
  const A = new Map(a.layers.map(l => [l.id, l])), B = new Map(b.layers.map(l => [l.id, l])), add = b.layers.filter(l => !A.has(l.id)), gone = a.layers.filter(l => !B.has(l.id)), names = L => L.length > 1 ? L.length + ' images' : L[0].name
  if (add.length) return 'Add ' + names(add); if (gone.length) return 'Delete ' + names(gone)
  const ch = b.layers.filter(l => !same(l, A.get(l.id))); if (ch.length) { const k = Object.keys(MOVED).find(k => !same(ch[0][k], A.get(ch[0].id)[k])); if (k) return MOVED[k] + ' ' + names(ch) }
  if (!same(a.layers.map(l => l.id), b.layers.map(l => l.id))) return 'Reorder layers'
  if (!same(a.colors, b.colors)) { const N = {base: 'Body', rib: 'Rib', cuff: edges(b.garment).cuff?.label, hem: edges(b.garment).hem?.label, thread: 'Stitching', cord: garment(b.garment).cord || 'Trim'}, k = Object.keys(N).find(k => (a.colors[k] || null) !== (b.colors[k] || null)); return k ? N[k] + ' color' : a.colors.under !== b.colors.under ? 'Underside color' : !same(a.colors.wash, b.colors.wash) ? 'Dye or wash' : 'Panel color' }
  for (const [k, t] of [['bg', 'Background color'], ['light', 'Lighting'], ['spec', 'Measurements'], ['info', 'Style details'], ['pack', 'Tech pack pages'], ['limits', 'Print limits'], ['surface', 'Fabric texture'], ['under', 'Underside'], ['roster', 'Names and numbers']]) if (!same(a[k], b[k])) return t
  return 'Edit'
}
function historyUi() {
  $('histsec').hidden = !undoStack.length && !redoStack.length; if (!$('histbox').open) return
  const all = [...undoStack, last, ...[...redoStack].reverse()], at = undoStack.length, ol = $('history')
  keepFocus(ol, () => ol.replaceChildren(...all.map((s, i) => { const li = el(`<li><button${i === at ? ' aria-current="true"' : i > at ? ' class="later"' : ''}>${esc(labels.get(s) || 'Opened')}</button></li>`); li.firstChild.onclick = () => i < at ? travel(undoStack, redoStack, at - i) : travel(redoStack, undoStack, i - at); return li }).reverse()))
  ol.querySelector('[aria-current]')?.scrollIntoView({block: 'nearest'})
}
$('histbox').ontoggle = () => historyUi()

// ---------- files
/** checks a design file before trusting it: it may come from anywhere */
function parse(text) {
  let d; try { d = JSON.parse(text.replace(/^\ufeff/, '')) } catch { throw Error('This is not a Mesis design file, or it is damaged') }
  const b = blank(); if (d?.v !== 1 || !Array.isArray(d.layers) || !d.assets || typeof d.assets !== 'object') throw Error('This is not a Mesis design file')
  const hex = v => HEX.test(v) ? v : null, n = (v, f, lo, hi) => Number.isFinite(v) ? clamp(v, lo, hi) : f, str = (v, m = 2000) => typeof v === 'string' ? v.slice(0, m) : ''
  const o = b; o.garment = garments.includes(d.garment) ? d.garment : 'tee'; o.bg = hex(d.bg) || b.bg; o.lastBody = garments.includes(d.lastBody) ? d.lastBody : family(o.garment) === 'body' ? o.garment : 'tee'
  const place = l => ({panel: /^\w+$/.test(l?.panel) ? l.panel : 'front', x: n(l?.x, 0, -200, 200), y: n(l?.y, -30, -200, 200), w: n(l?.w, 20, .05, 400), rot: n(l?.rot, 0, -360, 360), sy: n(l?.sy, 1, .005, 200), fit: l?.fit === 'cover' || l?.fit === 'stretch' ? l.fit : null, span: !!l?.span, turn: !!l?.turn})
  const cols = c => ({base: hex(c?.base) || b.colors.base, rib: hex(c?.rib), cuff: hex(c?.cuff), hem: hex(c?.hem), thread: hex(c?.thread), cord: hex(c?.cord), under: hex(c?.under), panels: Object.fromEntries(Object.entries(c?.panels || {}).filter(([k, v]) => /^\w+$/.test(k) && hex(v))), wash: cleanWash(c?.wash)})
  const inkMap = o => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, v]) => hex(k) && hex(v)).slice(0, 12))
  o.colors = cols(d.colors); o.light = {p: Object.hasOwn(LIGHTS, d.light?.p) ? d.light.p : 'studio', b: n(d.light?.b, 1, .4, 2.5), a: n(d.light?.a, 0, -90, 180)}; if (d.limits) o.limits = cleanLimits(d.limits); o.under = d.under === 'own' ? 'own' : 'same'; o.surface = Object.hasOwn(SURFACES, d.surface) ? d.surface : 'auto'; o.roster = str(d.roster, 8000)
  for (const [k, a] of Object.entries(d.assets)) if (/^[\w-]{1,40}$/.test(k) && k !== '__proto__' && a && /^data:image\/[\w.+-]+;base64,/.test(a.data) && !/["'<>\s]/.test(a.data) && a.w > 0 && a.h > 0) o.assets[k] = {name: str(a.name, 120), mime: a.data.slice(5, a.data.indexOf(';')), data: a.data, w: a.w, h: a.h, ...(typeof a.from === 'string' && Array.isArray(a.box) && a.box.length === 6 && a.box.every(Number.isFinite) && a.box[2] > a.box[0] && a.box[3] > a.box[1] ? {from: a.from, box: a.box} : {})}
  for (const a of Object.values(o.assets)) if (a.from && !Object.hasOwn(o.assets, a.from)) { delete a.from; delete a.box }
  o.layers = d.layers.filter(l => l && Object.hasOwn(o.assets, l.asset)).map(l => ({id: /^[\w-]{1,40}$/.test(l.id) ? l.id : uid(), asset: l.asset, name: str(l.name, 120), ...place(l), at: Object.fromEntries(Object.entries(l.at || {}).filter(([k]) => garments.includes(k)).map(([k, v]) => [k, place(v)])), flip: !!l.flip, opacity: n(l.opacity, 1, 0, 1), visible: l.visible !== false, locked: !!l.locked, tint: hex(l.tint), inks: inkMap(l.inks), stitch: l.stitch === 'puff' || l.stitch === 'flat' ? l.stitch : null, finish: Object.hasOwn(FINISH, l.finish) ? l.finish : null, text: cleanText(l.text), crisp: l.crisp !== false, angle: n(l.angle, 35, -180, 180), repeat: l.repeat && Object.hasOwn(REPEATS, l.repeat.type) ? {type: l.repeat.type, gx: n(l.repeat.gx, 0, -100, 100), gy: n(l.repeat.gy, 0, -100, 100), all: !!l.repeat.all} : null, method: str(l.method, 120), pantone: str(l.pantone, 200), note: str(l.note)}))
  const s = d.spec || {}; o.spec.unit = s.unit === 'in' ? 'in' : 'cm'; o.spec.basis = s.basis === 'model' ? 'model' : 'retail'; const z = SIZES.filter(x => s.sizes?.includes?.(x)); if (z.length) o.spec.sizes = z; o.spec.base = o.spec.sizes.includes(s.base) ? s.base : o.spec.sizes[0]
  const cleanRows = rows => { const out = {}; for (const [k, r] of Object.entries(rows || {})) if (/^\w+$/.test(k) && r) out[k] = Object.fromEntries(['v', 'g', 't'].filter(q => Number.isFinite(r[q])).map(q => [q, r[q]]).concat(r.s && typeof r.s === 'object' ? [['s', Object.fromEntries(SIZES.filter(z => Number.isFinite(r.s[z])).map(z => [z, r.s[z]]))]] : [])); return out }
  o.spec.rows = cleanRows(s.rows)
  for (const g of garments) if (s.saved?.[g]) o.spec.saved = {...o.spec.saved, [g]: cleanRows(s.saved[g])}
  const K = d.pack || {}, key = k => typeof k === 'string' && /^[\w\-/ .]{1,140}$/.test(k), arr = v => Array.isArray(v) ? v.slice(0, 500) : [], id = v => typeof v === 'string' && /^[\w-]{1,40}$/.test(v)
  for (const [k, t] of Object.entries(K.text || {})) if (key(k) && t && typeof t.v === 'string') o.pack.text[k] = {v: str(t.v, 4000), was: str(t.was, 4000)}
  for (const [k, r] of Object.entries(K.rows || {})) if (key(k) && r) o.pack.rows[k] = {del: arr(r.del).filter(key), add: arr(r.add).filter(a => id(a?.id)).map(a => ({id: a.id}))}
  o.pack.hide = arr(K.hide).filter(key); o.pack.order = arr(K.order).filter(key)
  o.pack.pages = arr(K.pages).filter(g => id(g?.id)).map(g => ({id: g.id, ...(typeof g.asset === 'string' && Object.hasOwn(o.assets, g.asset) ? {asset: g.asset} : {})})); o.pack.notes = arr(K.notes).filter(q => id(q?.id) && key(q.page)).map(q => ({id: q.id, page: q.page, x: n(q.x, 50, 0, 100), y: n(q.y, 50, 0, 400), tx: n(q.tx, 40, 0, 100), ty: n(q.ty, 40, 0, 400)}))
  for (const k in o.info) if (typeof d.info?.[k] === 'string') o.info[k] = str(d.info[k], 4000)
  const ids = new Set(), ways = arr(d.ways).slice(0, 40).filter(w => w && id(w.id) && !ids.has(w.id) && ids.add(w.id)).map(w => ({id: w.id, name: str(w.name, 60) || 'Colorway', colors: cols(w.colors), tints: Object.fromEntries(Object.entries(w.tints || {}).filter(([k, v]) => id(k) && hex(v))), inks: Object.fromEntries(Object.entries(w.inks || {}).filter(([k]) => id(k)).map(([k, v]) => [k, inkMap(v)])), colorName: str(w.colorName, 4000), pantone: str(w.pantone, 4000)}))
  if (ways.length) { o.ways = ways; o.way = ids.has(d.way) ? d.way : ways[0].id; if (o.way !== d.way) o.colors = structuredClone(ways[0].colors) }
  return o
}
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error('That image could not be read')); i.src = src })
async function adopt(d) {      // everything that can fail happens before the current design is replaced
  const im = {}, px = {}; await Promise.all(Object.entries(d.assets).map(async ([k, a]) => { try { const i = await loadImg(a.data); px[k] = await shrink(i); im[k] = i } catch { /* reported below */ } }))
  const lost = d.layers.filter(l => !im[l.asset]); d.layers = d.layers.filter(l => im[l.asset])
  P = d; images = im; proxies = px; one(null); dyes.clear(); enlarged.clear(); clearFx(); clearWash(); liveText = null; labels.clear(); view.light(P.light); await setGarment(P.garment, true); undoStack = []; redoStack = []; last = snap(); ui(); redraw(); backdrop(); if (lost.length) say(`${lost.length} image(s) in this design could not be read`, true)
}
const toDataUrl = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(f) })
async function removeBg(l) {
  const a = P.assets[l.asset], r = await openBgDialog(images[l.asset], P.colors.base); if (!r || !P.layers.includes(l)) return
  const id = uid(), img = await loadImg(await toDataUrl(r.blob)); P.assets[id] = {name: a.name.replace(/\.\w+$/, '') + ' no background.png', mime: 'image/png', data: img.src, w: r.w, h: r.h, from: l.asset, box: [...r.box, r.W, r.H]}; await proxy(id, img)
  reframe(l, r.box, r.W, r.H); l.asset = id; commit(); say('Background removed')
}
function restoreBg(l) { const a = P.assets[l.asset]; if (!Object.hasOwn(P.assets, a.from)) return; reframe(l, a.box.slice(0, 4), a.box[4], a.box[5], true); l.asset = a.from; commit() }
async function addFiles(files, spot) {
  await window.ready
  let hint = null
  for (const f of files) {
    if (!f.type.startsWith('image/')) { say(`${f.name || 'That file'} is not an image. Use PNG, JPG, WebP or SVG.`, true); continue }
    let data = await toDataUrl(f); let img
    try {
      if (/svg/.test(f.type)) {      // give size-less SVGs a size, then load
        const doc = new DOMParser().parseFromString(await f.text(), 'image/svg+xml'), e = doc.documentElement, vb = (e.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number)
        const fix = k => { const v = e.getAttribute(k); return v && !/%/.test(v) && parseFloat(v) > 0 }
        if (!(fix('width') && fix('height')) && vb.length === 4 && vb[2] > 0) { e.setAttribute('width', vb[2]); e.setAttribute('height', vb[3]); data = await toDataUrl(new Blob([new XMLSerializer().serializeToString(doc)], {type: 'image/svg+xml'})) }
      }
      img = await loadImg(data); if (!img.naturalWidth) throw Error('That image has no size')
    } catch (e) { say(`${f.name || 'Image'}: ${e.message}`, true); continue }
    const id = uid(), l = {id: uid(), asset: id, name: (f.name || 'Pasted image').replace(/\.\w+$/, ''), panel, x: 0, y: 0, w: 20, rot: 0, flip: false, opacity: 1, visible: true, locked: false, tint: null, inks: {}, stitch: null, finish: null, text: null, angle: 35, repeat: null, method: '', pantone: '', note: ''}
    P.assets[id] = {name: f.name || 'image.png', mime: f.type, data, w: img.naturalWidth, h: img.naturalHeight}; await proxy(id, img)
    if (spot) l.panel = panel = spot.panel
    const p = meta.panels[l.panel], q = presets(l.panel, p, meta.name); applyPreset(l, (q[1] || q[0])[1], P.assets)
    const maxH = p.h * .6, h = heightOf(l, P.assets); if (h > maxH) { l.w = Math.max(.05, l.w * maxH / h); const again = q[1] || q[0]; applyPreset(l, {...again[1], w: l.w}, P.assets) }
    if (spot) { l.x = spot.pt[0]; l.y = spot.pt[1] } else freeSpot(l, P.layers, meta, P.assets)
    P.layers.push(l); one(l.id)
    if (/png|jpe?g|webp|bmp|avif/.test(f.type) && !meta.panels.strap_l) {      // lanyard art fills the strap, its background is meant
      const t = backgroundOf(img); if (t) hint = [l, t] }
  }
  commit(); if (hint) say(`${hint[0].name} has ${hint[1]}`, false, ['Remove it', () => removeBg(hint[0])])
}

// ---------- text
let liveText = null      // the picture being retyped right now; a finished one is never changed, so undo can go back to it
const rosterRow = () => readRoster(P.roster)[0] || {name: 'NAME', number: '10'}, shown = (t, row) => hasFields(t.s) ? fillIn(t.s, row || rosterRow()) : t.s
const textName = t => t.s.replace(/\s+/g, ' ').trim().slice(0, 40) || 'Text'
function textAsset(t, max) { const r = drawText(t, max), w = r.cv.width, h = r.cv.height; let data = ''; return {r, asset: {name: 'text.png', mime: 'image/png', get data() { return data ||= r.cv.toDataURL() }, w, h}, k: r.em / w} }
/** draws a text layer again; its letters keep their real size */
function retype(l, patch = {}, row) {
  const was = l.text, t = l.text = {...was, ...patch}, q = textAsset({...t, s: shown(t, row)}, clamp(l.w * 100, 2200, 6400)), ratio = was.k / q.k
  if (liveText !== l.asset) l.asset = liveText = uid()
  t.k = q.k; t.cap = q.r.cap; l.w = clamp(l.w * ratio, .05, 150); for (const g in l.at || {}) l.at[g] = {...l.at[g], w: clamp(l.at[g].w * ratio, .05, 150)}
  if (l.name === textName(was)) l.name = textName(t)
  P.assets[l.asset] = q.asset; images[l.asset] = q.r.cv; const k = Math.min(1, 900 / Math.max(q.asset.w, q.asset.h)); proxies[l.asset] = canvasOf(q.r.cv, q.asset.w * k, q.asset.h * k)
}
/** keeps the finished text: the big canvas becomes an ordinary picture the browser may unload */
function keepText(id) { liveText = null; const a = P.assets[id]; if (!a) return; loadImg(a.data).then(i => { P.assets[id] = {name: a.name, mime: a.mime, data: a.data, w: a.w, h: a.h}; if (images[id]) images[id] = i }) }
async function addText() {
  await window.ready; const dark = toRgb(P.colors.panels[panel] || P.colors.base).reduce((s, v, i) => s + v * [.3, .59, .11][i], 0) < 120, t = blankText(dark); await loadFont(t)
  const q = textAsset(t), id = uid(), l = {id: uid(), asset: id, name: textName(t), panel, x: 0, y: 0, w: 20, rot: 0, flip: false, opacity: 1, visible: true, locked: false, tint: null, inks: {}, stitch: null, finish: null, text: {...t, k: q.k, cap: q.r.cap}, angle: 35, repeat: null, method: '', pantone: '', note: ''}
  P.assets[id] = q.asset; await proxy(id, await loadImg(q.asset.data)); const p = meta.panels[panel], s = presets(panel, p, meta.name), m = (s[1] || s[0])[1]; applyPreset(l, {...m, w: Math.min(m.w, p.w * .7)}, P.assets); const maxH = p.h * .5; if (heightOf(l, P.assets) > maxH) l.w *= maxH / heightOf(l, P.assets)
  freeSpot(l, P.layers, meta, P.assets); P.layers.push(l); one(l.id); if ($('tab-art').hidden) showTab('art'); commit(); editText()
}
function editText() { if (!layer()?.text) return; document.body.classList.remove('bare'); if ($('tab-art').hidden) showTab('art'); const b = $('props').querySelector('textarea'); b?.focus(); b?.select() }
let localFonts = null
async function findFonts() { try { localFonts = [...new Set((await queryLocalFonts()).map(f => f.family))].sort((a, b) => a.localeCompare(b)) } catch { localFonts = []; say('The fonts on this computer could not be listed', true) } }
/** controls of a text layer, above the size and position */
function textProps(l) {
  const t = l.text, opt = (v, n, on, css = '') => `<option value="${esc(v)}"${on ? ' selected' : ''}${css}>${esc(n)}</option>`, css = f => ` style="font-family:'${esc(f)}'"`, own = !Object.hasOwn(FONTS, t.font)
  const rng = (k, lo, hi, label, step = 1) => `<label>${label}<input class="num" data-t="${k}" data-step="${step}" data-min="${lo}" data-max="${hi}" inputmode="decimal" value="${r1(t[k])}"></label>`
  const b = el(`<div class="textbox"><textarea rows="2" maxlength="400" aria-label="Text" spellcheck="false" placeholder="Type here">${esc(t.s)}</textarea>
   <div class="f"><label class="w2">Font<select data-t="font"><optgroup label="In the app">${Object.keys(FONTS).map(f => opt(f, f, f === t.font, css(f))).join('')}</optgroup>${localFonts?.length ? `<optgroup label="On this computer">${localFonts.map(f => opt(f, f, f === t.font, css(f))).join('')}</optgroup>` : own ? `<optgroup label="On this computer">${opt(t.font, t.font, true)}</optgroup>` : ''}${localFonts ? '' : '<option value="*more">Show fonts on this computer…</option>'}</select></label><label>Letter height, ${unit()}<input class="num" data-k="cap" data-step="0.1" data-min="0.1" inputmode="decimal"></label>
   ${rng('track', -30, 200, 'Spacing')}${rng('lead', 40, 300, 'Line spacing', 5)}<label>Align<select data-t="align">${Object.entries(ALIGN).map(([k, n]) => opt(k, n, k === t.align)).join('')}</select></label>
   <label>Shape<select data-t="shape">${Object.entries(SHAPES).map(([k, n]) => opt(k, n, k === t.shape)).join('')}</select></label>${t.shape === 'none' ? '' : rng('bend', -100, 100, 'Bend', 5)}${rng('line', 0, 30, 'Outline')}${rng('shade', 0, 60, 'Shadow')}${t.shade ? rng('sang', -180, 180, 'Shadow angle', 15) : ''}</div>
   <div class="row"><button type="button" data-b="bold" aria-pressed="${t.bold}"><b>Bold</b></button><button type="button" data-b="italic" aria-pressed="${t.italic}"><i>Italic</i></button><span class="grow"></span><button type="button" id="roster" title="Make one for every player">Names and numbers…</button></div></div>`)
  const go = async (patch, done) => { if (patch.font || 'bold' in patch || 'italic' in patch) await loadFont({...l.text, ...patch}); if (!P.layers.includes(l)) return; retype(l, patch); if (done) { const id = l.asset; commit(); keepText(id) } else { typing(); redraw({live: true}); propValues() } }
  const ta = b.querySelector('textarea'); ta.oninput = () => go({s: ta.value}); ta.onchange = () => { const id = l.asset; if (liveText === id) { commit(true); layersUi(); keepText(id); propValues(null, true) } }
  for (const n of b.querySelectorAll('select[data-t]')) n.onchange = async () => { if (n.value === '*more') { await findFonts(); return keepFocus($('props'), props) } go({[n.dataset.t]: n.value}, true) }
  for (const n of b.querySelectorAll('input[data-t]')) { const val = () => { const v = calc(n.value, 'cm'); return v === null ? null : clamp(v, +n.dataset.min, +n.dataset.max) }; n.oninput = () => { const v = val(); if (v !== null) go({[n.dataset.t]: v}) }; n.onchange = () => { const v = val(); if (v === null) return props(); go({[n.dataset.t]: v}, true) } }
  for (const n of b.querySelectorAll('[data-b]')) n.onclick = () => go({[n.dataset.b]: !l.text[n.dataset.b]}, true)
  b.querySelector('#roster').onclick = () => tell(editRoster(), 'Could not open names and numbers')
  return b
}
async function editRoster() {
  const v = await rosterDialog(P.roster, P.layers.some(l => l.text && hasFields(l.text.s))); if (v === null) return
  P.roster = v; const L = P.layers.filter(l => l.text && hasFields(l.text.s)); for (const l of L) { await loadFont(l.text); liveText = null; retype(l); const id = l.asset; void P.assets[id].data; liveText = null; keepText(id) } commit()
}

// ---------- garment
let wanted = null, picker = null
async function setGarment(name, keep, still, quiet) {
  wanted = name
  $('stage').classList.add('busy'); $('loading').textContent = 'Loading ' + garment(name).label; try {
  const [m, ok] = await Promise.all([fetch(`../models/out/${name}.json`).then(r => r.json()), view.load(name)]); if (!ok || wanted !== name) return
  const first = !meta, old = P.garment; meta = prepMeta(m); setUnder(meta, P.under === 'own'); P.garment = name
  if (!keep && name !== old) { P.layers.forEach(l => { moveLayer(l, old, name, P.lastBody, meta, P.assets); if (l.fit) fitTo(l, meta, P.assets) }); if (family(name) === 'body') P.lastBody = name; if (garment(old).v !== garment(name).v || !garment(name).v) { (P.spec.saved ||= {})[old] = P.spec.rows; P.spec.rows = P.spec.saved[name] || {} } else delete P.spec.rows.ND; for (const k of ['fabric', 'gsm']) if (!P.info[k] || P.info[k] === FABRICS[old]?.[k]) P.info[k] = FABRICS[name]?.[k] || '' }
  if (!meta.panels[panel]?.printable) panel = Object.keys(meta.panels).find(n => meta.panels[n].printable)
  if (!still) view.look(0); if (!keep && !quiet) commit(); redraw() } finally { if (wanted === name) { wanted = null; $('stage').classList.remove('busy'); $('loading').textContent = '' } }
}

// ---------- pointer: same gestures on the 3D garment and the flat panel
function spot3d(e) {
  const h = view.pick(e); if (!h) return null
  const a = h.u * meta.atlas_cm, b = h.v * meta.atlas_cm
  for (const [n, p] of Object.entries(meta.panels)) if (p.printable || (/^inside_/.test(n) && !meta.ownUnder)) { const [x0, y0, x1, y1] = p.bbox_cm; if (a > x0 - .9 && a < x1 + .9 && b > y0 - .9 && b < y1 + .9) return {panel: p.printable ? n : n.replace('inside', 'strap'), pt: [a - p.offset_cm[0], b - p.offset_cm[1]]} }
  return null
}
const spotFlat = e => { const b = $('flat').getBoundingClientRect(); return flatMap && {panel, pt: flatMap.toCm(e.clientX - b.left, e.clientY - b.top)} }
function gestures(el, spot, tol, onMiss) {
  let g = null
  /** what is under the pointer; one artwork across both lanyard straps can be picked up on either */
  const grab = s => { let h = s && hit(P.layers, P.assets, s.panel, s.pt, sel, tol()); if (!h && s && /^(strap|inside)_[lr]$/.test(s.panel)) for (const turn of [false, true]) { const o = otherStrap(s, meta, turn), q = hit(P.layers.filter(l => l.span && !!l.turn === turn), P.assets, o.panel, o.pt, sel, tol()); if (q) return [o, q] } return [s, h] }
  el.addEventListener('pointerdown', e => {
    if (e.button || !meta) return
    const [s, h] = grab(spot(e))
    if (!h) { onMiss(s, e); return }
    e.stopPropagation(); el.setPointerCapture(e.pointerId); panel = s.panel
    if (h.mode === 'move' && (e.ctrlKey || e.metaKey || (e.shiftKey && !picked().includes(h.layer)))) { toggle(h.layer.id); ui(); redraw(); return }
    const many = h.mode === 'move' && picked().length > 1 && picked().includes(h.layer); if (many) { if (h.layer.id !== sel) toggle(h.layer.id), toggle(h.layer.id) } else one(h.layer.id)
    g = {move: drag(h.layer, h.mode, s.pt, n => centreX(meta.panels[n])), n: 0, l: h.layer, many, rest: many ? picked().filter(l => l !== h.layer && !l.locked && l.panel === h.layer.panel).map(l => [l, l.x - h.layer.x, l.y - h.layer.y]) : []}; ui(); redraw()
  }, true)
  el.addEventListener('pointermove', e => {
    if (!g) { if (!e.buttons && e.timeStamp - (el.__t || 0) > 60) { el.__t = e.timeStamp; const [s, h] = grab(meta && spot(e)); el.style.cursor = h ? {move: 'move', scale: 'nwse-resize', rotate: 'grab'}[h.mode] : ''; hint(HINTS[h ? h.mode : 'empty']); whereUi(s) } return }
    e.stopPropagation(); if (!P.layers.includes(g.l)) { g = null; return }      // deleted or undone mid-drag
    let s = spot(e); if (!s) return; if (g.l.span && s.panel !== g.l.panel && /^(strap|inside)_[lr]$/.test(s.panel)) s = otherStrap(s, meta, g.l.turn)
    g.n++; for (const q of [g.l, ...g.rest.map(r => r[0])]) q.fit = null      // moved by hand: no longer tied to the part
    g.move(s.panel, s.pt, {shift: e.shiftKey, alt: e.altKey}); for (const [l, x, y] of g.rest) { l.panel = g.l.panel; l.x = g.l.x + x; l.y = g.l.y + y } panel = g.l.panel; redraw({live: true}); propValues(); whereUi(s)
  }, true)
  const end = e => { if (!g) return; e.stopPropagation(); const n = g.n, q = g; g = null; if (n) return commit(); if (q.many) { one(q.l.id); ui() } redraw() }
  el.addEventListener('pointerup', end, true); el.addEventListener('pointercancel', end, true); el.addEventListener('pointerleave', () => whereUi(null))
  let rx = 0, ry = 0; el.addEventListener('pointerdown', e => { if (e.button === 2) { rx = e.clientX; ry = e.clientY } }, true)
  el.addEventListener('contextmenu', e => { e.preventDefault(); if (!meta || Math.hypot(e.clientX - rx, e.clientY - ry) > 4) return; const [s, h] = grab(spot(e)); if (h) { if (!picked().includes(h.layer)) one(h.layer.id); panel = s.panel; ui(); redraw() } cmd.context(e.clientX, e.clientY, h ? LAYER_MENU : STAGE_MENU) })      // a right-drag slides the view instead
}
const HINTS = {move: 'Drag to move. Shift keeps it straight, Alt turns snapping off. Ctrl-click selects several. Right-click for more', scale: 'Drag to resize', rotate: 'Drag to turn. Shift turns in 15° steps', empty: 'Drag to turn the garment. Right-drag slides it, scroll zooms'}
const hint = t => { $('hint').textContent = t || '' }
function whereUi(s) { const p = s && meta?.panels[s.panel]; $('where').textContent = p ? `${panelLabel(s.panel)}  ${toU(s.pt[0] - centreX(p))}, ${toU(p.neckY - s.pt[1])} ${unit()}` : '' }
let downAt
gestures(view.dom, spot3d, tol3d, (s, e) => { downAt = [e.clientX, e.clientY, s] })
for (const d of [view.dom, $('flat')]) d.addEventListener('dblclick', () => editText())
view.dom.addEventListener('pointerup', e => { if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 4) { if (downAt[2]) panel = downAt[2].panel; one(null); ui(); redraw() } downAt = null })   // click on bare fabric: deselect, show that panel
let slide = null
gestures($('flat'), spotFlat, () => flatMap?.tol || 1, (s, e) => { one(null); ui(); redraw(); if (fv.z > 1) slide = {x: e.clientX, y: e.clientY, id: e.pointerId} })
{ const c = $('flat'), at = e => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top] }
  c.addEventListener('wheel', e => { e.preventDefault(); if (e.shiftKey && !e.ctrlKey) return slideFlat(-(e.deltaX || e.deltaY), 0); zoomFlat(fv.z * Math.exp(-clamp(e.deltaY, -240, 240) * (e.ctrlKey ? .006 : .0018)), ...at(e)) }, {passive: false})
  c.addEventListener('pointerdown', e => { if (e.button === 1 || e.button === 2) { if (e.button === 1) e.preventDefault(); slide = {x: e.clientX, y: e.clientY, id: e.pointerId} } if (slide) c.setPointerCapture(slide.id) })
  c.addEventListener('pointermove', e => { if (!slide) return; slideFlat(e.clientX - slide.x, e.clientY - slide.y); slide.x = e.clientX; slide.y = e.clientY; c.style.cursor = 'grabbing' })
  for (const t of ['pointerup', 'pointercancel']) c.addEventListener(t, () => { if (slide) { slide = null; c.style.cursor = '' } })
  c.addEventListener('dblclick', e => { const s = spotFlat(e); if (s && !hit(P.layers, P.assets, s.panel, s.pt, sel, flatMap.tol)) zoomFlat(1) })
  $('zin').onclick = () => zoomFlat(fv.z * 1.5); $('zout').onclick = () => zoomFlat(fv.z / 1.5); $('zfit').onclick = () => zoomFlat(1); $('zsel').onclick = zoomToSel
}
for (const ev of ['dragenter', 'dragover']) addEventListener(ev, e => { e.preventDefault(); if (e.dataTransfer.types.includes('Files')) $('stage').classList.add('drop') })
addEventListener('dragleave', e => { if (!e.relatedTarget) $('stage').classList.remove('drop') })
const blocked = () => !!document.querySelector('dialog[open],:popover-open')
addEventListener('drop', e => { e.preventDefault(); $('stage').classList.remove('drop'); if (blocked()) return; const s = e.target === view.dom ? spot3d(e) : e.target === $('flat') ? spotFlat(e) : null; if (e.dataTransfer.files.length) tell(addFiles([...e.dataTransfer.files], s), 'Could not add the image') })
addEventListener('paste', e => { if (blocked() || e.target.closest?.('input,textarea')) return; const f = [...e.clipboardData.files]; if (f.length) { e.preventDefault(); tell(addFiles(f), 'Could not paste') } })

// ---------- UI
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild }
const CLOTH = [['White', '#ffffff'], ['Off-white', '#e8e6e1'], ['Grey', '#b9b8b4'], ['Charcoal', '#3f4043'], ['Black', '#161616'], ['Navy', '#1f2f4f'], ['Blue', '#4a78a8'], ['Forest', '#2f4f3a'], ['Indigo denim', '#2f4668'], ['Light denim', '#7f9dbf'], ['Burgundy', '#7c1f2b'], ['Rust', '#b4532f'], ['Mustard', '#c9a24b'], ['Sand', '#cdb894']]
const LOOK = {left: 0, right: 180, front: 0, back: 180, sleeve_l: 80, sleeve_r: -80, hood_l: 70, hood_r: -70, side_l: 70, side_r: -70, back_l: 150, back_r: -150, inside_l: 180, inside_r: 180}
function targets() {
  const c = P.colors, G = garment(P.garment), l = layer(), part = (key, label, reset) => ({key, label, value: c[key] || c.base, own: !!c[key], reset, set: v => { c[key] = v }})
  return [part('base', 'Body'), ...(hasRib(P.garment) ? [part('rib', G.kind === 'cap' ? 'Trims' : 'Rib', 'Same as body')] : []), ...Object.entries(edges(P.garment)).map(([k, e]) => ({key: k, label: e.label, value: colsOf(c)[k], own: !!c[k], follows: e.rib ? 'As rib' : 'As body', reset: e.rib ? 'Same as rib' : 'Same as body', set: v => { c[k] = v }})), ...(G.kind === 'sock' || G.kind === 'strap' ? [] : [part('thread', 'Stitching', 'Same as body')]), ...(G.cord ? [part('cord', G.cord, 'Same as body')] : []), ...(meta?.ownUnder ? [part('under', 'Underside', 'Same as body')] : []),
    ...(c.wash ? [[2, 'c2'], [3, 'c3']].filter(([i]) => WASHES[c.wash.k][i]).map(([i, k]) => ({key: 'wash' + i, label: WASHES[c.wash.k][i], value: c.wash[k], own: true, set: v => { if (v) c.wash = {...c.wash, [k]: v} }})) : []),
    {key: 'bg', label: 'Background', value: P.bg, own: true, set: v => { P.bg = v; showBg = true; backdrop() }},
    ...(l && !l.locked ? [{key: 'art', label: 'Artwork: ' + l.name, value: l.tint, own: !!l.tint, follows: recolors(l) ? 'Inks changed' : 'Original', reset: 'Original colors', set: v => { l.tint = v; if (!v) l.inks = {} }},
      ...(l.tint ? [] : inksOf(l).map((c, i) => ({key: 'ink:' + c.hex, ink: true, label: c.label || `Ink ${i + 1}, ${Math.max(1, Math.round(c.share * 100))}%`, value: l.inks?.[c.hex] || c.hex, own: !!l.inks?.[c.hex], follows: 'Original', reset: 'Original ink', set: v => { l.inks = {...l.inks}; if (v) l.inks[c.hex] = v; else delete l.inks[c.hex] }})))] : []),
    ...(meta ? Object.entries(meta.panels).filter(([n, p]) => p.material === 'fabric' && (meta.ownUnder || !/^inside_/.test(n))).map(([n]) => ({key: 'p:' + n, small: true, label: panelLabel(n), value: c.panels[n] || (/^inside_/.test(n) && c.under) || c.base, own: !!c.panels[n], reset: /^inside_/.test(n) ? 'Same as the underside' : 'Same as body', set: v => { if (v) c.panels[n] = v; else delete c.panels[n] }})) : [])]
}
const artCols = new Map(), artwork = () => [...new Set(P.layers.filter(l => proxies[l.asset]).flatMap(l => { const i = proxies[l.asset]; if (!artCols.has(i)) artCols.set(i, colorsOf(i).colors.map(c => c.hex)); return artCols.get(i) }))].slice(0, 22)
const cp = colorPanel($('tab-col'), CLOTH, {targets, live: () => redraw({live: true}), commit: () => commit(), artwork, say})
function showTab(t) { for (const o of document.querySelectorAll('[data-tab]')) o.setAttribute('aria-selected', o.dataset.tab === t); for (const k of ['art', 'col', 'pack']) $('tab-' + k).hidden = k !== t; ui(); redraw() }
function colorTab(key) { document.body.classList.remove('bare'); showTab('col'); cp.pick(key) }
/** dye, wash and texture of the cloth, at the top of the Color tab */
function clothUi() {
  let b = $('clothbox'); if (!b) { b = el('<div id="clothbox" class="f"></div>'); $('targets').before(b) }
  const w = P.colors.wash, o = (k, t, on) => `<option value="${k}"${on ? ' selected' : ''}>${t}</option>`
  b.innerHTML = `<label>Dye or wash<select id="wash">${o('', 'None', !w)}${Object.entries(WASHES).map(([k, q]) => o(k, q[0], w?.k === k)).join('')}</select></label><label>Texture<select id="surf">${o('auto', 'As the garment', P.surface === 'auto')}${Object.entries(SURFACES).map(([k, q]) => o(k, q[0], P.surface === k)).join('')}</select></label>${w ? `<label>Strength, %<input class="num" id="washa" data-step="1" data-min="0" data-max="100" inputmode="decimal" value="${Math.round(w.a * 100)}"></label><button type="button" id="shuffle" class="w3">Try another pattern</button>` : ''}${meta?.panels.inside_l ? `<label class="w2">Underside<select id="under">${o('same', 'Same as the front', P.under !== 'own')}${o('own', 'Its own color and artwork', P.under === 'own')}</select></label>` : ''}`
  if (meta?.panels.inside_l) $('under').onchange = e => { const own = e.target.value === 'own'; setUnderside(own); if (own) cp.pick('under') }
  $('wash').onchange = e => { P.colors.wash = e.target.value ? {...newWash(e.target.value)} : null; commit() }
  $('surf').onchange = e => { const old = P.surface, txt = k => k === 'auto' ? FABRICS[P.garment]?.fabric : SURFACES[k][4]; P.surface = e.target.value; if (!P.info.fabric || P.info.fabric === txt(old)) P.info.fabric = txt(P.surface) || ''; commit() }
  if (w) { const n = $('washa'), v = () => { const q = calc(n.value, 'cm'); return q === null ? null : clamp(q / 100, 0, 1) }; n.oninput = () => { const a = v(); if (a !== null) { P.colors.wash = {...P.colors.wash, a}; redraw({live: true}) } }; n.onchange = () => commit(); $('shuffle').onclick = () => { P.colors.wash = {...P.colors.wash, seed: P.colors.wash.seed % 9999 + 1}; commit() } }
}
let showBg = false; try { showBg = localStorage.showBg === '1' } catch { /* private */ }
function backdrop(on) { if (on !== undefined) showBg = on; try { localStorage.showBg = showBg ? '1' : '' } catch { /* private */ } view.background(showBg ? P.bg : null); $('bd').checked = showBg; $('bg').style.setProperty('--c', P.bg) }
function waysUi() {
  const G = garment(P.garment), ol = $('ways'); ol.replaceChildren(...P.ways.map(w => {
    const on = w.id === P.way, c = on ? P.colors : w.colors, parts = [['base', c.base], ['rib', c.rib], ...Object.keys(edges(P.garment)).map(k => [k, c[k]]), ['thread', c.thread], ...(G.cord ? [['cord', c.cord]] : []), ...Object.entries(c.panels || {}).filter(([n]) => meta?.panels[n]).map(([n, v]) => ['p:' + n, v])].filter(q => q[1])
    const li = el(`<li aria-current="${on}"><button class="stripe" title="${on ? 'Edit these colors' : 'Switch to ' + esc(w.name)}">${parts.map(([k, v]) => `<i data-key="${k}" style="background:${v}"></i>`).join('')}</button>${on ? `<input value="${esc(w.name)}" aria-label="Colorway name" maxlength="60" spellcheck="false">` : `<button class="quiet wname">${esc(w.name)}</button>`}${P.ways.length > 1 ? iconBtn('trash', 'Delete ' + esc(w.name)) : ''}</li>`)
    li.firstChild.onclick = e => on ? colorTab(e.target.dataset.key || 'base') : useWay(w.id); if (P.ways.length > 1) li.lastChild.onclick = () => delWay(w.id)
    const n = li.children[1]; if (on) { n.oninput = typing; n.onchange = () => { w.name = n.value.trim() || w.name; commit() }; n.onkeydown = e => { if (e.key === 'Enter' || e.key === 'Escape') n.blur() } } else n.onclick = () => useWay(w.id)
    return li
  }))
}
function docUi() {
  const n = $('docname'); if (n !== document.activeElement) n.value = P.info.style
  $('docstate').textContent = pristine() ? (filePath ? 'Saved' : '') : filePath ? 'Unsaved changes' : 'Not saved to a file yet'
  const t = meta ? openItems(P, meta, artInks).length : 0, b = $('badge'); b.hidden = !t; b.textContent = t; b.title = t + ' things to confirm'
}
function ui() {
  syncUnder(); undoUi(); docUi()
  picker?.show(garment(P.garment).of || P.garment)
  const GV = garment(P.garment); $('neck').hidden = !GV.v || !garments.includes(GV.v); for (const b of $('neck').children) b.setAttribute('aria-pressed', (b.dataset.n === 'v') === !!GV.of)
  if (!$('tab-col').hidden) { keepFocus($('tab-col'), clothUi); cp.render() }
  lightUi(); historyUi()
  $('bg').style.setProperty('--c', P.bg); $('start').hidden = !!P.layers.length; keepFocus($('ways'), waysUi); keepFocus($('layers'), layersUi)
  keepFocus($('panels'), () => { const pn = $('panels'); pn.replaceChildren(); if (meta) for (const [n, p] of Object.entries(meta.panels)) if (p.printable) { const b = el(`<button aria-pressed="${n === panel}">${esc(panelLabel(n))}</button>`); b.onclick = () => { panel = n; if (layer()?.panel !== n) one(null); view.look(LOOK[n] ?? 0); ui(); redraw() }; pn.append(b) } if (meta?.panels.inside_l && P.under !== 'own') { const b = el(`<button class="more" title="Give the underside its own color and artwork">${icon('plus')}Underside</button>`); b.onclick = () => setUnderside(true); pn.append(b) } })
  keepFocus($('props'), props); if (!$('tab-pack').hidden) keepFocus($('tab-pack'), packUi)
}
let dragged = null
function layersUi() {      // top layer first
  const ol = $('layers'); ol.replaceChildren(); $('empty').hidden = !!P.layers.length
  for (const l of [...P.layers].reverse()) {
    const here = meta?.panels[l.panel]?.printable
    const li = el(`<li aria-current="${l.id === sel}" tabindex="0" draggable="true" class="${l.visible && here ? '' : 'gone'}${also.has(l.id) ? ' also' : ''}">${dyedLayer(l) && proxies[l.asset] ? '<canvas></canvas>' : `<img alt="" draggable="false" src="${P.assets[l.asset].data}">`}<div><b title="${esc(l.name)}">${esc(l.name)}</b><small>${esc(panelLabel(l.panel))}${here ? '' : ', not on this garment'}${l.stitch ? ', embroidered' : l.finish ? ', ' + FINISH[l.finish][0].toLowerCase() : ''}${l.repeat ? ', repeat' : ''}</small></div><span>${iconBtn(l.locked ? 'lock' : 'unlock', l.locked ? 'Unlock' : 'Lock', l.locked ? 'on' : '')}${iconBtn(l.visible ? 'eye' : 'eyeoff', l.visible ? 'Hide' : 'Show', l.visible ? '' : 'on')}</span></li>`), [k, v] = li.querySelectorAll('button')
    const choose = e => { if (e?.ctrlKey || e?.metaKey) toggle(l.id); else if (e?.shiftKey && layer()) { const a = P.layers.indexOf(layer()), b = P.layers.indexOf(l); also.clear(); for (const q of P.layers.slice(Math.min(a, b), Math.max(a, b) + 1)) if (q.id !== sel) also.add(q.id) } else one(l.id); if (here) panel = l.panel; ui(); redraw() }
    if (li.firstChild.tagName === 'CANVAS') { const c = li.firstChild, i = dye(l, proxies[l.asset]), k = Math.min(1, 64 / Math.max(i.width, i.height)); c.width = Math.max(1, i.width * k); c.height = Math.max(1, i.height * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height) }
    li.onclick = e => { if (!e.target.closest('button')) choose(e) }; li.oncontextmenu = e => { e.preventDefault(); if (!picked().includes(l)) choose(); cmd.context(e.clientX, e.clientY, LAYER_MENU) }
    li.onkeydown = e => { if (e.target === li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); choose() } }
    v.onclick = () => { l.visible = !l.visible; commit() }; k.onclick = () => { l.locked = !l.locked; commit() }
    li.ondragstart = e => { dragged = l; e.dataTransfer.effectAllowed = 'move' }; li.ondragend = () => { dragged = null; layersUi() }
    const low = e => { const b = li.getBoundingClientRect(); return e.clientY > b.top + b.height / 2 }
    li.ondragover = e => { if (dragged && dragged !== l) { e.preventDefault(); li.classList.toggle('over', !low(e)); li.classList.toggle('under', low(e)) } }; li.ondragleave = () => li.classList.remove('over', 'under')
    li.ondrop = e => { if (!dragged || dragged === l) return; e.preventDefault(); e.stopPropagation(); P.layers.splice(P.layers.indexOf(dragged), 1); P.layers.splice(P.layers.indexOf(l) + (low(e) ? 0 : 1), 0, dragged); dragged = null; commit() }
    ol.append(li)
  }
}
const r1 = v => Math.round(v * 10) / 10, unit = () => P.spec.unit, toU = v => unit() === 'in' ? Math.round(v / 2.54 * 100) / 100 : r1(v), fromU = v => unit() === 'in' ? v * 2.54 : v
function props() {
  const l = layer(), box = $('props'); if (!l) $('size').textContent = ''
  if (l && also.size) return manyProps(box)
  if (l && !meta.panels[l.panel]?.printable) { box.replaceChildren(el(`<p class="notice">${icon('warn')}<span>${esc(l.name)} sits on the ${esc(panelLabel(l.panel).toLowerCase())}, which this garment does not have.</span></p>`), el(`<div class="row act"><button>Move to ${esc(panelLabel(panel).toLowerCase())}</button><button>Delete</button></div>`)); const [a, b] = box.querySelectorAll('button'); a.onclick = () => { l.panel = panel; applyPreset(l, presets(panel, meta.panels[panel], meta.name)[0][1], P.assets); fitLayer(l, meta, P.assets); commit() }; b.onclick = del; return }
  if (!l) { box.replaceChildren(el(`<p class="hint" style="margin:0">${P.layers.length ? 'Click an image on the garment or in Layers to edit it.' : 'Add an image to size and place it here. Measurements are real: 28 cm here is 28 cm on the shirt.'}</p>`)); return }
  const u = unit(), num = (k, s, lo, hi) => `<input class="num" data-k="${k}" data-step="${s}"${lo === undefined ? '' : ` data-min="${lo}"`}${hi === undefined ? '' : ` data-max="${hi}"`} inputmode="decimal" spellcheck="false">`
  box.replaceChildren(el(`<header><input data-k="name" aria-label="Layer name" maxlength="120"><span class="grow"></span></header>`), el('<p class="notice warn" hidden></p>'), el('<div class="row pre" role="group" aria-label="Common positions"></div>'),
    el(`<div class="f" data-hint="Drag a number sideways to change it, or type a sum like 28/2. Shift = fine, Ctrl = coarse"><label>Width, ${u}${num('w', .1, .05)}</label><label>Height, ${u}${num('h', .1, .05)}</label><label>Rotation, °${num('rot', 1)}</label><label data-l="vert"><span></span>${num('vert', .1)}</label><label title="Positive is to the right as you look at the panel">From centre, ${u}${num('dx', .1)}</label><label>Opacity, %${num('opacity', 1, 0, 100)}</label></div>`),
    el(`<div class="f two"><label>Method<select id="method"></select><input data-k="method" placeholder="Type the method" aria-label="Method, your own words"></label><label>Pantone colors<input data-k="pantone" placeholder="186 C, White"></label><label class="w3">Note for the factory<input data-k="note"></label></div>`), el('<div class="row act"></div>'))
  if (l.text) box.querySelector('header').after(textProps(l))
  const ms = box.querySelector('#method'), mine = box.querySelector('[data-k=method]'), listed = !l.method || l.method in METHODS
  ms.append(new Option('Choose', ''), ...Object.keys(METHODS).map(m => new Option(m)), new Option('Other, type it', '*')); ms.value = listed ? l.method : '*'; mine.hidden = listed
  ms.onchange = () => { if (ms.value === '*') { mine.hidden = false; l.method = ''; mine.value = ''; return mine.focus() } l.method = ms.value; l.stitch = {Embroidery: 'flat', '3D puff embroidery': 'puff'}[l.method] || null; const fk = Object.keys(FINISH).find(k => FINISH[k][1] === l.method && !/gloss|crack/.test(k)); l.finish = l.stitch ? null : fk || (/gloss|crack/.test(l.finish) && /Screen|vinyl|DTF/.test(l.method) ? l.finish : null); commit() }      // the finish on the mockup follows the method
  const fin = el(`<div class="f" data-hint="How it looks on the mockup. The method for the factory follows"><label>Finish<select id="finish">${finishOptions(l.stitch || l.finish || '')}</select></label>${l.stitch ? `<label>Stitch angle, °${num('angle', 5)}</label>` : ''}<label>Repeat<select id="repeat"><option value="">Off</option>${Object.entries(REPEATS).map(([v, t]) => `<option value="${v}"${l.repeat?.type === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>${l.repeat ? `<label>Gap across, ${u}${num('gx', .1)}</label><label>Gap down, ${u}${num('gy', .1)}</label><label class="w3" style="flex-direction:row;align-items:center"><input type="checkbox" id="repall"${l.repeat.all ? ' checked' : ''}><span>On every fabric panel</span></label>` : ''}</div>`)
  box.querySelector('.f.two').before(fin)
  { const strap = /^(strap|inside)_/.test(l.panel), under = /^inside/.test(l.panel) ? ' undersides' : ' straps', on = l.fit ? l.fit + (l.span ? '2' : '') : '', o = (v, t) => `<option value="${v}"${on === v ? ' selected' : ''}>${t}</option>`
    fin.append(el(`<label class="w2" data-hint="Sizes the artwork to the whole part. Stretch may change its shape; fill keeps it and cuts what does not fit">Fit to the part<select id="fit">${o('', 'Free')}${o('cover', 'Fill the part')}${o('stretch', 'Stretch to the part')}${strap ? o('cover2', `Fill both${under}, one artwork`) + o('stretch2', `Stretch over both${under}`) : ''}</select></label>`))
    if (l.span) fin.append(el(`<label class="w3 tick" data-hint="The right half is turned so both sides read the same way up"><input type="checkbox" id="turn"${l.turn ? ' checked' : ''}><span>Turn the right side round</span></label>`))
    if (l.crisp === false || enlarge(l) > 1) fin.append(el(`<label class="w3 tick" data-hint="Redraws the edges of small files so they stay sharp when enlarged"><input type="checkbox" id="crisp"${l.crisp === false ? '' : ' checked'}><span>Sharpen, the file is small for this size</span></label>`))
    fin.querySelector('#fit').onchange = e => { const v = e.target.value; l.fit = v.replace('2', '') || null; l.span = v.endsWith('2'); if (!l.fit) { l.sy = 1; l.span = l.turn = false; fitLayer(l, meta, P.assets) } else fitTo(l, meta, P.assets); panel = l.panel; commit() }
    if (l.span) fin.querySelector('#turn').onchange = e => { l.turn = e.target.checked; commit() }
    const cr = fin.querySelector('#crisp'); if (cr) cr.onchange = () => { l.crisp = cr.checked; commit() } }
  fin.querySelector('#finish').onchange = e => { setFinish(l, e.target.value); commit() }
  fin.querySelector('#repeat').onchange = e => { l.repeat = e.target.value ? {gx: 2, gy: 2, all: true, ...l.repeat, type: e.target.value} : null; if (l.repeat && !l.method) l.method = 'All-over sublimation'; else if (!l.repeat && l.method === 'All-over sublimation') l.method = ''; commit() }
  if (l.repeat) fin.querySelector('#repall').onchange = e => { l.repeat.all = e.target.checked; commit() }
  for (const [t, q] of presets(l.panel, meta.panels[l.panel], meta.name)) { const b = el(`<button>${t}</button>`); b.onclick = () => { applyPreset(l, q, P.assets); commit() }; box.querySelector('.pre').append(b) }
  const i = P.layers.indexOf(l), hd = box.querySelector('header'), act = (n, t, f, off) => { const b = el(iconBtn(n, t)); b.disabled = !!off; b.onclick = f; hd.append(b) }, swap = j => { P.layers.splice(i, 1); P.layers.splice(j, 0, l); commit() }
  act('up', 'Bring forward', () => swap(i + 1), i === P.layers.length - 1); act('down', 'Send backward', () => swap(i - 1), !i); act('cx', 'Centre across (C)', () => run('centrex')); act('cy', 'Centre up and down (Shift+C)', () => run('centrey')); act('mirror', 'Mirror (M)', () => { l.flip = !l.flip; commit() }); act('copy', 'Duplicate (Ctrl+D)', dup); act('trash', 'Delete (Del)', del)
  const row = box.querySelector('.act'), bg = el(`<button>${icon('wand')}Remove background</button>`); bg.onclick = () => tell(removeBg(l), 'Could not remove the background'); const rc = el(`<button>${icon('fill')}Recolor</button>`); rc.onclick = () => colorTab('art'); row.append(bg, rc)
  if (l.text) bg.remove()
  if (P.assets[l.asset].from) { const b = el('<button>Put background back</button>'); b.onclick = () => restoreBg(l); row.append(b) }
  for (const n of box.querySelectorAll('input[data-k]')) { n.oninput = () => { setProp(l, n.dataset.k, n.value); typing(); redraw({live: true}); propValues(n) }; n.onchange = () => { if (n.dataset.k === 'name' && !n.value.trim()) l.name = l.text ? textName(l.text) : 'Image'; commit(true); layersUi(); propValues(null, true) } }
  if (l.locked) { box.prepend(el(`<p class="notice">${icon('lock')}<span>Locked. Unlock it in Layers to change it.</span></p>`)); for (const n of box.querySelectorAll('input,select,textarea,.textbox button,.pre button,.act button,header .ib')) if (!/Duplicate/.test(n.title)) n.disabled = true }
  propValues()
}
const THREAD = {flat: 'Embroidery', puff: '3D puff embroidery'}
const finishOptions = on => [['', 'Printed'], ['flat', 'Embroidered'], ['puff', 'Embroidered, 3D'], ...Object.entries(FINISH).map(([k, q]) => [k, q[0]])].map(([v, t]) => `<option value="${v}"${on === v ? ' selected' : ''}>${t}</option>`).join('')
/** how the artwork looks on the cloth; the method follows unless the person chose another */
function setFinish(l, v) { const mine = [...Object.values(THREAD), ...Object.values(FINISH).map(q => q[1])].includes(l.method) || !l.method; l.stitch = v in THREAD ? v : null; l.finish = v in FINISH ? v : null; if (mine) l.method = THREAD[v] || FINISH[v]?.[1] || '' }
function setProp(l, k, v) {
  if (['name', 'method', 'pantone', 'note'].includes(k)) { l[k] = v; return }
  v = calc(v, unit()); if (v === null) return
  if (k === 'angle') { l.angle = clamp(v, -180, 180); return } if (k === 'gx' || k === 'gy') { l.repeat[k] = clamp(fromU(v), -50, 100); return }
  const q = placement(l, meta, P.assets); if (k !== 'opacity') l.fit = null
  if (k === 'cap') l.w = clamp(fromU(v) / (l.text.cap * l.text.k), .05, 150); else if (k === 'w') l.w = clamp(fromU(v), .05, 400); else if (k === 'h') l.w = clamp(fromU(v) * P.assets[l.asset].w / P.assets[l.asset].h / (l.sy || 1), .05, 400); else if (k === 'rot') l.rot = ((v + 180) % 360 + 360) % 360 - 180; else if (k === 'opacity') l.opacity = clamp(v / 100, 0, 1); else if (k === 'dx') l.x = q.cx + fromU(v)
  else if (k === 'vert') { const p = meta.panels[l.panel], now = q.neck ? p.neckY - q.bounds[3] : q.bounds[1] - p.box[1]; l.y += (q.neck ? -1 : 1) * (fromU(v) - now) }
}
function propValues(skip, force) {
  const l = layer(), box = $('props'); if (!l || also.size || !box.querySelector('[data-k=w]') || !meta.panels[l.panel]) return
  const q = placement(l, meta, P.assets), val = {name: l.name, w: toU(q.w), h: toU(q.h), vert: toU(q.vert), dx: toU(q.dx), rot: r1(l.rot), opacity: Math.round(l.opacity * 100), method: l.method, pantone: l.pantone, note: l.note, angle: l.angle ?? 35, cap: l.text && toU(l.w * l.text.k * l.text.cap), gx: l.repeat && toU(l.repeat.gx), gy: l.repeat && toU(l.repeat.gy)}, lim = limitOf(l, P), bw = q.bounds[2] - q.bounds[0], bh = q.bounds[3] - q.bounds[1], sew = l.stitch && dyes.get(l.id + '/full')?.cv.sew
  for (const n of box.querySelectorAll('input[data-k]')) if (n !== skip && (force || n !== document.activeElement)) n.value = val[n.dataset.k]
  box.querySelector('[data-l=vert] span').textContent = (q.neck ? (meta.name === 'socks' ? 'Below cuff, ' : 'Below neck, ') : 'From bottom, ') + unit()
  const w = box.querySelector('.warn'), t = [lim && !l.repeat && (bw > lim.w + .05 || bh > lim.h + .05) ? `Larger than most shops do for ${lim.key} here: ${toU(lim.w)} × ${toU(lim.h)} ${unit()}. Edit > Print limits changes this.` : '', sew?.thin > .02 ? 'Some details are thinner than 0.8 mm and may not sew.' : '', sew && !sew.flat ? 'This has shading. Embroidery uses solid threads, so it was reduced to ' + sew.colors.length + '.' : '', sew && sew.area > q.w * q.h * .97 ? 'The whole picture would be stitched, background included. Remove the background first.' : '', q.dpi !== null && q.dpi < 150 && !l.stitch ? `${q.dpi} DPI at this size. ${l.crisp === false ? 'It will print soft.' : 'Edges are redrawn so logos and text stay sharp, but photos will still look soft.'} A larger file or an SVG is best.` : '', q.inside || l.repeat ? '' : 'Part of it runs past the cut line.'].filter(Boolean); w.innerHTML = icon('warn') + `<span>${t.join(' ')}</span>`; w.hidden = !t.length; $('size').textContent = `${toU(q.w)} × ${toU(q.h)} ${unit()}${sew ? `, about ${Math.round(sew.stitches / 100) * 100} stitches, ${sew.colors.length} thread${sew.colors.length > 1 ? 's' : ''}` : q.dpi === null ? '' : `, ${q.dpi} DPI`}`
}
function dup() { const L = picked(); if (!L.length) return; const n = L.map(l => ({...structuredClone(l), id: uid(), x: l.x + 2, y: l.y - 2, locked: false})); P.layers.push(...n); one(n.at(-1).id); for (const l of n.slice(0, -1)) also.add(l.id); commit() }
function del() { const L = picked(); if (!L.length) return; const inList = $('layers').contains(document.activeElement) || $('props').contains(document.activeElement); if (L.every(l => l.locked)) return say('That layer is locked. Unlock it first.', true); P.layers = P.layers.filter(l => !L.includes(l) || l.locked); one(null); commit(); if (inList && document.activeElement === document.body) ($('layers').querySelector('li') || $('add')).focus() }
/** lines up or spreads out the selected layers; how = L cx R T cy B, dh dv */
function align(how) {
  const L = picked().filter(l => !l.locked && l.panel === layer().panel); if (L.length < 2) return say('Select two or more unlocked images on the same panel', true)
  const B = L.map(l => bounds(l, heightOf(l, P.assets))), all = [0, 1].map(i => Math.min(...B.map(b => b[i]))).concat([2, 3].map(i => Math.max(...B.map(b => b[i]))))
  if (how[0] === 'd') { const a = how === 'dh' ? 0 : 1, o = L.map((l, i) => [l, B[i]]).sort((p, q) => p[1][a] + p[1][a + 2] - q[1][a] - q[1][a + 2]), mid = b => (b[a] + b[a + 2]) / 2, f = mid(o[0][1]), t = mid(o.at(-1)[1]); o.forEach(([l, b], i) => { l[a ? 'y' : 'x'] += f + (t - f) * i / (o.length - 1) - mid(b) }) }
  else L.forEach((l, i) => { const b = B[i]; if (how === 'L') l.x += all[0] - b[0]; if (how === 'R') l.x += all[2] - b[2]; if (how === 'cx') l.x += (all[0] + all[2] - b[0] - b[2]) / 2; if (how === 'T') l.y += all[3] - b[3]; if (how === 'B') l.y += all[1] - b[1]; if (how === 'cy') l.y += (all[1] + all[3] - b[1] - b[3]) / 2 })
  commit()
}
function manyProps(box) {
  const L = picked(); $('size').textContent = L.length + ' selected'
  box.replaceChildren(el(`<header><b class="grow">${L.length} images selected</b></header>`), el('<div class="row act" role="group" aria-label="Align"></div>'), el('<div class="f"><label>Width, ' + unit() + `<input class="num" id="mw" data-step="0.1" data-min="0.05" inputmode="decimal" placeholder="${new Set(L.map(l => toU(l.w))).size > 1 ? 'Mixed' : toU(L[0].w)}"></label><label>Opacity, %<input class="num" id="mo" data-step="1" data-min="0" data-max="100" inputmode="decimal" placeholder="${new Set(L.map(l => l.opacity)).size > 1 ? 'Mixed' : Math.round(L[0].opacity * 100)}"></label><label>Finish<select id="mf"><option value="x">Choose</option>${finishOptions('-')}</select></label></div>`), el('<div class="row act"><button>Duplicate</button><button>Delete</button></div>'))
  for (const [h, t] of [['L', 'Align left edges'], ['cx', 'Align centres across'], ['R', 'Align right edges'], ['T', 'Align tops'], ['cy', 'Align centres up and down'], ['B', 'Align bottoms'], ['dh', 'Space out across'], ['dv', 'Space out up and down']]) { const b = el(iconBtn({L: 'aL', R: 'aR', T: 'aT', B: 'aB'}[h] || h, t)); b.onclick = () => align(h); box.querySelector('[aria-label=Align]').append(b) }
  const set = f => { for (const l of L) if (!l.locked) f(l); commit() }, v = e => calc(e.target.value, unit())
  box.querySelector('#mw').onchange = e => { const n = v(e); if (n > 0) set(l => { l.w = clamp(fromU(n), .05, 150) }) }; box.querySelector('#mo').onchange = e => { const n = v(e); if (n !== null) set(l => { l.opacity = clamp(n / 100, 0, 1) }) }; box.querySelector('#mf').onchange = e => { if (e.target.value !== 'x') set(l => setFinish(l, e.target.value)) }
  const [a, b] = box.querySelectorAll('.act:last-child button'); a.onclick = dup; b.onclick = del
}
function limitsDialog() {
  const d = document.createElement('dialog'), u = unit(); d.id = 'limdlg'; d.innerHTML = `<h2>Print limits</h2><p class="hint">The largest size your printer does for each method, in ${u}. You get a warning when artwork is bigger. Leave both empty for no limit.</p><table><thead><tr><th>Method</th><th>Width</th><th>Height</th></tr></thead><tbody>${Object.entries(METHODS).map(([k, v]) => { const q = P.limits[k] === undefined ? v : P.limits[k]; return `<tr><td>${esc(k)}</td>${[0, 1].map(i => `<td><input class="num" data-step="${u === 'in' ? .5 : 1}" data-min="0" data-m="${esc(k)}" aria-label="${esc(k)} ${i ? 'height' : 'width'}" value="${q ? toU(q[i]) : ''}"></td>`).join('')}</tr>` }).join('')}</tbody></table><div class="row end"><button id="limreset">Usual sizes</button><span class="grow"></span><button id="limno">Cancel</button><button id="limok" class="primary">Save</button></div>`
  document.body.append(d); d.showModal(); const end = () => d.remove(), save = o => { P.limits = o; try { localStorage.limits = JSON.stringify(o) } catch { /* private */ } end(); commit() }; d.oncancel = end; d.querySelector('#limno').onclick = end; d.querySelector('#limreset').onclick = () => save({})
  d.querySelector('#limok').onclick = () => { const o = {}; for (const k of Object.keys(METHODS)) { const v = [...d.querySelectorAll('input')].filter(n => n.dataset.m === k).map(n => calc(n.value, u)), q = v.every(n => n > 0) ? v.map(fromU) : null, m = METHODS[k]; if (JSON.stringify(q && q.map(toU)) !== JSON.stringify(m && m.map(toU))) o[k] = q } save(o) }
}
function lightUi() { for (const b of $('lights').children) b.setAttribute('aria-checked', b.dataset.p === P.light.p); $('lb').value = P.light.b; $('la').value = P.light.a }
for (const [k, [t]] of Object.entries(LIGHTS)) { const b = el(`<button type="button" role="radio" data-p="${k}">${t}</button>`); b.onclick = () => { P.light = {...P.light, p: k}; view.light(P.light); commit() }; $('lights').append(b) }
for (const [i, k] of [['lb', 'b'], ['la', 'a']]) { $(i).oninput = e => { P.light = {...P.light, [k]: +e.target.value}; view.light(P.light) }; $(i).onchange = () => commit() }
$('lightbox').addEventListener('beforetoggle', e => { if (e.newState === 'open') { const r = $('lightbtn').getBoundingClientRect(); Object.assign($('lightbox').style, {left: r.left + 'px', bottom: innerHeight - r.top + 8 + 'px'}) } })

/** the sample-size drawing above the measurement table; code = the measurement being edited or pointed at */
function liveFlat(code, spec) {
  const rows = specRows(P.garment, spec), m = baseValues(rows), all = sides(P.garment).map(s => flat(P.garment, m, s)), fl = all.find(q => q.pom[code]) || all[0], r = rows.filter(q => code ? q.code === code : true), no = unfit(P.garment, m), k = (fl.box[2] - fl.box[0] + 6) / 320
  $('livef').innerHTML = svgWrap(fl, fl.svg + pomMarks(fl, r, (code ? 1.9 : 1.3) * Math.max(k * 4.6, .35) / 1.6))
  $('unfit').hidden = !no.length; $('unfit').innerHTML = icon('warn') + `<span>${esc(no.map(c => rows.find(q => q.code === c).label).join(', '))}: cannot be this size with the other measurements, so the drawing is approximate there.</span>`
}
function packUi() {
  const I = P.info, S = P.spec, G = garment(P.garment), F = (k, t, w, ph = '') => `<label class="${w ? 'w2' : ''}">${t}${k === 'notes' ? `<textarea data-i="${k}">${esc(I[k])}</textarea>` : `<input data-i="${k}" value="${esc(I[k])}" placeholder="${ph}">`}</label>`
  const box = $('tab-pack'), top = box.parentElement.scrollTop, rows = specRows(P.garment, S), conv = v => fmtLen(v, S.unit), todo = meta ? openItems(P, meta, artInks) : [], unfolded = box.querySelector('.todo')?.open
  box.innerHTML = `${todo.length ? `<details class="todo"${unfolded ? ' open' : ''}><summary>${todo.length} ${todo.length > 1 ? 'things' : 'thing'} to confirm before a factory sees this</summary><ul>${todo.map(t => `<li>${esc(t)}</li>`).join('')}</ul></details>` : `<p class="done">${icon('check')}Nothing left to confirm</p>`}<button id="editPack">${icon('edit')}Preview and edit the pages</button>
   <fieldset><legend>Style</legend><div class="form">${F('style', 'Style name', 1)}${F('number', 'Style number')}${F('season', 'Season')}${F('brand', 'Brand')}${F('designer', 'Designer')}${F('supplier', 'Supplier', 1)}</div></fieldset>
   <fieldset><legend>Fabric and color</legend><div class="form">${F('fabric', 'Fabric', 1)}${F('gsm', 'Weight, g/m²')}${F('colorName', 'Color name')}${F('pantone', 'Fabric Pantone', 1, '11-0601 TCX')}</div></fieldset>
   <fieldset><legend>Labels and packing</legend><div class="form">${F('label', 'Main label', 1, 'Woven, 5 x 2 cm, black on white')}${F('care', 'Care label', 1, 'Wash 30, no bleach, no tumble dry')}${F('packaging', 'Packaging', 1, 'Folded, one per clear bag')}${F('notes', 'Notes', 1)}</div></fieldset>
   <fieldset><legend>Measurements</legend><div class="form"><label>Based on<select data-s="basis"><option value="retail"${S.basis === 'retail' ? ' selected' : ''}>Retail size chart</option><option value="model"${S.basis === 'model' ? ' selected' : ''}>The 3D model's pattern</option></select></label><label>Units<select data-s="unit"><option value="cm"${S.unit === 'cm' ? ' selected' : ''}>Centimetres</option><option value="in"${S.unit === 'in' ? ' selected' : ''}>Inches</option></select></label></div>
   <p class="hint">${S.basis === 'retail' ? 'Normal shop sizing. The mockup is cut within a few centimetres of it.' : 'Exactly what the mockup shows.'}</p>
   ${G.oneSize ? '' : `<div class="row sizes" role="group" aria-label="Sizes">${SIZES.map(z => `<label><input type="checkbox" data-z="${z}"${S.sizes.includes(z) ? ' checked' : ''}>${z}</label>`).join('')}</div><div class="form" style="margin-top:8px"><label>Sample size<select data-s="base">${S.sizes.map(z => `<option${z === S.base ? ' selected' : ''}>${z}</option>`).join('')}</select></label></div>`}
   <div id="livef" aria-hidden="true"></div><p id="unfit" class="notice" role="status" hidden></p>
   <table><thead><tr><th></th><th></th><th>${G.oneSize ? 'Size' : esc(S.base)}</th>${G.oneSize ? '' : '<th>Per size</th>'}<th>± Tol.</th></tr></thead><tbody>${rows.map(r => `<tr title="${esc(r.how)}"><td>${r.letter}</td><td${r.edited ? ' class="ed"' : ''}>${esc(r.label)}</td><td><input class="num" data-step="${S.unit === 'in' ? .125 : .5}" data-min="0" data-r="${r.code}" data-q="v" value="${conv(r.base)}" aria-label="${esc(r.label)}"></td>${G.oneSize ? '' : `<td><input class="num" data-step="${S.unit === 'in' ? .125 : .5}" data-min="0" data-r="${r.code}" data-q="g" value="${conv(r.grade)}" aria-label="${esc(r.label)} step per size"></td>`}<td><input class="num" data-step="${S.unit === 'in' ? .125 : .1}" data-min="0" data-r="${r.code}" data-q="t" value="${conv(r.tol)}" aria-label="${esc(r.label)} tolerance"></td></tr>`).join('')}</tbody></table>
   <div class="row"><button id="resetSpec"${Object.keys(S.rows).length ? '' : ' disabled'}>Reset measurements</button></div></fieldset>`
  liveEdge()
  $('editPack').onclick = () => tell(editPack(), 'Could not open the tech pack')
  for (const n of box.querySelectorAll('[data-i]')) { n.oninput = () => { I[n.dataset.i] = n.value; typing(); docUi() }; n.onchange = () => commit(true) }
  for (const n of box.querySelectorAll('[data-s]')) n.onchange = () => { if (n.dataset.s === 'base') for (const r of rows) if (S.rows[r.code]?.v !== undefined) S.rows[r.code].v = r.v + r.grade * (SIZES.indexOf(n.value) - SIZES.indexOf(S.base)); if (n.dataset.s === 'unit' && n.value !== S.unit) convertOwnRows(n.value); S[n.dataset.s] = n.value; commit() }
  for (const n of box.querySelectorAll('[data-z]')) n.onchange = () => { const s = SIZES.filter(z => z === n.dataset.z ? n.checked : S.sizes.includes(z)); if (s.length && s.includes(S.base)) { S.sizes = s; commit() } else { n.checked = true; say('Keep the sample size in the range. Change the sample size first.', true) } }
  const part = n => { const v = calc(n.value, S.unit); if (v === null || v < 0) return S.rows; const r = structuredClone(S.rows), q = r[n.dataset.r] ||= {}; if (n.dataset.q === 'v' && q.s?.[S.base] !== undefined) q.s[S.base] = fromU(v); else q[n.dataset.q] = fromU(v); return r }
  const live = (code, rows) => liveFlat(code, rows ? {...S, rows} : S), here = () => document.activeElement?.dataset?.r
  for (const n of box.querySelectorAll('[data-r]')) { n.oninput = () => { typing(); live(n.dataset.r, part(n)) }; n.onfocus = () => live(n.dataset.r); n.onblur = () => live() }
  for (const tr of box.querySelectorAll('tbody tr')) { const c = tr.querySelector('[data-r]').dataset.r; tr.onpointerenter = () => { if (!here()) live(c) }; tr.onpointerleave = () => { if (!here()) live() } }
  live(here())
  for (const n of box.querySelectorAll('[data-r]')) n.onchange = () => { const v = calc(n.value, S.unit); if (v === null || v < 0) return packUi(); S.rows = part(n); setTimeout(commit) }      // after Tab has moved on
  $('resetSpec').onclick = () => { S.rows = {}; commit() }; box.parentElement.scrollTop = top
}

// ---------- export
const bytes = async b => new Uint8Array(await b.arrayBuffer()), urlOf = b => toDataUrl(b)
async function trim(blob) {      // crop the empty space around a transparent render
  const b = await createImageBitmap(blob), c = new OffscreenCanvas(b.width, b.height), x = c.getContext('2d'); x.drawImage(b, 0, 0); const d = x.getImageData(0, 0, b.width, b.height).data; let x0 = b.width, y0 = b.height, x1 = 0, y1 = 0
  for (let i = 3, n = 0; i < d.length; i += 4, n++) if (d[i] > 8) { const px = n % b.width, py = n / b.width | 0; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py }
  if (x1 <= x0) return blob; const o = new OffscreenCanvas(x1 - x0 + 1, y1 - y0 + 1); o.getContext('2d').drawImage(b, -x0, -y0); return png(o)
}
const today = () => new Date().toLocaleDateString('en-GB', {day: 'numeric', month: 'short', year: 'numeric'})
let packResult = null
const put3d = (cv, Q) => { clearTimeout(fineT); const D = dyed(Q, true); paintAtlas(lining, Q, meta, {}); paintAtlas(cv, D.P, meta, D.images); view.surface(P.surface, meta.atlas_cm); view.material(cv, colsOf(Q.colors), lining); finishes(D, Math.min(4096, view.maxTexture)) }
function colorsOf(i, max) { const p = pixels(i, 220); return palette(p.px, max) }
/** renders and artwork colors the tech pack needs; the caller has already put the final texture on */
async function packInputs(px, cv) {
  keepWay(); const w0 = P.ways[0], Q = w0.id === P.way ? P : {...asWay(w0), way: w0.id, info: {...P.info, colorName: w0.colorName, pantone: w0.pantone}}      // the pack always shows the first colorway, whichever one is on screen
  const D = dyed(Q, true), L = used(D.P, meta), pics = {}, pal = {}, art = {}, assets = {}
  if (P.ways.length > 1) for (const w of P.ways) { put3d(cv, asWay(w)); pics['way/' + w.id] = await urlOf(await trim(await view.shot('front', 900, 900, null))) }
  put3d(cv, Q); for (const v of ORDER) pics[v] = await urlOf(await trim(await view.shot(v, px, px, null)))
  for (const l of L) if (l.asset.includes('~')) { const i = D.images[l.asset], k = Math.min(1, 1800 / Math.max(i.width, i.height)), t = new OffscreenCanvas(Math.max(1, i.width * k | 0), Math.max(1, i.height * k | 0)); t.getContext('2d').drawImage(i, 0, 0, t.width, t.height); assets[l.asset] = {...D.P.assets[l.asset], data: await urlOf(await png(t))}; art[l.id] = l.asset }
  for (const l of L) if (!pal[l.asset]) { const i = D.images[l.asset]; pal[l.asset] = i.sew ? {colors: i.sew.colors, flat: true, sew: i.sew} : colorsOf(i) }
  if (Q !== P) put3d(cv, P)
  return {pics, pal, doc: () => { const q = Q === P ? P : {...asWay(w0), way: w0.id, info: {...P.info, colorName: w0.colorName, pantone: w0.pantone}}; return {...q, assets: {...P.assets, ...assets}, layers: q.layers.map(l => art[l.id] ? {...l, asset: art[l.id]} : l)} }}      // doc: the design with recolored artwork as real pictures
}
let packOpen = false
async function editPack() {
  if (packOpen) return; packOpen = true; let done = 0, undone = 0      // edits made in this session of the editor
  try {
  say('Opening the tech pack…'); const keep = sel; sel = null; const {pics, pal, doc} = await packInputs(800, big); sel = keep; redraw(); $('msg').className = ''
  openPackEditor({
    build: () => techPack(doc(), meta, pics, pal, today(), true, artInks), pack: () => P.pack, commit: () => { const b = last; commit(true); if (last !== b) { done++; undone = 0 } }, undo: () => { if (!done) return; done--; undone++; return travel(undoStack, redoStack) }, redo: () => { if (!undone) return; undone--; done++; return travel(redoStack, undoStack) }, can: () => [done > 0, undone > 0], done: () => { packOpen = false; ui(); redraw() },
    info: (k, v) => { if (!(k in P.info)) return; if ((k === 'colorName' || k === 'pantone') && P.ways[0].id !== P.way) P.ways[0][k] = v; else P.info[k] = v }, layer: (id, f, v) => { const l = P.layers.find(x => x.id === id); if (l && ['name', 'method', 'pantone', 'note'].includes(f)) l[f] = v },
    num(code, size, t) {
      const v = parseLength(t); if (v === null) return 'Type a measurement as a number, like 71 or 27 1/2'
      const r = P.spec.rows[code] ||= {}; if (size === 't') r.t = v; else if ((size === P.spec.base || size === 'OS') && r.s?.[size] === undefined) r.v = v; else (r.s ||= {})[size] = v;      // a size with its own value never moves the other sizes
    },
    picture: () => new Promise(ok => { const i = document.createElement('input'); i.type = 'file'; i.accept = $('file').accept; i.oncancel = () => ok(null); i.onchange = async () => { try { const f = i.files[0], data = await toDataUrl(f), img = await loadImg(data), id = uid(); P.assets[id] = {name: f.name, mime: f.type, data, w: img.naturalWidth || 100, h: img.naturalHeight || 100}; images[id] = img; ok(id) } catch (e) { say(e.message, true); ok(null) } }; i.click() }),
  })
  } catch (e) { packOpen = false; throw e }
}
/** "71", "27.5", "27 1/2", "1/2" in the pack's units -> cm */
function parseLength(t, u = unit()) { const m = t.trim().replace(',', '.').match(/^(?:(\d+(?:\.\d+)?)(?:\s+|$))?(?:(\d+)\/(\d+))?$/); if (!m || (!m[1] && !m[2]) || m[3] === '0') return null; const v = (+m[1] || 0) + (m[2] ? m[2] / m[3] : 0); return u === 'in' ? v * 2.54 : v }
/** rows the person added to the measurement table are plain text, so convert the cells that are lengths when the units change */
function convertOwnRows(to) { const K = P.pack; for (const a of K.rows.spec?.add || []) for (const c of ['3', 'OS', ...SIZES]) { const t = K.text[`spec/${a.id}/${c}`], v = t && parseLength(t.v); if (v != null) t.v = fmtLen(v, to) } }
const ORDER = ['front', 'back', 'left', 'right', 'three-quarter', 'three-quarter back']
async function exportAll(dir, o, step = () => {}) {
  const keepSel = sel, keepGrid = grid, done = []; sel = null; grid = false
  const hi = document.createElement('canvas'); hi.width = hi.height = Math.min(8192, view.maxTexture); hi.getContext('2d', {alpha: false})
  const name = fileSafe(P.info.style || garment(P.garment).label), put = async (rel, d, dpi) => { await host.write(dir, rel, d, dpi); done.push(rel) }
  try {
    keepWay(); const D = dyed(P, true), L = used(D.P, meta), u = P.spec.unit, wn = {}, taken = new Set()
    for (const w of P.ways) { const n = fileSafe(w.name); let k = n, i = 2; while (taken.has(k.toLowerCase())) k = `${n} ${i++}`; taken.add(k.toLowerCase()); wn[w.id] = k }      // colorway names as file names, told apart when two are alike
    if (o.mock) for (const w of o.ways && P.ways.length > 1 ? P.ways : [null]) {
      put3d(hi, w ? asWay(w) : P); const dir = 'mockups' + (w ? '/' + wn[w.id] : '')
      for (const v of [...ORDER, 'current']) { step(`Rendering ${w ? w.name + ', ' : ''}${v}`); await put(`${dir}/${name} ${v}.png`, await bytes(await view.shot(v, +o.px, +o.px, o.alpha ? null : P.bg))) }
    }
    if (o.video) { const [vw, vh] = (o.vpx || '1080').split('x').map(Number), VH = vh || vw; for (const w of o.ways && P.ways.length > 1 ? P.ways : [null]) { step('Filming the turntable' + (w ? ', ' + w.name : '')); put3d(hi, w ? asWay(w) : P); await put(`mockups/${name}${w ? ' ' + wn[w.id] : ''} turntable.mp4`, await encode(view.turntable(vw, VH, P.bg, 180), 180, vw, VH, 30)) } }
    if (o.pack) {
      step('Rendering the tech pack views'); const {pics, pal, doc} = await packInputs(1500, hi)
      step('Writing the tech pack'); await host.pdf(dir, `${name} tech pack.pdf`, (packResult = techPack(doc(), meta, pics, pal, today(), false, artInks)).html); done.push(`${name} tech pack.pdf`)
      step('Writing the measurements'); await put(`${name} measurements.csv`, csv(specCsvRows(P)))
    }
    if (o.print) for (const [i, l] of L.entries()) {
      step('Print file ' + (i + 1)); const h = heightOf(l, D.P.assets), U = l.repeat ? repeatUnit(l, h) : {w: l.w, h, at: [[l.w / 2, h / 2]]}, k = Math.min(300 / 2.54, 16000 / Math.max(U.w, U.h)), t = new OffscreenCanvas(Math.max(1, Math.round(U.w * k)), Math.max(1, Math.round(U.h * k))), src = P.layers.find(q => q.id === l.id), pic = l.stitch ? (recolors(src) ? tinted(src, images[src.asset], true) : images[src.asset]) : D.images[l.asset]
      const x = t.getContext('2d'); x.imageSmoothingQuality = 'high'; x.globalAlpha = l.opacity; for (const [a, b] of U.at) { x.setTransform(l.flip ? -1 : 1, 0, 0, 1, a * k, b * k); x.drawImage(pic, -l.w * k / 2, -h * k / 2, l.w * k, h * k) }
      const n = printName(l, i, D.P, u); let a = D.P.assets[l.asset]; while (a.from && Object.hasOwn(P.assets, a.from)) a = P.assets[a.from]      // before any background was removed
      await put(`artwork/${n} ${fileKind(l)}.png`, await bytes(await png(t)), k * 2.54)
      if (l.stitch) { const i = D.images[l.asset]; await put(`artwork/${n} stitch preview.png`, await bytes(await png(canvasOf(i, i.width, i.height))), i.width / l.w * 2.54) }
      const ext = {'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/svg+xml': 'svg', 'image/gif': 'gif', 'image/avif': 'avif', 'image/bmp': 'bmp'}[a.mime] || 'img'
      await put(`artwork/${n} original.${ext}`, await bytes(await (await fetch(a.data)).blob()))
    }
    if (o.proj) step('Saving the design copy'); if (o.proj) await put(`${name}.mes`, serialize())
    return done
  } finally { sel = keepSel; grid = keepGrid; hi.__tex?.dispose(); hi.width = hi.height = 1; dropFx(); paint() }
}
const dropFx = () => { for (const [s, q] of Object.entries(fxBuf)) if (s > 2048) { for (const c of q) { c.__tex?.dispose(); c.width = c.height = 1 } delete fxBuf[s] } }
/** the design with one player's name and number in every text that asks for them */
async function withRow(Q, row) {
  const assets = Object.create(Q.assets), add = []
  const layers = Q.layers.map(l => {
    if (!l.text || !hasFields(l.text.s)) return l
    const t = {...l.text, s: shown(l.text, row)}, p = meta.panels[l.panel], max = p ? Math.max(l.w, Math.min(p.w * .62, limitOf(l, Q)?.w ?? 99)) : Infinity      // a long name is squeezed sideways, not shrunk: every player's letters stay the same height
    let q = textAsset(t), w = l.w * l.text.k / q.k; if (w > max * 1.01) { q = textAsset({...t, sq: max / w}); w = l.w * l.text.k / q.k }
    const id = 'row~' + uid(); assets[id] = q.asset; images[id] = q.r.cv; proxies[id] = q.r.cv; add.push(id); return {...l, id: l.id + '~r', asset: id, w}
  })
  return {P: {...Q, assets, layers}, done: () => { for (const id of add) { delete images[id]; delete proxies[id] } for (const l of layers) { dyes.delete(l.id); dyes.delete(l.id + '/full') } }}
}
/** o: {garments, views, stores, ways, format, rows, prints} */
async function batchRun(dir, o, step = () => {}) {
  const base = snap(), keep = P, keepSel = sel, done = [], hi = document.createElement('canvas'); hi.width = hi.height = Math.min(8192, view.maxTexture); hi.getContext('2d', {alpha: false}); sel = null; also.clear()
  const rows = o.rows ? readRoster(P.roster) : [null], name = fileSafe(P.info.style || 'design'), ext = o.format === 'jpg' ? 'jpg' : 'png', put = async (f, d, dpi) => { await host.write(dir, f, d, dpi); done.push(f) }
  try {
    for (const g of o.garments) {
      P = {...JSON.parse(base), assets: keep.assets}; if (g !== P.garment) await setGarment(g, false, true, true)
      const G = fileSafe(garment(g).label.replace(',', ''))
      for (const w of o.ways && P.ways.length > 1 ? P.ways : [null]) for (const row of rows) {
        const q = row ? await withRow(w ? asWay(w) : P, row) : {P: w ? asWay(w) : P, done: () => {}}, who = row ? fileSafe([row.number, row.name, row.size].filter(Boolean).join(' ')) : ''
        try {
          put3d(hi, q.P)
          for (const v of o.views) for (const s of o.stores) { const [, , W, H] = STORES[s]; step([garment(g).label, w?.name, who, v].filter(Boolean).join(', ')); await put([G, w && fileSafe(w.name) + (P.ways.filter(z => fileSafe(z.name).toLowerCase() === fileSafe(w.name).toLowerCase()).length > 1 ? ' ' + w.id.slice(0, 4) : ''), `${name} ${who ? who + ' ' : ''}${v} ${STORES[s][1]}.${ext}`].filter(Boolean).join('/'), await bytes(await view.shot(v, W, H, o.alpha && ext === 'png' ? null : P.bg, ext === 'jpg' ? 'image/jpeg' : 'image/png'))) }
          if (row && o.prints) for (const [i, l] of q.P.layers.entries()) if (l.id.endsWith('~r') && meta.panels[l.panel]?.printable) { const a = {h: heightOf(l, q.P.assets), w: l.w}, k = Math.min(300 / 2.54, 16000 / Math.max(l.w, l.w * a.h / a.w)), t = canvasOf(recolors(l) ? tinted({...l, asset: l.asset}, images[l.asset], true) : images[l.asset], l.w * k, l.w * a.h / a.w * k); step('Print file for ' + who); await put([G, w && fileSafe(w.name), 'print files', `${who} ${l.panel} ${i + 1} ${r1(l.w)}cm.png`].filter(Boolean).join('/'), await bytes(await png(t)), 300) }
        } finally { q.done() }
      }
    }
    if (rows[0]) await put('names and numbers.csv', csv([['Name', 'Number', 'Size'], ...rows.map(r => [r.name, r.number, r.size])]))
    return done
  } finally { P = keep; sel = keepSel; hi.__tex?.dispose(); hi.width = hi.height = 1; dropFx(); if (meta.name !== P.garment) await setGarment(P.garment, true, true); ui(); paint() }
}
async function batch() {
  finishTyping(); keepWay(); const fields = P.layers.some(l => l.text && hasFields(l.text.s))
  await batchDialog({garments: garments.map(g => [g, garment(g).label]), current: P.garment, ways: P.ways.length, players: fields ? readRoster(P.roster).length : 0, fields,
    run: async (o, step) => { const d = await host.exportDir(folderName() + ' batch'); if (!d) return null; host.busy(true); busy = true; try { return {dir: d, files: await batchRun(d, o, step)} } finally { busy = false; host.busy(false) } }, reveal: d => host.reveal(d)})
}
const folderName = () => `${fileSafe(P.info.style || garment(P.garment).label)} ${new Date().toLocaleDateString('sv')}`
window.cliExport = async (text, dir) => { await adopt(parse(text)); const d = await host.exportDir(folderName(), dir); await exportAll(d, {mock: true, px: 2500, ways: true, pack: true, print: true, proj: true, video: location.search.includes('video'), vpx: '1080'}); return d }
let busy = false, doneDir = null
function dlgState(state, text) {      // ask | work | done
  $('dlgopts').hidden = $('todo').hidden = state !== 'ask'; $('prog').hidden = state === 'ask'; $('prog').firstElementChild.hidden = state === 'done'; $('prog').lastElementChild.textContent = text || ''
  $('dlgt').textContent = {ask: 'Export', work: 'Exporting', done: 'Exported'}[state]; $('go').textContent = state === 'done' ? (host.web ? 'Download again' : 'Open folder') : host.web ? 'Export' : 'Choose folder and export'; $('go').disabled = state === 'work'; $('dlgx').disabled = state === 'work'; $('dlgx').textContent = state === 'done' ? 'Close' : 'Cancel'
}
$('export').onclick = () => { const t = openItems(P, meta, artInks); doneDir = null; $('todo').innerHTML = t.length ? `<details class="todo"><summary>${t.length} ${t.length > 1 ? 'things' : 'thing'} in the tech pack will say "To confirm"</summary><ul>${t.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>` : ''; $('waysopt').hidden = P.ways.length < 2; $('waysopt').lastElementChild.textContent = `All ${P.ways.length} colorways`; dlgState('ask'); $('dlg').showModal(); $('go').focus() }
$('dlgx').onclick = () => $('dlg').close(); $('dlg').oncancel = e => { if (busy) e.preventDefault() }
$('dlgform').onsubmit = async e => {
  e.preventDefault(); if (busy) return
  if (doneDir) { host.reveal(doneDir); return $('dlg').close() }
  const o = Object.fromEntries(new FormData($('dlgform'))); if (!o.mock && !o.video && !o.pack && !o.print && !o.proj) { $('dlgopts').querySelector('input').focus(); $('todo').innerHTML = `<p class="notice">${icon('warn')}<span>Nothing is ticked. Choose at least one thing to export.</span></p>`; return }
  busy = true; host.busy(true); $('dlg').setAttribute('closedby', 'none')      // nothing can change the design until the files are written
  try {
    const d = await host.exportDir(folderName()); if (!d) return
    const bar = $('prog').firstElementChild; bar.max = ((o.mock ? 7 : 0) + (o.video ? 1 : 0)) * (o.ways ? P.ways.length : 1) + (o.pack ? 3 : 0) + (o.print ? used(P, meta).length : 0) + (o.proj ? 1 : 0); bar.value = 0; dlgState('work', 'Starting')
    const r = await exportAll(d, o, t => { dlgState('work', t); bar.value++ }), st = o.pack ? packResult.stale.length : 0
    doneDir = d; if (host.web) host.reveal(d); dlgState('done', `${r.length} files ${host.web ? `downloaded as ${d}.zip` : 'in ' + d}.${st ? ` Check the tech pack: ${st} of your text edits no longer match the design.` : ''}`); $('go').focus()
  } catch (err) { console.error(err); dlgState('ask'); $('dlg').close(); say('Export failed, so its folder is incomplete: ' + err.message, true) } finally { busy = false; host.busy(false); $('dlg').removeAttribute('closedby') }
}

// ---------- wiring
const doSave = as => tell((async () => { finishTyping(); const t = serialize(), was = last; await flush().catch(e => say('Autosave failed: ' + e.message, true)); const p = await host.save(t, fileSafe(P.info.style || 'design'), as); if (p) { filePath = p; savedSnap = was; host.dirty(!pristine()); docUi(); say('Saved'); remember() } })(), 'Could not save')
$('docname').oninput = e => { P.info.style = e.target.value; typing(); docUi() }; $('docname').onchange = () => commit(); $('docname').onkeydown = e => { if (e.key === 'Enter' || e.key === 'Escape') e.target.blur() }
const fresh = () => pristine() || confirm('Leave the current design? Changes that are not saved to a file will be lost.')
const settle = async p => { filePath = p; savedSnap = last; await flush(); await host.opened(p); await host.dirty(false); docUi(); if (p) remember() }
/** puts this design, with a small picture, in the list on the home page */
const picture = () => { const s = [sel, ...also], g = grid; sel = null; also.clear(); grid = false; paint(); const p = view.shot('three-quarter', 400, 320, null, 'image/webp'); sel = s.shift(); s.forEach(i => also.add(i)); grid = g; redraw(); return p.then(urlOf) }
const remember = () => picture().then(t => host.recent(t, garment(P.garment).label)).catch(e => console.warn(e))
const newDoc = g => { if (fresh()) return tell((async () => { await adopt(blank()); if (g && g !== P.garment) { P.garment = g; if (family(g) === 'body') P.lastBody = g; for (const k of ['fabric', 'gsm']) P.info[k] = FABRICS[g]?.[k] || ''; await setGarment(g, true); last = snap(); ui() } await settle(null); $('home')?.close() })(), 'Could not start a new design') }
async function openHome() {
  const r = await homePage({list: () => host.recents(), garments: garments.filter(g => !garment(g).of).map(g => [g, garment(g).label.replace('Lanyard, ', '').replace(/^./, c => c.toUpperCase())]), current: {name: P.info.style || (filePath ? filePath.split(/[\\/]/).pop().replace(/\.mockup$/, '') : 'Untitled style'), garment: garment(P.garment).label, file: filePath, saved: pristine(), empty: pristine() && !filePath && !P.layers.length, pic: await picture().catch(() => '')},
    fresh: g => newDoc(g), browse: () => openDoc(), forget: p => host.forget(p), open: p => tell((async () => { if (!fresh()) return; const q = await host.openRecent(p); await adopt(parse(q.text)); await settle(q.path); $('home')?.close() })(), 'Could not open that file')})
  return r
}
const openGiven = async r => { if (!fresh()) return; await adopt(parse(r.text)); await settle(r.path); $('home')?.close() }      // a file double-clicked in Explorer
host.onOpen?.(r => window.ready.then(() => tell(openGiven(r), 'Could not open that file')))
// a newer Mesis: a notice once, then a button in the status bar until the app closes
let updSaid = false
const showUpdate = u => { if (!u) return; const b = $('upd'); b.textContent = `Mesis ${u.version} is available`; b.title = 'Download the new version'; b.hidden = false; b.onclick = () => host.getUpdate('url'); if (!updSaid) { updSaid = true; say(`Mesis ${u.version} is available.`, false, ['Download', () => host.getUpdate('url')]) } }
host.onUpdate?.(showUpdate); host.update?.().then(showUpdate)
const openDoc = () => tell((async () => { if (!fresh()) return; const r = await host.open(); if (!r) return; await adopt(parse(r.text)); await settle(r.path); $('home')?.close() })(), 'Could not open that file')
$('undo').onclick = () => travel(undoStack, redoStack); $('redo').onclick = () => travel(redoStack, undoStack)
$('addtext').onclick = $('addtext2').onclick = () => tell(addText(), 'Could not add text'); $('homebtn').onclick = () => tell(openHome(), 'Could not open the home page'); $('batchbtn').onclick = () => { $('dlg').close(); tell(batch(), 'Could not export') }
$('add').onclick = $('add2').onclick = () => $('file').click(); $('file').onchange = e => { tell(addFiles([...e.target.files]), 'Could not add the image'); e.target.value = '' }
for (const b of $('views').querySelectorAll('[data-a]')) b.onclick = () => view.look(+b.dataset.a)
view.onTurn(a => { for (const b of $('views').querySelectorAll('[data-a]')) b.setAttribute('aria-pressed', Math.abs(((a - b.dataset.a + 540) % 360) - 180) < 4) })
fillIcons(document)
$('bg').onclick = () => colorTab('bg'); $('bd').onchange = e => backdrop(e.target.checked); $('addway').onclick = addWay
$('grid').onchange = e => { grid = e.target.checked; redraw() }
for (const b of document.querySelectorAll('[data-tab]')) b.onclick = () => showTab(b.dataset.tab)
const lay = f => () => { const l = layer(); if (!l) return; if (l.locked) return say('That layer is locked. Unlock it first.', true); f(l); commit() }, none = () => !layer(), shift = d => lay(l => { const i = P.layers.indexOf(l), j = clamp(i + d, 0, P.layers.length - 1); P.layers.splice(i, 1); P.layers.splice(j, 0, l) })
const onPanel = () => layer() && meta?.panels[layer().panel]?.printable, pair = () => onPanel() && otherSide(layer().panel, meta)
/** moves the selected layers to another part of the garment. Front and back keep their place below the neck; anything else goes in the middle, shrunk if it does not fit. */
function moveTo(n) {
  const p = meta.panels[n], L = picked().filter(l => !l.locked && l.panel !== n), neck = k => (k === 'front' || k === 'back') && meta.name !== 'cap'; if (!L.length) return say('That layer is locked. Unlock it first.', true)
  for (const l of L) { const q = meta.panels[l.panel]; if (q && neck(l.panel) && neck(n)) { l.y += p.neckY - q.neckY; l.x += centreX(p) - centreX(q) } else { l.x = centreX(p); l.y = (p.box[1] + (neck(n) ? p.neckY : p.box[3])) / 2 } l.panel = n; if (l.span) { l.span = l.turn = false } fitLayer(l, meta, P.assets); if (!neck(n) && !l.fit) l.x = centreX(p) }
  panel = n; view.look(LOOK[n] ?? 0); commit(); say('Moved to ' + panelLabel(n).toLowerCase())
}
const parts = () => Object.entries(meta?.panels || {}).filter(([n, p]) => p.printable && picked().some(l => l.panel !== n)).map(([n]) => ({label: panelLabel(n), run: () => moveTo(n)}))
const LAYER_MENU = ['dup', 'other', 'moveto', 'forward', 'backward', 'centrex', 'centrey', 'mirror', 'recolor', 'cutout', 'lock', 'hide', 'del'], STAGE_MENU = ['add', 'addtext', 'frame', 'grid', 'backdrop', 'panels', 'find']
const CMDS = [
  {menu: 'File', id: 'home', label: 'Home', key: 'Ctrl+Shift+H', run: () => tell(openHome(), 'Could not open the home page')}, {menu: 'File', id: 'new', label: 'New', key: 'Ctrl+N', run: () => newDoc()}, {menu: 'File', id: 'open', label: 'Open…', key: 'Ctrl+O', run: openDoc},
  {menu: 'File', id: 'save', label: 'Save', key: 'Ctrl+S', run: () => doSave(), typing: true, sep: 1}, {menu: 'File', id: 'saveas', label: 'Save as…', key: 'Ctrl+Shift+S', run: () => doSave(true), typing: true},
  {menu: 'File', id: 'add', label: 'Add image…', key: 'Ctrl+I', run: () => $('file').click(), sep: 1}, {menu: 'File', id: 'addtext', label: 'Add text', key: 'T', run: () => tell(addText(), 'Could not add text')}, {menu: 'File', id: 'export', label: 'Export…', key: 'Ctrl+E', run: () => $('export').click()}, {menu: 'File', id: 'batch', label: 'Batch export…', key: 'Ctrl+Shift+E', run: () => tell(batch(), 'Could not export')},
  {menu: 'Edit', id: 'undo', label: 'Undo', key: 'Ctrl+Z', run: () => $('undo').click(), off: () => !undoStack.length}, {menu: 'Edit', id: 'redo', label: 'Redo', key: ['Ctrl+Y', 'Ctrl+Shift+Z'], run: () => $('redo').click(), off: () => !redoStack.length},
  {menu: 'Edit', id: 'dup', label: 'Duplicate', key: 'Ctrl+D', run: () => dup(), off: none, sep: 1}, {menu: 'Edit', id: 'other', label: () => pair() ? 'Copy to ' + panelLabel(pair()).toLowerCase() : 'Copy to other side', key: 'Ctrl+Shift+D', run: () => { const l = layer(), c = {...structuredClone(mirrorTo(l, pair(), meta)), id: uid(), at: {}, locked: false}; P.layers.push(c); one(c.id); panel = c.panel; view.look(LOOK[panel] ?? 0); commit() }, off: () => !pair()},
  {menu: 'Edit', id: 'moveto', label: 'Move to', sub: parts, run: () => {}, off: () => none() || picked().every(l => l.locked)},
  {menu: 'Edit', id: 'all', label: 'Select all on this panel', key: 'Ctrl+A', run: () => { const L = P.layers.filter(l => l.panel === panel && l.visible); if (!L.length) return; one(L.at(-1).id); for (const l of L.slice(0, -1)) also.add(l.id); ui(); redraw() }, off: () => !P.layers.some(l => l.panel === panel)},
  {menu: 'Edit', id: 'del', label: 'Delete', key: ['Delete', 'Backspace'], run: del, off: none},
  {menu: 'Edit', id: 'forward', label: 'Bring forward', key: ']', run: shift(1), off: none, sep: 1}, {menu: 'Edit', id: 'backward', label: 'Send backward', key: '[', run: shift(-1), off: none},
  {menu: 'Edit', id: 'centrex', label: 'Centre across', key: 'C', run: lay(l => { l.x = centreX(meta.panels[l.panel]) }), off: () => !onPanel(), sep: 1}, {menu: 'Edit', id: 'centrey', label: 'Centre up and down', key: 'Shift+C', run: lay(l => { const p = meta.panels[l.panel]; l.y = (p.box[1] + (l.panel === 'front' || l.panel === 'back' ? p.neckY : p.box[3])) / 2 }), off: () => !onPanel()}, {menu: 'Edit', id: 'mirror', label: 'Mirror', key: 'M', run: lay(l => { l.flip = !l.flip }), off: none},
  {menu: 'Edit', id: 'recolor', label: 'Recolor…', key: 'R', run: () => colorTab('art'), off: () => !layer() || layer().locked, sep: 1}, {menu: 'Edit', id: 'cutout', label: 'Remove background…', run: () => tell(removeBg(layer()), 'Could not remove the background'), off: () => !layer() || layer().locked},
  {menu: 'Edit', id: 'lock', label: () => layer()?.locked ? 'Unlock' : 'Lock', key: 'L', run: () => { const v = !layer().locked; for (const l of picked()) l.locked = v; commit() }, off: none, sep: 1}, {menu: 'Edit', id: 'hide', label: () => layer() && !layer().visible ? 'Show' : 'Hide', key: 'H', run: () => { const v = !layer().visible; for (const l of picked()) l.visible = v; commit() }, off: none},
  {menu: 'Edit', id: 'limits', label: 'Print limits…', run: limitsDialog, sep: 1}, {menu: 'Edit', id: 'names', label: 'Names and numbers…', run: () => tell(editRoster(), 'Could not open names and numbers')},
  ...[['Front', 0, 'front'], ['3/4', 28], ['Left', 90], ['Back', 180, 'back'], ['Right', -90]].map(([t, a], i) => ({menu: 'View', id: 'v' + a, label: t, key: String(i + 1), run: () => view.look(a)})),
  {menu: 'View', id: 'lights', label: 'Lighting…', run: () => $('lightbox').showPopover()}, {menu: 'View', id: 'hist', label: 'History', run: () => { document.body.classList.remove('bare'); $('histsec').hidden = false; $('histbox').open = !$('histbox').open }, on: () => $('histbox').open},
  {menu: 'View', id: 'frame', label: 'Frame this panel', key: 'F', run: () => view.look(LOOK[panel] ?? 0)},
  {menu: 'View', id: 'grid', label: '5 cm grid', key: 'G', run: () => { grid = $('grid').checked = !grid; redraw() }, on: () => grid, sep: 1}, {menu: 'View', id: 'backdrop', label: 'Export background', key: 'B', run: () => backdrop(!showBg), on: () => showBg}, {menu: 'View', id: 'panels', label: 'Side panels', key: '\\', run: () => document.body.classList.toggle('bare'), on: () => !document.body.classList.contains('bare')},
  {menu: 'View', id: 'zin', label: 'Zoom in on the flat panel', key: 'Ctrl+=', run: () => zoomFlat(fv.z * 1.5), sep: 1}, {menu: 'View', id: 'zout', label: 'Zoom out', key: 'Ctrl+-', run: () => zoomFlat(fv.z / 1.5)}, {menu: 'View', id: 'zfit', label: 'Whole flat panel', key: 'Ctrl+0', run: () => zoomFlat(1)}, {menu: 'View', id: 'zsel', label: 'Zoom to the selected image', key: 'Z', run: () => { if ($('tab-art').hidden) showTab('art'); requestAnimationFrame(zoomToSel) }, off: none},
  {menu: 'View', id: 'sizes', label: 'Reset panel sizes', run: () => { for (const h of document.querySelectorAll('.split')) h.ondblclick(new Event('dblclick')); cssv('--lh')(null); try { localStorage.removeItem('sizes') } catch { /* private */ } }},
  {menu: 'View', id: 'tart', label: 'Artwork', key: 'F5', run: () => showTab('art'), sep: 1}, {menu: 'View', id: 'tcol', label: 'Color', key: 'F6', run: () => showTab('col')}, {menu: 'View', id: 'tpack', label: 'Tech pack', key: 'F7', run: () => showTab('pack')},
  {menu: 'Color', id: 'drop', label: 'Pick from the screen', key: 'I', run: () => { if ($('tab-col').hidden) showTab('col'); cp.dropper() }}, {menu: 'Color', id: 'addway', label: 'Add colorway', key: 'Ctrl+Shift+N', run: addWay, sep: 1}, {menu: 'Color', id: 'nextway', label: 'Next colorway', key: 'N', run: () => useWay(P.ways[(P.ways.findIndex(w => w.id === P.way) + 1) % P.ways.length].id), off: () => P.ways.length < 2}, {menu: 'Color', id: 'same', label: 'Make every part the body color', run: () => { Object.assign(P.colors, {rib: null, cuff: null, hem: null, thread: null, cord: null, panels: {}}); commit() }},
  {menu: 'Help', id: 'find', label: 'Find a command', key: ['Ctrl+K', 'F3'], run: () => cmd.find(), typing: true}, {menu: 'Help', id: 'help', label: 'Mouse and keyboard', key: 'F1', run: () => $('helpbox').showPopover(), typing: true}, {menu: 'Help', id: 'tour', label: 'Take the tour', run: () => tour(showTab)},
]
const cmd = commands(CMDS, $('menubar')), run = id => CMDS.find(c => c.id === id).run()
const cssv = k => v => v === null ? document.documentElement.style.removeProperty(k) : document.documentElement.style.setProperty(k, v + 'px'), wide = id => () => $(id).getBoundingClientRect().width, tall = e => () => (typeof e === 'string' ? $(e) : e).getBoundingClientRect().height
{ // every panel edge can be dragged
  const app = $('app'), hl = splitter({key: 'left', dir: 'x', label: 'Width of the left panel', get: wide('left'), set: cssv('--lw'), min: 190, max: () => Math.min(620, innerWidth - $('right').offsetWidth - 320)}), hr = splitter({key: 'right', dir: 'x', label: 'Width of the right panel', get: wide('right'), set: cssv('--rw'), sign: -1, min: 290, max: () => innerWidth - $('left').offsetWidth - 320}); hl.id = 'splitL'; hr.id = 'splitR'; app.append(hl, hr)
  for (const [id, key, label] of [['garsec1', 'garment', 'Height of Garment'], ['waysec', 'ways', 'Height of Colorways']]) { const s = $(id); s.after(splitter({key, dir: 'y', label, get: tall(s), set: v => { s.style.height = v === null ? '' : v + 'px'; s.classList.toggle('sized', v !== null) }, min: 64, max: () => $('left').clientHeight - 120})) }
  const hs = $('histsec'), hh = splitter({key: 'history', dir: 'y', label: 'Height of History', get: tall('history'), set: cssv('--hh'), sign: -1, min: 48, max: () => $('left').clientHeight - 200}); hs.prepend(hh)
  $('flatbox').after(splitter({key: 'flat', dir: 'y', label: 'Height of the flat panel', get: tall('flatbox'), set: v => { $('flatbox').style.flex = v === null ? '' : `0 0 ${v}px` }, min: 120, max: () => $('right').clientHeight - 120}))
  const wh = $('wheel'); wh.after(splitter({key: 'wheel', dir: 'y', label: 'Size of the color wheel', get: tall(wh), set: cssv('--wh'), min: 110, max: () => Math.min($('right').clientWidth - 40, 640)}))
}
/** the drawing above the measurements is made again whenever the tab changes */
const liveEdge = () => { const s = $('livef'); s.after(splitter({key: 'live', dir: 'y', label: 'Height of the drawing', get: tall(s), set: v => cssv('--lh')(v === null ? null : v - 6), min: 110, max: () => $('right').clientHeight - 160})) }
numberFields(); addEventListener('pointerover', e => { if (e.target !== view.dom && e.target !== $('flat')) hint(e.target.closest?.('[data-hint]')?.dataset.hint) })
addEventListener('keydown', e => {
  if (blocked()) return
  const typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== 'checkbox', k = e.key.toLowerCase(), l = layer()
  if (cmd.key(e, typing) || typing) return
  if (k === 'escape') { one(null); ui(); redraw() }
  else if (l && !l.locked && k.startsWith('arrow')) { e.preventDefault(); const s = e.shiftKey ? 1 : .1; for (const q of picked()) if (!q.locked) { if (k === 'arrowleft') q.x -= s; if (k === 'arrowright') q.x += s; if (k === 'arrowup') q.y += s; if (k === 'arrowdown') q.y -= s } commit() }
})
window.ready = (async () => {
  await loadFast(fetch('fast.wasm').then(r => r.arrayBuffer())); await Promise.race([Promise.all(Object.keys(FONTS).map(font => loadFont({...blankText(), font}))), new Promise(r => setTimeout(r, 3000))])
  garments = await host.garments(); const at = g => (GARMENTS.indexOf(garment(g).of || g) + 99) % 99 + (garment(g).of ? .5 : 0); garments.sort((a, b) => at(a) - at(b))
  for (const b of $('neck').children) b.onclick = () => { const q = garment(P.garment), g = b.dataset.n === 'v' ? q.v : q.of || P.garment; if (g !== (wanted || P.garment)) tell(setGarment(g, false, true), 'Could not load that garment') }
  picker = garmentPicker($('garments'), garments.filter(g => !garment(g).of).map(g => [g, garment(g).label.replace('Lanyard, ', '').replace(/^./, c => c.toUpperCase())]), g => g !== (garment(wanted || P.garment).of || wanted || P.garment) && tell(setGarment(g), 'Could not load that garment'))
  let d = null, was = null, bad = false; if (!location.search.includes('cli')) try { was = await host.restore(); if (was) d = parse(was.text) } catch (e) { console.error(e); bad = true; await host.setAside() }
  await adopt(blank()); savedSnap = last
  if (d) try { await adopt(d); filePath = was.path; if (was.saved) savedSnap = last; await host.dirty(!pristine()) } catch (e) { console.error(e); bad = true; await host.setAside(); await adopt(blank()) }
  docUi(); const given = location.search.includes('cli') ? null : await host.launchFile?.()
  const quiet = /cli|nohome/.test(location.search), home = given || quiet ? null : openHome().catch(console.error)
  if (given) tell(openGiven(given), 'Could not open that file')
  if (!quiet && !toured()) Promise.resolve(home).then(() => $('home') ? $('home').addEventListener('close', () => setTimeout(() => tour(showTab), 300)) : tour(showTab))      // first run: the tour, once the home page is out of the way
  if (bad) say('Your last design could not be read. It was kept as an autosave.bad file in the app\'s data folder.', true)
})()
tell(window.ready, 'Could not start')
window.__test = {get P() { return P }, get sel() { return sel }, set sel(v) { one(v); ui(); redraw() }, get also() { return also }, travel: n => n < 0 ? travel(undoStack, redoStack, -n) : travel(redoStack, undoStack, n), dyes, addFiles, addText, retype, batchRun, openHome, exportAll, setGarment, view, spot3d, commit, get meta() { return meta }}
