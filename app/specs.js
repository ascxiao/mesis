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
  COL: ['Collar height', 'Neck seam to top edge, centre front', 0, .3], CPT: ['Collar point length', 'Neck seam end to collar point', 0, .3],
  FOOT: ['Foot length', 'Heel to toe, laid flat and relaxed', 0, .7], LEG: ['Leg length', 'Top edge to bottom of heel', 0, .7], LEGW: ['Leg width', 'Below the cuff, laid flat', 0, .5], FOOTW: ['Foot width', 'Middle of the foot, laid flat', 0, .5],
  PLK: ['Placket length', 'Neck seam to lower edge', .5, .3],
  TOT: ['Strap length', 'All the way round, end to end, without the hook', 0, 1], SWD: ['Strap width', 'Edge to edge', 0, .1], HKL: ['Hook length', 'Strap end to tip of hook, ring included', 0, .3], BKL: ['Buckle length', 'Closed, end to end', 0, .2], TAB: ['Detachable strap length', 'Buckle to hook', 0, .3],
  CIR: ['Inner circumference', 'Along sweatband, strap at mid hole', 0, .7], CRN: ['Crown height', 'Front seam, brim seam to button', 0, .3], BRL: ['Brim length', 'Centre front, seam to edge', 0, .3],
  BRW: ['Brim width', 'Straight, corner to corner', 0, .5], SWB: ['Sweatband height', 'Edge to edge', 0, .2], STR: ['Strap width', 'Edge to edge', 0, .1],
}
// [retail size chart, what the 3D model is cut to]. Sources for the retail column are listed at the top of models/src/garments.py.
const tee = {L: [72, 71], CH: [55, 55.5], HEM: [54, 54], SW: [46, 46.5], SL: [22, 22], AH: [23, 21.9], BIC: [20, 20.8], CUFF: [17.5, 18.5], NW: [19, 20], ND: [10, 12.8], NDB: [2, 3], RIB: [2.5, 2.5], SLOPE: [4.5, 4.6], HH: [2.2, 2.2]}
const fleece = {SLOPE: [4.5, 5.7], NW: [19.5, 20.5], ND: [9.5, 12.8], NDB: [2, 3], RIB: [3, 3], CFH: [6.5, 6.5], BDH: [7, 7]}
const {RIB: _, ...hoodFleece} = fleece      // a hood replaces the collar
const BASE = {
  tee: {label: 'Tee', kind: 'tee', m: tee},
  tee_oversized: {label: 'Oversized tee', kind: 'tee', m: {...tee, L: [73, 71], CH: [58.5, 59], HEM: [58, 58], SW: [54, 54], SL: [27, 27], AH: [24, 22.6], BIC: [21.5, 21], CUFF: [20.5, 20.5], NW: [20, 20.5], ND: [10.5, 13], RIB: [3, 3], SLOPE: [5.5, 6]}},      // Uniqlo U AIRism oversized, size M: back length 72, width 58.5, shoulder 54, sleeve 55 from centre back (28 from the seam)
  longsleeve: {label: 'Long sleeve', kind: 'tee', long: true, m: {...tee, SL: [62, 62], CUFF: [8.5, 8.2], CFH: [5, 5]}},
  crewneck: {label: 'Crewneck', kind: 'fleece', long: true, m: {...fleece, L: [71, 71], CH: [58, 58], HEM: [54, 54], SW: [52, 52], SL: [61, 61], AH: [24.5, 22], BIC: [22, 21.4], CUFF: [9, 8.6], BDW: [48, 50.2]}},
  hoodie: {label: 'Hoodie', kind: 'fleece', long: true, hood: true, cord: 'Drawcord', m: {...hoodFleece, L: [71, 71], CH: [58, 58], HEM: [55, 55], SW: [52, 52], SL: [61, 61], AH: [25, 22.3], BIC: [22.5, 21.7], CUFF: [9, 8.8], NW: [20, 21.5], ND: [9.5, 10], NDB: [2, 2.4], BDW: [47, 51.1], HDH: [37, 32.5], HDW: [26, 30], PKW: [35, 34], PKH: [19, 18]}},
  tank: {label: 'Tank', kind: 'tank', m: {L: [71, 71], CH: [51, 51], HEM: [51, 51], SW: [34, 34], AH: [24, 22.3], NW: [22, 23], ND: [15, 15.5], NDB: [7, 7], RIB: [1.4, 1.4], SLOPE: [3.6, 3.6], HH: [2.2, 2.2]}},
  polo: {label: 'Polo', kind: 'polo', collar: 'fold', close: 'polo', cord: 'Buttons', m: {L: [73, 72], CH: [55, 55.5], HEM: [54, 54.5], SW: [47, 47], SL: [23, 23.1], AH: [23, 21.9], BIC: [20, 20.7], CUFF: [16, 16.2], NW: [18, 18.2], ND: [8.5, 8.4], NDB: [2, 2.2], SLOPE: [4.5, 4.6], HH: [2.2, 2.2], CFH: [2.5, 2.6], CPT: [6.5, 6.4], PLK: [16, 16.6]}},
  // Outerwear. collar: stand | fold; close: zip | snap | button; shell = cuffs and waistband in the main fabric; cord = what the trim colour paints
  windbreaker: {label: 'Windbreaker', kind: 'jacket', long: true, collar: 'stand', close: 'zip', shell: true, cord: 'Zip', yoke: [22, 18], welt: [16.5, 50], m: {L: [68, 68], CH: [57, 58], HEM: [55, 56], SW: [49, 50], SL: [63, 62.5], AH: [25.5, 23.1], BIC: [23, 22.8], CUFF: [10, 10.2], NW: [19.5, 20], ND: [8.5, 8.5], NDB: [2.2, 2.2], SLOPE: [4.5, 5.8], COL: [6.5, 6.5], CFH: [3.5, 3.5], BDH: [3.5, 3.5], BDW: [50, 50.4]}},
  bomber: {label: 'Bomber', kind: 'jacket', long: true, collar: 'stand', close: 'zip', cord: 'Zip tape', welt: [16.5, 45], m: {L: [66, 65.5], CH: [58, 58], HEM: [55, 55], SW: [49, 49.5], SL: [63, 62.5], AH: [25, 23.1], BIC: [22.5, 22.9], CUFF: [9, 8.6], NW: [19, 20], ND: [8.5, 8.8], NDB: [2.2, 2.2], SLOPE: [4.5, 5.8], COL: [5, 5], CFH: [6.5, 6.5], BDH: [6.5, 6.5], BDW: [46, 47.3]}},
  varsity: {label: 'Varsity', kind: 'jacket', long: true, collar: 'stand', close: 'snap', cord: 'Snaps', welt: [16.5, 45], m: {L: [67, 67], CH: [58, 58], HEM: [55, 55], SW: [49.5, 50], SL: [63, 62.5], AH: [25, 23.1], BIC: [22.5, 22.8], CUFF: [9, 8.6], NW: [19, 20], ND: [9, 9.5], NDB: [2.2, 2.2], SLOPE: [4.5, 5.8], COL: [4.5, 4.5], CFH: [6.5, 6.5], BDH: [6.5, 6.5], BDW: [47, 48.4]}},
  coach: {label: 'Coach jacket', kind: 'jacket', long: true, collar: 'fold', close: 'snap', shell: true, cord: 'Snaps', welt: [17, 54], m: {L: [74, 73], CH: [57, 58], HEM: [57, 57.5], SW: [49, 50], SL: [63, 62], AH: [25.5, 23.3], BIC: [23, 23], CUFF: [10, 10.4], NW: [18, 18.5], ND: [8.5, 8.6], NDB: [2.2, 2.2], SLOPE: [4.5, 5.6], CPT: [7.4, 7.4], CFH: [3, 3], HH: [2.5, 2.5]}},
  denim_jacket: {label: 'Denim jacket', kind: 'jacket', long: true, collar: 'fold', close: 'button', shell: true, chest: 12.6, yoke: [19.4, 16.5], m: {L: [63, 63], CH: [57.5, 57.5], HEM: [52, 52], SW: [46, 47.5], SL: [64, 63.5], AH: [24.5, 22.2], BIC: [21.5, 21.9], CUFF: [11.5, 11.6], NW: [18.5, 18.5], ND: [9, 9], NDB: [2.2, 2.2], SLOPE: [4.5, 5.4], CPT: [8, 8], CFH: [5.5, 5.5], BDH: [4.5, 4.5], BDW: [50, 50.4], PKW: [12.4, 12.4], PKH: [13.6, 13.6]}},
  socks: {label: 'Socks', kind: 'sock', oneSize: true, views: ['Left sock, outside', 'Right sock, outside'], m: {LEG: [25, 25.6], FOOT: [24, 22], LEGW: [9, 9.2], FOOTW: [8.5, 7], CFH: [5, 5]}},
  lanyard: {label: 'Lanyard, one hook', kind: 'strap', shell: true, oneSize: true, m: {TOT: [90, 90], SWD: [2.5, 2.5], HKL: [4, 3.9]}},
  lanyard_double: {label: 'Lanyard, two hooks', kind: 'strap', shell: true, oneSize: true, hooks: 2, m: {TOT: [90, 90], SWD: [2.5, 2.5], HKL: [4, 3.9]}},
  lanyard_detach: {label: 'Lanyard, detachable', kind: 'strap', shell: true, oneSize: true, cord: 'Buckle', m: {TOT: [90, 90], SWD: [2.5, 2.5], BKL: [4.8, 4.7], TAB: [5, 5], HKL: [4, 3.9]}},
  cap: {label: 'Cap', kind: 'cap', oneSize: true, m: {CIR: [58, 60], CRN: [16, 17], BRL: [7, 7.1], BRW: [18, 18.4], SWB: [3.2, 3.1], STR: [1.6, 1.6]}},
}
// V-neck cuts of the same garment: `of` names the round-neck one
for (const n of ['tee', 'tee_oversized', 'longsleeve']) { BASE[n].v = n + '_v'; BASE[n + '_v'] = {...BASE[n], v: n + '_v', of: n, neck: 'v', label: BASE[n].label + ', V-neck', m: {...BASE[n].m, ND: [16, n === 'tee_oversized' ? 17.5 : 17]}} }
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
  windbreaker: {fabric: '100% nylon ripstop, water-repellent finish', gsm: '90'}, bomber: {fabric: '100% nylon twill, polyester lining and light padding', gsm: '180'}, varsity: {fabric: '80% wool / 20% polyester melton, quilted lining', gsm: '480'}, coach: {fabric: '100% nylon taslan, polyester lining', gsm: '120'}, denim_jacket: {fabric: '100% cotton denim, 14 oz', gsm: '475'}, socks: {fabric: '80% combed cotton / 17% polyamide / 3% elastane', gsm: ''},
}
FABRICS.polo = {fabric: '100% cotton, pique knit', gsm: '220'}
for (const n of ['lanyard', 'lanyard_double', 'lanyard_detach']) FABRICS[n] = {fabric: '100% polyester ribbon, 25 mm, 1 mm thick', gsm: ''}
for (const n of ['tee', 'tee_oversized', 'longsleeve']) FABRICS[n + '_v'] = FABRICS[n]
/** construction rows: [area, how it is made, stitch] */
/** m = base size values in cm, so the text always agrees with the measurement table */
export function construction(name, m, unit) {
  const G = garment(name), c = G.m, L = k => `${fmtLen(m[k], unit)} ${unit}`
  if (G.kind === 'cap') return [['Crown', 'Six panels, front two with fused buckram', 'Lockstitch 301, seams covered with tape inside'], ['Seams', 'Topstitched both sides', 'Double row, 6 mm apart'], ['Brim', 'Pre-curved PE insert, fabric wrapped', 'Six rows of lockstitch, 6 mm apart'], ['Sweatband', 'Cotton twill, turned inside', 'Lockstitch 301'], ['Eyelets', 'Six, embroidered, matching thread', ''], ['Button', 'Fabric covered', ''], ['Closure', 'Self-fabric strap with metal buckle', 'Lockstitch 301, bar tacks']]
  if (G.kind === 'sock') return [['Cuff', `1x1 rib with elastane, ${L('CFH')}`, 'Knitted in'], ['Leg and foot', 'Single jersey, 168 needles', 'Knitted to shape'], ['Heel', 'Reciprocated Y heel', 'Knitted in'], ['Toe', 'Hand-linked or Rosso seam, flat inside', 'Linked'], ['Artwork', 'Knitted jacquard unless the placement page names another method', ''], ['Finishing', 'Boarded, paired and tagged', '']]
  if (G.kind === 'strap') return [['Strap', `Flat polyester ribbon, ${L('SWD')} wide, heat-cut edges`, 'Woven'], ['Print', 'Both sides, colour to the edges unless the placement page says otherwise', 'Dye sublimation'], ['Ends', G.hooks ? 'Each end folded 2.8 cm through its own D-ring' : 'Ends laid together, folded 2.8 cm through the ' + (G.m.BKL ? 'buckle' : 'D-ring'), 'Cap rivet'], ...(G.m.BKL ? [['Buckle', `Side-release plastic buckle, ${L('BKL')} closed`, 'Strap folded round the bar, cap rivet'], ['Detachable strap', `${L('TAB')}, doubled, folded through the buckle and the D-ring`, 'Cap rivet']] : []), ['Hook', `Metal swivel trigger hook, ${L('HKL')}${G.hooks ? ', two' : ''}`, '']]
  if (G.kind === 'jacket') return jacketRows(G, L)
  const fl = G.kind === 'fleece', rows = [['Side seams', 'Overlocked', '4-thread overlock 514'], ['Shoulder seams', 'Overlocked, shoulder-to-shoulder tape', '4-thread overlock 514 + twin needle'], ['Neck tape', 'Self-fabric or herringbone, inside back neck', 'Lockstitch 301']]
  if (G.kind === 'polo') rows.push(['Collar', `Flat-knit rib, ${L('CPT')} points, tipped neck seam`, 'Overlock 514, covered with tape'], ['Placket', `Two-piece, ${L('PLK')} long, 3.4 cm wide, fused`, 'Lockstitch 301, box stitch at the lower edge'], ['Buttons', 'Three, horizontal top buttonhole, others vertical', 'Lockstitch buttonholes'])
  else if (G.hood) rows.push(['Hood', 'Two panels, lined in self fabric, centre seam', 'Overlock 514, twin-needle topstitch'], ['Hood opening', `Turned ${unit === 'in' ? '1 in' : '2.5 cm'} tunnel, drawcord through metal eyelets`, 'Twin needle 406'], ['Pocket', `Kangaroo pocket ${L('PKW')} x ${L('PKH')}, slanted openings`, 'Twin needle on openings, lockstitch edges, bar tacks at corners'])
  else rows.push(['Neck', G.neck === 'v' ? `Rib V-neck, ${L('RIB')} finished, mitred at centre front` : `Rib collar, ${L('RIB')} finished`, 'Overlock 514, twin-needle coverstitch 406 on body side'])
  if (c.BDH) rows.push(['Waistband', `1x1 rib, ${L('BDH')} finished, folded`, 'Overlock 514 + twin-needle coverstitch'])
  else rows.push(['Bottom hem', `Turned ${L('HH')}`, 'Twin-needle coverstitch 406, 6 mm gauge'])
  if (c.CFH) rows.push(['Cuffs', G.kind === 'polo' ? `Flat-knit rib, ${L('CFH')} finished` : `1x1 rib, ${L('CFH')} finished, folded`, fl ? 'Overlock 514 + twin-needle coverstitch' : 'Overlock 514'])
  else if (G.kind === 'tank') rows.push(['Armholes', `Rib binding, ${L('RIB')} finished`, 'Coverstitch 406'])
  else rows.push(['Sleeve hems', `Turned ${unit === 'in' ? '3/4 in' : '2 cm'}`, 'Twin-needle coverstitch 406, 6 mm gauge'])
  if (G.kind !== 'tank') rows.push(['Armholes', 'Sleeve set in', fl ? 'Overlock 514 + twin-needle topstitch' : '4-thread overlock 514'])
  rows.push(['Stitch density', 'All seams', '4 stitches/cm (10-11 SPI)'])
  return rows
}
function jacketRows(G, L) {
  const d = G.close === 'button', rows = [['Side and underarm seams', d ? 'Felled' : 'Safety stitched, seam allowance turned to the back', d ? 'Twin-needle chainstitch 401' : '516'], ['Armholes', 'Sleeve set in', d ? 'Twin-needle chainstitch 401' : '516 + topstitch 301']]
  if (G.yoke) rows.push(['Yokes', `Front ${G.yoke[0]} cm and back ${G.yoke[1]} cm below the shoulder point`, d ? 'Twin-needle topstitch 301' : 'Topstitch 301'])
  rows.push(G.collar === 'stand' ? ['Collar', `${G.shell ? 'Self fabric' : '1x1 rib'}, stand-up, ${L('COL')} finished`, 'Lockstitch 301'] : ['Collar', `Two-piece with stand, interlined, ${L('CPT')} points`, 'Lockstitch 301, edge topstitch 5 mm'])
  rows.push({zip: ['Front', 'Open-end zip, hem to top of collar', 'Lockstitch 301, topstitch 6 mm'], snap: ['Front', 'Placket with snaps, centre front overlap 2.5 cm', 'Lockstitch 301'], button: ['Front', 'Placket 5.6 cm with shank buttons', 'Twin-needle topstitch 301']}[G.close])
  if (G.welt) rows.push(['Pockets', 'Two slanted welt pockets, 15 cm opening', 'Lockstitch 301, bar tacks at ends'])
  if (G.chest) rows.push(['Chest pockets', `Pointed patch pockets ${L('PKW')} x ${L('PKH')}, buttoned flaps`, 'Twin-needle topstitch 301, bar tacks'], ['Shaping seams', 'Front and back, yoke to waistband', 'Twin-needle chainstitch 401'])
  rows.push(['Cuffs', G.shell ? (d ? `Self fabric, ${L('CFH')}, one button` : `Self fabric, ${L('CFH')}, elastic inside`) : `1x1 rib, ${L('CFH')} finished, folded`, d ? 'Lockstitch 301' : '516'], G.m.BDH ? ['Waistband', G.shell ? (d ? `Self fabric, ${L('BDH')}, interlined` : `Self fabric, ${L('BDH')}, elastic inside`) : `1x1 rib, ${L('BDH')} finished, folded`, d ? 'Lockstitch 301' : '516'] : ['Bottom hem', `Turned ${L('HH')}, drawcord with toggles`, 'Lockstitch 301'], ['Stitch density', 'All seams', d ? '3.5 stitches/cm (9 SPI)' : '4 stitches/cm (10 SPI)'])
  return rows
}
/** bill of materials: [component, material, placement, quantity] (colour filled by the tech pack) */
export function bom(name, info, unit) {
  const G = garment(name), body = [info.fabric, info.gsm && info.gsm + ' g/m²'].filter(Boolean).join(', ')
  const r = [['Main fabric', body, G.kind === 'cap' ? 'Crown, brim, strap' : G.kind === 'sock' ? 'Leg, foot, heel, toe' : G.kind === 'strap' ? 'Strap' : 'Body' + (G.kind === 'tank' ? '' : ', sleeves') + (G.hood ? ', hood, pocket' : ''), 'body', 'per marker']]
  if (G.kind === 'cap') r.push(['Sweatband', 'Cotton twill', 'Inside rim', 'rib', '1'], ['Buckram', 'Fused, white', 'Front panels', null, '2'], ['Brim insert', 'PE board', 'Brim', null, '1'], ['Buckle', 'Metal slide buckle', 'Strap', 'metal', '1'])
  else if (G.kind === 'sock') r.push(['Rib yarn', 'Same yarn with elastane', 'Cuffs', 'rib', 'per pair'])
  else if (G.kind === 'strap') r.push(['Hook', 'Metal, swivel trigger, nickel', 'Strap end', 'metal', G.hooks ? '2' : '1'], ['D-ring and rivet', 'Metal, 25 mm, nickel', 'Strap end', 'metal', G.hooks ? '2' : '1'], ...(G.m.BKL ? [['Buckle', 'Side-release, acetal, 25 mm', 'Above the detachable strap', 'cord', '1']] : []))
  else if (!G.shell) r.push(['Rib', G.kind === 'fleece' ? '1x1 rib, cotton / elastane, matching weight' : '1x1 rib, 95% cotton / 5% elastane', [G.hood ? '' : 'Collar', G.m.CFH && 'cuffs', G.m.BDH && 'waistband', G.kind === 'tank' && 'armhole binding'].filter(Boolean).join(', '), 'rib', 'per marker'])
  if (G.kind !== 'strap') r.push(['Thread', 'Polyester core-spun, Tex 27', 'All seams', 'thread', 'as required'])
  if (G.close) r.push({zip: ['Zip', `Open-end, ${G.shell ? 'nylon coil #5' : 'metal #5'}`, 'Centre front', 'cord', '1'], snap: ['Snaps', '15 mm ring snaps', 'Centre front', 'cord', '6'], button: ['Buttons', '17 mm metal shank buttons', 'Front, flaps, cuffs', 'metal', '10'], polo: ['Buttons', '11.5 mm, four holes', 'Placket', 'cord', '3 + 1 spare']}[G.close])
  if (G.kind === 'jacket' && G.close !== 'button') r.push(['Lining', 'Polyester taffeta', 'Body and sleeves', null, 'per marker'])
  if (G.hood) r.push(['Drawcord', 'Cotton, 6 mm flat or round, tipped ends', 'Hood', 'cord', unit === 'in' ? '1 x 51 in' : '1 x 130 cm'], ['Eyelets', 'Metal, 10 mm', 'Hood', 'metal', '2'])
  if (G.kind === 'strap') r.push(['Packaging', info.packaging, '', null, '1'])
  else r.push(['Main label', info.label, G.kind === 'cap' ? 'Inside sweatband' : G.kind === 'sock' ? 'Printed band around the pair' : 'Inside centre back neck', null, '1'], ['Care label', info.care, G.kind === 'cap' ? 'Inside sweatband' : G.kind === 'sock' ? 'On the packaging' : `Inside left side seam, ${unit === 'in' ? '4 in' : '10 cm'} above hem`, null, '1'], ['Packaging', info.packaging, '', null, '1'])
  return r
}

/** decoration methods and the largest size most shops do, cm [wide, high]; null = no limit. Typical figures (14 x 16 in and 12 x 18 in presses), the person can change them. */
export const METHODS = {'Screen print, plastisol': [35, 45], 'Screen print, water-based': [35, 45], 'Puff print': [32, 42], DTG: [35, 40], 'DTF transfer': [33, 45], 'Heat transfer vinyl': [32, 45], 'High-density print': [32, 42], Foil: [30, 40], 'Holographic foil': [30, 40], Reflective: [30, 40], Glitter: [30, 40], Flock: [30, 40], Sublimation: null, 'All-over sublimation': null, Embroidery: [30, 30], '3D puff embroidery': [25, 15], 'Woven patch': [12, 12], 'Chenille patch': [28, 28], Applique: [30, 30]}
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
  const G = garment(name); if (G.kind === 'cap' || G.kind === 'strap') return {}; if (G.kind === 'sock') return {hem: {label: 'Heel and toe', rib: false, at: 'heel and toe'}}
  if (G.shell) return {cuff: {label: 'Cuffs', rib: false, at: 'cuffs', panel: /^cuff/}, hem: G.m.BDH ? {label: 'Waistband', rib: false, at: 'waistband', panel: /^waistband/} : {label: 'Bottom hem', rib: false, at: 'bottom hem'}}
  return {cuff: G.m.CFH ? {label: 'Cuffs', rib: true, at: 'cuffs'} : G.kind === 'tank' ? {label: 'Armholes', rib: true, at: 'armhole binding'} : {label: 'Sleeve hems', rib: false, at: 'sleeve hems'}, hem: G.m.BDH ? {label: 'Waistband', rib: true, at: 'waistband'} : {label: 'Bottom hem', rib: false, at: 'bottom hem'}}
}
/** are there rib parts to colour */
export const hasRib = name => !garment(name).shell
export const HEM_CM = {cuff: 2.3, hem: 2.4}      // folded hems on the 3D models
/** every part's real colour */
export function partColors(name, c) { const rib = c.rib || c.base, E = edges(name), of = k => c[k] || (E[k]?.rib ? rib : c.base); return {base: c.base, rib, cuff: of('cuff'), hem: of('hem'), thread: c.thread || c.base, cord: c.cord || c.base} }
