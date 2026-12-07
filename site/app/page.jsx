import {Demo, DownloadButton, DownloadPanel, GitHub, PackTabs, REPO, Turntable, Typed} from './client'

const STEPS = [
  ['done', 'Placed 5.5 cm below the neck seam'],
  ['done', 'Sized 22 × 8.3 cm on the chest'],
  ['done', '3 colorways, Pantone codes'],
  ['done', 'Checked: 207 DPI at that size'],
  ['done', 'Tech pack written, 11 pages'],
]

const OUT = [
  ['Mockups', '6 views · PNG', <img src="/img/tile-mockup.webp" alt="" width="216" height="240" />],
  ['Print file', '300 DPI · PNG', <img className="onDark" src="/img/art-overcast.webp" alt="" width="1200" height="452" />],
  ['Tech pack', '11 pages · PDF', <img src="/img/pack-placement.webp" alt="" width="1600" height="1131" />],
  ['Turntable', '6 s · MP4', <img src="/img/tile-turn.webp" alt="" width="200" height="292" />],
  ['Measurements', 'S to 2XL · CSV', <img className="fill" src="/img/tile-measure.webp" alt="" width="360" height="165" />],
  ['Your design', 'Overcast Hoodie.mes', <img className="logo" src="/img/mesis.png" alt="" width="512" height="512" />],
]

const GROUPS = [
  ['Tops', [['tee', 'Tee'], ['tee_oversized', 'Oversized tee'], ['longsleeve', 'Long sleeve'], ['tank', 'Tank'], ['polo', 'Polo']]],
  ['Fleece', [['crewneck', 'Crewneck'], ['hoodie', 'Hoodie']]],
  ['Jackets', [['windbreaker', 'Windbreaker'], ['bomber', 'Bomber'], ['varsity', 'Varsity'], ['coach', 'Coach jacket'], ['denim_jacket', 'Denim jacket']]],
  ['Accessories', [['cap', 'Cap', 1], ['socks', 'Socks', 1], ['lanyard', 'Lanyard, one hook', 1], ['lanyard_double', 'Lanyard, two hooks', 1], ['lanyard_detach', 'Lanyard, detachable', 1]]],
]

const CHEST = [['S', 53], ['M', 58], ['L', 63], ['XL', 68], ['2XL', 73]]

const FAQ = [
  ['Is it really free?', 'Yes. No account, no watermark, no trial. The code is on GitHub for anyone to read and change.'],
  ['Does it use AI?', 'No generative AI. You place your own artwork on 3D garments built from sewing patterns at real measurements. Nothing is generated.'],
  ['Where does my artwork go?', 'Nowhere. Mesis runs on your computer and your files stay there.'],
  ['Windows says the publisher is unknown', <>The installer is not code-signed yet. Choose <b>More info</b>, then <b>Run anyway</b>.</>],
  ['My Mac says it could not verify Mesis', <>It is not notarized by Apple yet. Click <b>Done</b>, open System Settings, Privacy &amp; Security, and click <b>Open Anyway</b>. On macOS 14 or earlier, right-click the app and choose <b>Open</b>.</>],
  ['What computer do I need?', 'Windows or a Mac (Apple silicon or Intel) with a decent graphics chip, since the 3D runs on your computer. On Linux, run it in the browser with Docker.'],
]

export default function Home() {
  return (
    <>
      <nav className="nav" aria-label="Main">
        <a className="brand" href="#"><img src="/img/mesis.png" alt="" width="28" height="28" />Mesis</a>
        <div className="links"><a href="#garments">Garments</a><a href="#exports">What you get</a><a href="#techpack">Tech pack</a><a href="#faq">FAQ</a></div>
        <a className="repo" href={REPO}><GitHub />GitHub</a>
        <DownloadButton />
      </nav>

      <header className="hero">
        <div className="halo" aria-hidden="true" />
        <h1>Your design, on real 3D garments</h1>
        <p className="sub">Turn your artwork into <Typed words={['a hoodie', 'a polo shirt', 'six mockups', 'print files', 'a tech pack']} /></p>

        <div className="rig">
          <div className="side left">
            <p className="label">Your artwork</p>
            <div className="file">
              <div className="thumb"><img src="/img/art-overcast.webp" alt="The Overcast wordmark artwork" width="1200" height="452" /></div>
              <div><p className="fname">overcast-wordmark.png</p><p className="fmeta">1791 × 675 px</p></div>
            </div>
            <ol className="steps">
              {STEPS.map(([s, t], i) => <li key={t} className={s} style={{'--d': `${0.3 + i * 0.22}s`}}><svg className="tick" aria-hidden="true" viewBox="0 0 24 24"><path d={s === 'warn' ? 'M12 6v8M12 18v.01' : 'M5 12.5l4.5 4.5L19 7'} /></svg>{t}</li>)}
            </ol>
          </div>

          <svg className="wire wl" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 50H100" /></svg>
          <Turntable />
          <svg className="wire wr" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 50C50 50 50 17 100 17M0 50H100M0 50C50 50 50 83 100 83" /></svg>

          <div className="side right">
            <p className="label">What comes out</p>
            <ul className="tiles">
              {OUT.map(([n, m, art], k) => <li key={n} style={{'--k': k}}><span className="art">{art}</span><b>{n}</b><span className="m">{m}</span></li>)}
            </ul>
            <p className="gone"><s>watermarks</s> · <s>subscriptions</s> · <s>generative AI</s></p>
          </div>
        </div>

        <DownloadPanel />
      </header>

      <main>
        <section id="garments" className="sec" aria-labelledby="g-t">
          <h2 id="g-t" className="h2">17 garments, each at real measurements.</h2>
          <p className="lead">Built from sewing patterns, so your artwork lands at the size it will print.</p>
          {GROUPS.map(([g, items]) => (
            <div className="group" key={g}>
              <h3>{g}</h3>
              <ul className="cards">
                {items.map(([k, n, one]) => <li key={k}><img src={`/img/garments/${k}.webp`} alt="" width="192" height="168" loading="lazy" /><span><b>{n}</b><span className="m">{one ? 'One size' : 'S–2XL'}</span></span></li>)}
              </ul>
            </div>
          ))}
        </section>

        <section id="exports" className="sec" aria-labelledby="e-t">
          <h2 id="e-t" className="h2">Everything a store and a factory need, from one design.</h2>
          <div className="bento">
            <article className="b wide">
              <h3>Your design, not a generated one.</h3>
              <p>No generative AI. You place your own artwork on the garment and see it printed, stitched or puffed: puff, high-density, foil, glitter, flock, cracked print, flat and 3D embroidery, on jersey, French terry, corduroy, denim, nylon or leather.</p>
              <Demo label="Mesis in use: a sprout drawing is added to a tee, the tee is turned to three-quarter and to the back, six colorways are switched, then the design moves to a hoodie" />
            </article>
            <article className="b">
              <h3>Real sizes, real numbers.</h3>
              <p>Chest width of the Overcast hoodie, graded by Mesis, in cm.</p>
              <table className="mini"><thead><tr>{CHEST.map(([s]) => <th key={s} scope="col">{s}</th>)}</tr></thead><tbody><tr>{CHEST.map(([s, v]) => <td key={s}>{v}</td>)}</tr></tbody></table>
              <p className="note">Placements are measured from the neck seam, the way a factory does.</p>
            </article>
            <article className="b">
              <h3>Free, and nothing leaves your computer.</h3>
              <p>No account, no watermark, no subscription. Mesis runs on your own machine, so your artwork is never uploaded anywhere. The code is open on GitHub.</p>
            </article>
            <article className="b store">
              <div>
                <h3>Ready for the store.</h3>
                <p>Mockups in six views on any background, sized for Shopify, Etsy, Amazon, Instagram and Stories, plus a 6 second turntable. For team orders, one picture and print file per name and number.</p>
                <p className="note">Real exports of the Overcast hoodie: front, three-quarter and back.</p>
              </div>
              <ul className="views">{[['front', 'Front'], ['tq', 'Three-quarter'], ['back', 'Back']].map(([k, n]) => <li key={k}><img src={`/img/view-${k}.webp`} alt={`Overcast hoodie mockup, ${n.toLowerCase()}`} width="560" height="616" loading="lazy" /></li>)}</ul>
            </article>
          </div>
        </section>

        <section id="techpack" className="sec" aria-labelledby="t-t">
          <h2 id="t-t" className="h2">A tech pack your factory can make from.</h2>
          <p className="lead">Technical drawing, artwork placements, graded measurements, construction, bill of materials and colorways. Every page can be edited before export. These are real pages Mesis exported for the Overcast hoodie.</p>
          <PackTabs />
        </section>

        <section id="faq" className="sec narrow" aria-labelledby="f-t">
          <h2 id="f-t" className="h2">Questions</h2>
          <div className="faq">{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
        </section>

        <section className="end" aria-labelledby="end-t">
          <h2 id="end-t">Your next drop starts with one download.</h2>
          <div className="end-b"><DownloadButton className="pill dark lg" /><a className="pill line lg" href={REPO}><GitHub />View on GitHub</a></div>
        </section>
      </main>

      <footer className="foot">
        <div className="cols">
          <div><p className="fh">Mesis</p><a href="#download">Download</a><a href={`${REPO}/releases`}>Releases</a><a href={REPO}>Source on GitHub</a></div>
          <div><p className="fh">Help</p><a href="#faq">Windows warning</a><a href="#faq">Opening on a Mac</a><a href={`${REPO}#in-a-browser-with-docker`}>Run with Docker</a></div>
          <div><p className="fh">Made by</p><a href="https://kaluroos.me">kaluroos.me</a></div>
        </div>
        <p className="fine">Designs and exports you make with Mesis are yours.</p>
        <p className="giant" aria-hidden="true">mesis</p>
      </footer>
    </>
  )
}
