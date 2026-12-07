'use client'
import {useEffect, useRef, useState} from 'react'

export const REPO = 'https://github.com/ascxiao/mesis'
const SYSTEMS = {win: 'Windows', 'mac-arm': 'Mac', 'mac-intel': 'Mac (Intel)'}

/** the download for the visitor's system: Windows unless the browser says Mac. Macs default to Apple silicon */
export function Download({big}) {
  const [os, setOs] = useState('win')
  useEffect(() => { if (/Mac/i.test(navigator.userAgentData?.platform || navigator.platform || navigator.userAgent)) setOs('mac-arm') }, [])
  return (
    <div className={big ? 'dl big' : 'dl'}>
      <a className="btn go" href={`/download/${os}`}><Arrow />Download for {SYSTEMS[os]}</a>
      {big && <a className="btn line" href={REPO}><Mark />View on GitHub</a>}
      {big && <p className="other">Also for {os === 'win' ? <a href="/download/mac-arm">Mac</a> : <a href="/download/win">Windows</a>}, <a href={os === 'mac-intel' ? '/download/mac-arm' : '/download/mac-intel'}>{os === 'mac-intel' ? 'Mac with Apple silicon' : 'Intel Mac'}</a> and <a href={`${REPO}#in-a-browser-with-docker`}>the browser, with Docker</a>.</p>}
    </div>
  )
}

const Arrow = () => <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 3v12M7 10l5 5 5-5M5 21h14" /></svg>
// Lucide "github" icon, ISC licence
const Mark = () => <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4M9 18c-4.51 2-5-2-7-2" /></svg>

const WAYS = [
  {id: 'sycamore', name: 'Sycamore', pantone: '19-5917 TCX', hex: '#1F3A2A'},
  {id: 'oatmeal', name: 'Oatmeal', pantone: '13-0401 TCX', hex: '#CBC3B4'},
  {id: 'jet-black', name: 'Jet Black', pantone: '19-0303 TCX', hex: '#2B2A2C'},
]

/** the hero figure: the Overcast hoodie with its front placement called out, in three colorways */
export function Placement({children}) {
  const [on, setOn] = useState(0)
  return (
    <figure className="placement">
      <div className="render">
        {WAYS.map((w, i) => <img key={w.id} src={`/img/overcast-${w.id}.webp`} width="1400" height="1382" alt={i === on ? `Overcast hoodie in ${w.name}, front, with the artwork placement marked` : ''} aria-hidden={i !== on} className={i === on ? 'on' : ''} fetchPriority={i ? 'low' : 'high'} loading={i ? 'lazy' : 'eager'} />)}
        <svg className="marks" viewBox="0 0 1400 1382" aria-hidden="true">
          <line className="centre" x1="700" y1="420" x2="700" y2="960" />
          <g className="draw">
            <rect className="box" x="525" y="556" width="350" height="131" />
            <path className="dim" d="M700 478v76M692 488l8-10 8 10M692 544l8 10 8-10" />
            <path className="dim" d="M525 716h350M535 708l-10 8 10 8M865 708l10 8-10 8" />
            <path className="dim" d="M906 556v131M898 566l8-10 8 10M898 677l8 10 8-10" />
            <text x="718" y="528">5.5</text><text x="700" y="762" textAnchor="middle">24</text><text x="924" y="632">9</text>
            <circle cx="525" cy="556" r="24" /><text className="n" x="525" y="565" textAnchor="middle">1</text>
          </g>
        </svg>
      </div>
      <figcaption>
        <div className="ways" role="radiogroup" aria-label="Colorway">
          {WAYS.map((w, i) => (
            <button key={w.id} role="radio" aria-checked={i === on} onClick={() => setOn(i)} onKeyDown={e => { const d = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[e.key]; if (d) { e.preventDefault(); const n = (on + d + WAYS.length) % WAYS.length; setOn(n); e.currentTarget.parentElement.children[n].focus() } }} tabIndex={i === on ? 0 : -1}>
              <span className="chip" style={{background: w.hex}} /><span className="wn">{w.name}</span><span className="pc">{w.pantone}</span>
            </button>
          ))}
        </div>
        <p className="note">Sample design, exported from Mesis. Placement and sizes stay the same in every colorway.</p>
        {children}
      </figcaption>
    </figure>
  )
}

/** the app recording: plays on its own unless the visitor asked for reduced motion, and can always be paused */
export function Demo({label}) {
  const v = useRef(null), [playing, setPlaying] = useState(false)
  useEffect(() => { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) v.current.play().catch(() => {}) }, [])
  return (
    <div className="demo">
      <video ref={v} src="/img/demo.mp4" muted loop playsInline preload="metadata" width="1280" height="736" aria-label={label} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
      <button className="pp" onClick={() => playing ? v.current.pause() : v.current.play()}>{playing ? <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M8 5v14M16 5v14" /></svg> : <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M7 4.5v15l12-7.5z" /></svg>}{playing ? 'Pause' : 'Play'}</button>
    </div>
  )
}
