// In an ordinary browser there is no desktop side: this stands in for it. Designs are saved through the browser (a real file where the
// browser allows it, a download otherwise), autosave and recent files live in the browser's own storage, and an export arrives as one ZIP.
// Tech pack PDFs are made by the server when there is one (server.mjs); without it the pack comes as print-ready HTML.
import {ORDER} from './picker.js'

if (!window.host) {      // the storage below keeps its name from before the app was renamed, so saved work is not lost
  const store = new Promise((ok, no) => { const r = indexedDB.open('mockup-generator', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
  const kv = async (mode, f) => { const s = (await store).transaction('kv', mode), r = f(s.objectStore('kv')); return new Promise((ok, no) => { s.oncomplete = () => ok(r.result); s.onerror = () => no(s.error) }) }
  const get = k => kv('readonly', s => s.get(k)), put = (k, v) => kv('readwrite', s => s.put(v, k)), del = k => kv('readwrite', s => s.delete(k))
  const TYPES = [{description: 'Mesis design', accept: {'application/json': ['.mes', '.mockup']}}]
  let file = null, handle = null, text = '', dirty = false
  const download = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000) }
  const choose = () => new Promise(ok => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.mes,.mockup'; i.oncancel = () => ok(null); i.onchange = () => ok(i.files[0] || null); i.click() })
  const exports = new Map()
  const list = async () => (await get('recent')) || []
  window.host = {
    web: true,
    async garments() { try { const r = await fetch('../api/garments'); if (r.ok) return await r.json() } catch { /* no server: a plain file host */ } return [...ORDER, 'tee_v', 'tee_oversized_v', 'longsleeve_v'] },
    async open() {
      let f
      if (window.showOpenFilePicker) { try { [handle] = await showOpenFilePicker({types: TYPES}); f = await handle.getFile() } catch (e) { if (e.name === 'AbortError') return null; throw e } }
      else { f = await choose(); handle = null; if (!f) return null }
      text = await f.text(); return {path: f.name, text}
    },
    async save(t, name, as) {
      text = t
      if (window.showSaveFilePicker) {
        try { if (as || !handle) handle = await showSaveFilePicker({suggestedName: name + '.mes', types: TYPES}); const w = await handle.createWritable(); await w.write(t); await w.close(); return handle.name }
        catch (e) { if (e.name === 'AbortError') return null; throw e }
      }
      if (as || !file) file = name + '.mes'; download(new Blob([t], {type: 'application/json'}), file); return file
    },
    opened(p) { file = p },
    dirty(d) { dirty = !!d },
    busy() {},
    autosave: t => put('autosave', {text: t, path: file, saved: false}),
    async setAside() { const a = await get('autosave'); if (a) await put('autosave.bad.' + Date.now(), a); await del('autosave') },
    restore: () => get('autosave'),
    // recent files: the browser cannot reopen a file by its path, so a copy is kept with each entry
    async recents() { return (await list()).map(r => ({...r, there: true})) },
    async recent(thumb, label) { if (!file) return; await put('file:' + file, text); await put('recent', [{path: file, label: String(label).slice(0, 60), thumb: /^data:image\/(webp|png);base64,/.test(thumb) && thumb.length < 4e5 ? thumb : '', at: Date.now()}, ...(await list()).filter(r => r.path !== file)].slice(0, 30)) },
    async forget(p) { await put('recent', (await list()).filter(r => r.path !== p)); await del('file:' + p) },
    async openRecent(p) { const t = await get('file:' + p); if (t == null) throw Error('That file is no longer kept here. Open it with Open a file'); handle = null; text = t; return {path: p, text: t} },
    // exports
    async exportDir(name) { let n = String(name).replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'export', i = 2; const b = n; while (exports.has(n)) n = `${b} ${i++}`; exports.set(n, []); return n },
    async write(dir, rel, data, dpi) { const b = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data); exports.get(dir).push([rel, dpi ? withDpi(b, dpi) : b]) },
    async pdf(dir, rel, html) {
      let r = null; try { r = await fetch('../api/pdf', {method: 'POST', headers: {'content-type': 'text/html'}, body: html}) } catch { /* no server */ }
      if (r?.ok) return exports.get(dir).push([rel, new Uint8Array(await r.arrayBuffer())])
      exports.get(dir).push([rel.replace(/\.pdf$/i, ' (print to PDF).html'), new TextEncoder().encode(html)])
    },
    reveal(dir) { const f = exports.get(dir); if (f) download(zip(f), dir + '.zip') },
  }
  addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = '' } })
}

const CRC = Uint32Array.from({length: 256}, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ c >>> 1 : c >>> 1; return c >>> 0 })
export const crc32 = (b, c = 0xffffffff) => { for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ c >>> 8; return (c ^ 0xffffffff) >>> 0 }
/** PNG with its physical resolution stored, so print shops open it at the right size (as the desktop version does) */
export function withDpi(b, dpi) {
  if (b[1] !== 0x50 || b[2] !== 0x4e) return b
  const ppm = Math.round(dpi / .0254), d = new Uint8Array(21), v = new DataView(d.buffer); v.setUint32(0, 9); d.set([0x70, 0x48, 0x59, 0x73], 4); v.setUint32(8, ppm); v.setUint32(12, ppm); d[16] = 1; v.setUint32(17, crc32(d.subarray(4, 17)))
  const o = new Uint8Array(b.length + 21); o.set(b.subarray(0, 33)); o.set(d, 33); o.set(b.subarray(33), 54); return o
}
/** files as one ZIP, stored as they are (pictures and video are compressed already). files: [[path, bytes]] */
export function zip(files) {
  const parts = [], dir = [], enc = new TextEncoder(), t = new Date(), time = t.getHours() << 11 | t.getMinutes() << 5 | t.getSeconds() >> 1, date = t.getFullYear() - 1980 << 9 | t.getMonth() + 1 << 5 | t.getDate(); let at = 0
  for (const [p, b] of files) {
    const name = enc.encode(p), c = crc32(b), h = new Uint8Array(30 + name.length), v = new DataView(h.buffer)
    v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true); v.setUint16(6, 0x0800, true); v.setUint16(10, time, true); v.setUint16(12, date, true); v.setUint32(14, c, true); v.setUint32(18, b.length, true); v.setUint32(22, b.length, true); v.setUint16(26, name.length, true); h.set(name, 30)
    const e = new Uint8Array(46 + name.length), w = new DataView(e.buffer)
    w.setUint32(0, 0x02014b50, true); w.setUint16(4, 20, true); w.setUint16(6, 20, true); w.setUint16(8, 0x0800, true); w.setUint16(12, time, true); w.setUint16(14, date, true); w.setUint32(16, c, true); w.setUint32(20, b.length, true); w.setUint32(24, b.length, true); w.setUint16(28, name.length, true); w.setUint32(42, at, true); e.set(name, 46)
    parts.push(h, b); dir.push(e); at += h.length + b.length
  }
  const size = dir.reduce((s, e) => s + e.length, 0), end = new Uint8Array(22), v = new DataView(end.buffer)
  v.setUint32(0, 0x06054b50, true); v.setUint16(8, files.length, true); v.setUint16(10, files.length, true); v.setUint32(12, size, true); v.setUint32(16, at, true)
  return new Blob([...parts, ...dir, end], {type: 'application/zip'})
}
