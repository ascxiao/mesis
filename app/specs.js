// Garment measurements (cm, size M, laid flat), grading, construction and bill of materials. Pure data + small functions.
export const SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL']

// code: [name, how to measure, grade per size, tolerance +/-]
// Grades for chest and length are the 2 in / 1 in steps on the Gildan 5000 and 18500 charts; the rest are common starting values.
export const POM = {
  L: ['Body length', 'High shoulder point straight down to hem edge', 2.5, 1.5], CH: ['Chest width', '2.5 cm below armhole, edge to edge', 5, 1],
  HEM: ['Hem width', 'Straight across the hem edge', 5, 1], SW: ['Shoulder width', 'Shoulder seam point to shoulder seam point', 2.5, 1],
  SL: ['Sleeve length', 'Shoulder seam point to sleeve edge, cuff included', 1.3, 1], AH: ['Armhole, straight', 'Shoulder seam point straight to underarm', 1.3, .7],
  BIC: ['Sleeve width', 'At underarm, square to sleeve centre line', 1.5, .7], CUFF: ['Sleeve opening', 'Edge to edge, relaxed', .7, .5],
  NW: ['Neck width', 'Seam to seam at high shoulder point', .6, .5], ND: ['Front neck drop', 'High shoulder point level to front neck seam', .3, .5],
  NDB: ['Back neck drop', 'High shoulder point level to back neck seam', 0, .3], RIB: ['Collar rib height', 'Seam to edge', 0, .2],
  SLOPE: ['Shoulder slope', 'High shoulder point level to shoulder seam point', .1, .3], HH: ['Hem height', 'Edge to stitch line', 0, .2],
  CFH: ['Cuff rib height', 'Seam to edge', 0, .3], BDH: ['Waistband rib height', 'Seam to edge', 0, .3], BDW: ['Waistband width', 'Edge to edge, relaxed', 4.5, 1],
  HDH: ['Hood height', 'Neck seam to top, along front edge', .5, .7], HDW: ['Hood depth', 'Front edge to back seam at widest', .5, .7],
  PKW: ['Pocket width', 'At bottom edge', .6, .5], PKH: ['Pocket height', 'Bottom edge to top edge', 0, .5],
  CIR: ['Inner circumference', 'Along sweatband, strap at mid hole', 0, .7], CRN: ['Crown height', 'Front seam, brim seam to button', 0, .3], BRL: ['Brim length', 'Centre front, seam to edge', 0, .3],
  BRW: ['Brim width', 'Straight, corner to corner', 0, .5], SWB: ['Sweatband height', 'Edge to edge', 0, .2], STR: ['Strap width', 'Edge to edge', 0, .1],
}
// [retail size chart, what the 3D model is cut to]. Sources for the retail column: Gildan 5000/18500, Bella+Canvas 3001, published tech-pack templates and boxy size guides.
const tee = {L: [71, 62], CH: [54, 56], HEM: [54, 53.5], SW: [45, 46.5], SL: [21, 21], AH: [22.5, 21.9], BIC: [19.5, 21], CUFF: [17.5, 18.5], NW: [18, 19], ND: [9, 10], NDB: [2, 2.4], RIB: [2, 2], SLOPE: [4.5, 4.6], HH: [2.2, 2.2]}
const fleece = {SLOPE: [4.5, 5.7], NW: [19, 19.5], ND: [9, 9.6], NDB: [2, 2.4], RIB: [2.5, 2.6], CFH: [6.5, 6.5], BDH: [6.5, 6.5]}
const {RIB: _, ...hoodFleece} = fleece      // a hood replaces the collar
const BASE = {
  tee: {label: 'Tee', kind: 'tee', m: tee},
  tee_oversized: {label: 'Oversized tee', kind: 'tee', m: {...tee, L: [67, 63], CH: [60, 61], HEM: [59, 59.5], SW: [54, 55], SL: [21, 21], AH: [24, 23.4], BIC: [21.5, 22], CUFF: [20.5, 21], NW: [19, 19.5], ND: [9.5, 10.2], RIB: [2.5, 2.5], SLOPE: [5.5, 6.3]}},
  longsleeve: {label: 'Long sleeve', kind: 'tee', long: true, m: {...tee, SL: [62, 62], CUFF: [8.5, 8.2], CFH: [5, 5]}},
  crewneck: {label: 'Crewneck', kind: 'fleece', long: true, m: {...fleece, L: [71, 66], CH: [56, 58], HEM: [54, 54], SW: [50, 52], SL: [60, 59], AH: [24.5, 22], BIC: [22, 23], CUFF: [9, 8.6], BDW: [47, 50]}},
  hoodie: {label: 'Hoodie', kind: 'fleece', long: true, hood: true, m: {...hoodFleece, L: [71, 66], CH: [56, 59], HEM: [54, 55], SW: [51, 53], SL: [60, 58.5], AH: [25, 22.3], BIC: [22.5, 23], CUFF: [9, 8.8], NW: [20, 21.5], ND: [9.5, 10], BDW: [47, 51], HDH: [34, 32], HDW: [26, 30], PKW: [35, 34], PKH: [19, 18]}},
  tank: {label: 'Tank', kind: 'tank', m: {L: [71, 62], CH: [51, 49.5], HEM: [51, 50], SW: [34, 34], AH: [24, 22.3], NW: [22, 23], ND: [15, 15.5], NDB: [7, 7], RIB: [1.1, 1.1], SLOPE: [3.6, 3.6], HH: [2.2, 2.2]}},
  cap: {label: 'Cap', kind: 'cap', oneSize: true, m: {CIR: [58, 60], CRN: [16, 17], BRL: [7, 7.1], BRW: [18, 18.4], SWB: [3.2, 3.1], STR: [1.6, 1.6]}},
}
export const garment = n => BASE[n] || {...BASE.tee, label: n.replace(/_/g, ' ')}
export const letters = keys => Object.fromEntries(keys.map((k, i) => [k, String.fromCharCode(65 + i % 26)]))

/** length in cm -> text in the pack's units, the same everywhere */
export const fmtLen = (v, unit) => String(unit === 'in' ? Math.round(v / 2.54 * 1000) / 1000 : Math.round(v * 100) / 100)
/** rows of the spec sheet, all in cm. spec = {unit, basis:'retail'|'model', base:'M', sizes:[...], rows:{code:{v,g,t,s}} user edits}.
 *  Inch packs start from round inches (1/8) so the steps between sizes stay even. */
export function specRows(name, spec) {
  const G = garment(name), i0 = SIZES.indexOf(spec.base || 'M'), col = spec.basis === 'model' ? 1 : 0, keys = Object.keys(G.m), L = letters(keys)
  const q = spec.unit === 'in' ? x => Math.round(x / 2.54 * 8) / 8 * 2.54 : x => x
  return keys.map(code => {
    let [label, how, grade, tol] = POM[code]; if (code === 'HEM' && G.m.BDH) { label = 'Body width at waistband'; how = 'Edge to edge, just above the waistband seam' }
    if (spec.unit === 'in') how = how.replace('2.5 cm', '1 in')
    const u = spec.rows?.[code] || {}, g = u.g ?? q(grade), v = u.v ?? q(G.m[code][col]) + g * (i0 - 2), t = u.t ?? (spec.unit === 'in' ? Math.max(.125 * 2.54, q(tol)) : tol), base = u.s?.[spec.base] ?? v
    return {code, letter: L[code], label, how, v, base, grade: g, tol: t, model: G.m[code][1], edited: !!spec.rows?.[code],
      sizes: G.oneSize ? {OS: v} : Object.fromEntries(spec.sizes.map(s => [s, u.s?.[s] ?? Math.max(0, v + g * (SIZES.indexOf(s) - i0))]))}
  })
}
export const baseValues = rows => Object.fromEntries(rows.map(r => [r.code, r.base]))

export const FABRICS = {
  tee: {fabric: '100% combed ring-spun cotton, single jersey', gsm: '185'}, tee_oversized: {fabric: '100% cotton, heavyweight single jersey', gsm: '240'}, longsleeve: {fabric: '100% combed ring-spun cotton, single jersey', gsm: '200'},
  crewneck: {fabric: '80% cotton / 20% polyester, brushed-back fleece', gsm: '320'}, hoodie: {fabric: '80% cotton / 20% polyester, brushed-back fleece', gsm: '330'}, tank: {fabric: '100% combed ring-spun cotton, single jersey', gsm: '180'}, cap: {fabric: '100% cotton twill', gsm: '260'},
}
/** construction rows: [area, how it is made, stitch] */
/** m = base size values in cm, so the text always agrees with the measurement table */
export function construction(name, m, unit) {
  const G = garment(name), c = G.m, L = k => `${fmtLen(m[k], unit)} ${unit}`
  if (G.kind === 'cap') return [['Crown', 'Six panels, front two with fused buckram', 'Lockstitch 301, seams covered with tape inside'], ['Seams', 'Topstitched both sides', 'Double row, 6 mm apart'], ['Brim', 'Pre-curved PE insert, fabric wrapped', 'Six rows of lockstitch, 6 mm apart'], ['Sweatband', 'Cotton twill, turned inside', 'Lockstitch 301'], ['Eyelets', 'Six, embroidered, matching thread', ''], ['Button', 'Fabric covered', ''], ['Closure', 'Self-fabric strap with metal buckle', 'Lockstitch 301, bar tacks']]
  const fl = G.kind === 'fleece', rows = [['Side seams', 'Overlocked', '4-thread overlock 514'], ['Shoulder seams', 'Overlocked, shoulder-to-shoulder tape', '4-thread overlock 514 + twin needle'], ['Neck tape', 'Self-fabric or herringbone, inside back neck', 'Lockstitch 301']]
  if (G.hood) rows.push(['Hood', 'Two panels, lined in self fabric, centre seam', 'Overlock 514, twin-needle topstitch'], ['Hood opening', `Turned ${unit === 'in' ? '1 in' : '2.5 cm'} tunnel, drawcord through metal eyelets`, 'Twin needle 406'], ['Pocket', `Kangaroo pocket ${L('PKW')} x ${L('PKH')}, slanted openings`, 'Twin needle on openings, lockstitch edges, bar tacks at corners'])
  else rows.push(['Neck', `Rib collar, ${L('RIB')} finished`, 'Overlock 514, twin-needle coverstitch 406 on body side'])
  if (c.BDH) rows.push(['Waistband', `1x1 rib, ${L('BDH')} finished, folded`, 'Overlock 514 + twin-needle coverstitch'])
  else rows.push(['Bottom hem', `Turned ${L('HH')}`, 'Twin-needle coverstitch 406, 6 mm gauge'])
  if (c.CFH) rows.push(['Cuffs', `1x1 rib, ${L('CFH')} finished, folded`, fl ? 'Overlock 514 + twin-needle coverstitch' : 'Overlock 514'])
  else if (G.kind === 'tank') rows.push(['Armholes', `Rib binding, ${L('RIB')} finished`, 'Coverstitch 406'])
  else rows.push(['Sleeve hems', `Turned ${unit === 'in' ? '3/4 in' : '2 cm'}`, 'Twin-needle coverstitch 406, 6 mm gauge'])
  if (G.kind !== 'tank') rows.push(['Armholes', 'Sleeve set in', fl ? 'Overlock 514 + twin-needle topstitch' : '4-thread overlock 514'])
  rows.push(['Stitch density', 'All seams', '4 stitches/cm (10-11 SPI)'])
  return rows
}
/** bill of materials: [component, material, placement, quantity] (colour filled by the tech pack) */
export function bom(name, info, unit) {
  const G = garment(name), body = [info.fabric, info.gsm && info.gsm + ' g/m²'].filter(Boolean).join(', ')
  const r = [['Main fabric', body, G.kind === 'cap' ? 'Crown, brim, strap' : 'Body' + (G.kind === 'tank' ? '' : ', sleeves') + (G.hood ? ', hood, pocket' : ''), 'body', 'per marker']]
  if (G.kind === 'cap') r.push(['Sweatband', 'Cotton twill', 'Inside rim', 'rib', '1'], ['Buckram', 'Fused, white', 'Front panels', null, '2'], ['Brim insert', 'PE board', 'Brim', null, '1'], ['Buckle', 'Metal slide buckle', 'Strap', 'metal', '1'])
  else r.push(['Rib', G.kind === 'fleece' ? '1x1 rib, cotton / elastane, matching weight' : '1x1 rib, 95% cotton / 5% elastane', [G.hood ? '' : 'Collar', G.m.CFH && 'cuffs', G.m.BDH && 'waistband', G.kind === 'tank' && 'armhole binding'].filter(Boolean).join(', '), 'rib', 'per marker'])
  r.push(['Thread', 'Polyester core-spun, Tex 27', 'All seams', 'thread', 'as required'])
  if (G.hood) r.push(['Drawcord', 'Cotton, 6 mm flat or round, tipped ends', 'Hood', 'cord', unit === 'in' ? '1 x 51 in' : '1 x 130 cm'], ['Eyelets', 'Metal, 10 mm', 'Hood', 'metal', '2'])
  r.push(['Main label', info.label, G.kind === 'cap' ? 'Inside sweatband' : 'Inside centre back neck', null, '1'], ['Care label', info.care, G.kind === 'cap' ? 'Inside sweatband' : `Inside left side seam, ${unit === 'in' ? '4 in' : '10 cm'} above hem`, null, '1'], ['Packaging', info.packaging, '', null, '1'])
  return r
}

/** decoration methods and the largest size most shops do, cm [wide, high]; null = no limit. Typical figures (14 x 16 in and 12 x 18 in presses), the person can change them. */
export const METHODS = {'Screen print, plastisol': [35, 45], 'Screen print, water-based': [35, 45], 'Puff print': [32, 42], DTG: [35, 40], 'DTF transfer': [33, 45], 'Heat transfer vinyl': [32, 45], Sublimation: null, 'All-over sublimation': null, Embroidery: [30, 30], '3D puff embroidery': [25, 15], 'Woven patch': [12, 12], 'Chenille patch': [28, 28], Applique: [30, 30]}
const CAP = {front: [12.5, 5.5], brim: null}
export function limitOf(l, P) {
  const t = (l.method || '').trim().toLowerCase(); if (!t) return null
  const key = Object.keys(METHODS).find(k => k.toLowerCase() === t) || Object.keys(METHODS).find(k => t.includes(k.split(',')[0].toLowerCase())); if (!key) return null
  const own = P.limits?.[key], d = own === undefined ? METHODS[key] : own; if (!d) return null
  const cap = P.garment === 'cap' && own === undefined ? (l.panel in CAP ? CAP[l.panel] : [7, 4.5]) : null
  return {key, w: cap ? Math.min(d[0], cap[0]) : d[0], h: cap ? Math.min(d[1], cap[1]) : d[1]}
}

/** the sleeve edge and the bottom edge of a garment: what they are called, and whether they are rib (then they follow the rib colour) or folded fabric (then they follow the body) */
export function edges(name) {
  const G = garment(name); if (G.kind === 'cap') return {}
  return {cuff: G.m.CFH ? {label: 'Cuffs', rib: true, at: 'cuffs'} : G.kind === 'tank' ? {label: 'Armholes', rib: true, at: 'armhole binding'} : {label: 'Sleeve hems', rib: false, at: 'sleeve hems'}, hem: G.m.BDH ? {label: 'Waistband', rib: true, at: 'waistband'} : {label: 'Bottom hem', rib: false, at: 'bottom hem'}}
}
export const HEM_CM = {cuff: 2.3, hem: 2.4}      // folded hems on the 3D models
/** every part's real colour */
export function partColors(name, c) { const rib = c.rib || c.base, E = edges(name), of = k => c[k] || (E[k]?.rib ? rib : c.base); return {base: c.base, rib, cuff: of('cuff'), hem: of('hem'), thread: c.thread || c.base, cord: c.cord || c.base} }
