// Technical flat drawings, drawn from the spec measurements (cm; x right, y down, high shoulder point at y=0, centre line x=0).
import {garment} from './specs.js'
const f = v => Math.round(v * 100) / 100
const P = (...a) => a.map(v => typeof v === 'number' ? f(v) : v).join(' ')

/** {svg, box:[x0,y0,x1,y1], pom:{code:[[x,y],[x,y],...]}, neck: y of neck seam on the centre line}. Every pom line is as long as the measurement it shows.
 *  side: front, back, or side (cap profile / hood pulled flat) */
export function flat(name, m, side, fill = '#ffffff', rib = fill, ov = {}) {
  const G = garment(name), fl = G.kind === 'strap' ? strapFlat(G, m, side === 'back', {l: ov.strap_l || fill, r: ov.strap_r || fill, t: ov.tab || fill, b: ov.edge?.zip || fill, il: ov.inside_l || ov.strap_l || fill, ir: ov.inside_r || ov.strap_r || fill}) : G.kind === 'sock' ? sockFlat(m, side === 'back', ov[side === 'back' ? 'right' : 'left'] || fill, rib, ov.edge?.hemFold || ov[side === 'back' ? 'right' : 'left'] || fill) : G.kind === 'cap' ? (side === 'side' ? capSide(m, ov.side_r || fill, ov.brim || fill) : capFlat(m, side, ov[side] || fill, ov.brim || fill)) : side === 'side' ? hoodSide(m, ov.hood_l || fill) : bodyFlat(G, m, side, ov[side] || fill, rib, {cuff: ov.edge?.cuff || (G.shell ? fill : rib), hem: ov.edge?.hem || (G.shell ? fill : rib), zip: ov.edge?.zip || fill, col: ov.collar || (G.shell ? fill : rib), pk: [ov.pocket_r || fill, ov.pocket_l || fill], fold: ov.edge || {}, l: ov.sleeve_l || fill, r: ov.sleeve_r || fill, hood: ov.hood_l || fill, pocket: ov.pocket || fill})
  if (lum(ov[side] || fill) < .3) fl.svg = fl.svg.replace(/stroke="#333"/g, 'stroke="#8a8f97" stroke-opacity=".55"').replace(/stroke="#(111|222)"/g, 'stroke="#b4b9c2"')      // light lines on dark cloth
  return fl
}
const lum = h => { const n = parseInt(h.slice(1), 16); return ((n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11) / 255 }
function bodyFlat(G, m, side, fill, ribc, C) {
  const back = side === 'back', nw = m.NW / 2, nd = back ? m.NDB : m.ND, sw = m.SW / 2, sl = m.SLOPE, ch = m.CH / 2, hem = m.HEM / 2, band = m.BDH || 0, L = m.L, Lb = L - band, rib = G.hood || G.collar ? 0 : m.RIB, soft = !G.shell
  const ay = sl + Math.sqrt(Math.max(4, m.AH ** 2 - (ch - sw) ** 2)), hasS = !!m.SL, bw = m.BDW ? m.BDW / 2 : hem
  const arm = s => `C ${P(s * (sw - 1.6), sl + (ay - sl) * .45)} ${P(s * (sw - 1.2 + (ch - sw) * .25), ay - 2.2)} ${P(s * ch, ay)}`
  const V = G.neck === 'v' && !back, nk = (w, d, e = 0) => V ? `C ${P(w - .5, d * .34)} ${P(w * .36, d * .74)} 0 ${f(d)} C ${P(-w * .36, d * .74)} ${P(-w + .5, d * .34)} ${P(-w, e)}` : `C ${P(w - .2, d * .6)} ${P(w * .6, d)} 0 ${f(d)} S ${P(-w + .2, d * .6)} ${P(-w, e)}`      // neck seam from the wearer's left to the right
  const dim = hasS ? '' : 1, o = []
  const st = (d, w = .16) => `<path d="${d}" fill="none" stroke="#222" stroke-width="${w}" stroke-dasharray=".7 .45"/>`
  const ln = (d, w = .22, fl = 'none') => `<path d="${d}" fill="${fl}" stroke="#111" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`
  const pom = {}
  let x1 = ch, yMin = -rib - 1
  // sleeves, behind the body
  if (hasS) for (const s of [-1, 1]) {
    const ux = ch - sw, uy = ay - sl, ah = Math.hypot(ux, uy), phi = Math.atan2(uy, ux), t = Math.min(1.08, Math.max(.2, phi - Math.asin(Math.min(1, Math.max(0, (m.BIC - (G.long ? 8 : 1.2)) / ah))))), d = [s * Math.cos(t), Math.sin(t)], q = [-s * Math.sin(t), Math.cos(t)], at = (a, b) => [s * sw + d[0] * a + q[0] * b, sl + d[1] * a + q[1] * b]
    const cf = m.CFH || 0, oc = m.CUFF * (cf ? (G.long ? 1.22 : 1.05) : 1), bodyEnd = m.SL - cf, A = at(bodyEnd, 0), B = at(bodyEnd, oc), off = cf ? (oc - m.CUFF) / 2 : 0, ua = ah * Math.cos(phi - t), ub = ah * Math.sin(phi - t), top = at(ua, ub - m.BIC), k = Math.hypot(ua, ub - m.BIC) * .4, sh = Math.hypot(sw - nw, sl) || 1, tl = Math.hypot(A[0] - top[0], A[1] - top[1]) || 1      // the sleeve is as wide as BIC across the underarm
    o.push(ln(`M ${P(s * sw, sl)} C ${P(s * (sw + (sw - nw) / sh * k), sl + sl / sh * k)} ${P(top[0] - (A[0] - top[0]) / tl * k, top[1] - (A[1] - top[1]) / tl * k)} ${P(...top)} L ${P(...A)} L ${P(...B)} Q ${P(...at((bodyEnd + ua) / 2, (oc + ub) / 2 + (G.long ? 1 : .2)))} ${P(s * ch, ay)} L ${P(s * (sw - 7), ay)} L ${P(s * (sw - 7), sl + 4)} Z`, .28, (s > 0) === (side === 'front') ? C.l : C.r))
    if (cf) { const a = at(bodyEnd, off), b = at(bodyEnd, oc - off), c = at(m.SL, oc - off), e = at(m.SL, off); o.push(ln(`M ${P(...a)} L ${P(...e)} L ${P(...c)} L ${P(...b)} Z`, .28, C.cuff), soft ? ribs(a, b, e, c) : st(`M ${P(a[0] + (e[0] - a[0]) * .12, a[1] + (e[1] - a[1]) * .12)} L ${P(b[0] + (c[0] - b[0]) * .12, b[1] + (c[1] - b[1]) * .12)}`)) }
    else o.push(C.fold.cuffFold ? ln(`M ${P(...at(bodyEnd - 2, 0))} L ${P(...at(bodyEnd, 0))} L ${P(...at(bodyEnd, oc))} L ${P(...at(bodyEnd - 2, oc))} Z`, .28, C.fold.cuffFold) : '', st(`M ${P(...at(bodyEnd - 2, 0))} L ${P(...at(bodyEnd - 2, oc))}`), st(`M ${P(...at(bodyEnd - 1.4, 0))} L ${P(...at(bodyEnd - 1.4, oc))}`))
    if (s === 1) { pom.SL = [[sw, sl], at(Math.sqrt(m.SL ** 2 - off ** 2), off)]; pom.CUFF = [at(m.SL, off), at(m.SL, off + m.CUFF)]; pom.BIC = [[ch, ay], top]; pom.CFH = cf ? [at(bodyEnd, oc - off), at(m.SL, oc - off)] : undefined }
    x1 = Math.max(x1, Math.abs(at(m.SL, 0)[0]), Math.abs(top[0]))
  }
  // body
  const body = `M ${P(nw, 0)} L ${P(sw, sl)} ${arm(1)} L ${P(hem, Lb)} L ${P(-hem, Lb)} L ${P(-ch, ay)} ${`C ${P(-(sw - 1.2 + (ch - sw) * .25), ay - 2.2)} ${P(-(sw - 1.6), sl + (ay - sl) * .45)} ${P(-sw, sl)}`} L ${P(-nw, 0)} ${V ? `C ${P(-nw + .5, nd * .34)} ${P(-nw * .36, nd * .74)} ${P(0, nd)} C ${P(nw * .36, nd * .74)} ${P(nw - .5, nd * .34)} ${P(nw, 0)}` : `C ${P(-nw + .2, nd * .6)} ${P(-nw * .6, nd)} ${P(0, nd)} S ${P(nw - .2, nd * .6)} ${P(nw, 0)}`} Z`; o.push(ln(body, .28, fill))
  if (hasS) for (const s of [-1, 1]) o.push(ln(`M ${P(s * sw, sl)} ${arm(s)}`))
  else for (const s of [-1, 1]) { const r = m.RIB; o.push(ln(`M ${P(s * (sw - r), sl - .2)} C ${P(s * (sw - 1.6 - r), sl + (ay - sl) * .45)} ${P(s * (sw - 1.2 + (ch - sw) * .25 - r), ay - 1)} ${P(s * (ch - .3), ay + r)}`, .16)); if (C.cuff !== fill) for (const s of [-1, 1]) o.push(`<path d="M ${P(s * sw, sl)} ${arm(s)} L ${P(s * (ch - .3), ay + m.RIB)} C ${P(s * (sw - 1.2 + (ch - sw) * .25 - m.RIB), ay - 1)} ${P(s * (sw - 1.6 - m.RIB), sl + (ay - sl) * .45)} ${P(s * (sw - m.RIB), sl - .2)} Z" fill="${C.cuff}" stroke="#111" stroke-width=".2"/>`) }
  if (band) { const y0 = Lb, y1 = L; o.push(ln(`M ${P(-hem, y0)} Q ${P(-hem, y0 + 1)} ${P(-bw, y0 + 1.6)} L ${P(-bw, y1)} L ${P(bw, y1)} L ${P(bw, y0 + 1.6)} Q ${P(hem, y0 + 1)} ${P(hem, y0)} Z`, .28, C.hem), soft ? ribs([-bw, y0 + .4], [bw, y0 + .4], [-bw, y1], [bw, y1], 46) : st(`M ${P(-bw, y1 - .6)} L ${P(bw, y1 - .6)}`), st(`M ${P(-hem, y0 - .6)} L ${P(hem, y0 - .6)}`)) }
  else o.push(C.fold.hemFold ? ln(`M ${P(-hem, L - m.HH)} L ${P(hem, L - m.HH)} L ${P(hem, L)} L ${P(-hem, L)} Z`, .28, C.fold.hemFold) : '', st(`M ${P(-hem, L - m.HH)} L ${P(hem, L - m.HH)}`), st(`M ${P(-hem, L - m.HH + .6)} L ${P(hem, L - m.HH + .6)}`))
  // neck
  if (G.collar) {
    const J = jacketTop(G, m, back, nw, nd, Lb, fill, C, ln, st); o.push(J.svg); yMin = J.top - 1; Object.assign(pom, J.pom)
  } else if (!G.hood) {
    const ring = (d, r) => V ? vRing(d, r) : `M ${P(nw, 0)} C ${P(nw - .2, d * .6)} ${P(nw * .6, d)} ${P(0, d)} S ${P(-nw + .2, d * .6)} ${P(-nw, 0)} L ${P(-nw + r * .75, -r * .7)} C ${P(-(nw - r * .75) + .1, (d - r) * .6)} ${P(-(nw - r) * .6, d - r)} ${P(0, d - r)} S ${P(nw - r * .75 - .1, (d - r) * .6)} ${P(nw - r * .75, -r * .7)} Z`
    const vRing = (d, r) => { const t = Math.atan2(nw * .36, d * .26), c = d - r / Math.sin(t), q = nw - r * .75; return `M ${P(nw, 0)} ${nk(nw, d)} L ${P(-q, -r * .7)} C ${P(-q + .5, c * .34)} ${P(-q * .36, c * .76)} ${P(0, c)} C ${P(q * .36, c * .76)} ${P(q - .5, c * .34)} ${P(q, -r * .7)} Z M ${P(0, c)} L ${P(0, d)}` }
    if (!back) o.push(`<path d="M ${P(nw, 0)} C ${P(nw * .7, m.NDB)} ${P(-nw * .7, m.NDB)} ${P(-nw, 0)} ${V ? `C ${P(-nw + .5, nd * .34)} ${P(-nw * .36, nd * .74)} ${P(0, nd)} C ${P(nw * .36, nd * .74)} ${P(nw - .5, nd * .34)} ${P(nw, 0)}` : `C ${P(-nw + .2, nd * .6)} ${P(-nw * .6, nd)} ${P(0, nd)} S ${P(nw - .2, nd * .6)} ${P(nw, 0)}`} Z" fill="${shade(fill, .82)}"/>`, ln(`M ${P(nw - rib * .75, -rib * .7)} C ${P(nw * .7, m.NDB - rib)} ${P(-nw * .7, m.NDB - rib)} ${P(-nw + rib * .75, -rib * .7)} L ${P(-nw, 0)} C ${P(-nw * .7, m.NDB + .5)} ${P(nw * .7, m.NDB + .5)} ${P(nw, 0)} Z`, .2, shade(ribc, .86)), V ? '' : ln(`M ${P(nw - .6, .5)} C ${P(nw * .6, m.NDB + 1)} ${P(-nw * .6, m.NDB + 1)} ${P(-nw + .6, .5)} C ${P(-nw + .6, nd * .5)} ${P(-nw * .55, nd - rib * .5)} ${P(0, nd - rib * .5)} S ${P(nw - .6, nd * .5)} ${P(nw - .6, .5)} Z`, .01, shade(fill, .82)))
    o.push(ln(ring(nd, rib), .24, ribc), V ? st(`M ${P(nw + .5, .5)} ${nk(nw + .5, nd + .9, .5)}`) : st(`M ${P(nw + .4, .5)} C ${P(nw + .1, nd * .66)} ${P(nw * .63, nd + .6)} ${P(0, nd + .6)} S ${P(-nw - .1, nd * .66)} ${P(-nw - .4, .5)}`))
  } else {
    const H = m.HDH * .86, W = m.HDW * .52; yMin = -H - 1
    if (back) o.push(ln(`M ${P(-nw - 1, nd * .4)} C ${P(-W - 2, -H * .3)} ${P(-W * .9, -H)} ${P(0, -H)} S ${P(W + 2, -H * .3)} ${P(nw + 1, nd * .4)} Q ${P(0, nd + 2)} ${P(-nw - 1, nd * .4)} Z`, .28, C.hood), ln(`M ${P(0, -H)} L ${P(0, nd + .9)}`), st(`M ${P(.6, -H)} L ${P(.6, nd + .9)}`))
    else {
      o.push(ln(`M 0 ${f(nd)} C ${P(-nw - 1, nd * .7)} ${P(-nw - 2, 0)} ${P(-W, -H * .35)} C ${P(-W * 1.1, -H * .85)} ${P(-W * .6, -H)} ${P(0, -H)} S ${P(W * 1.1, -H * .85)} ${P(W, -H * .35)} C ${P(nw + 2, 0)} ${P(nw + 1, nd * .7)} ${P(0, nd)} Z`, .28, C.hood))
      o.push(ln(`M 0 ${f(nd)} C ${P(-6.5, 0)} ${P(-W * .74, -H * .3)} ${P(-W * .68, -H * .58)} C ${P(-W * .6, -H * .86)} ${P(W * .6, -H * .86)} ${P(W * .68, -H * .58)} C ${P(W * .74, -H * .3)} ${P(6.5, 0)} ${P(0, nd)} Z`, .24, shade(C.hood, .82)))
      o.push(st(`M ${P(-1.2, nd)} C ${P(-8.6, 0)} ${P(-W * .86, -H * .3)} ${P(-W * .8, -H * .6)} C ${P(-W * .68, -H * .95)} ${P(W * .68, -H * .95)} ${P(W * .8, -H * .6)} C ${P(W * .86, -H * .3)} ${P(8.6, 0)} ${P(1.2, nd)}`))
      for (const s of [-1, 1]) o.push(ln(`M ${P(s * 4.6, nd - 4.5)} C ${P(s * 4.2, nd + 4)} ${P(s * 5, nd + 9)} ${P(s * 4.4, nd + 17)}`, .5), `<circle cx="${f(s * 4.6)}" cy="${f(nd - 4.5)}" r=".7" fill="#ccc" stroke="#111" stroke-width=".2"/>`)
      const pw = m.PKW / 2, top = Lb - m.PKH; o.push(ln(`M ${P(-pw, Lb - .3)} L ${P(-pw, Lb - 5)} L ${P(-pw * .66, top)} L ${P(pw * .66, top)} L ${P(pw, Lb - 5)} L ${P(pw, Lb - .3)} Z`, .24, C.pocket))
      for (const s of [-1, 1]) o.push(st(`M ${P(s * (pw - 1.6), Lb - 5)} L ${P(s * (pw * .66 - 1.6), top)}`))
      o.push(st(`M ${P(-pw * .66, top + .6)} L ${P(pw * .66, top + .6)}`)); pom.PKW = [[-pw, Lb - 1], [pw, Lb - 1]]; pom.PKH = [[pw * .5, Lb], [pw * .5, top]]
    }
  }
  if (!back) Object.assign(pom, {L: [[nw, 0], [nw, L]], CH: [[-ch, ay + 2.5], [ch, ay + 2.5]], SW: [[-sw, sl], [sw, sl]], NW: [[-nw, 0], [nw, 0]], ND: [[0, 0], [0, nd]], AH: [[-sw, sl], [-ch, ay]], SLOPE: [[sw, 0], [sw, sl]]}, band ? {BDW: [[-bw, L], [bw, L]], BDH: [[-bw + 3, Lb], [-bw + 3, L]], HEM: [[-hem, Lb - 2], [hem, Lb - 2]]} : {HEM: [[-hem, L], [hem, L]], HH: [[-hem + 3, L - m.HH], [-hem + 3, L]]}, rib ? {RIB: ribAt(nw, nd, rib, V)} : {})
  else { for (const k in pom) delete pom[k]; Object.assign(pom, {NDB: [[0, 0], [0, nd]]}) }
  return {svg: o.join(''), box: [-x1 - 2, yMin, x1 + 2, L + 2], pom, neck: nd, clip: body}
}
function ribs(a, b, c, d, n = 14) { let p = ''; for (let i = 1; i < n; i++) { const t = i / n; p += `M ${P(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)} L ${P(c[0] + (d[0] - c[0]) * t, c[1] + (d[1] - c[1]) * t)} ` } return `<path d="${p}" stroke="#333" stroke-width=".09" fill="none"/>` }
/** across the collar rib, square to the neck seam */
function ribAt(nw, d, r, v) {
  const t = .7, u = 1 - t, B = (a, b, c, e) => u ** 3 * a + 3 * u * u * t * b + 3 * u * t * t * c + t ** 3 * e, D = (a, b, c, e) => u * u * (b - a) + 2 * u * t * (c - b) + t * t * (e - c), x = v ? [nw, nw - .5, nw * .36, 0] : [nw, nw - .2, nw * .6, 0], y = v ? [0, d * .34, d * .74, d] : [0, d * .6, d, d], p = [B(...x), B(...y)], q = [D(...x), D(...y)], n = Math.hypot(...q)
  return [[p[0] - q[1] / n * r, p[1] + q[0] / n * r], p]
}
const ink = (w, d, fl = 'none') => `<path d="${d}" fill="${fl}" stroke="#111" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`
const dash = (d, w, a) => `<path d="${d}" fill="none" stroke="#222" stroke-width="${w}" stroke-dasharray="${a}"/>`
/** hood pulled flat to one side: front edge at x=0, neck seam at the bottom */
function hoodSide(m, fill) {
  const H = m.HDH, D = m.HDW, t = 5, b = H + t, d = `M 0 ${f(b)} L 0 ${f(t)} C ${P(D * .55, t)} ${P(D, t + H * .12)} ${P(D, t + H * .45)} C ${P(D, t + H * .75)} ${P(D * .86, b - 3)} ${P(D * .7, b + 1.5)} Q ${P(D * .34, b + 3)} ${P(0, b)} Z`
  return {svg: ink(.28, d, fill) + dash(`M 2.5 ${f(t + .1)} L 2.5 ${f(b + .8)}`, .16, '.7 .45') + `<circle cx="1.3" cy="${f(b - 3)}" r=".6" fill="#ccc" stroke="#111" stroke-width=".18"/>`, box: [-2, t - 2, D + 2, b + 5], pom: {HDH: [[0, b], [0, t]], HDW: [[0, t + H * .45], [D, t + H * .45]]}, neck: 0, clip: d}
}
/** cap profile, brim to the left. The crown keeps the 3D model's shape, sized so the front seam measures CRN. */
const profile = Array.from({length: 41}, (_, i) => { const c = i / 40; return [-10.1 * (1 - c ** 2.12) ** (.98 / 2.12), -11.2 * (1 - (1 - c) ** 1.18)] })
const span = a => a.reduce((s, p, i) => i ? s + Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) : 0, 0), crownSize = m => m.CRN / span(profile)
/** height seen from the front of a point v cm up the front seam */
export const crownHeight = (m, v) => {
  const k = crownSize(m); let d = Math.max(0, v) / k
  for (let i = 1; i < profile.length; i++) { const s = span([profile[i - 1], profile[i]]); if (d <= s) return -k * (profile[i - 1][1] + (profile[i][1] - profile[i - 1][1]) * d / s); d -= s }
  return 11.2 * k
}
function capSide(m, fill, brim) {
  const k = crownSize(m), fr = profile.map(([x, y]) => [x * k, y * k]), w = 10.1 * k, h = 11.2 * k, st = d => dash(d, .07, '.35 .22'), dome = 'M ' + [...fr, ...fr.slice(0, -1).reverse().map(([x, y]) => [-x, y])].map(p => P(...p)).join(' L ') + ' Z'
  const tip = [-w - m.BRL * Math.cos(.34), m.BRL * Math.sin(.34)], s = m.STR
  const svg = ink(.14, dome, fill) + [-1, 1].map(q => ink(.08, `M 0 ${f(-h)} C ${P(q * w * .3, -h * .9)} ${P(q * w * .46, -h * .5)} ${P(q * w * .46, 0)}`)).join('') + `<circle cx="0" cy="${f(-h * .66)}" r=".32" fill="none" stroke="#111" stroke-width=".09"/><rect x="-.8" y="${f(-h - .45)}" width="1.6" height=".55" rx=".25" fill="${fill}" stroke="#111" stroke-width=".1"/>`
    + ink(.1, `M ${P(w * .99, -3.2 * k)} Q ${P(w * .74, -3 * k)} ${P(w * .7, 0)} L ${P(w, 0)} Z`, shade(fill, .82)) + ink(.1, `M ${P(w * .7, -.1)} L ${P(w, -.1)} L ${P(w, -.1 - s)} L ${P(w * .71, -.1 - s)} Z`, fill)
    + ink(.14, `M ${P(-w, 0)} L ${P(...tip)} C ${P(tip[0] + 1.6, tip[1] + 1.7)} ${P(-w * .62, 2)} ${P(-w * .3, 0)} Z`, brim) + st(`M ${P(-w + .2, .6)} L ${P(tip[0] + 1.2, tip[1] + .25)}`) + st(`M ${P(-w * .98, -m.SWB)} L ${P(w * .66, -m.SWB)}`)
  return {svg, box: [tip[0] - 2, -h - 2, w + 2, Math.max(tip[1], 2) + 2], pom: {CRN: fr, BRL: [[-w, 0], tip], SWB: [[w * .2, 0], [w * .2, -m.SWB]]}, neck: 0, clip: dome}
}
function capFlat(m, side, fill, brim) {
  const w = 9 * m.CIR / 60, h = 11.2 * crownSize(m), ln = (d, sw = .12, fl = 'none') => `<path d="${d}" fill="${fl}" stroke="#111" stroke-width="${sw}" stroke-linejoin="round"/>`, st = d => `<path d="${d}" fill="none" stroke="#222" stroke-width=".07" stroke-dasharray=".35 .22"/>`, o = []
  const dome = `M ${P(-w, 0)} C ${P(-w, -h * .75)} ${P(-w * .55, -h)} ${P(0, -h)} S ${P(w, -h * .75)} ${P(w, 0)}`
  o.push(ln(dome + ' Z', .14, fill), `<rect x="-.8" y="${f(-h - .5)}" width="1.6" height=".6" rx=".3" fill="${fill}" stroke="#111" stroke-width=".1"/>`)
  for (const s of [-1, 1]) o.push(ln(`M ${P(0, -h)} C ${P(s * w * .45, -h * .9)} ${P(s * w * .62, -h * .4)} ${P(s * w * .62, 0)}`, .08), `<circle cx="${f(s * w * .42)}" cy="${f(-h * .72)}" r=".32" fill="none" stroke="#111" stroke-width=".09"/>`)
  o.push(ln(`M ${P(0, -h)} L 0 0`, .08), st(`M .5 ${f(-h + .2)} L .5 0`), st(`M -.5 ${f(-h + .2)} L -.5 0`))
  if (side === 'back') o.push(ln('M -5 0 C -5 -4.4 5 -4.4 5 0 Z', .12, shade(fill, .82)), ln(`M -5.1 -1.9 L 5.1 -1.9 L 5 ${f(-1.9 + m.STR)} L -5 ${f(-1.9 + m.STR)} Z`, .1, fill), `<rect x="1" y="-2.2" width="1.4" height="2.2" fill="#bbb" stroke="#111" stroke-width=".1"/>`)
  else { const b = m.BRW / 2, l = m.BRL * .62; o.push(ln(`M ${P(-b, 0)} C ${P(-b, l * .9)} ${P(-b * .6, l + .6)} ${P(0, l + .6)} S ${P(b, l * .9)} ${P(b, 0)} C ${P(b * .5, -.2)} ${P(-b * .5, -.2)} ${P(-b, 0)} Z`, .14, brim)); for (let i = 1; i < 6; i++) { const t = i / 6; o.push(st(`M ${P(-b + .25, .2 + t * .8)} C ${P(-b * .9, l * .9 * t + .5)} ${P(-b * .6, (l - .4) * t + .95)} ${P(0, (l - .4) * t + 1)} S ${P(b * .9, l * .9 * t + .5)} ${P(b - .25, .2 + t * .8)}`)) } }
  const l = m.BRL * .62
  return {svg: o.join(''), box: [-w - 2, -h - 2, w + 2, side === 'back' ? 2 : l + 2], pom: side === 'back' ? {STR: [[-3, -1.9], [-3, -1.9 + m.STR]]} : {BRW: [[-m.BRW / 2, 0], [m.BRW / 2, 0]]}, neck: 0, clip: dome + ' Z'}
}
/** collar, closure, yokes and pockets of a jacket */
function jacketTop(G, m, back, nw, nd, Lb, fill, C, ln, st) {
  const o = [], pom = {}, L = m.L, neck = d => `C ${P(nw - .2, d * .6)} ${P(nw * .6, d)} 0 ${f(d)} S ${P(-nw + .2, d * .6)} ${P(-nw, 0)}`; let top = 0
  if (G.yoke) { const y = G.yoke[back ? 1 : 0], x = m.SW / 2 - 1; o.push(ln(`M ${P(-x, y)} L ${P(x, y)}`, .2), st(`M ${P(-x, y + .7)} L ${P(x, y + .7)}`)) }
  if (G.chest) for (const s of [-1, 1]) { const a = back ? 14 : 8, b = back ? 12 : 6; o.push(ln(`M ${P(s * a, G.yoke[back ? 1 : 0])} L ${P(s * b, Lb)}`, .18)); if (!back) o.push(ln(`M ${P(s * 17, G.yoke[0])} L ${P(s * 12, Lb)}`, .18)) }
  if (!back) {
    const w = G.close === 'zip' ? .55 : G.close === 'polo' ? 1.7 : 2.6, y1 = G.close === 'polo' ? nd + m.PLK : L
    o.push(`<path d="M ${P(-w, nd)} L ${P(-w, y1)} L ${P(w, y1)} L ${P(w, nd)} Z" fill="${G.close === 'zip' ? C.zip : fill}" stroke="#111" stroke-width=".18"/>`)
    if (G.close === 'zip') o.push(ln(`M 0 ${f(nd)} L 0 ${f(y1)}`, .16), st(`M ${P(-1.7, nd + .4)} L ${P(-1.7, Lb)}`), st(`M ${P(1.7, nd + .4)} L ${P(1.7, Lb)}`))
    else if (G.close === 'polo') { o.push(st(`M ${P(-w + .35, nd + .3)} L ${P(-w + .35, y1 - .35)} L ${P(w - .35, y1 - .35)} L ${P(w - .35, nd + .3)}`), st(`M ${P(-w + .35, y1 - 2)} L ${P(w - .35, y1 - 2)}`)); for (let i = 0; i < 3; i++) o.push(`<circle cx="0" cy="${f(nd + 1.4 + (m.PLK - 4.6) * i / 2)}" r=".58" fill="${C.zip}" stroke="#111" stroke-width=".16"/>`); pom.PLK = [[w, nd], [w, y1]] }
    else { o.push(st(`M ${P(-w + .5, nd + .4)} L ${P(-w + .5, Lb)}`), st(`M ${P(w - .5, nd + .4)} L ${P(w - .5, Lb)}`)); const n = G.m.BDH ? 5 : 6, yb = m.BDH ? Lb - 3.2 : L - 4; for (let i = 0; i < n; i++) o.push(`<circle cx="0" cy="${f(nd + 1.6 + (yb - nd - 1.6) * i / (n - 1))}" r=".8" fill="${G.close === 'button' ? '#c9c9c9' : C.zip}" stroke="#111" stroke-width=".16"/>`); if (m.BDH) o.push(`<circle cx="0" cy="${f(L - m.BDH / 2)}" r=".8" fill="${G.close === 'button' ? '#c9c9c9' : C.zip}" stroke="#111" stroke-width=".16"/>`) }
    if (G.welt) for (const s of [-1, 1]) { const [x, y] = G.welt; o.push(ln(`M ${P(s * (x - 3.3), y - 7.5)} L ${P(s * (x - 1.1), y - 7.5)} L ${P(s * (x + 3.3), y + 7.5)} L ${P(s * (x + 1.1), y + 7.5)} Z`, .2, fill)) }
    if (G.chest) for (const s of [-1, 1]) {
      const x = s * G.chest, y = G.yoke[0] + 1, pw = m.PKW / 2, ph = m.PKH; o.push(ln(`M ${P(x - pw, y)} L ${P(x + pw, y)} L ${P(x + pw, y + ph - 2)} L ${P(x, y + ph)} L ${P(x - pw, y + ph - 2)} Z`, .22, C.pk[s > 0 ? 1 : 0]), ln(`M ${P(x - pw - .4, y - .8)} L ${P(x + pw + .4, y - .8)} L ${P(x + pw + .4, y + 3.2)} L ${P(x, y + 4.8)} L ${P(x - pw - .4, y + 3.2)} Z`, .22, fill), `<circle cx="${f(x)}" cy="${f(y + 3.2)}" r=".7" fill="#c9c9c9" stroke="#111" stroke-width=".16"/>`)
      if (s > 0) { pom.PKW = [[x - pw, y + ph * .6], [x + pw, y + ph * .6]]; pom.PKH = [[x + pw * .4, y], [x + pw * .4, y + ph]] }
    }
  }
  if (G.collar === 'stand') {
    const c = m.COL, n2 = nw - 1; top = -c - 1.5
    if (!back) o.push(`<path d="M ${P(n2, -c)} C ${P(n2 * .6, -c - 1.4)} ${P(-n2 * .6, -c - 1.4)} ${P(-n2, -c)} C ${P(-n2 * .8, nd - c - .4)} ${P(-n2 * .4, nd - c)} ${P(0, nd - c)} S ${P(n2 * .8, nd - c - .4)} ${P(n2, -c)} Z" fill="${shade(C.col, .8)}" stroke="#111" stroke-width=".2"/>`)
    const d = back ? m.NDB : nd; o.push(ln(`M ${P(nw, 0)} ${neck(d)} L ${P(-n2, -c)} ${back ? `C ${P(-n2 * .6, -c - 1.2)} ${P(n2 * .6, -c - 1.2)} ${P(n2, -c)}` : `C ${P(-n2 * .8, d - c - .4)} ${P(-n2 * .4, d - c)} ${P(0, d - c)} S ${P(n2 * .8, d - c - .4)} ${P(n2, -c)}`} Z`, .26, C.col))
    if (!G.shell) { let r = ''; for (let i = 1; i < 30; i++) { const t = i / 30 * 2 - 1, a = 1 - t * t, yb = back ? d * a : d * Math.min(1, a * 1.15), yt = back ? -c - 1 * a : -c + d * Math.min(1, a * 1.1); r += `M ${P(t * nw, yb)} L ${P(t * n2, yt)} ` } o.push(`<path d="${r}" stroke="#333" stroke-width=".09" fill="none"/>`) }
    if (!back) { if (G.close === 'zip') o.push(`<path d="M ${P(-.55, nd - c)} L ${P(-.55, nd)} L ${P(.55, nd)} L ${P(.55, nd - c)} Z" fill="${C.zip}" stroke="#111" stroke-width=".16"/>`); pom.COL = [[0, nd], [0, nd - c]] }
  } else {
    const cp = m.CPT, a = .62, px = Math.sin(a) * cp, py = nd + Math.cos(a) * cp; top = -4.2
    if (back) o.push(ln(`M ${P(-nw - 3.4, 2)} C ${P(-nw - 1, -2)} ${P(-nw * .7, -3.4)} ${P(0, -3.4)} S ${P(nw + 1, -2)} ${P(nw + 3.4, 2)} C ${P(nw * .5, m.NDB + 3.6)} ${P(-nw * .5, m.NDB + 3.6)} ${P(-nw - 3.4, 2)} Z`, .26, C.col))
    else {
      o.push(`<path d="M ${P(nw - 1.4, -2.6)} C ${P(nw * .5, -3.6)} ${P(-nw * .5, -3.6)} ${P(-nw + 1.4, -2.6)} C ${P(-nw * .7, nd * .5)} ${P(-nw * .3, nd)} ${P(0, nd)} S ${P(nw * .7, nd * .5)} ${P(nw - 1.4, -2.6)} Z" fill="${shade(C.col, .8)}" stroke="#111" stroke-width=".2"/>`)
      for (const s of [-1, 1]) o.push(ln(`M ${P(s * .05, nd)} L ${P(s * px, py)} L ${P(s * (nw + 3.6), 3.2)} C ${P(s * (nw + 2), -1)} ${P(s * nw, -2.6)} ${P(s * (nw - 1.4), -2.8)} C ${P(s * nw * .75, nd * .45)} ${P(s * nw * .35, nd * .9)} ${P(s * .05, nd)} Z`, .26, C.col))
      pom.CPT = [[0, nd], [px, py]]
    }
  }
  return {svg: o.join(''), pom, top}
}
/** one sock lying on its side; the right sock is mirrored */
function sockFlat(m, right, fill, rib, toe) {
  const s = right ? -1 : 1, W = m.LEGW / 2, H = m.LEG, F = m.FOOT, fw = m.FOOTW, c = m.CFH, hx = W + 1, X = (x, y) => P(s * x, y), tx = hx - F, y1 = H - fw, o = [], mid = tx + F * .42
  const body = `M ${X(-W, c)} L ${X(W, c)} L ${X(W, H * .62)} C ${X(W + .2, H * .76)} ${X(hx, H * .82)} ${X(hx, H - 2.6)} C ${X(hx, H - .6)} ${X(hx - 1.4, H)} ${X(hx - 3.4, H)} L ${X(tx + 3.6, H)} C ${X(tx + .8, H)} ${X(tx, H - 1.2)} ${X(tx, H - fw * .42)} C ${X(tx, H - fw * .8)} ${X(tx + 2, y1 + .9)} ${X(tx + 4.4, y1 + .5)} L ${X(mid, y1)} C ${X(-W - 1.6, y1 - .4)} ${X(-W, y1 - 2)} ${X(-W, y1 - 4.6)} Z`
  o.push(ink(.2, body, fill), `<clipPath id="sk${right ? 1 : 0}"><path d="${body}"/></clipPath><g clip-path="url(#sk${right ? 1 : 0})">` + ink(.14, `M ${X(hx + 2, H * .72)} C ${X(W - 4, H * .78)} ${X(W - 5.4, H - 4)} ${X(W - 4.4, H + 2)} L ${X(hx + 2, H + 2)} Z`, toe) + ink(.14, `M ${X(tx - 2, y1 - 2)} L ${X(tx + 6.2, y1 - 2)} C ${X(tx + 4.2, H - fw * .6)} ${X(tx + 4.6, H - 2)} ${X(tx + 6.4, H + 2)} L ${X(tx - 2, H + 2)} Z`, toe) + '</g>', ink(.2, body), ink(.2, `M ${X(-W - .15, 0)} L ${X(W + .15, 0)} L ${X(W, c)} L ${X(-W, c)} Z`, rib), ribs([-W, 0], [W, 0], [-W, c], [W, c], 24))
  const turn = H - fw * .5
  return {svg: o.join(''), box: [Math.min(s * tx, s * hx) - 2, -2, Math.max(s * tx, s * hx) + 2, H + 2], pom: right ? {} : {LEG: [[hx + .8, 0], [hx + .8, H]], FOOT: [[tx, H - 1.4], [hx, H - 1.4]], LEGW: [[-W, c + 3], [W, c + 3]], FOOTW: [[mid, y1], [mid, H]], CFH: [[0, 0], [0, c]]}, neck: 0, clip: body + ` M ${X(-W, 0)} L ${X(W, 0)} L ${X(W, c)} L ${X(-W, c)} Z`,
    spot: l => { const d = -l.y; return d < turn ? `${f(s * -l.x * s)} ${f(d)}` : `${f(-s * (d - turn))} ${f(turn)}` }, turn: l => -l.y < turn ? l.rot : l.rot + s * 90}
}
/** lanyard laid flat: the two straps side by side, folded over at the top */
function strapFlat(G, m, back, c) {
  const W = m.SWD, H = m.TOT / 2, two = G.hooks, gap = two ? 2.4 : .12, o = [], x = s => s * (gap / 2 + W / 2), band = (cx, y0, y1, fill, w = W) => o.push(ink(.12, `M ${P(cx - w / 2, y0)} L ${P(cx + w / 2, y0)} L ${P(cx + w / 2, y1)} L ${P(cx - w / 2, y1)} Z`, fill)), L = back ? c.ir : c.l, R = back ? c.il : c.r      // the back drawing shows the underside
  o.push(ink(.12, `M ${P(x(-1) - W / 2, 0)} C ${P(x(-1) - W / 2, -2.6)} ${P(x(1) + W / 2, -2.6)} ${P(x(1) + W / 2, 0)} Z`, shade(L, .85))); band(x(-1), 0, H, L); band(x(1), 0, H, R)
  const metal = (cx, y) => {      // D-ring and trigger hook, drawn to HKL long
    const k = m.HKL / 840, p = q => q.map(([a, b]) => P(cx + (a - 512) * k, y + (b - 92) * k)), path = (q, z = '') => 'M ' + p(q).join(' L ') + z, sm = q => { const r = p(q); return `M ${r[0]} ` + r.slice(1).map((v, i) => i % 3 === 0 ? `C ${v}` : v).join(' ') }, w = v => f(Math.max(.1, v * k))
    o.push(`<circle cx="${f(cx)}" cy="${f(y - 1.45)}" r=".45" fill="#c9ccd0" stroke="#111" stroke-width=".12"/>`, `<path d="${sm([[270, 115], [420, 113], [600, 113], [750, 115], [850, 125], [820, 260], [740, 330], [680, 385], [600, 400], [512, 402], [424, 400], [344, 385], [284, 330], [204, 260], [174, 125], [270, 115]])}" fill="none" stroke="#111" stroke-width="${w(40)}"/>`)
    o.push(`<path d="${path([[420, 372], [612, 372], [612, 430], [420, 430]], ' Z')}" fill="#c9ccd0" stroke="#111" stroke-width=".1"/>`, `<path d="${path([[440, 440], [592, 440], [592, 470], [440, 470]], ' Z')}" fill="#c9ccd0" stroke="#111" stroke-width=".1"/>`, `<path d="${path([[425, 582], [345, 595], [317, 632], [342, 672], [425, 660]], ' Z')}" fill="#c9ccd0" stroke="#111" stroke-width=".1"/>`, `<path d="${sm([[445, 560], [400, 700], [380, 760], [420, 850], [460, 930], [590, 935], [640, 845], [655, 810], [655, 790], [648, 775]])}" fill="none" stroke="#111" stroke-width="${w(44)}"/>`, `<path d="${path([[458, 470], [588, 470], [610, 634], [520, 640], [430, 690], [438, 570]], ' Z')}" fill="#c9ccd0" stroke="#111" stroke-width=".1"/>`, `<path d="${path([[596, 625], [640, 766]])}" stroke="#111" stroke-width="${w(32)}" fill="none"/>`)
  }
  let y = H; const pom = {TOT: [[x(-1), H], [x(-1), 0], [x(1), 0], [x(1), H]], SWD: [[x(1) - W / 2, H * .3], [x(1) + W / 2, H * .3]]}
  // the fold at the top is drawn flat, so the ends are shortened by the step across it
  const step = x(1) - x(-1), yh = H - step / 2; pom.TOT = [[x(-1), yh], [x(-1), 0], [x(1), 0], [x(1), yh]]
  if (two) { for (const s of [-1, 1]) metal(x(s), H); pom.HKL = [[x(1), H], [x(1), H + m.HKL]] }
  else if (m.BKL) {
    const b = m.BKL, u = b / 4.7, w = W / 2 + .4, q = v => H + v * u, body = `M ${P(-w, q(.62))} L ${P(w, q(.62))} L ${P(w - .15, q(1.6))} C ${P(w - .5, q(1.9))} ${P(w - .5, q(2.6))} ${P(w - .25, q(2.95))} L ${P(-w + .25, q(2.95))} C ${P(-w + .5, q(2.6))} ${P(-w + .5, q(1.9))} ${P(-w + .15, q(1.6))} Z`
    o.push(`<rect x="${f(-w)}" y="${f(H - .15)}" width="${f(2 * w)}" height="${f(u * .77 + .15)}" rx=".2" fill="${c.b}" stroke="#111" stroke-width=".14"/>`, `<path d="${body}" fill="${c.b}" stroke="#111" stroke-width=".14"/>`, `<path d="M ${P(-w + .25, q(2.95))} L ${P(w - .25, q(2.95))} L ${P(w, q(3.4))} L ${P(w, q(4.7))} L ${P(-w, q(4.7))} L ${P(-w, q(3.4))} Z" fill="${c.b}" stroke="#111" stroke-width=".14"/>`, `<circle cx="0" cy="${f(H - 1.45)}" r=".45" fill="#c9ccd0" stroke="#111" stroke-width=".12"/>`)
    for (const v of [.3, 4.15]) o.push(`<rect x="${f(-W / 2)}" y="${f(q(v))}" width="${f(W)}" height=".28" fill="#fff" stroke="#111" stroke-width=".1"/>`)
    band(0, H + b, H + b + m.TAB, c.t); y = H + b + m.TAB; metal(0, y); Object.assign(pom, {BKL: [[w + .6, H], [w + .6, H + b]], TAB: [[0, H + b], [0, y]], HKL: [[0, y], [0, y + m.HKL]]})
  }
  else { metal(0, H); pom.HKL = [[0, H], [0, H + m.HKL]] }
  const rect = (cx, y0, y1) => `M ${P(cx - W / 2, y0)} L ${P(cx + W / 2, y0)} L ${P(cx + W / 2, y1)} L ${P(cx - W / 2, y1)} Z`, tabY = H + (m.BKL || 0)
  return {svg: o.join(''), box: [x(-1) - W / 2 - 3, -3, x(1) + W / 2 + 3, y + m.HKL + 1], pom: back ? {} : pom, neck: 0, clip: rect(x(-1), 0, H), clips: {strap_l: rect(x(-1), 0, H), strap_r: rect(x(1), 0, H), inside_r: rect(x(-1), 0, H), inside_l: rect(x(1), 0, H), tab: rect(0, tabY, tabY + (m.TAB || 0))},
    spot: l => l.panel === 'strap_l' || l.panel === 'inside_r' ? `${f(x(-1) - l.y)} ${f(H / 2 - l.x)}` : l.panel === 'tab' ? `${f(l.y)} ${f(tabY + m.TAB / 2 + l.x)}` : `${f(x(1) + l.y)} ${f(H / 2 + l.x)}`, turn: l => l.rot + (l.panel === 'strap_l' || l.panel === 'inside_r' ? -90 : 90)}
}
export const sides = name => ['front', 'back', ...(garment(name).kind === 'cap' || garment(name).hood ? ['side'] : [])]
/** measurements that cannot all be true on one garment: the arrow comes out a different length from the number. [codes] */
export const unfit = (name, m) => [...new Set(sides(name).flatMap(s => Object.entries(flat(name, m, s).pom).filter(([k, p]) => p && !(Math.abs(span(p) - m[k]) < .1)).map(([k]) => k)))]
export function shade(hex, k) { const n = parseInt(hex.slice(1), 16); return '#' + [n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(v * k).toString(16).padStart(2, '0')).join('') }
/** measurement arrows with their letters; a line with more than two points follows a curve */
export function pomMarks(fl, rows, size = 1) {
  return rows.filter(r => fl.pom[r.code]).map(r => {
    const p = fl.pom[r.code], L = span(p) || 1, t = r.code === 'HEM' ? .22 : r.code === 'BDW' ? .78 : r.code === 'SW' ? .27 : r.code === 'SL' ? .7 : L > 12 ? .34 + (r.letter.charCodeAt(0) % 4) * .1 : .5, off = L < 5 * size ? 1.7 * size : 0
    let i = 1, d = L * t; for (; i < p.length - 1; i++) { const s = span([p[i - 1], p[i]]); if (d <= s) break; d -= s }
    const [ax, ay] = p[i - 1], [bx, by] = p[i], s = Math.hypot(bx - ax, by - ay) || 1, mx = ax + (bx - ax) * d / s - (by - ay) / s * off, my = ay + (by - ay) * d / s + (bx - ax) / s * off
    return `<polyline points="${p.map(q => f(q[0]) + ',' + f(q[1])).join(' ')}" fill="none" stroke="#d6361c" stroke-width="${f(.2 * size)}" marker-start="url(#ar)" marker-end="url(#ar)"/><circle cx="${f(mx)}" cy="${f(my)}" r="${f(1.25 * size)}" fill="#fff" stroke="#d6361c" stroke-width="${f(.18 * size)}"/><text x="${f(mx)}" y="${f(my + .6 * size)}" font-size="${f(1.7 * size)}" text-anchor="middle" fill="#d6361c" font-weight="700">${r.letter}</text>`
  }).join('')
}
export const svgWrap = (fl, inner, pad = 3, style = '') => `<svg viewBox="${f(fl.box[0] - pad)} ${f(fl.box[1] - pad)} ${f(fl.box[2] - fl.box[0] + 2 * pad)} ${f(fl.box[3] - fl.box[1] + 2 * pad)}" style="${style}" font-family="Segoe UI,Arial"><defs><marker id="ar" viewBox="0 0 6 6" refX="5.4" refY="3" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 .6 L6 3 L0 5.4 Z" fill="#d6361c"/></marker></defs>${inner}</svg>`
