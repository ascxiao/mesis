// Starts the built Mac app, loads a few garments and saves screenshots: node check-mac.mjs <app binary> <folder>
import {spawn, execSync} from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
const [bin, out] = process.argv.slice(2); fs.mkdirSync(out, {recursive: true})
const app = spawn(bin, ['--remote-debugging-port=9575'], {env: {...process.env, MOCKUP_USERDATA: fs.mkdtempSync(path.join(os.tmpdir(), 'mesis-'))}, stdio: 'inherit'})
const sleep = t => new Promise(r => setTimeout(r, t))
let t; for (let i = 0; i < 120 && !t; i++) { await sleep(500); t = await fetch('http://127.0.0.1:9575/json').then(r => r.json()).then(a => a.find(x => x.type === 'page')).catch(() => null) }
if (!t) { app.kill(); throw Error('the app did not start') }
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r)
let id = 0; const wait = {}, errs = []
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { wait[m.id](m); delete wait[m.id] } else if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description) }
const cdp = (method, params = {}) => new Promise(r => { wait[++id] = r; ws.send(JSON.stringify({id, method, params})) })
const ev = async x => { const r = await cdp('Runtime.evaluate', {expression: x, awaitPromise: true, returnByValue: true}); if (r.result.exceptionDetails) throw Error(x + ' -> ' + r.result.exceptionDetails.exception?.description); return r.result.result.value }
const shot = async n => { const r = await cdp('Page.captureScreenshot', {format: 'png'}); fs.writeFileSync(path.join(out, n + '.png'), Buffer.from(r.result.data, 'base64')) }
let ok = false
try {
  await cdp('Runtime.enable'); for (let q = 0; q < 120 && !(await ev('!!window.__test?.meta')); q++) await sleep(250); await ev('window.ready')
  console.log('mac class:', await ev(`document.documentElement.classList.contains('mac')`), 'top padding:', await ev(`getComputedStyle(document.getElementById('top')).paddingLeft`), 'webgl:', await ev(`(()=>{const g=document.createElement('canvas').getContext('webgl2');const d=g?.getExtension('WEBGL_debug_renderer_info');return d?g.getParameter(d.UNMASKED_RENDERER_WEBGL):String(!!g)})()`))
  for (const g of ['tee', 'hoodie', 'cap']) { await ev(`__test.setGarment('${g}')`); await sleep(2500); console.log(g, 'panels:', await ev(`Object.keys(__test.meta.panels).length`)); await shot(g) }
  try { execSync(`screencapture -x ${path.join(out, 'window.png')}`) } catch (e) { console.log('no native screenshot:', e.message) }
  console.log('errors:', errs); ok = !errs.length
} finally { app.kill() }
process.exit(ok ? 0 : 1)
