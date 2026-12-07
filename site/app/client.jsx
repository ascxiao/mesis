'use client'
import {useEffect, useRef, useState} from 'react'

export const REPO = 'https://github.com/ascxiao/mesis'
const DOCKER = `${REPO}#in-a-browser-with-docker`
const SYSTEMS = {win: 'Windows', 'mac-arm': 'Mac (Apple silicon)', 'mac-intel': 'Intel Mac'}

/** which download fits this visitor: a phone or tablet gets none (Mesis is a desktop app), Linux gets Docker, Macs default to Apple silicon */
function useOs() {
  const [os, setOs] = useState('win')
  useEffect(() => {
    const p = navigator.userAgentData?.platform || navigator.platform || '', touchMac = /Mac/i.test(p) && navigator.maxTouchPoints > 1
    setOs(navigator.userAgentData?.mobile || touchMac || /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) ? 'phone' : /Mac/i.test(p) ? 'mac-arm' : /Linux|CrOS/i.test(p) ? 'linux' : 'win')
  }, [])
  return os
}

/** the main button: the installer for this computer, straight from the newest GitHub release */
export function Download({small}) {
  const os = useOs(), cls = small ? 'btn go sm' : 'btn go'
  if (os === 'phone') return <SendLink className={cls} label={small ? 'Send link' : 'Send the link to your computer'} />
  if (os === 'linux') return <a className={cls} href={DOCKER}>Run it with Docker</a>
  return <a className={cls} href={`/download/${os}`}>Download{small ? '' : ` for ${os === 'mac-arm' ? 'Mac' : SYSTEMS[os]}`}</a>
}

/** on a phone: Mesis is a desktop app, so hand the link over to the visitor's computer (share sheet, or copy) */
function SendLink({className, label}) {
  const [done, setDone] = useState(false)
  const send = async () => {
    const url = location.origin
    if (navigator.share) try { return await navigator.share({title: 'Mesis', url}) } catch (e) { if (e.name === 'AbortError') return }
    try { await navigator.clipboard.writeText(url); setDone(true); setTimeout(() => setDone(false), 2000) } catch {}
  }
  return <button type="button" className={className} onClick={send}>{done ? 'Link copied' : label}<span className="sr" aria-live="polite">{done ? 'Link copied' : ''}</span></button>
}

/** the other installers, as plain links */
export function Others() {
  const os = useOs(), others = Object.keys(SYSTEMS).filter(k => k !== os)
  return <p className="others">{os === 'phone' ? 'Mesis runs on Windows and Mac computers: ' : 'Also for '}{others.map((k, i) => <span key={k}>{i ? (i === others.length - 1 ? ' and ' : ', ') : ''}<a href={`/download/${k}`}>{SYSTEMS[k]}</a></span>)}, or <a href={DOCKER}>in a browser with Docker</a>.</p>
}

const WAYS = [
  {id: 'jet-black', name: 'Jet Black', pantone: '19-0303 TCX', hex: '#2B2A2C'},
  {id: 'egret', name: 'Egret', pantone: '11-0103 TCX', hex: '#F2ECE1'},
  {id: 'navy-blazer', name: 'Navy Blazer', pantone: '19-3923 TCX', hex: '#2E3441'},
]

/** the turning tee in the hero, with swatches that swap its colorway */
export function Turntable() {
  const [on, setOn] = useState(0), v = useRef(null)
  useEffect(() => { const el = v.current; if (el && !matchMedia('(prefers-reduced-motion: reduce)').matches) el.play().catch(() => {}) }, [on])
  const w = WAYS[on]
  return (
    <figure className="turn">
      <video ref={v} key={w.id} src={`/img/turn-${w.id}.mp4`} muted loop playsInline width="1000" height="1000" aria-label={`The Sprout Tee in ${w.name}, turning`} />
      <figcaption>
        <span className="sw" role="radiogroup" aria-label="Colorway">
          {WAYS.map((x, i) => <button key={x.id} type="button" role="radio" aria-checked={i === on} aria-label={x.name} title={x.name} style={{'--c': x.hex}} onClick={() => setOn(i)} />)}
        </span>
        <span>Sprout Tee in {w.name}, Pantone {w.pantone}</span>
      </figcaption>
    </figure>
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
        <img src={`/img/pack-${PAGES[on][0]}.webp`} alt={`Tech pack page: ${PAGES[on][1]}, Sprout Tee`} width="1600" height="1131" />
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
      <button className="pp" type="button" onClick={() => playing ? v.current.pause() : v.current.play()}>{playing ? 'Pause' : 'Play'}</button>
    </div>
  )
}
