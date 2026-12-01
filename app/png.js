// PNG encoding on a worker thread: on the page itself Chromium waits for an idle moment, about 7 seconds per picture when the window is minimised.
let worker, n = 0; const wait = new Map()
/** OffscreenCanvas -> PNG blob. The canvas is empty afterwards. */
export const png = c => new Promise((ok, no) => {
  if (!worker) {
    worker = new Worker(import.meta.url, {type: 'module'}); worker.onmessage = ({data: [i, blob]}) => { const [ok, no] = wait.get(i); wait.delete(i); blob ? ok(blob) : no(Error('That picture is too large to render')) }
    worker.onerror = e => { for (const [, no] of wait.values()) no(Error(e.message || 'The picture could not be written')); wait.clear(); worker = null }
  }
  const b = c.transferToImageBitmap(); wait.set(++n, [ok, no]); worker.postMessage([n, b], [b])
})
if (!globalThis.document) onmessage = async ({data: [i, b]}) => {
  try { const c = new OffscreenCanvas(b.width, b.height); c.getContext('bitmaprenderer').transferFromImageBitmap(b); postMessage([i, await c.convertToBlob({type: 'image/png'})]) } catch { postMessage([i]) }
}
