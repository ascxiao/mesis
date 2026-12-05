// Serves the app to a web browser. Run: node server.mjs, then open http://localhost:8080
// Settings (environment): PORT (8080), HOST (127.0.0.1; the Docker image uses 0.0.0.0), CHROME = a Chromium, Chrome or Edge program, used to print tech pack PDFs.
// Everything else (3D, artwork, exports) runs in the visitor's browser. No packages needed beyond Node 22.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'

const ROOT = path.dirname(fileURLToPath(import.meta.url)), PORT = +process.env.PORT || 8080, HOST = process.env.HOST || '127.0.0.1'
const SERVE = ['app', 'models/out', 'node_modules/three', 'node_modules/three-mesh-bvh'].map(p => path.join(ROOT, p) + path.sep)
const TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.md': 'text/plain; charset=utf-8'}
const CHROME = [process.env.CHROME, '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => p && fs.existsSync(p))
const MAX_PDF = 80 * 2 ** 20, pages = new Map()
let queue = Promise.resolve()      // one PDF at a time

/** prints HTML to an A4 PDF in a headless browser that has no scripts and cannot reach any other address */
async function printPdf(html) {
  const id = crypto.randomUUID(), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mockup-pdf-')); pages.set(id, html)
  const b = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--blink-settings=scriptEnabled=false', `--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1`, `--user-data-dir=${tmp}`, '--remote-debugging-port=0', ...(process.env.CHROME_NO_SANDBOX ? ['--no-sandbox'] : []), 'about:blank'], {stdio: 'ignore'})
  try {
    let port; for (let i = 0; i < 100 && !port; i++) { await new Promise(r => setTimeout(r, 100)); try { port = fs.readFileSync(path.join(tmp, 'DevToolsActivePort'), 'utf8').split('\n')[0] } catch { /* not yet */ } }
    if (!port) throw Error('the PDF printer did not start')
    const target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'), ws = new WebSocket(target.webSocketDebuggerUrl)
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(Error('the PDF printer did not answer')) })
    let n = 0; const wait = new Map(), loaded = new Promise(r => wait.set('load', r))
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) wait.get(m.id)?.(m); else if (m.method === 'Page.loadEventFired') wait.get('load')() }
    const cdp = (method, params = {}) => new Promise(r => { wait.set(++n, r); ws.send(JSON.stringify({id: n, method, params})) })
    await cdp('Page.enable'); await cdp('Page.navigate', {url: `http://127.0.0.1:${PORT}/api/page/${id}`})
    await Promise.race([loaded, new Promise((_, no) => setTimeout(() => no(Error('the tech pack took too long to load')), 60000))])
    const r = await cdp('Page.printToPDF', {printBackground: true, preferCSSPageSize: true}); ws.close()
    if (!r.result?.data) throw Error(r.error?.message || 'printing failed')
    return Buffer.from(r.result.data, 'base64')
  } finally { pages.delete(id); b.once('exit', () => fs.rm(tmp, {recursive: true, force: true, maxRetries: 10, retryDelay: 300}, () => {})); b.kill() }      // the browser lets go of its files only after it has quit
}
const body = req => new Promise((ok, no) => { const c = []; let n = 0; req.on('data', d => { n += d.length; if (n > MAX_PDF) { no(Error('too large')); req.destroy() } else c.push(d) }); req.on('end', () => ok(Buffer.concat(c).toString('utf8'))); req.on('error', no) })
const send = (res, code, text, type = 'text/plain; charset=utf-8') => { res.writeHead(code, {'content-type': type, 'x-content-type-options': 'nosniff'}); res.end(text) }

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x'), p = decodeURIComponent(url.pathname)
  try {
    if (p === '/' || p === '/app') { res.writeHead(302, {location: '/app/'}); return res.end() }
    if (p === '/api/garments') return send(res, 200, JSON.stringify(fs.readdirSync(path.join(ROOT, 'models/out')).filter(f => f.endsWith('.glb') && fs.existsSync(path.join(ROOT, 'models/out', f.replace('.glb', '.json')))).map(f => f.slice(0, -4))), 'application/json')
    if (p === '/api/pdf' && req.method === 'POST') {
      if (!CHROME) return send(res, 501, 'No browser to print PDFs with. Set CHROME.')
      const html = await body(req), pdf = await (queue = queue.catch(() => {}).then(() => printPdf(html)))
      return send(res, 200, pdf, 'application/pdf')
    }
    if (p.startsWith('/api/page/')) {      // only the printer, on this machine, reads these
      const h = pages.get(p.slice(10)); if (!h || !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress)) return send(res, 404, 'Not found')
      res.writeHead(200, {'content-type': 'text/html; charset=utf-8', 'content-security-policy': "default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; font-src data:"}); return res.end(h)
    }
    const f = path.normalize(path.join(ROOT, p.endsWith('/') ? p + 'index.html' : p))
    if (!SERVE.some(s => f.startsWith(s)) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return send(res, 404, 'Not found')
    res.writeHead(200, {'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': f.includes(path.join('models', 'out')) ? 'max-age=600' : 'no-cache', 'x-content-type-options': 'nosniff'})
    fs.createReadStream(f).pipe(res)
  } catch (e) { console.error(e); if (!res.headersSent) send(res, 500, e.message || 'Something went wrong') }
})
server.keepAliveTimeout = 65000      // longer than a browser keeps an idle connection, so it never sends on one the server is closing
server.listen(PORT, HOST, () => console.log(`Mockup Generator: http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}  (PDFs ${CHROME ? 'by ' + path.basename(CHROME) : 'off: set CHROME'})`))
