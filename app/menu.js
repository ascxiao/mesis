// One list of commands feeds the menus, the shortcuts, the right-click menu and the command search.
import {esc} from './core.js'
import {icon} from './icons.js'

export const MAC = /Mac/.test(navigator.platform)
const name = e => (e.ctrlKey || e.metaKey ? 'Ctrl+' : '')      // Cmd works as Ctrl on a Mac + (e.shiftKey ? 'Shift+' : '') + (e.altKey ? 'Alt+' : '') + (e.key.length === 1 ? e.key.toUpperCase() : e.key)
const keys = c => [c.key || []].flat()
/**
 * list: [{id, menu, label | () => label, key: 'Ctrl+S' | [...], run, off(): bool, on(): bool, typing: true = also while typing, sep: line above}]
 * Returns {key(e): did something, context(e, ids), find()}
 */
export function commands(list, bar) {
  const by = Object.fromEntries(list.map(c => [c.id, c])), label = c => typeof c.label === 'function' ? c.label() : c.label
  const fill = (box, cs) => box.replaceChildren(...cs.flatMap((c, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', c.on ? 'menuitemcheckbox' : 'menuitem'); if (c.on) b.setAttribute('aria-checked', c.on()); b.disabled = !!c.off?.()
    b.innerHTML = `<i>${c.on?.() ? icon('check') : ''}</i><span>${esc(label(c))}</span><kbd>${esc((keys(c)[0] || '').replace('Delete', 'Del').replace('Ctrl', MAC ? 'Cmd' : 'Ctrl').replace(/\+/g, ' '))}</kbd>`; b.onclick = () => { for (let m = box; m; m = m.parentElement.closest('.menu')) m.hidePopover(); c.run() }
    if (c.sub) { b.lastChild.outerHTML = icon('right'); flyout(box, b, c) }
    return c.sep && i ? [document.createElement('hr'), b] : [b]
  }))
  /** a list that opens beside its item */
  const flyout = (box, b, c) => {
    const fl = pop('', label(c)); let t; b.setAttribute('aria-haspopup', 'menu'); walk(fl)
    const open = focus => { clearTimeout(t); if (!fl.isConnected) box.append(fl); if (!fl.matches(':popover-open')) { fill(fl, c.sub()); fl.showPopover() } const r = b.getBoundingClientRect(); fl.style.left = (r.right + fl.offsetWidth + 4 > innerWidth ? r.left - fl.offsetWidth - 2 : r.right + 2) + 'px'; fl.style.top = Math.max(4, Math.min(r.top - 5, innerHeight - fl.offsetHeight - 6)) + 'px'; if (focus === true) fl.querySelector('button')?.focus({focusVisible: false}) }
    const later = () => { clearTimeout(t); t = setTimeout(() => { if (fl.isConnected && fl.matches(':popover-open') && !fl.matches(':hover') && !b.matches(':hover') && !fl.contains(document.activeElement)) fl.hidePopover() }, 250) }
    b.onclick = () => open(true); b.onpointerenter = () => { if (!b.disabled) t = setTimeout(open, 120) }; b.onpointerleave = later; fl.onpointerleave = later; fl.onpointerenter = () => clearTimeout(t)
    b.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); open(true) } })
    fl.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'ArrowLeft') { e.preventDefault(); fl.hidePopover(); b.focus() } })
  }
  const walk = (box, side) => { box.onkeydown = e => { const a = [...box.querySelectorAll(':scope > button:not(:disabled)')], d = {ArrowDown: 1, ArrowUp: -1}[e.key]; if (d) { e.preventDefault(); a[(a.indexOf(document.activeElement) + d + a.length) % a.length]?.focus() } else if (side && /Arrow(Left|Right)/.test(e.key)) { e.preventDefault(); side(e.key === 'ArrowRight' ? 1 : -1) } } }
  const pop = (id, lbl) => Object.assign(document.createElement('div'), {id, className: 'menu', popover: 'auto', role: 'menu', ariaLabel: lbl})

  // ---------- menu bar
  const menus = [...new Set(list.map(c => c.menu))].map(m => {
    const b = Object.assign(document.createElement('button'), {type: 'button', className: 'quiet', textContent: m, popoverTargetElement: null}), box = pop('menu-' + m, m); bar.append(b); document.body.append(box)
    b.setAttribute('popovertarget', box.id); b.setAttribute('aria-haspopup', 'menu')
    box.addEventListener('beforetoggle', e => { if (e.newState !== 'open') return; fill(box, list.filter(c => c.menu === m)); const r = b.getBoundingClientRect(); box.style.left = r.left + 'px'; box.style.top = r.bottom + 2 + 'px' })
    box.addEventListener('toggle', e => { b.setAttribute('aria-expanded', e.newState === 'open'); if (e.newState === 'open') box.querySelector('button:not(:disabled)')?.focus({focusVisible: false}) })
    b.onpointerenter = () => { if (menus.some(q => q.box !== box && q.box.matches(':popover-open'))) box.showPopover() }
    return {b, box}
  })
  menus.forEach((m, i) => walk(m.box, d => menus[(i + d + menus.length) % menus.length].box.showPopover()))

  // ---------- right-click
  const ctx = pop('menu-context', 'Artwork'); document.body.append(ctx); walk(ctx)
  function context(x, y, ids) { fill(ctx, ids.map(i => by[i])); ctx.showPopover(); ctx.style.left = Math.min(x, innerWidth - ctx.offsetWidth - 6) + 'px'; ctx.style.top = Math.min(y, innerHeight - ctx.offsetHeight - 6) + 'px'; ctx.querySelector('button:not(:disabled)')?.focus({focusVisible: false}) }

  // ---------- search
  const dlg = document.createElement('dialog'); dlg.id = 'find'; dlg.setAttribute('closedby', 'any'); dlg.innerHTML = '<input aria-label="Find a command" placeholder="Find a command" spellcheck="false"><ul role="listbox"></ul>'; document.body.append(dlg)
  const box = dlg.firstChild, ul = dlg.lastChild; let hits = [], at = 0
  const go = c => { dlg.close(); c.run() }
  function show() { const q = box.value.trim().toLowerCase(); hits = list.flatMap(c => !c.sub ? [c] : c.off?.() ? [] : c.sub().map(q => ({...q, menu: c.menu, label: label(c) + ' ' + label(q).toLowerCase()}))).filter(c => !c.off?.() && c.id !== 'find' && (c.menu + ' ' + label(c)).toLowerCase().includes(q)); at = Math.min(at, Math.max(0, hits.length - 1)); ul.innerHTML = hits.map((c, i) => `<li role="option" aria-selected="${i === at}"><small>${c.menu}</small><span>${esc(label(c))}</span><kbd>${esc((keys(c)[0] || '').replace(/\+/g, ' '))}</kbd></li>`).join('') || '<li class="hint">Nothing matches</li>'; ul.querySelector('[aria-selected=true]')?.scrollIntoView({block: 'nearest'}) }
  box.oninput = () => { at = 0; show() }; ul.onclick = e => { const i = [...ul.children].indexOf(e.target.closest('li')); if (hits[i]) go(hits[i]) }
  box.onkeydown = e => { const d = {ArrowDown: 1, ArrowUp: -1}[e.key]; if (d) { e.preventDefault(); at = (at + d + hits.length) % (hits.length || 1); show() } else if (e.key === 'Enter' && hits[at]) { e.preventDefault(); go(hits[at]) } }
  const find = () => { box.value = ''; at = 0; show(); dlg.showModal() }

  return {context, find, key(e, typing) { const n = name(e), c = list.find(q => keys(q).includes(n)); if (!c || (typing && !c.typing)) return false; e.preventDefault(); if (!c.off?.()) c.run(); return true }}
}
