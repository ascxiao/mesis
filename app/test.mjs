import {cleanText, fillIn, readRoster, rosterIssues} from './text.js'
import {cleanWash, newWash, WASHES, SURFACES, surfaceNormals} from './cloth.js'
import {FINISH} from './finish.js'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {prepMeta, hit, drag, corners, rotHandle, heightOf, placement, moveLayer, reframe, applyPreset, presets, palette, csv, toLocal, fromLocal, fitLayer, fileSafe, centreX, calc, otherSide, mirrorTo, freeSpot, bounds} from './core.js'
import {toHsv, toHex, readHex, harmony} from './color.js'
import {specRows, construction, SIZES, baseValues} from './specs.js'
import {flat, unfit} from './flats.js'
import {techPack, openItems, specCsvRows, contrast, hardToSee} from './techpack.js'
import {tiles, repeatUnit, layersOn} from './core.js'
import {fitTo, otherStrap, setUnder, panelColors} from './core.js'
import {METHODS, limitOf, edges, partColors} from './specs.js'
import {loadFast, inks, stitch} from './fast.js'
import {mp4} from './mp4.js'
const GARMENTS = ['tee', 'tee_oversized', 'longsleeve', 'crewneck', 'hoodie', 'tank', 'tee_v', 'tee_oversized_v', 'longsleeve_v', 'windbreaker', 'bomber', 'varsity', 'coach', 'denim_jacket', 'polo', 'cap', 'socks', 'lanyard', 'lanyard_double', 'lanyard_detach']
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} vs ${b}`)
const load = n => prepMeta(JSON.parse(fs.readFileSync(new URL(`../models/out/${n}.json`, import.meta.url))))
const A = {a: {w: 1000, h: 500, mime: 'image/png', data: 'data:image/png;base64,AA==', name: 'x.png'}}
const mk = o => ({id: '1', asset: 'a', name: 'logo', panel: 'front', x: 0, y: -25, w: 20, rot: 0, flip: false, opacity: 1, visible: true, locked: false, method: '', pantone: '', note: '', ...o})
const tee = load('tee')
near(tee.panels.front.neckY, -12.8, .3); near(tee.panels.back.neckY, -3, .3)                       // neck seam matches the pattern
{ const l = mk({rot: 37}), p = [3, -20], q = fromLocal(l, toLocal(l, p)); near(q[0], p[0]); near(q[1], p[1]) }
{ const l = mk({}), t = 1; assert.equal(hit([l], A, 'front', [9.9, -29.9], '1', t).mode, 'scale'); assert.equal(hit([l], A, 'front', [0, -25], null, t).mode, 'move'); assert.equal(hit([l], A, 'front', rotHandle(l, 10, t), '1', t).mode, 'rotate'); assert.equal(hit([l], A, 'back', [0, -25], null, t), null); assert.equal(hit([{...l, locked: true}], A, 'front', [0, -25], null, t), null) }
{ const l = mk({}); drag(l, 'scale', [10, -20])('front', [20, -15]); near(l.w, 40) }
{ const l = mk({}); drag(l, 'rotate', [0, -15])('front', [10, -25]); near(l.rot, 90) }              // top handle dragged to the right = clockwise
{ const l = mk({x: 5}); drag(l, 'move', [5, -25])('front', [.2, -30]); near(l.x, 0); near(l.y, -30) } // snaps to centre
{ const l = mk({x: 5}); drag(l, 'move', [5, -25])('back', [7, -40]); assert.equal(l.panel, 'back'); near(l.x, 7) }
{ const l = mk({rot: 90}), c = corners(l, 10); near(Math.max(...c.map(p => p[0])), 5); near(Math.max(...c.map(p => p[1])), -15) }
{ const l = mk({}); applyPreset(l, presets('front', tee.panels.front)[0][1], A); const q = placement(l, tee, A); near(q.vert, 7); near(q.dx, 9.5); assert.equal(q.side, "wearer's left"); assert.ok(q.inside); assert.equal(q.dpi, Math.round(1000 / (9 / 2.54))) }
assert.ok(!placement(mk({x: 27}), tee, A).inside)
for (const g of GARMENTS) {
  const m = load(g), l = mk({panel: 'strap_l' in m.panels ? 'strap_l' : 'brim' in m.panels ? 'brim' : 'sleeve_l' in m.panels ? 'sleeve_l' : 'back' in m.panels ? 'back' : 'left', y: 5}); fitLayer(l, m, A); assert.ok(m.panels[l.panel].printable, g)
  const spec = {basis: 'retail', base: 'M', sizes: SIZES, unit: 'cm', rows: {}}, rows = specRows(g, spec)
  const one = g === 'cap' || g === 'socks' || /^lanyard/.test(g)
  for (const r of rows) { assert.ok(r.label && r.base > 0, g + r.code); if (!one) { near(r.sizes.M, r.base); near(r.sizes.L - r.sizes.M, r.grade, .051) } }
  // base size change keeps the same garment; the model column matches the real pattern
  if (!one) { near(specRows(g, {...spec, base: 'L'})[0].sizes.M, rows[0].sizes.M, .051); const f = m.panels.front, band = rows.find(r => r.code === 'BDH')?.model || 0; near(rows.find(r => r.code === 'CH').model, f.w, .6); near(rows.find(r => r.code === 'L').model, -f.box[1] + band, .6) }
  for (const s of ['front', 'back']) { const F = flat(g, Object.fromEntries(rows.map(r => [r.code, r.base])), s); assert.ok(!/NaN|undefined/.test(F.svg), g + s); for (const [k, v] of Object.entries(F.pom)) if (v) assert.ok(v.flat().every(Number.isFinite), g + k) }
  for (const basis of ['retail', 'model']) { const m = baseValues(specRows(g, {...spec, basis})), seen = new Set()      // every arrow is as long as the measurement it shows
    for (const s of ['front', 'back', ...(g === 'cap' || g === 'hoodie' ? ['side'] : [])]) for (const [k, p] of Object.entries(flat(g, m, s).pom)) if (p) { seen.add(k); near(p.reduce((d, q, i) => i ? d + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0, 0), m[k], .02) }
    assert.deepEqual(Object.keys(m).filter(k => !seen.has(k)), g === 'cap' ? ['CIR'] : []) }
  const P = {garment: g, colors: {base: '#112233', panels: {}}, layers: [l, mk({panel: g === 'socks' ? 'right' : /^lanyard/.test(g) ? 'strap_r' : 'front', name: '<b>x</b>'})], assets: A, spec, info: {style: '<script>1</script>', number: '', brand: '', fabric: 'c', gsm: '1'}}
  const h = techPack(P, m, {}, {}, 'today').html; assert.ok(!/<script|<b>x<\/b>|NaN|undefined/.test(h), g + ' html ' + (h.match(/.{60}(NaN|undefined|<script).{40}/) || [])[0]); assert.ok(openItems(P, m).length > (/^lanyard/.test(g) ? 3 : 4), g)
  for (const u of ['cm', 'in']) assert.equal(new Set(specCsvRows({...P, spec: {...spec, unit: u}}).map(r => r.length)).size, 1)
}
{ const tank = load('tank'), cap = load('cap'), l = mk({panel: 'sleeve_l', x: 1, y: 2, w: 9}), f = mk({w: 34}); for (const q of [l, f]) { moveLayer(q, 'tee', 'cap', 'tee', cap, A); moveLayer(q, 'cap', 'tank', 'tee', tank, A); moveLayer(q, 'tank', 'tee', 'tank', tee, A) } assert.deepEqual([l.panel, l.x, l.y, l.w, f.w], ['sleeve_l', 1, 2, 9, 34]); moveLayer(f, 'tee', 'cap', 'tee', cap, A); assert.ok(f.w < 20) }
{ const l = mk({x: 3, y: -20, w: 20, rot: 30, flip: true, at: {cap: {panel: 'front', x: 1, y: 5, w: 8, rot: 0}}}), o = JSON.stringify(l); reframe(l, [100, 50, 400, 250], 1000, 500); near(l.w, 6); near(l.at.cap.w, 2.4); reframe(l, [100, 50, 400, 250], 1000, 500, true); const b = JSON.parse(o); near(l.x, b.x); near(l.y, b.y); near(l.w, 20); near(l.at.cap.x, 1); near(l.at.cap.y, 5) }
{ // measurements: the validator's cases
  const S = o => ({basis: 'retail', base: 'M', sizes: SIZES, unit: 'cm', rows: {}, ...o}), get = (sp, c, g = 'tee') => specRows(g, sp).find(r => r.code === c)
  const inch = ['S', 'M', 'L', 'XL'].map(s => get(S({unit: 'in'}), 'CH').sizes[s] / 2.54); near(inch[1] - inch[0], 2); near(inch[3] - inch[2], 2); assert.equal(inch[1] * 8 % 1, 0)      // even steps in round inches
  let r = get(S({rows: {CH: {v: 55.5, s: {XL: 70}}}}), 'CH'); near(r.sizes.XL, 70); near(r.sizes.S, 50.5)
  r = get(S({base: 'XL', rows: {CH: {v: 55.5 + 10, s: {XL: 70}}}}), 'CH'); near(r.base, 70); near(r.sizes.M, 55.5)
  assert.ok(get(S({rows: {ND: {g: 8}}}), 'ND').sizes.XS >= 0)
  assert.ok(!get(S({}), 'RIB', 'hoodie') && get(S({}), 'HEM', 'hoodie').label.includes('waistband'))
  const m = Object.fromEntries(specRows('hoodie', S({rows: {PKW: {v: 30}, BDH: {v: 8}}})).map(q => [q.code, q.base])), con = JSON.stringify(construction('hoodie', m, 'cm')); assert.ok(con.includes('30 cm x 19 cm') && con.includes('8 cm finished')); assert.ok(!/ cm/.test(JSON.stringify(construction('hoodie', m, 'in')).replace('stitches/cm', '').replace('4 stitches', '')))
  // own rows follow the size, not the column
  const P = {garment: 'tee', spec: S({sizes: ['S', 'M']}), pack: {text: {'spec/xa/1': {v: 'Side slit', was: ''}, 'spec/xa/S': {v: '10', was: ''}, 'spec/xa/M': {v: '11', was: ''}, 'spec/h/S': {v: 'Small', was: 'S'}}, rows: {spec: {add: [{id: 'xa'}]}}, hide: [], order: [], pages: [], notes: []}}
  P.spec.sizes = ['XS', 'S', 'M']; const c = specCsvRows(P); assert.deepEqual(c.at(-1).slice(-3), ['', '10', '11']); assert.equal(c[0][5], 'Small')
  assert.equal(fileSafe('a'.repeat(59) + '. x'), 'a'.repeat(59)); assert.equal(fileSafe('x'.repeat(59) + '\u{1F600}z'), 'x'.repeat(59) + '\u{1F600}'); assert.equal(fileSafe('CON'), 'CON_'); assert.equal(fileSafe('../a:b'), '.. a b')
  const hood = load('hoodie'), far = mk({x: 150}); assert.ok(placement(far, hood, A).off); assert.ok(placement(mk({y: -50}), hood, A).pocket && !placement(mk({y: -25}), hood, A).pocket)
  const hp = hood.panels.hood_l, hl = mk({panel: 'hood_l', x: 0, y: 10}), cx = (hp.box[0] + hp.box[2]) / 2; drag(hl, 'move', [0, 10], n => centreX(hood.panels[n]))('hood_l', [cx + .3, 10]); near(hl.x, cx)
  applyPreset(hl, presets('sleeve_l', tee.panels.sleeve_l)[0][1], A); near(placement({...hl, panel: 'sleeve_l'}, tee, A).dx, 0)
  const long = mk({name: 'A'.repeat(80), flip: true, opacity: .6}), h = techPack({garment: 'tee', colors: {base: '#ffffff', panels: {}}, layers: Array(20).fill(long), assets: A, spec: S({}), info: {style: 'a"b\\c</style>'}}, tee, {}, {}, 'd').html
  assert.ok(h.includes('Mirrored') && h.includes('60%') && !/repeat\(\d,1fr\)/.test(h) && !h.includes('c</style>') && (h.match(/class="arts"/g) || []).length === 3)
}
{ // running titles keep what was typed, and cannot break out of the style block
  const P = {garment: 'tee', colors: {base: '#ffffff', panels: {}}, layers: [mk({x: 150})], assets: A, spec: {basis: 'retail', base: 'M', sizes: ['M'], unit: 'cm', rows: {}}, info: {style: 'R&D <b>x</b> "q"'}, pack: {text: {'title/summary': {v: 'A "quoted" \\ <b> I <3 cotton> é', was: 'Summary'}}, rows: {}, hide: [], order: [], pages: [], notes: []}}, h = techPack(P, tee, {}, {}, 'd').html
  assert.ok(h.includes('R&D \\3c b\\3e x') && h.includes('A \\22 quoted\\22  \\5c  \\3c b\\3e  I \\3c 3 cotton\\3e  é')); assert.equal(h.split('</style>').length, 2)
}
{ // edits on top of the generated pack
  const l = mk({}), P = {garment: 'tee', colors: {base: '#ffffff', panels: {}}, layers: [l], assets: A, spec: {basis: 'retail', base: 'M', sizes: ['S', 'M', 'L'], unit: 'cm', rows: {L: {s: {L: 80}}}}, info: {style: 'x', label: ''}, pack: {text: {}, rows: {}, hide: [], order: [], pages: [], notes: []}}
  const go = e => techPack(P, tee, {}, {}, 'd', e), K = P.pack
  assert.ok(specCsvRows(P)[1].at(-1) === '80' && specCsvRows(P)[1].at(-2) === '72')
  K.text['con/side-seams/1'] = {v: 'French <seam>', was: 'Overlocked'}; let r = go(); assert.ok(r.html.includes('French &lt;seam&gt;') && !r.stale.length && !r.html.includes('data-k'))
  K.text['con/side-seams/1'].was = 'older'; assert.deepEqual(go().stale, ['con/side-seams/1']); assert.ok(go(true).html.includes('data-k="con/side-seams/1"'))
  K.rows.spec = {del: ['HH'], add: [{id: 'xa'}]}; K.text['spec/xa/1'] = {v: 'Side slit', was: ''}; r = specCsvRows(P); assert.ok(!r.some(q => q[1] === 'Hem height') && r.at(-1)[1] === 'Side slit' && r.at(-1).length === r[0].length); assert.ok(go().html.includes('Side slit') && !go().html.includes('Hem height'))
  K.pages.push({id: 'p1'}); K.text['own/p1/body'] = {v: 'Special wash', was: 'Type here'}; K.notes.push({id: 'n1', page: 'drawing', x: 10, y: 20, tx: 30, ty: 40}); r = go(); assert.ok(r.html.includes('Special wash') && r.html.includes('class="call"') && r.order.at(-2) === 'own/p1' && r.order.at(-1) === 'log')
  const n0 = (go().html.match(/<section/g) || []).length; K.hide.push('views', 'log'); K.order = ['spec', 'summary']; r = go(); assert.equal((r.html.match(/<section/g) || []).length, n0 - 1); assert.deepEqual(r.hidden.map(h => h[0]), ['log']); assert.ok(r.order.indexOf('spec') < r.order.indexOf('summary') && new Set(r.order).size === r.order.length)
}
{ const px = new Uint8ClampedArray(4000); for (let i = 0; i < 1000; i++) px.set(i < 600 ? [255, 0, 0, 255] : i < 900 ? [0, 0, 255, 255] : [0, 0, 0, 0], i * 4); const p = palette(px); assert.deepEqual(p.colors.map(c => c.hex), ['#ff0000', '#0000ff']); assert.ok(p.flat) }
assert.equal(csv([['=1+1', 'a"b', '-2']]), '﻿\'=1+1,"a""b",-2')
{ // a drawing follows every measurement, and numbers that cannot go together are pointed out
  const spec = {basis: 'retail', base: 'M', sizes: SIZES, unit: 'cm', rows: {}}
  for (const g of GARMENTS) for (const r of specRows(g, spec)) for (const k of [.8, 1.2]) assert.deepEqual(unfit(g, baseValues(specRows(g, {...spec, rows: {[r.code]: {v: r.base * k}}}))), [], g + r.code)
  assert.ok(unfit('tee', baseValues(specRows('tee', {...spec, rows: {CH: {v: 110}}}))).includes('AH'))
}
{ // repeats cover the panel, the printed unit has the right spacing, limits follow the method
  const l = mk({w: 5, rot: 30, repeat: {type: 'brick', gx: 2, gy: 1, all: true}}), T = tiles(l, 2.5, tee.panels.front.box), b = tee.panels.front.box
  for (const p of [[b[0], b[1]], [b[2], b[3]], [0, -30], [b[0], b[3]]]) assert.ok(T.some(([a, c]) => { const q = toLocal(l, p); return Math.abs(q[0] - a) <= 3.6 && Math.abs(q[1] - c) <= 1.8 }), 'gap at ' + p)
  assert.ok(T.length < 3000 && tiles(mk({w: .05, repeat: {type: 'grid', gx: -50, gy: -50}}), .05, b).length <= 3000)
  assert.deepEqual(repeatUnit(l, 2.5), {w: 7, h: 7, at: [[3.5, 1.75], [0, 5.25], [7, 5.25]]}); assert.equal(repeatUnit({...l, repeat: {type: 'half', gx: 2, gy: 1}}, 2.5).w, 14)
  assert.equal(layersOn([l, mk({id: '2'})], 'back', tee).length, 1); assert.equal(layersOn([l], 'front', tee).length, 1)
  assert.equal(limitOf(mk({method: 'DTG'}), {}).w, 35); assert.equal(limitOf(mk({method: 'screen print with foil'}), {}).h, 45); assert.equal(limitOf(mk({method: 'Sublimation'}), {}), null); assert.equal(limitOf(mk({method: ''}), {}), null)
  assert.equal(limitOf(mk({method: 'DTG'}), {limits: {DTG: [60, 80]}}).w, 60); assert.equal(limitOf(mk({method: 'DTG'}), {limits: {DTG: null}}), null); assert.equal(limitOf(mk({method: 'Embroidery'}), {garment: 'cap'}).h, 5.5)
  const P = {garment: 'tee', colors: {base: '#ffffff', panels: {}}, layers: [{...l, method: 'DTG'}, mk({id: '3', w: 50, method: 'DTG', stitch: 'flat'})], assets: A, spec: {basis: 'retail', base: 'M', sizes: ['M'], unit: 'cm', rows: {}}, info: {style: 'x'}}, h = techPack(P, tee, {}, {a: {colors: [{hex: '#ff0000'}], flat: true, sew: {stitches: 7321, thin: .1, flat: false}}}, 'd').html
  assert.ok(h.includes('Brick, 2 cm') && h.includes('About 7500') && h.includes('0.8 mm') && (h.match(/<use /g) || []).length > 20 && !/NaN|undefined/.test(h)); assert.ok(openItems(P, tee).some(t => /larger than most shops do for DTG/.test(t)))
}
{ // edges follow the rib or the body until they get their own colour, and then show up in the pack
  const c = {base: '#ffffff', rib: '#112233', cuff: null, hem: null, panels: {}}
  assert.deepEqual([partColors('tee', c).cuff, partColors('tee', c).hem, partColors('hoodie', c).cuff, partColors('hoodie', c).hem, partColors('tank', c).cuff], ['#ffffff', '#ffffff', '#112233', '#112233', '#112233']); assert.equal(partColors('tee', {...c, hem: '#aa0000'}).hem, '#aa0000'); assert.deepEqual(edges('cap'), {})
  for (const g of GARMENTS) { const P = {garment: g, colors: {...c, cuff: '#aa0000', hem: '#00aa00'}, layers: [], assets: {}, spec: {basis: 'retail', base: 'M', sizes: ['M'], unit: 'cm', rows: {}}, info: {style: 'x', fabric: 'cotton', gsm: '200'}}, h = techPack(P, load(g), {}, {}, 'd').html, E = edges(g); assert.ok(!/NaN|undefined/.test(h), g); for (const [k, c] of [['cuff', '#aa0000'], ['hem', '#00aa00']]) if (E[k]) assert.ok(h.includes(c.toUpperCase()) && h.includes(`fill="${c}"`) && h.includes(E[k].label), g + k) }
}
{ // the Rust part, and the video file
  await loadFast(fs.readFileSync(new URL('./fast.wasm', import.meta.url))); const n = 200, px = new Uint8ClampedArray(n * n * 4); for (let i = 0; i < n * n; i++) if (Math.hypot(i % n - 100, (i / n | 0) - 100) < 80) px.set([200, 30, 40, 255], i * 4)
  const r = stitch(px, n, n, [[200, 30, 40]], 20, false, 35); near(r.area, Math.PI * 16, .6); assert.ok(r.stitches > 2000 && r.thin < .01 && r.data[0 + 3] === 0 && r.data[(100 * n + 100) * 4 + 3] >= 200); assert.equal(px[(100 * n + 100) * 4], 200)      // the original is untouched
  assert.deepEqual([...inks(new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 128]), [[255, 0, 0], [0, 0, 255]], [[0, 128, 0], [0, 0, 255]])], [0, 128, 0, 255, 0, 0, 255, 128])
  for (let i = 0; i < 40; i++) stitch(new Uint8ClampedArray(4 * 300 * 300).fill(i), 300, 300, [[i, i, i]], 30, true, 0)      // memory is given back
  const f = mp4([{data: new Uint8Array([1, 2, 3]), key: true}, {data: new Uint8Array([4]), key: false}], new Uint8Array([1, 100, 0, 51]), 64, 48, 30), t = Buffer.from(f).toString('latin1'), at = new DataView(f.buffer).getUint32(t.indexOf('stco') + 12); assert.deepEqual([...f.slice(at, at + 4)], [1, 2, 3, 4])
}
{ // typed sums, colours, other side
  for (const [t, v, u] of [['28/2+1', 15], ['3 in', 7.62], ['27 1/2', 27.5], ['(40-28)/2', 6], ['-5', -5], ['10mm', 10 / 25.4, 'in'], ['1,5', 1.5]]) near(calc(t, u), v); for (const t of ['', '2+', '1/0', '2 3', 'alert(1)', '('.repeat(50)]) assert.equal(calc(t), null, t)
  for (let i = 0; i < 4096; i++) { const h = '#' + (i * 4093).toString(16).padStart(6, '0'); assert.equal(toHex(toHsv(h)), h) }
  assert.equal(readHex('31, 47, 79'), '#1f2f4f'); assert.equal(readHex('abc'), '#aabbcc'); assert.equal(readHex('300,0,0'), null); assert.equal(toHex(harmony('comp', toHsv('#ff0000'))[0]), '#00ffff')
  const hood = load('hoodie'); assert.equal(otherSide('sleeve_l', hood), 'sleeve_r'); assert.equal(otherSide('front', hood), null); const l = mk({panel: 'hood_l', x: 10, y: 5, rot: 20}), r = mirrorTo(l, 'hood_r', hood); near(r.x, -10); near(r.rot, -20)
  const way = (id, base) => ({id, name: 'Way <' + id + '>', colors: {base, rib: null, thread: '#112233', cord: null, panels: {}}, tints: {1: '#ff0000'}, colorName: '', pantone: ''}), P = {garment: 'tee', colors: {base: '#ffffff', panels: {}}, layers: [mk({})], assets: A, spec: {basis: 'retail', base: 'M', sizes: ['M'], unit: 'cm', rows: {}}, info: {style: 'x'}, way: 'a', ways: [way('a', '#ffffff')]}
  assert.ok(!techPack(P, tee, {}, {}, 'd').html.includes('class="ways"')); P.ways.push(way('b', '#000000')); const h = techPack(P, tee, {}, {}, 'd').html; assert.ok(h.includes('Way &lt;b&gt;') && h.includes('#FF0000') && !h.includes('Way <')); assert.ok(openItems(P, tee).some(t => t.startsWith('Way <b>')))
}
// artwork sized to a part, and one artwork across both lanyard straps
{ const m = load('lanyard'), As = {s: {w: 900, h: 25}, t: {w: 25, h: 900}, q: {w: 100, h: 100}}, L = o => ({...mk({}), panel: 'strap_l', ...o})
  let l = L({asset: 's', fit: 'stretch', span: true, panel: 'strap_r'}); fitTo(l, m, As); assert.equal(l.panel, 'strap_l'); near(l.w, 91.2, .15); near(heightOf(l, As), 2.5); near(l.x, m.panels.strap_l.box[2], .001)
  const r = layersOn([l], 'strap_r', m)[0]; near(r.x, -m.panels.strap_l.box[2], .001); l.turn = true; const t = layersOn([l], 'strap_r', m)[0]; near(t.x, m.panels.strap_l.box[2], .001); assert.equal(Math.abs(t.rot), 180); assert.equal(layersOn([l], 'tab' in m.panels ? 'tab' : 'strap_l', m).length, 1)
  l = L({asset: 't', fit: 'stretch'}); fitTo(l, m, As); assert.equal(l.rot, 90); near(l.w, 2.5); l = L({asset: 'q', fit: 'cover'}); fitTo(l, m, As); assert.ok(heightOf(l, As) >= 2.5 && l.w >= 45); assert.ok(placement(l, m, {...As, q: {...As.q, mime: 'image/png'}}).inside)
  // underside: follows the front until it has its own
  const at = n => layersOn([L({asset: 's', x: 0, y: 0, w: 10}), L({asset: 's', panel: 'inside_l', x: 0, y: 0, w: 10, id: 'u'})], n, m).map(q => q.id); setUnder(m, false); assert.deepEqual(at('inside_l'), at('strap_l')); assert.ok(!m.panels.inside_l.printable); near(m.panels.inside_l.w, 45, .4); assert.equal(panelColors({base: '#111111', under: '#ff0000', panels: {strap_l: '#00ff00'}}, m).inside_l, '#00ff00')
  setUnder(m, true); assert.deepEqual(at('inside_l'), ['u']); assert.ok(m.panels.inside_l.printable); assert.equal(panelColors({base: '#111111', under: '#ff0000', panels: {strap_l: '#00ff00'}}, m).inside_l, '#ff0000'); const all = L({asset: 's', x: 0, y: 0, w: 5, repeat: {type: 'grid', gx: 1, gy: 9, all: true}}); assert.equal(layersOn([all], 'inside_r', m).length, 0); assert.equal(layersOn([{...all, panel: 'inside_l'}], 'inside_r', m).length, 1); l = L({asset: 's', panel: 'inside_r', fit: 'stretch', span: true}); fitTo(l, m, As); assert.equal(l.panel, 'inside_l'); assert.equal(layersOn([l], 'inside_r', m).length, 1); assert.equal(layersOn([l], 'strap_r', m).length, 0); setUnder(m, false)
  const back = otherStrap(otherStrap({panel: 'strap_r', pt: [3, 1]}, m), m); near(back.pt[0], 3); assert.equal(back.panel, 'strap_r'); const b2 = otherStrap(otherStrap({panel: 'strap_r', pt: [3, 1]}, m, true), m, true); near(b2.pt[0], 3); near(b2.pt[1], 1)
  l = L({asset: 'q', fit: 'cover', sy: 1, span: true, at: {}}); moveLayer(l, 'lanyard', 'tee', 'tee', load('tee'), As); assert.ok(!l.fit && !l.span && l.sy === 1) }
// text, names and numbers, dyes: what comes from a file is checked
assert.equal(cleanText({s: 5}), null); { const t = cleanText({s: 'Hi', font: 'x";}', shape: 'constructor', bend: 900, fill: 'red', line: -4}); assert.ok(t.font === 'Anton' && t.shape === 'none' && t.bend === 100 && t.fill === '#161616' && t.line === 0) }
assert.equal(fillIn('{NAME} {number}', {name: 'REYES', number: '10'}), 'REYES 10'); assert.deepEqual(readRoster(['REYES, 10, M', '', ' ; 7'].join(String.fromCharCode(10))), [{name: 'REYES', number: '10', size: 'M'}, {name: '', number: '7', size: ''}])
assert.equal(cleanWash({k: 'toString'}), null); assert.deepEqual(cleanWash({k: 'dip', a: 9, seed: 2.5, c2: 'x'}), {k: 'dip', a: 1, seed: 1, c2: '#1f2f4f', c3: null}); for (const k in WASHES) assert.ok(cleanWash(newWash(k)), k); for (const k in SURFACES) assert.equal(surfaceNormals(k).data.length, 384 * 384 * 4); for (const [k, q] of Object.entries(FINISH)) assert.ok(q[1] in METHODS, k)
// roster checks, new art finds free space, art that vanishes on a colourway
{ const q = rosterIssues(readRoster(['REYES, 7, M', 'SANTOS, 7, L', 'NGUYEN, 3', '#11 MENDOZA, 11, S', 'CRUZ, 1A, M'].join(String.fromCharCode(10)))); assert.equal(q.length, 4, q.join(' | ')); assert.ok(q[0].includes('7') && q.some(t => t.includes('NGUYEN')) && q.some(t => t.includes('MENDOZA')) && q.some(t => t.includes('1A'))); assert.deepEqual(rosterIssues(readRoster(['A, 1', 'B, 2'].join(String.fromCharCode(10)))), []) }
{ const m = load('tank'), as = {s: {w: 100, h: 40}}, L = (o = {}) => ({id: Math.random() + '', asset: 's', panel: 'front', x: 0, y: -25, w: 20, rot: 0, visible: true, ...o}), a = L(), b = L(); freeSpot(b, [a, b], m, as); const A = bounds(a, 8), B = bounds(b, 8); assert.ok(B[3] <= A[1] - 1, 'below ' + B); const c = L({y: m.panels.front.box[1] + 4}), d = L({y: m.panels.front.box[1] + 4}); freeSpot(d, [c, d], m, as); assert.equal(d.y, c.y, 'no room: stays') }
{ near(contrast('#000000', '#ffffff'), 21, .01); const m = load('tee'), P = {way: 'w1', colors: {base: '#141414', panels: {}}, ways: [{id: 'w1', name: 'Black'}, {id: 'w2', name: 'White', colors: {base: '#ffffff', panels: {}}, tints: {}, inks: {}}]}, l = {id: 'a', panel: 'front', inks: {}, tint: null}, ink = () => [{hex: '#161616', share: 1}]; assert.deepEqual(hardToSee(l, P, m, ink), ['Black']); P.ways[1].tints = {a: '#fafafa'}; assert.deepEqual(hardToSee(l, P, m, ink), ['Black', 'White']) }
console.log('all good')
