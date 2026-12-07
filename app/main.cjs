const {app, BrowserWindow, ipcMain, dialog, protocol, net, shell, Menu, nativeTheme} = require('electron')
const fs = require('fs'), path = require('path'), zlib = require('zlib'), {pathToFileURL} = require('url')
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'models', 'out'), SERVE = ['app', 'models/out', 'node_modules/three', 'node_modules/three-mesh-bvh'].map(p => path.join(ROOT, p) + path.sep)
const cli = process.argv.indexOf('--export')      // electron . --export design.mes outFolder : whole pipeline without the window
protocol.registerSchemesAsPrivileged([{scheme: 'app', privileges: {standard: true, secure: true, supportFetchAPI: true, stream: true}}])
Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{role: 'appMenu'}, {label: 'Edit', submenu: [{role: 'cut'}, {role: 'copy'}, {role: 'paste'}]}]) : null);      // a Mac needs these for Cmd+Q and copy and paste in text boxes; the app's own menus are in the window nativeTheme.themeSource = 'dark'; app.commandLine.appendSwitch('force_high_performance_gpu')      // laptops: use the dedicated card
const DATA = path.join(app.getPath('appData'), 'Mesis'), OLD = path.join(app.getPath('appData'), 'mockup-generator')      // the app was called Mockup Generator before
if (!process.env.MOCKUP_USERDATA && !fs.existsSync(DATA) && fs.existsSync(OLD)) try { fs.renameSync(OLD, DATA) } catch { /* still in use: keep using it this time */ }
app.setPath('userData', process.env.MOCKUP_USERDATA || (fs.existsSync(DATA) || !fs.existsSync(OLD) ? DATA : OLD))   // the same folder whether run from source or installed; tests keep away from the real autosave
const DESIGN = /\.(mes|mockup)$/i      // .mockup: design files from before the name changed
if (cli < 0 && !app.requestSingleInstanceLock()) app.exit(0)      // two windows would share one autosave
/** a design file named on the command line: Windows passes it when one is double-clicked */
const mockupArg = (argv, cwd = process.cwd()) => argv.slice(1).filter(a => DESIGN.test(a)).map(a => path.resolve(cwd, a)).find(a => fs.existsSync(a))
let launch = cli < 0 ? mockupArg(process.argv) : null
const handOver = p => { known.add(p); return {path: p, text: fs.readFileSync(p, 'utf8')} }
app.on('open-file', (e, p) => { e.preventDefault(); if (!DESIGN.test(p) || cli >= 0) return; if (win) win.webContents.send('open-file', handOver(p)); else launch = p })      // a Mac passes double-clicked files here, not on the command line
app.on('second-instance', (e, argv, cwd) => { if (!win) return; if (win.isMinimized()) win.restore(); win.focus(); const p = mockupArg(argv, cwd); if (p) win.webContents.send('open-file', handOver(p)) })
let win, dirty = false, closing = false
const auto = () => { const f = path.join(app.getPath('userData'), 'autosave.mes'), old = f.replace(/mes$/, 'mockup'); if (!fs.existsSync(f) && fs.existsSync(old)) fs.renameSync(old, f); return f }
const writeSafe = (f, data) => { const t = f + '.tmp'; fs.writeFileSync(t, data); fs.renameSync(t, f) }
const known = new Set()        // design files the person picked
const allowed = new Set()      // folders this run created for exports

/** PNG with its physical resolution stored, so print shops open it at the right size */
function withDpi(buf, dpi) {
  const ppm = Math.round(dpi / .0254), d = Buffer.alloc(21); d.writeUInt32BE(9, 0); d.write('pHYs', 4, 'latin1'); d.writeUInt32BE(ppm, 8); d.writeUInt32BE(ppm, 12); d[16] = 1; d.writeUInt32BE(zlib.crc32(d.subarray(4, 17)), 17)
  return Buffer.concat([buf.subarray(0, 33), d, buf.subarray(33)])
}
app.whenReady().then(() => {
  protocol.handle('app', async req => {
    const f = path.normalize(path.join(ROOT, decodeURIComponent(new URL(req.url).pathname)))
    if (!SERVE.some(s => f.startsWith(s))) return new Response('no', {status: 403})
    const r = await net.fetch(pathToFileURL(f).href).catch(() => null)
    return r ? new Response(r.body, {headers: {'content-type': r.headers.get('content-type') || 'application/octet-stream', 'cache-control': 'no-store'}}) : new Response('missing', {status: 404})
  })
  win = new BrowserWindow({width: 1560, height: 940, minWidth: 1080, minHeight: 640, show: cli < 0 && !process.env.MOCKUP_HIDE, backgroundColor: '#161616', title: 'Mesis', titleBarStyle: 'hidden', titleBarOverlay: {color: '#232323', symbolColor: '#c8c8c8', height: 39}, trafficLightPosition: {x: 14, y: 13},
    webPreferences: {preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, backgroundThrottling: false}})
  if (cli < 0 && !process.env.MOCKUP_HIDE) win.maximize()
  if (cli >= 0) { win.setOpacity(0); win.setSkipTaskbar(true); win.setIgnoreMouseEvents(true); win.showInactive() }      // a truly hidden window stops producing frames and the pictures never finish
  win.webContents.setWindowOpenHandler(() => ({action: 'deny'})); win.webContents.on('will-navigate', e => e.preventDefault())
  win.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'F12') win.webContents.toggleDevTools() })
  win.on('close', e => {
    if (cli >= 0) return
    e.preventDefault(); if (closing) return      // already saving the last edits
    if (busy) { dialog.showMessageBoxSync(win, {type: 'info', message: 'An export is still running.', detail: 'Close the app when it has finished.'}); return }
    if (dirty && !process.env.MOCKUP_HIDE && !process.env.MOCKUP_NOASK) {
      const r = dialog.showMessageBoxSync(win, {type: 'question', buttons: ['Close', 'Keep working'], defaultId: 1, cancelId: 1, message: 'This design has changes you have not saved to a file.', detail: 'The app keeps an automatic copy and reopens it next time.'})
      if (r === 1) return
    }
    closing = true; Promise.race([win.webContents.executeJavaScript('window.flush?.()'), new Promise(r => setTimeout(r, 4000))]).catch(() => {}).finally(() => win.destroy())      // the last edits reach the automatic copy
  })
  win.loadURL('app://local/app/index.html' + (cli >= 0 ? '?cli' + (process.argv.includes('--video') ? '&video' : '') : process.env.MOCKUP_USERDATA && !process.env.MOCKUP_HOME ? '?nohome' : ''))
  if (cli >= 0) {
    win.webContents.on('console-message', (e) => { if (e.level === 'error') console.error(e.message) })
    win.webContents.once('did-finish-load', async () => {
      try {
        const [file, dir] = process.argv.slice(cli + 1); if (!file || !dir) throw Error('usage: electron . --export design.mes outFolder')
        const r = await win.webContents.executeJavaScript(`(async()=>{await window.ready;return window.cliExport(${JSON.stringify(fs.readFileSync(file, 'utf8'))},${JSON.stringify(path.resolve(dir))})})()`)
        console.log(r); app.exit(0)
      } catch (e) { console.error(e.message || e); app.exit(1) }
    })
  }
})
app.on('window-all-closed', () => app.quit())

// updates: ask GitHub for the newest release when the app opens and every 6 hours. Only the version check goes out, nothing about the user or their designs.
// A newer version shows a notice; Download opens the installer for this computer in the browser
const RELEASES = 'https://api.github.com/repos/ascxiao/mesis/releases/latest'
let update = null
const newer = (a, b) => { const p = v => String(v).replace(/^v/, '').split('.').map(n => parseInt(n) || 0), x = p(a), y = p(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false }
async function checkUpdate() {
  try {
    const r = await net.fetch(RELEASES, {headers: {accept: 'application/vnd.github+json'}}); if (!r.ok) return
    const rel = await r.json(), v = String(rel.tag_name || '').replace(/^v/, '')
    if (!/^\d+\.\d+\.\d+$/.test(v) || !newer(v, process.env.MOCKUP_VERSION_AS || app.getVersion())) return
    const want = process.platform === 'darwin' ? (process.arch === 'arm64' ? /arm64\.dmg$/i : /x64\.dmg$/i) : process.platform === 'win32' ? /\.exe$/i : null
    const asset = want && rel.assets?.find(a => want.test(a.name))
    update = {version: v, url: asset?.browser_download_url || rel.html_url, notes: rel.html_url}
    win?.webContents.send('update', update)
  } catch {}      // offline or GitHub unreachable: try again later
}
app.whenReady().then(() => {
  if (cli >= 0 || (process.env.MOCKUP_USERDATA && !process.env.MOCKUP_UPDATE_CHECK)) return      // not during exports or tests
  win.webContents.once('did-finish-load', () => setTimeout(checkUpdate, 3000)); setInterval(checkUpdate, 6 * 3600e3)
})

const H = (n, f) => ipcMain.handle(n, (e, ...a) => { if (e.senderFrame?.url.startsWith('app://local/')) return f(...a); throw Error('refused') })
H('launchFile', () => { const p = launch; launch = null; return p ? handOver(p) : null })
H('garments', () => fs.readdirSync(OUT).filter(f => f.endsWith('.glb') && fs.existsSync(path.join(OUT, f.replace('.glb', '.json')))).map(f => f.slice(0, -4)))
H('open', async () => { const r = await dialog.showOpenDialog(win, {filters: [{name: 'Mesis design', extensions: ['mes', 'mockup']}]}); if (!r.canceled) known.add(r.filePaths[0]); return r.canceled ? null : {path: r.filePaths[0], text: fs.readFileSync(r.filePaths[0], 'utf8')} })
let savePath = null
H('save', async (text, name, as) => {
  if (as || !savePath) { const r = await dialog.showSaveDialog(win, {defaultPath: path.join(app.getPath('documents'), name + '.mes'), filters: [{name: 'Mesis design', extensions: ['mes']}]}); if (r.canceled) return null; savePath = r.filePath }
  writeSafe(savePath, text); known.add(savePath); note(); return savePath
})
const listFile = () => path.join(app.getPath('userData'), 'recent.json')      // designs opened or saved, for the home page
const readList = () => { try { const a = JSON.parse(fs.readFileSync(listFile(), 'utf8')); return Array.isArray(a) ? a.filter(r => typeof r?.path === 'string' && DESIGN.test(r.path)) : [] } catch { return [] } }
H('recents', () => readList().map(r => { let at = r.at, there = true; try { at = fs.statSync(r.path).mtimeMs } catch { there = false } return {...r, at, there} }))
H('recent', (thumb, label) => { if (!savePath) return; const ok = /^data:image\/(webp|png);base64,[\w+/=]+$/.test(thumb) && thumb.length < 4e5; writeSafe(listFile(), JSON.stringify([{path: savePath, label: String(label).slice(0, 60), thumb: ok ? thumb : '', at: Date.now()}, ...readList().filter(r => r.path.toLowerCase() !== savePath.toLowerCase())].slice(0, 40))) })
H('forget', p => writeSafe(listFile(), JSON.stringify(readList().filter(r => r.path !== p))))
H('openRecent', p => { if (!readList().some(r => r.path === p)) throw Error('refused'); if (!fs.existsSync(p)) throw Error('That file was moved or deleted'); known.add(p); return {path: p, text: fs.readFileSync(p, 'utf8')} })
H('opened', p => { savePath = known.has(p) ? p : null; note() })
H('dirty', d => { if (dirty !== !!d) { dirty = !!d; note() } })
H('setAside', () => { if (fs.existsSync(auto())) fs.renameSync(auto(), path.join(app.getPath('userData'), `autosave.bad ${Date.now()}.mes`)) })
H('autosave', text => writeSafe(auto(), text))
const side = () => path.join(app.getPath('userData'), 'session.json')      // which file the automatic copy belongs to, and whether it matched
const note = () => { try { writeSafe(side(), JSON.stringify({path: savePath, saved: !dirty})) } catch { /* only a convenience */ } }
H('restore', () => {
  if (!fs.existsSync(auto())) return null
  let s = {}; try { s = JSON.parse(fs.readFileSync(side(), 'utf8')) } catch { /* first run */ }
  if (typeof s.path === 'string' && DESIGN.test(s.path) && fs.existsSync(s.path)) { savePath = s.path; known.add(s.path) }
  return {text: fs.readFileSync(auto(), 'utf8'), path: savePath, saved: !!savePath && s.saved === true}
})
let busy = false; H('busy', b => { busy = !!b })
H('exportDir', async (name, given) => {
  let parent = cli >= 0 || process.env.MOCKUP_USERDATA ? given : null; name = path.basename(String(name))
  if (!parent) { const r = await dialog.showOpenDialog(win, {title: 'Choose where to put the export folder', properties: ['openDirectory', 'createDirectory'], defaultPath: app.getPath('documents'), buttonLabel: 'Export here'}); if (r.canceled) return null; parent = r.filePaths[0] }
  let d = path.join(parent, name), i = 2; while (fs.existsSync(d)) d = path.join(parent, `${name} ${i++}`)      // never overwrite an earlier export
  fs.mkdirSync(d, {recursive: true}); allowed.add(d); return d
})
const inside = (dir, rel) => { const f = path.normalize(path.join(dir, rel)); if (!allowed.has(dir) || !f.startsWith(dir + path.sep)) throw Error('refused'); fs.mkdirSync(path.dirname(f), {recursive: true}); return f }
H('write', (dir, rel, data, dpi) => { const b = typeof data === 'string' ? data : Buffer.from(data); fs.writeFileSync(inside(dir, rel), dpi ? withDpi(b, dpi) : b) })
H('pdf', async (dir, rel, html) => {
  const f = inside(dir, rel), tmp = path.join(app.getPath('temp'), `techpack-${process.pid}.html`); fs.writeFileSync(tmp, html)
  const w = new BrowserWindow({show: false, webPreferences: {sandbox: true, javascript: false}})
  try { await w.loadFile(tmp); fs.writeFileSync(f, await w.webContents.printToPDF({printBackground: true, preferCSSPageSize: true})) } finally { w.destroy(); fs.rmSync(tmp, {force: true}) }
})
H('reveal', d => { if (allowed.has(d)) shell.openPath(d) })
H('update', () => update)
H('getUpdate', which => { const u = update?.[which === 'notes' ? 'notes' : 'url']; if (u && u.startsWith('https://github.com/ascxiao/mesis/')) shell.openExternal(u) })
