// Home page: the design that is open, a new one, and the files opened or saved before.
import {esc} from './core.js'
import {icon, iconBtn} from './icons.js'

const when = t => { const d = new Date(t), now = new Date(), days = Math.floor((new Date(now.toDateString()) - new Date(d.toDateString())) / 864e5), clock = d.toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'}); return days === 0 ? 'Today, ' + clock : days === 1 ? 'Yesterday, ' + clock : days < 7 ? d.toLocaleDateString('en-GB', {weekday: 'long'}) : d.toLocaleDateString('en-GB', {day: 'numeric', month: 'short', ...(d.getFullYear() === now.getFullYear() ? {} : {year: 'numeric'})}) }
const nameOf = p => p.split(/[\\/]/).pop().replace(/\.mockup$/i, ''), folder = p => p.replace(/[\\/][^\\/]*$/, '')

/** api: {list(): [{path, label, thumb, at, there}], garments: [[key, label]], current: {name, garment, file, saved, empty, pic}, fresh(garment), browse(), open(path), forget(path)} */
export async function homePage(api) {
  if (document.getElementById('home')) return
  const d = document.createElement('dialog'), c = api.current; d.id = 'home'; d.setAttribute('aria-label', 'Home')
  d.innerHTML = `<header><img src="logo.svg" alt="" width="28" height="28"><b>Mockup Generator</b></header>
   <div class="page"><div class="top"><section class="cur"${c.empty ? ' hidden' : ''}><h2>Open now</h2><button class="card wide" id="homego"><img alt="" src="${c.pic}"><span><b>${esc(c.name)}</b><small>${esc(c.garment)}</small><small>${c.file ? (c.saved ? 'Saved' : 'Has unsaved changes') : 'Not saved to a file yet'}</small><em>Continue ${icon('right')}</em></span></button></section>
    <section class="new"><h2>New design<button class="quiet" id="homeopen">Open a file…</button></h2><div class="gar">${api.garments.map(([k, t]) => `<button data-g="${esc(k)}"><img alt="" src="thumbs/${esc(k)}.webp" width="64" height="56">${esc(t)}</button>`).join('')}</div></section></div>
   <section class="rec"><h2>Recent files<input id="homefind" type="search" placeholder="Search" aria-label="Search recent files" spellcheck="false"></h2><div class="grid"></div></section></div>`
  document.body.append(d); d.addEventListener('close', () => d.remove()); d.showModal()
  const $ = s => d.querySelector(s); let list = await api.list()
  function show() {
    const q = $('#homefind').value.trim().toLowerCase(), L = list.filter(r => !q || (r.path + ' ' + r.label).toLowerCase().includes(q)); $('#homefind').hidden = list.length < 6
    $('.grid').replaceChildren(...L.map(r => {
      const b = document.createElement('div'); b.className = 'card' + (r.there ? '' : ' lost'); b.innerHTML = `<button class="openit" title="${esc(r.path)}"${r.there ? '' : ' disabled'}>${r.thumb ? `<img alt="" src="${r.thumb}">` : '<i></i>'}<span><b>${esc(nameOf(r.path))}</b><small>${esc(r.label || '')}</small><small>${r.there ? esc(when(r.at)) : 'Moved or deleted'}</small></span></button>${iconBtn('x', 'Remove from this list')}`
      b.querySelector('.openit').onclick = () => api.open(r.path); b.lastChild.onclick = async () => { await api.forget(r.path); list = list.filter(x => x !== r); show() }; return b
    }))
    if (!L.length) $('.grid').innerHTML = `<p class="hint">${q ? 'No file matches.' : 'Files you save or open appear here. Saved designs are .mockup files.'}</p>`
  }
  $('#homefind').oninput = show; $('#homego').onclick = () => d.close(); $('#homeopen').onclick = api.browse; for (const b of d.querySelectorAll('[data-g]')) b.onclick = () => api.fresh(b.dataset.g)
  show(); (c.empty ? d.querySelector('[data-g]') : $('#homego')).focus()
}
