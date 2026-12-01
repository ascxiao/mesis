// Colour maths, and the Colour tab: what to colour, wheel, sliders, harmonies, swatches.
import {esc, clamp} from './core.js'
import {icon, iconBtn, keepFocus} from './icons.js'

export const HEX = /^#[0-9a-f]{6}$/i
export const toRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
export const rgbHex = c => '#' + c.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('')
/** what someone typed -> #rrggbb or null. Takes #abc, abc, aabbcc, "31, 47, 79" */
export function readHex(t) {
  t = String(t).trim().toLowerCase(); const m = t.match(/^(?:rgb\()?(\d{1,3})[ ,]+(\d{1,3})[ ,]+(\d{1,3})\)?$/)
  if (m && m.slice(1).every(v => v < 256)) return rgbHex(m.slice(1).map(Number))
  t = t.replace(/^#?/, '#'); if (/^#[0-9a-f]{3}$/.test(t)) t = '#' + [...t.slice(1)].map(c => c + c).join(''); return HEX.test(t) ? t : null
}
/** h 0-360, s and v 0-100 */
export function toHsv(hex) { const [r, g, b] = toRgb(hex).map(v => v / 255), M = Math.max(r, g, b), d = M - Math.min(r, g, b), h = !d ? 0 : M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return {h: h * 60, s: M ? d / M * 100 : 0, v: M * 100} }
export function toHex({h, s, v}) { const f = n => { const k = (n + h / 60) % 6; return (v - v * s / 100 * Math.max(0, Math.min(k, 4 - k, 1))) * 2.55 }; return rgbHex([f(5), f(3), f(1)]) }
export const HARMONY = {none: ['Harmony off', []], comp: ['Complementary', [180]], split: ['Split complementary', [150, 210]], ana: ['Analogous', [-30, 30]], tri: ['Triadic', [120, 240]], tet: ['Tetradic', [90, 180, 270]], shade: ['Shades', null]}
/** the other colours of a scheme */
export function harmony(mode, c) { const H = HARMONY[mode]?.[1]; return H ? H.map(d => ({...c, h: (c.h + d + 360) % 360})) : H === null ? [-50, -25, 25, 50].map(d => ({...c, v: clamp(c.v + d, 8, 100)})).filter((q, i, a) => Math.abs(q.v - c.v) > 4 && a.findIndex(x => x.v === q.v) === i) : [] }

const store = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage[k] || '[]').filter(c => HEX.test(c)); localStorage[k] = JSON.stringify(v) } catch { return [] } }
/**
 * api: {targets(): [{key, label, value, own, small, follows, set(hex|null), reset}], live(), commit(), artwork(): [hex], say(text, bad)}
 * reset = label of the button that clears the colour (only when it may be cleared). Returns {render(), pick(key), dropper()}
 */
export function colorPanel(box, presets, api) {
  box.innerHTML = `<div id="targets" role="radiogroup" aria-label="What to colour"></div>
   <details id="single"><summary>Single panels</summary><div id="panelColors" role="radiogroup" aria-label="Panel to colour"></div></details>
   <details id="inkbox" open><summary>Inks in the artwork</summary><div id="inkColors" role="radiogroup" aria-label="Ink to recolour"></div></details>
   <div id="colors"><div class="chead"><button type="button" id="was" title="Back to the colour it was"><i></i><b></b></button><span id="cname"></span><input class="hex" aria-label="Colour code" maxlength="24" spellcheck="false">${iconBtn('dropper', 'Pick a colour from the screen (I)')}</div>
    <canvas id="wheel" width="440" height="440" aria-hidden="true" data-hint="Drag to pick a colour. Shift = fine, Ctrl = 15° steps"></canvas>
    <div class="cmode"><div class="seg" role="group" aria-label="Slider type"><button type="button" data-m="hsv">HSB</button><button type="button" data-m="rgb">RGB</button></div><button type="button" id="creset" class="quiet"></button></div>
    <div id="sliders"></div>
    <div class="crow2"><select id="harm" aria-label="Harmony">${Object.entries(HARMONY).map(([k, [t]]) => `<option value="${k}">${t}</option>`).join('')}</select><div id="harmony" class="sws" role="group" aria-label="Matching colours"></div></div></div>
   <h3>Fabric</h3><div id="swatches" class="sws" role="group" aria-label="Fabric colours"></div>
   <div id="garsec"><h3>On this garment</h3><div id="garsw" class="sws" role="group" aria-label="Colours on this garment"></div></div>
   <div id="artsec"><h3>In your artwork</h3><div id="artsw" class="sws" role="group" aria-label="Colours in your artwork"></div></div>
   <h3>Saved<button type="button" id="csave" class="quiet">${icon('plus')}Save this colour</button></h3><div id="saved" class="sws" role="group" aria-label="Saved colours"></div>
   <div id="recsec"><h3>Recent</h3><div id="recent" class="sws" role="group" aria-label="Recent colours"></div></div>`
  const $ = s => box.querySelector(s), cv = $('#wheel'), x = cv.getContext('2d'), N = cv.width, R = N / 2 - 16
  let active = 'base', c = {h: 0, s: 0, v: 0}, was = null, mode = 'hsv', disc = null
  const all = () => api.targets(), cur = () => { const T = all(); return T.find(t => t.key === active) || T[0] }, hex = () => toHex(c)
  const sync = v => { if (hex() !== v) { const n = toHsv(v); c = {h: n.s ? n.h : c.h, s: n.v ? n.s : c.s, v: n.v} } }      // grey and black keep the hue the wheel was on
  const apply = (v, done) => { cur().set(v); api.live(); if (!done) return values(); store('recent', [v, ...store('recent').filter(q => q !== v)].slice(0, 12)); api.commit(); render() }
  const move = (n, done) => { c = {...c, ...n}; apply(hex(), done) }

  function wheel() {
    if (!disc) {
      disc = new OffscreenCanvas(N, N); const d = disc.getContext('2d'), I = d.createImageData(N, N)
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = i + .5 - N / 2, b = N / 2 - j - .5, r = Math.hypot(a, b); if (r > R + 1) continue; const [p, q, t] = toRgb(toHex({h: (Math.atan2(b, a) * 180 / Math.PI + 360) % 360, s: Math.min(100, r / R * 100), v: 100})), o = (j * N + i) * 4; I.data[o] = p; I.data[o + 1] = q; I.data[o + 2] = t; I.data[o + 3] = clamp(R + 1 - r, 0, 1) * 255 }
      d.putImageData(I, 0, 0)
    }
    x.clearRect(0, 0, N, N); x.drawImage(disc, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = `rgba(0,0,0,${(1 - c.v / 100) * .6})`; x.fillRect(0, 0, N, N); x.globalCompositeOperation = 'source-over'      // never fully black, so the hue stays readable for dark cloth
    const at = q => [N / 2 + Math.cos(q.h * Math.PI / 180) * q.s / 100 * R, N / 2 - Math.sin(q.h * Math.PI / 180) * q.s / 100 * R]
    const dot = (q, r) => { const [a, b] = at(q); x.beginPath(); x.arc(a, b, r, 0, 7); x.fillStyle = toHex(q); x.fill(); x.lineWidth = 7; x.strokeStyle = '#000a'; x.stroke(); x.lineWidth = 3.5; x.strokeStyle = '#fff'; x.stroke() }
    if (HARMONY[$('#harm').value][1]) for (const q of harmony($('#harm').value, c)) { x.beginPath(); x.moveTo(N / 2, N / 2); x.lineTo(...at(q)); x.lineWidth = 2; x.strokeStyle = '#fff9'; x.stroke(); dot(q, 8) }
    dot(c, 14)
  }
  const ROWS = {hsv: [['h', 'Hue', 360], ['s', 'Saturation', 100], ['v', 'Brightness', 100]], rgb: [[0, 'Red', 255], [1, 'Green', 255], [2, 'Blue', 255]]}
  function sliders() {
    const S = $('#sliders'); S.replaceChildren(); for (const b of box.querySelectorAll('[data-m]')) b.setAttribute('aria-pressed', b.dataset.m === mode)
    for (const [k, t, max] of ROWS[mode]) {
      S.insertAdjacentHTML('beforeend', `<label><span>${t[0]}</span><input type="range" min="0" max="${max}" data-c="${k}" aria-label="${t}"><input class="num" data-c="${k}" data-min="0" data-max="${max}" aria-label="${t}, number" inputmode="decimal"></label>`)
      for (const n of S.lastElementChild.querySelectorAll('input')) { const go = done => { const v = parseFloat(n.value); if (!Number.isFinite(v)) return done && values(); if (mode === 'hsv') move({[k]: clamp(v, 0, max)}, done); else { const q = toRgb(hex()); q[k] = clamp(v, 0, 255); sync(rgbHex(q)); apply(rgbHex(q), done) } }; n.oninput = () => go(false); n.onchange = () => go(true) }
    }
  }
  function values() {
    const t = cur(), v = hex(), ae = document.activeElement, h = $('.hex'); wheel(); $('#cname').textContent = t.label; if (h !== ae || h.dataset.v !== v) h.value = v.toUpperCase(); h.dataset.v = v
    const [old, now] = $('#was').children; old.style.background = was || v; now.style.background = v
    const rgb = toRgb(v), track = {h: 'linear-gradient(90deg,red,#ff0,#0f0,#0ff,#00f,#f0f,red)', s: `linear-gradient(90deg,${toHex({...c, s: 0})},${toHex({...c, s: 100})})`, v: `linear-gradient(90deg,#000,${toHex({...c, v: 100})})`}, end = (k, q) => { const a = [...rgb]; a[k] = q; return rgbHex(a) }
    for (const n of $('#sliders').querySelectorAll('input')) { const k = n.dataset.c, val = Math.round(mode === 'hsv' ? c[k] : rgb[k]); if (n !== ae || n.type === 'range') n.value = val; if (n.type === 'range') n.style.setProperty('--track', mode === 'hsv' ? track[k] : `linear-gradient(90deg,${end(k, 0)},${end(k, 255)})`) }
    $('#harmony').replaceChildren(...harmony($('#harm').value, c).map(q => sw(toHex(q))))
    for (const b of box.querySelectorAll('.sws [data-c]')) b.setAttribute('aria-pressed', b.dataset.c === v)
    const own = box.querySelector(`[data-key="${t.key}"]`); if (own) own.firstElementChild.style.background = v
  }
  const sw = (v, name, gone) => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.c = v; b.style.background = v; b.title = (name ? name + ' ' : '') + v.toUpperCase() + (gone ? '. Right-click or Delete removes it' : ''); b.setAttribute('aria-label', name || v); b.onclick = () => { sync(v); apply(v, true) }
    if (gone) { b.oncontextmenu = e => { e.preventDefault(); gone() }; b.onkeydown = e => { if (e.key === 'Delete') { e.stopPropagation(); gone() } } } return b
  }
  function pick(key) { active = key; was = null; render() }
  function row(t) {
    const b = document.createElement('button'), on = t.key === cur().key; b.type = 'button'; b.className = 'target'; b.dataset.key = t.key; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1
    b.innerHTML = `<i${t.value ? ` style="background:${t.value}"` : ' class="none"'}></i><span>${esc(t.label)}</span>${t.own ? '' : `<small>${esc(t.follows || 'As body')}</small>`}`; b.onclick = () => pick(t.key); return b
  }
  for (const g of [$('#targets'), $('#panelColors'), $('#inkColors')]) g.onkeydown = e => { const d = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); const a = [...g.children], n = a[(a.indexOf(document.activeElement) + d + a.length) % a.length]; pick(n.dataset.key); g.querySelector(`[data-key="${active}"]`)?.focus() }
  function render() {
    const T = all(), t = cur(); active = t.key; if (t.value) sync(t.value); was ??= t.value
    keepFocus($('#targets'), () => $('#targets').replaceChildren(...T.filter(q => !q.small && !q.ink).map(row))); keepFocus($('#panelColors'), () => $('#panelColors').replaceChildren(...T.filter(q => q.small).map(row)))
    const ik = T.filter(q => q.ink); $('#inkbox').hidden = !ik.length; keepFocus($('#inkColors'), () => $('#inkColors').replaceChildren(...ik.map(row)))
    for (const g of [$('#panelColors'), $('#inkColors')]) if (!g.querySelector('[tabindex="0"]') && g.firstChild) g.firstChild.tabIndex = 0
    if (t.small) $('#single').open = true
    const r = $('#creset'); r.hidden = !t.reset || !t.own; r.textContent = t.reset || ''
    const gar = [...new Set(T.filter(q => !q.ink && q.key !== 'bg' && q.key !== 'art' && q.key !== t.key && q.value).map(q => q.value))]; $('#garsec').hidden = !gar.length; keepFocus($('#garsw'), () => $('#garsw').replaceChildren(...gar.map(q => sw(q))))
    const art = api.artwork(), rec = store('recent'), sv = store('saved'); $('#artsec').hidden = !art.length; keepFocus($('#artsw'), () => $('#artsw').replaceChildren(...art.map(q => sw(q))))
    $('#recsec').hidden = !rec.length; keepFocus($('#recent'), () => $('#recent').replaceChildren(...rec.map(q => sw(q))))
    keepFocus($('#saved'), () => { $('#saved').replaceChildren(...sv.map(q => sw(q, '', () => { store('saved', store('saved').filter(o => o !== q)); render() }))); if (!sv.length) $('#saved').innerHTML = '<span class="hint">Colours you save stay here for every design.</span>' })
    values()
  }
  async function dropper() { if (!window.EyeDropper) return api.say('The screen colour picker is not available here', true); try { const v = readHex((await new EyeDropper().open()).sRGBHex.replace(/^rgba?\(|\)$/g, '')); if (v) { sync(v); apply(v, true) } } catch { /* Esc */ } }

  $('#swatches').append(...presets.map(([n, v]) => sw(v, n)))
  for (const b of box.querySelectorAll('[data-m]')) b.onclick = () => { mode = b.dataset.m; sliders(); values() }
  $('.hex').onchange = e => { const v = readHex(e.target.value); if (v) { sync(v); apply(v, true) } else { api.say('Type a colour code like #1F2F4F', true); e.target.value = hex().toUpperCase() } }
  $('.chead .ib').onclick = dropper; $('#creset').onclick = () => { cur().set(null); api.live(); api.commit(); render() }
  $('#was').onclick = () => { const v = was; if (v) { sync(v); apply(v, true) } }
  $('#csave').onclick = () => { const v = hex(); store('saved', [...store('saved').filter(q => q !== v), v].slice(-48)); render() }
  $('#harm').onchange = values
  let drag = null      // wheel: drag anywhere. Shift = fine, Ctrl = 15 degree steps, like Blender
  const spot = e => { const b = cv.getBoundingClientRect(), k = N / b.width; return [(e.clientX - b.left) * k - N / 2, N / 2 - (e.clientY - b.top) * k] }
  const to = e => {
    const [a, b] = spot(e), k = e.shiftKey ? .15 : 1; drag.x += (a - drag.a) * k; drag.y += (b - drag.b) * k; drag.a = a; drag.b = b
    let h = (Math.atan2(drag.y, drag.x) * 180 / Math.PI + 360) % 360; if (e.ctrlKey) h = Math.round(h / 15) * 15 % 360; move({h, s: clamp(Math.hypot(drag.x, drag.y) / R * 100, 0, 100)})
  }
  cv.onpointerdown = e => { const [a, b] = spot(e); if (e.button || Math.hypot(a, b) > R + 14) return; cv.setPointerCapture(e.pointerId); drag = {a, b, x: a, y: b}; if (c.v < 1) c.v = 60; to(e) }
  cv.onpointermove = e => { if (drag) to(e) }; cv.onpointerup = cv.onpointercancel = () => { if (drag) { drag = null; apply(hex(), true) } }
  sliders()
  return {render, pick, dropper, get active() { return active }}
}
