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

/** the hero: drag across to see the same drawing flat, then printed on a real 3D tee */
export function Compare() {
  const [x, setX] = useState(50)
  return (
    <div className="compare" style={{'--x': `${x}%`}}>
      <img src="/img/slide-tee.webp" alt="The sprout drawing printed on a black Mesis tee" width="1600" height="1067" fetchPriority="high" />
      <img className="flat" src="/img/slide-flat.webp" alt="The sprout drawing, flat" width="1600" height="1067" fetchPriority="high" />
      <span className="tag l" aria-hidden="true">Your drawing</span><span className="tag r" aria-hidden="true">On a real 3D tee</span>
      <span className="handle" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 6l-6 6 6 6M15 6l6 6-6 6" /></svg></span>
      <input type="range" min="0" max="100" value={x} onChange={e => setX(+e.target.value)} aria-label="Drag to compare the flat drawing with the 3D tee" />
    </div>
  )
}

/** a sideways strip with previous / next buttons */
export function Rail({label, children}) {
  const r = useRef(null), go = d => r.current.scrollBy({left: d * r.current.clientWidth * 0.8, behavior: 'smooth'})
  return (
    <div className="rail">
      <div className="rail-nav"><button type="button" onClick={() => go(-1)} aria-label={`Scroll ${label} left`}><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" /></svg></button><button type="button" onClick={() => go(1)} aria-label={`Scroll ${label} right`}><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" /></svg></button></div>
      <ul ref={r} aria-label={label} tabIndex={0}>{children}</ul>
    </div>
  )
}

/** a looping export video that respects reduced motion */
export function Loop({src, label}) {
  const v = useRef(null)
  useEffect(() => { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) v.current.play().catch(() => {}) }, [])
  return <video ref={v} src={src} muted loop playsInline preload="metadata" width="1000" height="1000" aria-label={label} />
}
