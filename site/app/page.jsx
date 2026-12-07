import {Download, Loop, Others, Rail, REPO} from './client'
import {Studio} from './studio'

// the sprout drawing, exported by Mesis on each garment; the rest show the garment itself
const WORN = [['tee', 'Tee'], ['tee_oversized', 'Oversized tee'], ['hoodie', 'Hoodie'], ['polo', 'Polo'], ['crewneck', 'Crewneck'], ['longsleeve', 'Long sleeve'], ['tank', 'Tank'], ['cap', 'Cap']]
const PLAIN = [['windbreaker', 'Windbreaker'], ['bomber', 'Bomber'], ['varsity', 'Varsity'], ['coach', 'Coach jacket'], ['denim_jacket', 'Denim jacket'], ['socks', 'Socks'], ['lanyard', 'Lanyard, one hook'], ['lanyard_double', 'Lanyard, two hooks'], ['lanyard_detach', 'Lanyard, detachable']]

const OUT = [
  ['img', 'view-front.webp', 'Mockup, front'],
  ['img', 'view-tq.webp', 'Mockup, three-quarter'],
  ['vid', 'turn-navy-blazer.mp4', 'Turntable video'],
  ['art', 'art-sprout.webp', 'Print file, 300 DPI'],
  ['page', 'pack-summary.webp', 'Tech pack, summary'],
  ['page', 'pack-placement.webp', 'Tech pack, placement'],
  ['page', 'pack-measurements.webp', 'Tech pack, sizes'],
  ['page', 'pack-colorways.webp', 'Tech pack, colorways'],
  ['img', 'view-side.webp', 'Mockup, side'],
]

// options in the app, each a real Mesis export of the sprout
const MAKE = [['ringer', 'Contrast collar and sleeve hems'], ['tiedye', 'Tie-dye spiral'], ['heather', 'Heather yarn, black rib'], ['corduroy', 'Corduroy, embroidered'], ['stonewash', 'Stone wash, puff print'], ['repeat', 'All-over repeat'], ['vneck', 'V-neck, glitter print'], ['dipdye', 'Dip dye'], ['denim', 'Denim twill']]

const POINTS = [
  ['No generative AI', 'Your own artwork, on garments built from real sewing patterns.'],
  ['Real sizes', 'Graded S to 2XL, measured from the neck seam like a factory does.'],
  ['Free and private', 'No account, no watermark. Your files stay on your computer.'],
  ['Team orders', 'One picture and print file for every name and number.'],
]

const FAQ = [
  ['Is it really free?', 'Yes. No account, no watermark, no trial. The code is on GitHub.'],
  ['Where does my artwork go?', 'Nowhere. Mesis runs on your computer.'],
  ['Windows says the publisher is unknown', <>The installer isn't code-signed yet. Choose <b>More info</b>, then <b>Run anyway</b>.</>],
  ['My Mac says it could not verify Mesis', <>It isn't notarized yet. Click <b>Done</b>, then System Settings, Privacy &amp; Security, <b>Open Anyway</b>.</>],
  ['What computer do I need?', 'Windows or a Mac with a decent graphics chip. On Linux, use Docker.'],
]

export default function Home() {
  return (
    <>
      <nav className="nav" aria-label="Main">
        <a className="brand" href="#"><img src="/img/mesis.png" alt="" width="26" height="26" /><span>Mesis</span><small>by kaluroos</small></a>
        <div className="links"><a href="#garments">Garments</a><a href="#make">Options</a><a href="#exports">Exports</a><a href="#faq">FAQ</a><a href={REPO}>GitHub</a></div>
        <Download small />
      </nav>

      <header className="hero">
        <h1>Your design, on a real <em>3D garment.</em></h1>
        <p className="lede">Mockups, print files and a tech pack from your own artwork. No generative AI.</p>
        <div className="actions"><Download /><a className="btn plain" href={REPO}>View on GitHub</a></div>
        <Others />
      </header>
      <Studio />

      <main>
        <section id="garments" className="sec" aria-labelledby="g-t">
          <h2 id="g-t">One drawing, <em>17 garments.</em></h2>
          <Rail label="Garments">
            {WORN.map(([k, n]) => <li key={k} className="card"><div className="frame"><img src={`/img/wear-${k}.webp`} alt={`The sprout drawing on a ${n.toLowerCase()}`} width="640" height="640" loading="lazy" /></div><span>{n}</span></li>)}
            {PLAIN.map(([k, n]) => <li key={k} className="card"><div className="frame plain"><img src={`/img/garments/${k}.webp`} alt="" width="192" height="168" loading="lazy" /></div><span>{n}</span></li>)}
          </Rail>
        </section>

        <section id="make" className="sec" aria-labelledby="m-t">
          <h2 id="m-t">Make it <em>yours.</em></h2>
          <p className="sub">Dyes and washes, fabric textures, contrast ribs and hems, print finishes and all-over patterns.</p>
          <ul className="make">{MAKE.map(([k, n]) => <li key={k}><div className="frame"><img src={`/img/feat-${k}.webp`} alt={`Sprout design: ${n.toLowerCase()}`} width="640" height="640" loading="lazy" /></div><span>{n}</span></li>)}</ul>
        </section>

        <section id="exports" className="sec" aria-labelledby="e-t">
          <h2 id="e-t">Everything you need to <em>sell it and make it.</em></h2>
          <Rail label="Exports">
            {OUT.map(([t, f, n]) => <li key={f} className={t === 'page' ? 'card wide' : 'card'}><div className={`frame ${t}`}>{t === 'vid' ? <Loop src={`/img/${f}`} label="Turntable video of the Sprout Tee in Navy Blazer" /> : <img src={`/img/${f}`} alt="" width={t === 'page' ? 1600 : 640} height={t === 'page' ? 1131 : 640} loading="lazy" />}</div><span>{n}</span></li>)}
          </Rail>
        </section>

        <section className="sec points" aria-label="Why Mesis">
          {POINTS.map(([h, p]) => <div key={h}><h3>{h}</h3><p>{p}</p></div>)}
        </section>

        <section id="faq" className="sec" aria-labelledby="f-t">
          <h2 id="f-t">Questions</h2>
          <div className="faq">{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
        </section>

        <section className="end" aria-labelledby="end-t">
          <h2 id="end-t">Put your next design <em>on a garment.</em></h2>
          <div className="actions"><Download /><a className="btn plain" href={REPO}>View on GitHub</a></div>
          <Others />
        </section>
      </main>

      <footer className="foot">
        <span><img src="/img/mesis.png" alt="" width="20" height="20" />Mesis 1.0. What you make with it is yours.</span>
        <span><a href={REPO}>GitHub</a><a href={`${REPO}/releases`}>Releases</a><a href="https://kaluroos.me">kaluroos.me</a></span>
      </footer>
    </>
  )
}
