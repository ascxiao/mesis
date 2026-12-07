import {Demo, Download, Others, PackTabs, REPO, Turntable} from './client'

const OUT = [
  ['art-sprout.webp', 334, 335, 'Your artwork', 'sprout.png'],
  ['view-front.webp', 640, 640, 'Mockups, six views', 'Sprout Tee front.png, Egret'],
  ['view-tq.webp', 640, 640, 'Every colorway', 'Sprout Tee three-quarter.png, Jet Black'],
  ['view-side.webp', 640, 640, 'Any angle', 'Sprout Tee left.png, Navy Blazer'],
  ['pack-placement.webp', 1600, 1131, 'Tech pack', 'Sprout Tee tech pack.pdf, page 4 of 11'],
]

const GROUPS = [
  ['Tops', [['tee', 'Tee'], ['tee_oversized', 'Oversized tee'], ['longsleeve', 'Long sleeve'], ['tank', 'Tank'], ['polo', 'Polo']]],
  ['Fleece', [['crewneck', 'Crewneck'], ['hoodie', 'Hoodie']]],
  ['Jackets', [['windbreaker', 'Windbreaker'], ['bomber', 'Bomber'], ['varsity', 'Varsity'], ['coach', 'Coach jacket'], ['denim_jacket', 'Denim jacket']]],
  ['Accessories', [['cap', 'Cap'], ['socks', 'Socks'], ['lanyard', 'Lanyard, one hook'], ['lanyard_double', 'Lanyard, two hooks'], ['lanyard_detach', 'Lanyard, detachable']]],
]

// the Sprout Tee's measurement page, as Mesis exported it (cm, laid flat)
const SIZES = ['S', 'M', 'L', 'XL', '2XL']
const POM = [['Body length', [69.5, 72, 74.5, 77, 79.5]], ['Chest width', [50, 55, 60, 65, 70]], ['Sleeve length', [20.7, 22, 23.3, 24.6, 25.9]]]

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
        <a className="brand" href="#"><img src="/img/mesis.png" alt="" width="26" height="26" />Mesis</a>
        <div className="links"><a href="#made">What you get</a><a href="#garments">Garments</a><a href="#techpack">Tech pack</a><a href="#faq">FAQ</a><a href={REPO}>GitHub</a></div>
        <Download small />
      </nav>

      <header className="hero" id="get">
        <div className="pitch">
          <h1>Your design, on a real 3D garment.</h1>
          <p className="lede">Put your artwork on a tee, hoodie, polo, cap and more, built from real sewing patterns. Then export the mockups, print files and tech pack you need to sell it and get it made. No generative AI, no watermark, nothing to sign up for.</p>
          <div className="actions"><Download /><a className="btn plain" href={REPO}>View on GitHub</a></div>
          <Others />
        </div>
        <Turntable />
      </header>

      <main>
        <section id="made" className="sec" aria-labelledby="made-t">
          <div className="head">
            <h2 id="made-t">What Mesis made from one drawing.</h2>
            <p>The sprout drawing went in. These files came out, exactly as exported: mockups in every colorway, print files and an eleven-page tech pack.</p>
          </div>
          <ol className="sheet">
            {OUT.map(([f, w, h, t, c]) => <li key={f}><div className="frame"><img src={`/img/${f}`} alt="" width={w} height={h} loading="lazy" /></div><b>{t}</b><span>{c}</span></li>)}
          </ol>
        </section>

        <section className="sec rows" aria-label="Features">
          <div className="row">
            <Demo label="Mesis in use: a sprout drawing is added to a tee, the tee is turned to three-quarter and to the back, six colorways are switched, then the design moves to a hoodie" />
            <div>
              <h3>See it before it's printed.</h3>
              <p>Drag the garment round, zoom in on a seam, check the back. Artwork can be printed, stitched or puffed: puff, high-density, foil, glitter, flock, cracked print, flat and 3D embroidery, on jersey, French terry, corduroy, denim, nylon or leather.</p>
            </div>
          </div>
          <div className="row">
            <table className="sizes">
              <caption>Sprout Tee, in cm, as Mesis graded it. Sample size M in bold.</caption>
              <colgroup><col /><col /><col /><col /><col /><col /></colgroup>
              <thead><tr><th scope="col"><span className="sr">Measurement</span></th>{SIZES.map(s => <th key={s} scope="col" className={s === 'M' ? 'base' : undefined}>{s}</th>)}</tr></thead>
              <tbody>{POM.map(([n, v]) => <tr key={n}><th scope="row">{n}</th>{v.map((x, i) => <td key={i} className={i === 1 ? 'base' : undefined}>{x}</td>)}</tr>)}</tbody>
            </table>
            <div>
              <h3>Real sizes, so prints land where you expect.</h3>
              <p>Every garment is cut from a sewing pattern at real measurements and graded from S to 2XL. Placements are measured from the neck seam, the way a factory does, and Mesis checks that your file is sharp enough to print at its size.</p>
            </div>
          </div>
          <div className="pair">
            <div>
              <h3>Free, and it stays on your computer.</h3>
              <p>No account, no subscription, no watermark on the mockups. Mesis runs on your own machine, so your artwork is never uploaded anywhere. The code is open on GitHub.</p>
            </div>
            <div>
              <h3>Team orders.</h3>
              <p>Add a list of names and numbers and Mesis makes one picture and print file for each player, and warns you about repeated numbers and missing sizes.</p>
            </div>
          </div>
        </section>

        <section id="garments" className="sec" aria-labelledby="g-t">
          <div className="head"><h2 id="g-t">17 garments to start from.</h2></div>
          {GROUPS.map(([g, items]) => (
            <div className="group" key={g}>
              <h3>{g}</h3>
              <ul>{items.map(([k, n]) => <li key={k}><img src={`/img/garments/${k}.webp`} alt="" width="192" height="168" loading="lazy" /><span>{n}</span></li>)}</ul>
            </div>
          ))}
        </section>

        <section id="techpack" className="sec" aria-labelledby="t-t">
          <div className="head">
            <h2 id="t-t">A tech pack your factory can make from.</h2>
            <p>Technical drawing, artwork placements, graded measurements, construction, bill of materials and colorways, eleven pages in all. Every page can be edited before you export it. These pages are the Sprout Tee's.</p>
          </div>
          <PackTabs />
        </section>

        <section id="faq" className="sec" aria-labelledby="f-t">
          <div className="head"><h2 id="f-t">Questions</h2></div>
          <div className="faq">{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
        </section>

        <section className="end" aria-labelledby="end-t">
          <h2 id="end-t">Put your next design on a garment.</h2>
          <div className="actions"><Download /><a className="btn plain" href={REPO}>View on GitHub</a></div>
          <Others />
        </section>
      </main>

      <footer className="foot">
        <span><img src="/img/mesis.png" alt="" width="20" height="20" />Mesis 1.0. Designs and exports you make with it are yours.</span>
        <span><a href={REPO}>GitHub</a><a href={`${REPO}/releases`}>Releases</a><a href="https://kaluroos.me">kaluroos.me</a></span>
      </footer>
    </>
  )
}
