import {Download, Loop, Others, Rail} from './client'
import {REPO} from './links'
import {Studio} from './studio'

const GROUPS = [
  ['Tops', [['tee', 'Tee'], ['tee_oversized', 'Oversized tee'], ['longsleeve', 'Long sleeve'], ['tank', 'Tank'], ['polo', 'Polo']]],
  ['Fleece', [['crewneck', 'Crewneck'], ['hoodie', 'Hoodie']]],
  ['Jackets', [['windbreaker', 'Windbreaker'], ['bomber', 'Bomber'], ['varsity', 'Varsity'], ['coach', 'Coach jacket'], ['denim_jacket', 'Denim jacket']]],
  ['Accessories', [['cap', 'Cap'], ['socks', 'Socks'], ['lanyard', 'Lanyard, one hook'], ['lanyard_double', 'Lanyard, two hooks'], ['lanyard_detach', 'Lanyard, detachable']]],
]

const OUT = [
  ['img', 'view-front.webp', 'Mockup, front'],
  ['img', 'view-tq.webp', 'Mockup, three-quarter'],
  ['img', 'view-side.webp', 'Mockup, side'],
  ['vid', 'turn-navy-blazer.mp4', 'Turntable video'],
  ['art', 'art-sprout.webp', 'Print file, 300 DPI'],
  ['page', 'pack-summary.webp', 'Tech pack, summary'],
  ['page', 'pack-placement.webp', 'Tech pack, placement'],
  ['page', 'pack-measurements.webp', 'Tech pack, sizes'],
  ['page', 'pack-colorways.webp', 'Tech pack, colorways'],
]

// options in the app, each a real Mesis export
const MAKE = [['ringer', 'Contrast collar and sleeve hems'], ['tiedye', 'Tie-dye spiral'], ['heather', 'Heather yarn, black rib'], ['corduroy', 'Corduroy'], ['stonewash', 'Stone wash'], ['waffle', 'Waffle knit'], ['vneck', 'V-neck'], ['dipdye', 'Dip dye'], ['denim', 'Denim twill']]

const POINTS = [
  ['No generative AI', 'Your own artwork, on garments built from real sewing patterns.'],
  ['Real sizes', 'Graded S to 2XL, measured from the neck seam like a factory does.'],
  ['Free and private', 'No account, no watermark. Your files stay on your computer.'],
  ['Team orders', 'One picture and print file for every name and number.'],
]

const FAQ = [
  ['Is it really free?', 'Yes. No account, no watermark, no trial. The code is on GitHub.'],
  ['Where does my artwork go?', 'Nowhere. Mesis runs on your computer.'],
  ['Windows says the publisher is unknown', <>The installer isn't code-signed yet. Choose <b>More info</b>, then <b>Run anyway</b>.</>, 'The installer is not code-signed yet. Choose More info, then Run anyway.'],
  ['My Mac says it could not verify Mesis', <>It isn't notarized yet. Click <b>Done</b>, then System Settings, Privacy &amp; Security, <b>Open Anyway</b>.</>, 'It is not notarized yet. Click Done, then System Settings, Privacy & Security, Open Anyway.'],
  ['What computer do I need?', <><b>Windows</b> 10 or 11, 64-bit, or a <b>Mac</b> on macOS 13 Ventura or later, Apple silicon or Intel.<br /><b>8 GB</b> of memory, a graphics chip with WebGL 2 (built-in graphics are fine, most computers from 2015 on), a 1280 x 720 screen and about 600 MB of disk.<br />On Linux, run it in a browser with Docker.</>, 'Windows 10 or 11 (64-bit), or macOS 13 Ventura or later on Apple silicon or Intel. 8 GB of memory, a graphics chip with WebGL 2 (built-in graphics are fine, most computers from 2015 on), a 1280 x 720 screen and about 600 MB of disk. On Linux, run it in a browser with Docker.'],
]

const SITE = 'https://mesis.kaluroos.me'

// the feedback email opens with these questions filled in
const MAIL = 'mailto:mesis@kaluroos.me?subject=' + encodeURIComponent('Mesis feedback') + '&body=' + encodeURIComponent(`Bug or idea:

What happened, or what would you like Mesis to do?


If it's a bug, what were you doing just before?


Computer (Windows or Mac):
Mesis version, if you know it:

Screenshots help. Attach them if you have any.
`)

// structured data for search and AI answer engines: the app itself, and the questions below
const LD = [
  {'@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'Mesis', url: SITE, image: SITE + '/opengraph-image.png', applicationCategory: 'DesignApplication', operatingSystem: 'Windows, macOS', isAccessibleForFree: true, license: 'https://www.gnu.org/licenses/agpl-3.0.html', downloadUrl: REPO + '/releases/latest', codeRepository: REPO,
    description: 'Desktop app that puts your own artwork on real 3D garments and exports mockups, 300 DPI print files and a factory-ready tech pack. 17 garments, no generative AI, no account, no watermark.',
    offers: {'@type': 'Offer', price: '0', priceCurrency: 'USD'}, author: {'@type': 'Person', name: 'kaluroos', url: 'https://kaluroos.me'},
    featureList: ['17 garments: tees, tank, polo, crewneck, hoodie, jackets, cap, socks, lanyards', 'Mockups from front, three-quarter and side, plus turntable video', '300 DPI print files', 'Tech pack with placement, graded sizes S to 2XL and colorways', 'Dyes and washes, fabric textures, contrast ribs and hems, necklines', 'Team orders with names and numbers', 'Runs offline, files stay on your computer']},
  {'@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map(([q, a, t]) => ({'@type': 'Question', name: q, acceptedAnswer: {'@type': 'Answer', text: t || a}}))},
]

// the newest GitHub release, rechecked every 10 minutes, so a new version shows here without a deploy
async function latest() {
  try {
    const r = await fetch('https://api.github.com/repos/ascxiao/mesis/releases/latest', {headers: {accept: 'application/vnd.github+json'}, next: {revalidate: 600}})
    const j = r.ok && await r.json()
    return j?.tag_name ? {version: j.tag_name.replace(/^v/, ''), url: j.html_url} : null
  } catch { return null }
}

export default async function Home() {
  const rel = await latest()
  if (rel) LD[0].softwareVersion = rel.version
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html: JSON.stringify(LD)}} />
      <nav className="nav" aria-label="Main">
        <a className="brand" href="#"><img src="/img/mesis.png" alt="" width="26" height="26" /><span>Mesis</span><small>by kaluroos</small></a>
        <div className="links"><a href="#garments">Garments</a><a href="#make">Options</a><a href="#exports">Exports</a><a href="#faq">FAQ</a><a href={REPO} target="_blank" rel="noopener">GitHub</a></div>
        <div className="navbtns"><a className="btn plain sm" href="#feedback">Feedback</a><Download small /></div>
      </nav>

      <header className="hero">
        <h1>Your design, on a real <em>3D garment.</em></h1>
        <p className="lede">Mockups, print files and a tech pack from your own artwork. No generative AI.</p>
        <div className="actions"><Download /><a className="btn plain" href={REPO} target="_blank" rel="noopener">View on GitHub</a></div>
        <Others />
        {rel && <p className="ver"><a href={rel.url} target="_blank" rel="noopener">Version {rel.version}: what's new</a></p>}
      </header>
      <Studio />

      <main>
        <section id="garments" className="sec" aria-labelledby="g-t">
          <h2 id="g-t">17 garments <em>to start from.</em></h2>
          {GROUPS.map(([g, items]) => (
            <div className="group" key={g}>
              <h3>{g}</h3>
              <ul>{items.map(([k, n]) => <li key={k}><img src={`/img/garments/${k}.webp`} alt="" width="192" height="168" loading="lazy" /><span>{n}</span></li>)}</ul>
            </div>
          ))}
        </section>

        <section id="make" className="sec" aria-labelledby="m-t">
          <h2 id="m-t">Make it <em>yours.</em></h2>
          <p className="sub">Dyes and washes, fabric textures, contrast ribs and hems, and necklines.</p>
          <ul className="make">{MAKE.map(([k, n]) => <li key={k}><div className="frame"><img src={`/img/feat-${k}.webp`} alt={`${n}, rendered by Mesis`} width="640" height="640" loading="lazy" /></div><span>{n}</span></li>)}</ul>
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
          <div className="qa">
          <div className="faq">{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
          <aside className="feedback" id="feedback" aria-labelledby="fb-t">
            <h3 id="fb-t">Found a bug, or have an idea?</h3>
            <p>Tell me on GitHub. A free account is all you need.</p>
            <div className="actions"><a className="btn plain" href={REPO + '/issues/new?template=bug.yml'} target="_blank" rel="noopener">Report a bug</a><a className="btn plain" href={REPO + '/issues/new?template=idea.yml'} target="_blank" rel="noopener">Suggest an idea</a></div>
            <p className="mail">No GitHub account? Email <a href={MAIL}>mesis@kaluroos.me</a></p>
          </aside>
          </div>
        </section>

        <section className="end" aria-labelledby="end-t">
          <h2 id="end-t">Put your next design <em>on a garment.</em></h2>
          <div className="actions"><Download /><a className="btn plain" href={REPO} target="_blank" rel="noopener">View on GitHub</a></div>
          <Others />
        </section>
      </main>

      <footer className="foot">
        <span><img src="/img/mesis.png" alt="" width="20" height="20" />Mesis{rel ? ` ${rel.version}` : ''}. What you make with it is yours.</span>
        <span><a href="#feedback">Feedback</a><a href={REPO} target="_blank" rel="noopener">GitHub</a><a href={`${REPO}/releases`} target="_blank" rel="noopener">Releases</a><a href="https://kaluroos.me" target="_blank" rel="noopener">kaluroos.me</a></span>
      </footer>
    </>
  )
}
