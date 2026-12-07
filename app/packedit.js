// In-app tech pack editor: the real pages in a frame, with every text, row, page and callout editable. Scripts cannot run inside the frame.
/**
 * api: {build(): {html, stale, order, hidden}, pack(): P.pack, commit(), info(k, v), layer(id, f, v), num(code, size, text): error|null, picture(): Promise<assetId|null>, undo(), redo(), can(): [undo?, redo?], done()}
 */
import {icon, iconBtn} from './icons.js'
import {splitter} from './split.js'
const HINT = 'Click any text to change it. Enter saves, Esc cancels.'
export function openPackEditor(api) {
  const d = document.createElement('dialog'); d.id = 'packdlg'
  d.setAttribute('aria-label', 'Edit tech pack')
  d.innerHTML = `<div class="bar"><h2 style="margin:0">Tech pack</h2><span id="pkhint"></span><span class="grow"></span><span id="pkstale" class="notice" hidden></span>${iconBtn('undo', 'Undo')}${iconBtn('redo', 'Redo')}<button id="pkreset" class="quiet">Reset all edits</button><button id="pkdone" class="primary">Done</button></div><nav aria-label="Pages"><h2>Pages</h2><ol id="pklist"></ol><button id="pkpage">${icon('plus')}Add page</button></nav><iframe sandbox="allow-same-origin" title="Tech pack pages"></iframe>`
  const [bu, br] = d.querySelectorAll('.bar .ib'); bu.id = 'pkundo'; br.id = 'pkredo'
  document.body.append(d); d.showModal()
  { const nav = d.querySelector('nav'), h = splitter({key: 'pages', dir: 'x', label: 'Width of the page list', get: () => nav.getBoundingClientRect().width, set: v => v === null ? d.style.removeProperty('--pw') : d.style.setProperty('--pw', v + 'px'), min: 160, max: () => innerWidth * .5}); h.id = 'splitP'; d.append(h) }
  const $ = id => d.querySelector('#' + id), fr = d.querySelector('iframe'), uid = () => crypto.randomUUID().slice(0, 8); let built
  const K = () => api.pack(), keep = () => { hint(); return K() }, hint = (t, bad) => { $('pkhint').textContent = t || HINT; $('pkhint').className = bad ? 'bad' : '' }
  function render() {
    const top = fr.contentDocument?.scrollingElement?.scrollTop || 0; built = api.build()
    const n = built.stale.length; $('pkstale').textContent = n ? `${n} of your edits no longer match the design` : ''
    const [cu, cr] = api.can(); $('pkundo').disabled = !cu; $('pkredo').disabled = !cr
    const was = document.activeElement, wp = was?.closest?.('#pklist li')?.dataset.p, wl = was?.getAttribute?.('aria-label')
    $('pkstale').hidden = !n; const ol = $('pklist'); ol.replaceChildren()
    const names = Object.fromEntries(built.hidden), vis = built.order.filter(k => !(k in names))
    for (const k of built.order) {
      const off = k in names, li = document.createElement('li'); li.className = off ? 'off' : ''
      li.innerHTML = `<button class="go"><span></span></button>${off ? '' : iconBtn('up', 'Move up') + iconBtn('down', 'Move down')}${iconBtn(off ? 'eyeoff' : 'eye', off ? 'Show page' : 'Leave this page out', off ? 'on' : '')}`
      li.querySelector('span').textContent = built.titles[k]; li.dataset.p = k; const b = [...li.querySelectorAll('.ib')], eye = b.pop()
      li.querySelector('.go').onclick = () => fr.contentDocument.querySelector(`[data-p="${k}"]`)?.scrollIntoView({behavior: 'smooth'})
      eye.onclick = () => change(p => { if (off) p.hide = p.hide.filter(x => x !== k); else p.hide.push(k) })
      if (b.length) { b[0].disabled = vis[0] === k; b[1].disabled = vis.at(-1) === k; b[0].onclick = () => move(k, -1); b[1].onclick = () => move(k, 1) }
      ol.append(li)
    }
    if (wp) { const li = [...ol.children].find(x => x.dataset.p === wp); (li?.querySelector(`[aria-label="${wl}"]:not(:disabled)`) || li?.querySelector('.go') || $('pkpage')).focus() }
    fr.onload = () => { wire(fr.contentDocument); fr.contentDocument.scrollingElement.scrollTop = top }
    fr.srcdoc = built.html
  }
  const move = (k, by) => change(p => { const o = [...built.order], vis = o.filter(x => !p.hide.includes(x)), other = vis[vis.indexOf(k) + by]; if (!other) return; o.splice(o.indexOf(k), 1); o.splice(o.indexOf(other) + (by > 0 ? 1 : 0), 0, k); p.order = o })
  const change = f => { f(keep()); api.commit(); render() }
  function wire(doc) {
    const zoom = Math.min(1.35, (fr.clientWidth - 40) / (297 / 25.4 * 96)); doc.body.style.zoom = zoom
    const el = (t, label, fn) => { const b = doc.createElement('button'); b.textContent = t; b.title = label; b.onclick = e => { e.stopPropagation(); fn() }; return b }
    for (const s of doc.querySelectorAll('section[data-p]')) {
      const k = s.dataset.p, nav = doc.createElement('div'); nav.className = 'pc'
      nav.append(el('Callout', 'Add a callout with a pointer', () => change(p => p.notes.push({id: uid(), page: k, x: 50, y: 30, tx: 40, ty: 45}))))
      if (s.dataset.own) { const g = k.slice(4); nav.append(el('Picture', 'Add or replace the picture', async () => { const a = await api.picture(); if (a) change(p => { p.pages.find(x => x.id === g).asset = a }) }), el('Delete page', 'Delete this page', () => change(p => { p.pages = p.pages.filter(x => x.id !== g); p.notes = p.notes.filter(x => x.page !== k); p.order = p.order.filter(x => x !== k); for (const t in p.text) if (t.startsWith(k + '/') || t === 'title/' + k) delete p.text[t] }))) }
      s.append(nav)
    }
    for (const e of doc.querySelectorAll('[data-k]')) e.contentEditable = 'plaintext-only'
    let before = '', bar = null, tbc = false
    const text = e => e.innerText.replace(/ /g, ' ').replace(/\n$/, '').trim()
    doc.addEventListener('focusin', ev => {
      const e = ev.target.closest('[data-k]'); if (!e) return
      before = text(e); tbc = !!e.querySelector('.tbc') && e.textContent.trim() === 'To confirm'; if (tbc) { e.textContent = ''; before = '' }
      bar?.remove(); bar = doc.createElement('div'); bar.id = 'rb'; const tr = e.closest('tr[data-r]'), t = e.closest('table[data-t]')?.dataset.t, hold = f => ev2 => { ev2.preventDefault(); e.dataset.skip = 1; f() }
      const b = (label, f) => { const x = doc.createElement('button'); x.textContent = label; x.onmousedown = hold(f); bar.append(x) }
      if (e.classList.contains('mod')) b('Back to automatic', () => change(p => { delete p.text[e.dataset.k] }))
      if (tr) { b('Add row', () => change(p => { const r = p.rows[t] ||= {}; (r.add ||= []).push({id: 'x' + uid()}) })); b('Delete row', () => change(p => { const r = p.rows[t] ||= {}, k = tr.dataset.r; if (tr.dataset.own) { r.add = r.add.filter(a => a.id !== k); for (const q in p.text) if (q.startsWith(`${t}/${k}/`)) delete p.text[q] } else (r.del ||= []).push(k) })); if (K().rows[t]?.del?.length) b('Restore deleted rows', () => change(p => { p.rows[t].del = [] })) }
      if (!bar.children.length) return
      const r = e.getBoundingClientRect(), z = doc.body.currentCSSZoom || 1; bar.style.left = (r.left + doc.defaultView.scrollX) / z + 'px'; bar.style.top = (r.bottom + doc.defaultView.scrollY) / z + 4 + 'px'; doc.body.append(bar)
    })
    doc.addEventListener('focusout', ev => {
      const e = ev.target.closest('[data-k]'); bar?.remove(); bar = null; if (!e || e.dataset.skip) return
      const v = text(e); if (v === before) { if (tbc) e.innerHTML = '<em class="tbc">To confirm</em>'; return }
      const s = e.dataset
      if (s.info) api.info(s.info, v); else if (s.layer) api.layer(s.layer, s.f, v)
      else if (s.num) { const [c, z] = s.num.split(':'), err = api.num(c, z, v); if (err) { hint(err, true); setTimeout(render); return } }
      else if (v === s.was) delete K().text[s.k]; else K().text[s.k] = {v: v.slice(0, 4000), was: s.was}
      api.commit(); setTimeout(() => { if (!doc.activeElement?.closest?.('[data-k]')) render() }, 30)      // moving straight to the next cell keeps typing going
    })
    doc.addEventListener('keydown', ev => { const e = ev.target.closest?.('[data-k]'); if (!e) return; if (ev.key === 'Enter' && !ev.shiftKey && !/^own\//.test(e.dataset.k) && e.dataset.info !== 'notes') { ev.preventDefault(); e.blur() } if (ev.key === 'Escape') { ev.preventDefault(); e.dataset.skip = 1; e.blur(); render() } })
    doc.addEventListener('pointerdown', ev => {
      const x = ev.target.closest('[data-delcall]'); if (x) { ev.preventDefault(); return change(p => { p.notes = p.notes.filter(n => n.id !== x.dataset.delcall); delete p.text['call/' + x.dataset.delcall] }) }
      const tip = ev.target.closest('[data-tip]'), grip = ev.target.closest('.grip'), id = tip?.dataset.tip || grip?.parentElement.dataset.call; if (!id) return
      ev.preventDefault(); const n = K().notes.find(q => q.id === id), sec = ev.target.closest('section'), box = doc.querySelector(`[data-call="${id}"]`), dot = doc.querySelector(`[data-tip="${id}"]`), line = dot.previousElementSibling.querySelector('line'), R = sec.getBoundingClientRect(), off = grip ? ev.clientX - (box.getBoundingClientRect().left + box.getBoundingClientRect().width / 2) : 0
      const mv = e => { const mm = 297 / R.width, px = Math.min(96, Math.max(4, (e.clientX - off - R.left) * mm / 297 * 100)), py = Math.min((R.height * mm - 14) / 209.5 * 100, Math.max(12, (e.clientY - R.top) * mm / 209.5 * 100)); if (tip) { n.tx = px; n.ty = py } else { n.x = px; n.y = py } const X = v => v / 100 * 297 - 12, Y = v => v / 100 * 209.5 - 25; box.style.left = X(n.x) + 'mm'; box.style.top = Y(n.y) + 'mm'; dot.style.left = X(n.tx) + 'mm'; dot.style.top = Y(n.ty) + 'mm'; line.setAttribute('x1', X(n.x)); line.setAttribute('y1', Y(n.y)); line.setAttribute('x2', X(n.tx)); line.setAttribute('y2', Y(n.ty)) }
      const up = () => { doc.removeEventListener('pointermove', mv); doc.removeEventListener('pointerup', up); api.commit() }
      doc.addEventListener('pointermove', mv); doc.addEventListener('pointerup', up)
    })
  }
  d.addEventListener('keydown', e => { const k = e.key.toLowerCase(); if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) { e.preventDefault(); $(k === 'y' || e.shiftKey ? 'pkredo' : 'pkundo').click() } })
  $('pkpage').onclick = () => { const id = uid(); change(p => p.pages.push({id})); const f = fr.onload; fr.onload = () => { f(); fr.contentDocument.querySelector(`[data-p="own/${id}"]`)?.scrollIntoView() } }
  $('pkundo').onclick = async () => { await api.undo(); render() }; $('pkredo').onclick = async () => { await api.redo(); render() }
  $('pkreset').onclick = () => { if (confirm('Remove every text edit, added row, page and callout from this tech pack? You can undo this.')) change(p => Object.assign(p, {text: {}, rows: {}, hide: [], order: [], pages: [], notes: []})) }
  const done = () => { fr.contentDocument?.activeElement?.blur?.(); setTimeout(() => { d.remove(); api.done() }, 60) }
  $('pkdone').onclick = done; d.oncancel = e => { e.preventDefault(); done() }
  hint(); render()
}
