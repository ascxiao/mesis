'use client'
import {useEffect, useRef, useState} from 'react'

export const REPO = 'https://github.com/ascxiao/mesis'
const SYSTEMS = {win: 'Windows', 'mac-arm': 'Mac (Apple silicon)', 'mac-intel': 'Intel Mac'}
const DOCKER = 'git clone https://github.com/ascxiao/mesis && cd mesis && docker compose up -d'

/** which download fits this visitor: a phone or tablet gets none (Mesis is a desktop app), Linux gets Docker, Macs default to Apple silicon */
function useOs() {
  const [os, setOs] = useState('win')
  useEffect(() => {
    const p = navigator.userAgentData?.platform || navigator.platform || '', touchMac = /Mac/i.test(p) && navigator.maxTouchPoints > 1
    setOs(navigator.userAgentData?.mobile || touchMac || /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) ? 'phone' : /Mac/i.test(p) ? 'mac-arm' : /Linux|CrOS/i.test(p) ? 'linux' : 'win')
  }, [])
  return os
}

export const Arrow = () => <svg className="i" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 3v12M7 10l5 5 5-5M5 21h14" /></svg>
// Lucide "github" icon, ISC licence
export const GitHub = () => <svg className="i" aria-hidden="true" viewBox="0 0 24 24"><path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4M9 18c-4.51 2-5-2-7-2" /></svg>

/** the small download pill in the nav and the closing call */
export function DownloadButton({className = 'pill dark'}) {
  const os = useOs()
  if (!SYSTEMS[os]) return <a className={className} href="#download"><Arrow />{os === 'phone' ? 'Get it for your computer' : 'Run it with Docker'}</a>
  return <a className={className} href={`/download/${os}`}><Arrow />Download for {os === 'mac-arm' ? 'Mac' : SYSTEMS[os]}</a>
}

/** the black panel under the hero: the right installer for this computer, the others, and the Docker command */
export function DownloadPanel() {
  const os = useOs(), [copied, setCopied] = useState(false)
  const others = Object.keys(SYSTEMS).filter(k => k !== os)
  const copy = () => navigator.clipboard.writeText(DOCKER).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600) })
  return (
    <div className="panel" id="download">
      <p className="panel-t">{os === 'phone' ? 'Mesis runs on Windows and Mac computers. Free, no account.' : os === 'linux' ? 'On Linux, run Mesis in your browser with Docker. Free, no account.' : 'Get Mesis for your computer. Free, no account.'}</p>
      <div className="panel-row">
        {SYSTEMS[os] && <a className="pill light" href={`/download/${os}`}><Arrow />Download for {SYSTEMS[os]}</a>}
        <span className="panel-or">{SYSTEMS[os] ? 'or ' : 'Installers: '}{others.map((k, i) => <span key={k}>{i ? ' · ' : ''}<a href={`/download/${k}`}>{SYSTEMS[k]}</a></span>)}</span>
      </div>
      <div className="cmd">
        <code><span aria-hidden="true">$ </span>{DOCKER}</code>
        <button type="button" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
        <span className="sr" aria-live="polite">{copied ? 'Command copied' : ''}</span>
      </div>
      <p className="panel-note">The Docker command runs it in your browser at localhost:8080, on any system.</p>
    </div>
  )
}

/** "Turn your artwork into …": types each ending, holds it, deletes it */
export function Typed({words}) {
  const [i, setI] = useState(0), [n, setN] = useState(words[0].length), [del, setDel] = useState(false)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const w = words[i], t = setTimeout(() => {
      if (!del && n < w.length) setN(n + 1)
      else if (!del) setDel(true)
      else if (n > 0) setN(n - 1)
      else { setDel(false); setI((i + 1) % words.length) }
    }, !del && n === w.length ? 1700 : del ? 28 : 55)
    return () => clearTimeout(t)
  }, [i, n, del, words])
  return <><span className="typed" aria-hidden="true">{words[i].slice(0, n)}<span className="caret" /></span><span className="sr">{words.join(', ')}</span></>
}

const WAYS = [
  {id: 'sycamore', name: 'Sycamore', pantone: '19-5917 TCX', hex: '#1F3A2A'},
  {id: 'oatmeal', name: 'Oatmeal', pantone: '13-0401 TCX', hex: '#CBC3B4'},
  {id: 'jet-black', name: 'Jet Black', pantone: '19-0303 TCX', hex: '#2B2A2C'},
]

/** the turning hoodie in the hero, with swatches that swap its colorway */
export function Turntable() {
  const [on, setOn] = useState(0), v = useRef(null)
  useEffect(() => { const el = v.current; if (el && !matchMedia('(prefers-reduced-motion: reduce)').matches) el.play().catch(() => {}) }, [on])
  const w = WAYS[on]
  return (
    <div className="turn">
      <video ref={v} key={w.id} src={`/img/turn-${w.id}.mp4`} muted loop playsInline width="1000" height="1000" aria-label={`The Overcast hoodie in ${w.name}, turning`} />
      <div className="sw" role="radiogroup" aria-label="Colorway">
        {WAYS.map((x, i) => <button key={x.id} type="button" role="radio" aria-checked={i === on} aria-label={`${x.name}, Pantone ${x.pantone}`} title={x.name} style={{'--c': x.hex}} onClick={() => setOn(i)} />)}
      </div>
      <p className="turn-c"><span>Overcast Hoodie</span> · {w.name} {w.pantone}</p>
    </div>
  )
}

const PAGES = [['placement', 'Placement'], ['summary', 'Summary'], ['drawing', 'Drawing'], ['colorways', 'Colorways'], ['measurements', 'Measurements']]

/** a real exported tech pack, one page at a time */
export function PackTabs() {
  const [on, setOn] = useState(0)
  return (
    <div className="pack">
      <div className="tabs" role="tablist" aria-label="Tech pack pages">
        {PAGES.map(([k, n], i) => <button key={k} type="button" role="tab" id={`tab-${k}`} aria-selected={i === on} aria-controls="pack-page" onClick={() => setOn(i)}>{n}</button>)}
      </div>
      <div className="page" id="pack-page" role="tabpanel" aria-labelledby={`tab-${PAGES[on][0]}`}>
        <img src={`/img/pack-${PAGES[on][0]}.webp`} alt={`Tech pack page: ${PAGES[on][1]}, Overcast hoodie`} width="1600" height="1131" />
      </div>
    </div>
  )
}

/** the app recording: plays on its own unless the visitor asked for reduced motion, and can always be paused */
export function Demo({label}) {
  const v = useRef(null), [playing, setPlaying] = useState(false)
  useEffect(() => { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) v.current.play().catch(() => {}) }, [])
  return (
    <div className="demo">
      <video ref={v} src="/img/demo.mp4" muted loop playsInline preload="metadata" width="1280" height="736" aria-label={label} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
      <button className="pp" type="button" onClick={() => playing ? v.current.pause() : v.current.play()}>{playing ? <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M8 5v14M16 5v14" /></svg> : <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M7 4.5v15l12-7.5z" /></svg>}{playing ? 'Pause' : 'Play'}</button>
    </div>
  )
}
