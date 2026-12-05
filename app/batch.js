// Batch export and names-and-numbers dialogs. The rendering itself is in app.js.
import {esc} from './core.js'
import {icon} from './icons.js'
import {readRoster, rosterIssues} from './text.js'

/** picture sizes: [label, file name part, width, height] */
export const STORES = {shopify: ['Shopify, square', 'Shopify 2048x2048', 2048, 2048], etsy: ['Etsy listing', 'Etsy 2700x2025', 2700, 2025], amazon: ['Amazon main image', 'Amazon 2000x2000', 2000, 2000], ig: ['Instagram post', 'Instagram 1080x1350', 1080, 1350], story: ['Story, Reel, TikTok', 'Story 1080x1920', 1080, 1920], wide: ['Website banner', 'Banner 2400x1350', 2400, 1350], big: ['Large, for print', 'Large 4000x4000', 4000, 4000]}
const VIEWS = [['front', 'Front'], ['back', 'Back'], ['three-quarter', '3/4'], ['three-quarter back', '3/4 back'], ['left', 'Left'], ['right', 'Right']]
const store = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage[k] || 'null'); localStorage[k] = JSON.stringify(v) } catch { return null } }
const dialog = (id, html) => { const d = document.createElement('dialog'); d.id = id; d.innerHTML = html; document.body.append(d); d.addEventListener('close', () => d.remove()); d.showModal(); return d }

/** api: {garments: [[key, label]], current, ways, players, fields, run(options, step) -> {dir, files} | null, reveal(dir)} */
export function batchDialog(api) {
  const was = store('batch') || {}, on = (k, v, def) => (was[k] ? was[k].includes(v) : def) ? ' checked' : '', tick = (n, v, t, c) => `<label><input type="checkbox" name="${n}" value="${esc(v)}"${c}><span>${esc(t)}</span></label>`
  const d = dialog('batchdlg', `<form><h2>Batch export</h2><p class="hint">The same artwork on every garment you tick, in every size you need. Artwork keeps its place and is made smaller where it does not fit.</p>
   <fieldset><legend>Garments<span class="grow"></span><button type="button" class="quiet" data-all="1">All</button><button type="button" class="quiet" data-all="">None</button></legend><div class="ticks three">${api.garments.map(([k, t]) => tick('garments', k, t, k === api.current ? ' checked' : '')).join('')}</div></fieldset>
   <fieldset><legend>Views</legend><div class="ticks three">${VIEWS.map(([k, t]) => tick('views', k, t, on('views', k, k === 'front' || k === 'back'))).join('')}</div></fieldset>
   <fieldset><legend>Picture sizes</legend><div class="ticks">${Object.entries(STORES).map(([k, [t, , w, h]]) => `<label><input type="checkbox" name="stores" value="${k}"${on('stores', k, k === 'shopify')}><span>${t}<small>${w} × ${h}</small></span></label>`).join('')}</div></fieldset>
   <fieldset><legend>Options</legend><div class="ticks">${api.ways > 1 ? tick('ways', '1', `All ${api.ways} colourways`, ' checked') : ''}${api.players ? tick('rows', '1', `One for each of the ${api.players} names`, ' checked') + tick('prints', '1', 'Print file for each name', ' checked') : ''}<label>File type <select name="format"><option value="png">PNG</option><option value="jpg"${was.format === 'jpg' ? ' selected' : ''}>JPG, smaller files</option></select></label>${tick('alpha', '1', 'Transparent background', was.alpha ? ' checked' : '')}</div>${api.fields && !api.players ? '<p class="hint">Your text asks for {name} or {number}. Add the list under Edit > Names and numbers first.</p>' : ''}</fieldset>
   <div class="work" hidden><progress></progress><p role="status"></p></div><p class="notice" hidden></p>
   <div class="row end"><span class="count grow hint"></span><button type="button" class="no">Cancel</button><button class="primary go">${window.host?.web ? 'Export' : 'Choose folder and export'}</button></div></form>`)
  const $ = s => d.querySelector(s), all = n => [...d.querySelectorAll(`[name=${n}]:checked`)].map(q => q.value), has = n => !!d.querySelector(`[name=${n}]:checked`); let state = 'ask', out = null
  const read = () => ({garments: all('garments'), views: all('views'), stores: all('stores'), ways: has('ways'), rows: has('rows'), prints: has('prints'), format: $('[name=format]').value, alpha: has('alpha')})
  const count = o => o.garments.length * (o.ways ? api.ways : 1) * (o.rows ? api.players : 1) * o.views.length * o.stores.length
  const tell = () => { const o = read(), n = count(o); $('[name=alpha]').disabled = o.format === 'jpg'; const pr = d.querySelector('[name=prints]'); if (pr) pr.disabled = !o.rows; $('.count').textContent = n ? `${n} picture${n > 1 ? 's' : ''}` : 'Tick at least one garment, view and size'; $('.go').disabled = !n }
  d.addEventListener('change', tell); for (const b of d.querySelectorAll('[data-all]')) b.onclick = () => { for (const q of d.querySelectorAll('[name=garments]')) q.checked = !!b.dataset.all; tell() }
  $('.no').onclick = () => d.close(); d.addEventListener('cancel', e => { if (state === 'work') e.preventDefault() }); tell()
  return new Promise(ok => {
    d.addEventListener('close', () => ok(out))
    d.querySelector('form').onsubmit = async e => {
      e.preventDefault(); if (state === 'work') return; if (state === 'done') { api.reveal(out.dir); return d.close() }
      const o = read(), bar = $('progress'); store('batch', {views: o.views, stores: o.stores, format: o.format, alpha: o.alpha}); state = 'work'; $('.notice').hidden = true
      for (const f of d.querySelectorAll('fieldset')) f.disabled = true; $('.go').disabled = $('.no').disabled = true; $('.work').hidden = false; bar.max = count(o); bar.value = 0; $('.work p').textContent = 'Starting'
      try { out = await api.run(o, t => { bar.value++; $('.work p').textContent = t }) } catch (err) { console.error(err); $('.notice').hidden = false; $('.notice').innerHTML = icon('warn') + `<span>${esc('Stopped, so the folder is incomplete: ' + err.message)}</span>` }
      state = out ? 'done' : 'ask'; if (out && window.host?.web) api.reveal(out.dir); for (const f of d.querySelectorAll('fieldset')) f.disabled = false; $('.no').disabled = $('.go').disabled = false; $('.work').hidden = !out
      if (out) { for (const f of d.querySelectorAll('fieldset')) f.hidden = true; bar.hidden = true; $('.work p').textContent = window.host?.web ? `${out.files.length} files, downloaded as ${out.dir}.zip` : `${out.files.length} files in ${out.dir}.`; $('.count').textContent = ''; $('.no').textContent = 'Close'; $('.go').textContent = window.host?.web ? 'Download again' : 'Open folder'; $('.go').focus() } else tell()
    }
  })
}
/** the list of players. Returns the text, or null when cancelled */
export function rosterDialog(text, fields) {
  const d = dialog('rosterdlg', `<form><h2>Names and numbers</h2><p class="hint">Type {name} or {number} in any text on the garment. Then list one player per line: name, number, size. Batch export makes a picture and a print file for each.</p>${fields ? '' : `<p class="notice">${icon('warn')}<span>No text on this design uses {name} or {number} yet.</span></p>`}
   <textarea rows="10" spellcheck="false" aria-label="One player per line" placeholder="REYES, 10, M\nSANTOS, 7, L\nCRUZ, 23, XL">${esc(text)}</textarea><ul class="issues" role="status"></ul><div class="row end"><span class="count grow hint"></span><button type="button" class="no">Cancel</button><button class="primary">Save</button></div></form>`)
  const t = d.querySelector('textarea'), n = () => { const R = readRoster(t.value), k = R.length, q = rosterIssues(R); d.querySelector('.count').textContent = k + (k === 1 ? ' player' : ' players') + (q.length ? `, ${q.length} to check` : ''); d.querySelector('.issues').innerHTML = q.slice(0, 8).map(x => `<li>${icon('warn')}<span>${esc(x)}</span></li>`).join('') + (q.length > 8 ? `<li>and ${q.length - 8} more</li>` : '') }; t.oninput = n; n(); d.querySelector('.no').onclick = () => d.close()
  return new Promise(ok => { let v = null; d.addEventListener('close', () => ok(v)); d.querySelector('form').onsubmit = e => { e.preventDefault(); v = t.value.slice(0, 8000); d.close() } })
}
