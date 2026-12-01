// Dialog for the background remover. Resolves {blob, w, h, box:[x0,y0,x1,y1], W, H} or null.
import {detect, removeBackground} from './bgremove.js'
import {png} from './png.js'

export const pixels = (img, max) => {
  const W = img.naturalWidth || img.width, H = img.naturalHeight || img.height, k = Math.min(1, max / Math.max(W, H)), w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k)), c = new OffscreenCanvas(w, h), x = c.getContext('2d', {willReadFrequently: true}); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, w, h)
  return {px: x.getImageData(0, 0, w, h).data, w, h}
}
/** plain words for what the border looks like, or null when there is nothing safe to remove */
export function backgroundOf(img) {
  const {px, w, h} = pixels(img, 900), d = detect(px, w, h)
  return d.transparent || d.cover < .93 ? null : d.checker ? 'a checkerboard background' : d.colors.length > 1 ? 'a grid background' : 'a plain background'
}
export function openBgDialog(img, cloth) {
  return new Promise(done => {
    const d = document.createElement('dialog'); d.id = 'bgdlg'
    d.innerHTML = `<h2>Remove background</h2><p id="bgsay" class="hint"></p><div id="bgwrap"><canvas></canvas></div>
      <label>Strength<input type="range" min="0" max="100" value="30" id="bgtol"></label>
      <label><input type="checkbox" id="bgholes" checked>Clear enclosed areas, like the inside of letters</label><label><input type="checkbox" id="bgtrim" checked>Trim the empty edges</label>
      <div class="row end"><button id="bgclear">Forget clicks</button><span class="grow"></span><button id="bgno">Cancel</button><button id="bgok" class="primary">Remove background</button></div>`
    document.body.append(d); d.showModal()
    const $ = id => d.querySelector('#' + id), cv = d.querySelector('canvas'), P = pixels(img, 1000), det = detect(P.px, P.w, P.h); let clicks = [], raf = 0
    cv.width = P.w; cv.height = P.h; $('bgwrap').style.background = `repeating-conic-gradient(${cloth} 0 25%, color-mix(in srgb, ${cloth} 82%, #888) 0 50%) 0 0/22px 22px`
    const opt = () => ({tol: +$('bgtol').value, holes: $('bgholes').checked, clicks})
    const draw = () => {
      raf = 0; const r = removeBackground(P.px, P.w, P.h, det, opt()); cv.getContext('2d').putImageData(new ImageData(r.data, P.w, P.h), 0, 0)
      $('bgsay').textContent = (det.transparent ? 'This picture already has a transparent background.' : det.cover < .7 && !clicks.length ? 'The border is not one plain colour or a grid, so this may not work well.' : `Found ${det.checker ? 'a checkerboard' : det.colors.length > 1 ? 'a grid' : 'a plain colour'}. ${Math.round(r.removed * 100)}% of the picture removed.`) + ' Click a leftover area to clear it, or a cleared area to bring it back.'
      $('bgok').disabled = r.empty || r.removed === 0; $('bgclear').disabled = !clicks.length
    }
    const later = () => { raf ||= requestAnimationFrame(draw) }
    $('bgtol').oninput = $('bgholes').onchange = later; $('bgclear').onclick = () => { clicks = []; later() }
    cv.onclick = e => { const b = cv.getBoundingClientRect(); clicks = [...clicks, [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height]]; later() }
    const end = v => { d.remove(); done(v) }
    $('bgno').onclick = () => end(null); d.oncancel = e => { e.preventDefault(); end(null) }
    $('bgok').onclick = async () => {
      $('bgok').disabled = true; $('bgsay').textContent = 'Working at full size…'; await new Promise(r => setTimeout(r, 30))
      try {
        const F = pixels(img, 6000), fd = detect(F.px, F.w, F.h)
        if (!fd.checker && det.checker) { const a = F.w / P.w, b = F.h / P.h, c = det.checker; fd.checker = {...c, sx: c.sx * a, sy: c.sy * b, ox: c.ox * a, oy: c.oy * b} }
        const r = removeBackground(F.px, F.w, F.h, fd, opt()); if (r.empty) throw Error('That would remove the whole picture')
        const [x0, y0, x1, y1] = $('bgtrim').checked ? r.box : [0, 0, F.w, F.h], c = new OffscreenCanvas(x1 - x0, y1 - y0); c.getContext('2d').putImageData(new ImageData(r.data, F.w, F.h), -x0, -y0)
        end({blob: await png(c), w: x1 - x0, h: y1 - y0, box: [x0, y0, x1, y1], W: F.w, H: F.h})
      } catch (e) { $('bgsay').textContent = e.message; $('bgok').disabled = false }
    }
    draw()
  })
}
