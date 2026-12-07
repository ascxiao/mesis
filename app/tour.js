// First-run tour: one card per part of the app, with that part lit up. Shown once; Help > Take the tour shows it again.
/** [what to light up, tab to show first, title, text] */
const STEPS = [
  [null, null, 'Welcome to Mesis', 'Put your artwork on a real 3D garment, choose its colors and fabric, then export mockups, print files and a tech pack. This tour shows every part of the app in about a minute.<br><br>Use the buttons or the arrow keys. Esc stops the tour.'],
  ['#garsec1', null, 'Garment', 'Pick what you are designing: tees, polo, sweats, jackets, cap, socks or lanyards. A tile with several styles opens to show them. Your artwork moves to the new garment with you.'],
  ['main', null, '3D view', 'Drag empty space to turn the garment, right-drag to slide it, scroll to zoom. Drag an image straight onto the fabric to place it there.'],
  ['#views', null, 'Views and lighting', 'Jump to front, 3/4, sides or back (keys 1 to 5). Lighting changes the light and how bright it is. Grid shows 5 cm squares on the fabric. Background shows the color your pictures will be exported on.'],
  ['.fill', null, 'Layers', 'Every image and text is a layer. Add them here, or paste an image with Ctrl+V. Drag a layer up or down to change what is on top. The eye hides it, the lock stops it moving. Right-click a layer for everything else: duplicate, mirror, centre, remove background, recolor.'],
  ['#tab-art', 'art', 'Artwork', 'The buttons at the top pick a panel: front, back, sleeves and so on. On the flat panel, drag an image to move it, a corner to resize, the round handle to rotate. Scroll zooms.<br><br>Below it are the settings of the selected layer: exact size and place, print method, finish (puff, foil, glitter, embroidery…), repeat pattern and Pantone. Text layers have their font, shape and outline here too.'],
  ['#targets', 'col', 'Color', 'Choose what to color: the body, rib, cuffs, thread or single panels. Then use the wheel, the sliders or type a color code. Harmonies suggest colors that match. The inks in your artwork can be recolored here too. Press I to pick a color from anywhere on screen.'],
  ['#clothbox', 'col', 'Fabric texture and wash', 'Texture sets the cloth: jersey, French terry, waffle, corduroy, denim, nylon, satin, leather and more. Dye or wash adds heather, stone wash, acid wash, tie-dye, dip dye and others. Strength sets how much, and Try another pattern makes a new random one.'],
  ['#waysec', null, 'Colorways', 'Add copies these colors into a new colorway, so one design can come in several colors. Click a colorway to switch to it, or press N to go to the next one. Export can make pictures of all of them at once.'],
  ['#tab-pack', 'pack', 'Tech pack', 'Everything a factory needs: style details, fabric, labels, packing, sizes and measurements. Change any measurement and the drawing updates. The number on the tab counts the things still to confirm before a factory sees it.'],
  ['#editPack', 'pack', 'Edit the tech pack pages', 'Opens the real pages. Click any text to change it, add or hide pages, add pictures and callouts. Everything stays editable.'],
  ['#export', null, 'Export', 'Makes, in one go: mockup pictures from every side (up to 4000 px, transparent if you like), a looping turntable video, the tech pack as PDF and CSV, print-ready files at real size and 300 DPI, and a copy of the design file.<br><br>Batch export puts the same artwork on several garments and sizes. Names and numbers (Edit menu) makes one per player.'],
  ['#menubar', null, 'Menus and help', 'Every command is in the menus with its shortcut. Ctrl+K finds any command by name, F1 lists the mouse and keyboard tricks, and History (on the left) goes back to any step. Your work is saved automatically as you go; Ctrl+S saves it to a .mes file.<br><br>You can take this tour again from Help.'],
]

export function tour(tab) {
  if (document.getElementById('tour')) return
  document.body.classList.remove('bare')      // the side panels must be showing
  const d = document.createElement('dialog'); d.id = 'tour'; d.setAttribute('aria-labelledby', 'tourt')
  d.innerHTML = `<div class="spot"></div><div class="card" role="document"><small></small><h2 id="tourt"></h2><p></p><div class="row"><button class="quiet" data-go="skip">Skip tour</button><span class="grow"></span><button data-go="-1">Back</button><button class="primary" data-go="1">Next</button></div></div>`
  const spot = d.firstChild, card = d.lastChild, [skip, back, next] = card.querySelectorAll('button'); let i = 0
  document.body.append(d); d.showModal()
  function place() {
    const el = STEPS[i][0] && document.querySelector(STEPS[i][0]), m = 14, W = card.offsetWidth, H = card.offsetHeight
    let r = el?.getBoundingClientRect()
    if (r?.width) { const t = Math.max(r.top, 0), l = Math.max(r.left, 0); r = {top: t, left: l, right: Math.min(r.right, innerWidth), bottom: Math.min(r.bottom, innerHeight)}; r.width = r.right - r.left; r.height = r.bottom - r.top } else r = null
    Object.assign(spot.style, r ? {left: r.left - 4 + 'px', top: r.top - 4 + 'px', width: r.width + 8 + 'px', height: r.height + 8 + 'px', boxShadow: ''} : {left: '50%', top: '50%', width: 0, height: 0, boxShadow: '0 0 0 100vmax #000b'})      // nothing to point at: dim it all, no ring
    let x = (innerWidth - W) / 2, y = (innerHeight - H) / 2
    if (r) {
      if (r.right + m + W < innerWidth) { x = r.right + m; y = r.top }
      else if (r.left - m - W > 0) { x = r.left - m - W; y = r.top }
      else { x = r.left + (r.width - W) / 2; y = r.bottom + m + H < innerHeight ? r.bottom + m : r.top - m - H > 0 ? r.top - m - H : r.bottom - H - m }      // a target too big to sit beside: below, above, or inside its foot
    }
    card.style.left = Math.max(8, Math.min(x, innerWidth - W - 8)) + 'px'; card.style.top = Math.max(8, Math.min(y, innerHeight - H - 8)) + 'px'
  }
  function show(n) {
    i = n; const [sel, t, title, text] = STEPS[i]; if (t) tab(t)
    card.firstChild.textContent = `${i + 1} of ${STEPS.length}`; card.children[1].textContent = title; card.children[2].innerHTML = text
    back.hidden = !i; next.textContent = i === STEPS.length - 1 ? 'Done' : 'Next'; skip.hidden = i === STEPS.length - 1
    const el = sel && document.querySelector(sel); if (el && el.offsetHeight < innerHeight / 2) el.scrollIntoView({block: 'nearest'})      // a tall one is shown from where it is: scrolling it moves the whole window
    place(); next.focus()
  }
  const end = () => { try { localStorage.toured = '1' } catch { /* private */ } tab('art'); d.close() }
  card.onclick = e => { const g = e.target.closest('[data-go]')?.dataset.go; if (g === 'skip' || (g === '1' && i === STEPS.length - 1)) end(); else if (g) show(i + +g) }
  d.onkeydown = e => { if (e.key === 'ArrowRight' && i < STEPS.length - 1) show(i + 1); else if (e.key === 'ArrowLeft' && i) show(i - 1) }
  d.oncancel = e => { e.preventDefault(); end() }
  addEventListener('resize', place); d.addEventListener('close', () => { removeEventListener('resize', place); d.remove() })
  show(0)
}
export const toured = () => { try { return !!localStorage.toured } catch { return true } }
