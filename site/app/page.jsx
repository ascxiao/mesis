import {Demo, Download, Placement, REPO} from './client'

const GARMENTS = [['tee', 'Tee'], ['tee_oversized', 'Oversized tee'], ['longsleeve', 'Long sleeve'], ['tank', 'Tank'], ['polo', 'Polo'], ['crewneck', 'Crewneck'], ['hoodie', 'Hoodie'], ['windbreaker', 'Windbreaker'], ['bomber', 'Bomber'], ['varsity', 'Varsity'], ['coach', 'Coach jacket'], ['denim_jacket', 'Denim jacket'], ['cap', 'Cap'], ['socks', 'Socks'], ['lanyard', 'Lanyard, one hook'], ['lanyard_double', 'Lanyard, two hooks'], ['lanyard_detach', 'Lanyard, detachable']]

const EXPORTS = [
  ['Mockups', 'Front, back, both sides, three-quarter and three-quarter back, on any background or transparent', 'PNG, JPG'],
  ['Store sizes', 'Cropped for Shopify, Etsy, Amazon, Instagram and Stories', 'PNG, JPG'],
  ['Turntable', 'A 6 second turn of the garment for listings and posts', 'MP4'],
  ['Print files', 'Each artwork at its real size, 300 DPI', 'PNG'],
  ['Tech pack', 'Technical drawing, placements from the neck seam, graded measurements, construction, bill of materials, colorways. Every page can be edited first', 'PDF, CSV'],
  ['Team orders', 'One picture and print file per name and number, with checks for repeated numbers and missing sizes', 'PNG'],
  ['Your design', 'Open it again later and keep working', '.mes'],
]

// the Overcast hoodie's measurement page, as Mesis exported it (cm, garment laid flat)
const SIZES = ['S', 'M', 'L', 'XL', '2XL']
const POM = [
  ['G', 'Body length', 'High shoulder point straight down to hem edge', 1.5, [68.5, 71, 73.5, 76, 78.5]],
  ['H', 'Chest width', '2.5 cm below armhole, edge to edge', 1, [53, 58, 63, 68, 73]],
  ['I', 'Body width at waistband', 'Edge to edge, just above the waistband seam', 1, [50, 55, 60, 65, 70]],
  ['J', 'Shoulder width', 'Shoulder seam point to shoulder seam point', 1, [49.5, 52, 54.5, 57, 59.5]],
  ['K', 'Sleeve length', 'Shoulder seam point to sleeve edge, cuff included', 1, [59.7, 61, 62.3, 63.6, 64.9]],
  ['M', 'Sleeve width', 'At underarm, square to sleeve center line', 0.7, [21, 22.5, 24, 25.5, 27]],
  ['P', 'Hood height', 'Neck seam to top, along front edge', 0.7, [36.5, 37, 37.5, 38, 38.5]],
  ['R', 'Pocket width', 'At bottom edge', 0.5, [34.4, 35, 35.6, 36.2, 36.8]],
]

const PAGES = [['placement', 'Placement: Front'], ['summary', 'Summary'], ['drawing', 'Technical drawing'], ['colorways', 'Colorways'], ['measurements', 'Measurements']]

const WAYS = [['sycamore', 'Sycamore', '19-5917 TCX', '#1F3A2A'], ['oatmeal', 'Oatmeal', '13-0401 TCX', '#CBC3B4'], ['jet-black', 'Jet Black', '19-0303 TCX', '#2B2A2C']]

const FAQ = [
  ['Is it really free?', 'Yes. No account, no watermark, no trial. The code is on GitHub for anyone to read and change.'],
  ['Does it use AI?', 'No generative AI. You place your own artwork on 3D garments built from sewing patterns at real measurements. Nothing is generated.'],
  ['Where does my artwork go?', 'Nowhere. Mesis runs on your computer and your files stay there.'],
  ['Windows says the publisher is unknown', <>The installer is not code-signed yet. Choose <b>More info</b>, then <b>Run anyway</b>.</>],
  ['My Mac says it could not verify Mesis', <>It is not notarized by Apple yet. Click <b>Done</b>, open System Settings, Privacy &amp; Security, and click <b>Open Anyway</b>. On macOS 14 or earlier, right-click the app and choose <b>Open</b>.</>],
  ['What computer do I need?', 'Windows or a Mac (Apple silicon or Intel) with a decent graphics chip, since the 3D runs on your computer. On Linux, run it in the browser with Docker.'],
]

function Sheet({id, title, page, children, className = ''}) {
  return (
    <section id={id} className={`sheet ${className}`} aria-labelledby={`${id}-t`}>
      <header className="sh"><h2 id={`${id}-t`}>{title}</h2><span>Mesis 1.0</span></header>
      {children}
      <footer className="sf"><span>7 Dec 2026 · Free and open source</span><span>Page {page} of 7</span></footer>
    </section>
  )
}

export default function Home() {
  return (
    <>
      <nav className="top" aria-label="Main">
        <a className="brand" href="#"><img src="/img/mesis.png" alt="" width="28" height="28" />Mesis</a>
        <a href="#colorways">Colorways</a><a href="#garments">Garments</a><a href="#exports">Exports</a><a href="#techpack">Tech pack</a><a href="#confirm">Questions</a>
        <a className="gh" href={REPO}>GitHub</a>
      </nav>

      <main>
        <section className="sheet first" aria-labelledby="title">
          <div className="tb">
            <div className="cell name">
              <p className="mark">MESIS</p>
              <h1 id="title">Your design on real 3D garments.</h1>
              <p className="lede">Put your own artwork on a tee, hoodie, polo, cap and more, then export mockups, print files and a tech pack a factory can make from. No generative AI.</p>
            </div>
            <dl className="fields">
              <div><dt>Garments</dt><dd><b>17</b>at real measurements</dd></div>
              <div><dt>Exports</dt><dd><b>Mockups</b>print files and a tech pack</dd></div>
              <div><dt>Price</dt><dd><b>Free</b>and open source</dd></div>
              <div><dt>Runs on</dt><dd><b>Windows, Mac</b>or a browser</dd></div>
            </dl>
            <div className="cell ok"><span className="k">Approved</span><Download big /></div>
          </div>

          <div className="spec">
            <h2 className="sub">Placement: Front</h2>
            <Placement>
            <div className="table">
              <p className="item"><span className="disc">1</span>overcast-wordmark</p>
              <dl>
                <dt>Size</dt><dd>24 cm (9.45 in) wide<br />9 cm (3.54 in) high</dd>
                <dt>Top edge</dt><dd>5.5 cm (2.17 in) below neck seam, on the center line</dd>
                <dt>Rotation</dt><dd>None</dd>
                <dt>Method</dt><dd className="red">To confirm</dd>
                <dt>Resolution</dt><dd>63 DPI at size <span className="red">too low</span></dd>
              </dl>
              <p className="hint">Mesis measures every placement from the neck seam, the way a factory does, and tells you when a file is too small to print well.</p>
            </div>
            </Placement>
          </div>
          <footer className="sf"><span>7 Dec 2026 · Sample size M</span><span>Page 1 of 7</span></footer>
        </section>

        <Sheet id="views" title="3D views" page="2">
          <div className="views">
            <Demo label="Mesis in use: a sprout drawing is added to a tee, the tee is turned to three-quarter and to the back, six colorways are switched, then the design moves to a hoodie" />
            <div className="views-t">
              <p className="big">Drag the garment round, in close and to the back. What you see is your artwork printed, stitched or puffed on real fabric.</p>
              <ul className="plain">
                <li><b>Artwork and text</b> on a flat panel or right on the 3D garment, in cm or inches, with 25 fonts, arched text, repeats and all-over prints.</li>
                <li><b>Finishes:</b> puff, high-density, foil, glitter, flock, cracked print, flat and 3D embroidery.</li>
                <li><b>Fabrics and washes:</b> jersey, French terry, corduroy, denim, nylon, leather; tie-dye, acid and stone washes.</li>
                <li><b>Colorways:</b> keep several sets of colors per design. Mesis warns when artwork would disappear on one of them.</li>
              </ul>
            </div>
          </div>
        </Sheet>

        <Sheet id="colorways" title="Colorways" page="3">
          <ul className="cw">
            {WAYS.map(([k, n, c, h]) => <li key={k}><img src={`/img/overcast-${k}.webp`} alt={`Overcast hoodie in ${n}`} width="1400" height="1382" loading="lazy" /><p><span className="chip" style={{background: h}} /><b>{n}</b><span>{c} · {h}</span></p></li>)}
          </ul>
          <p className="hint">Keep as many sets of colors per design as you like. Placement and sizes stay the same in every colorway, and Mesis warns you when artwork would disappear on one of them, like light ink on a light body.</p>
        </Sheet>

        <Sheet id="garments" title="Garments" page="4">
          <p className="intro">Seventeen garments, each built from a sewing pattern at real measurements, so your artwork lands at its real size.</p>
          <ol className="bom">
            {GARMENTS.map(([k, n], i) => <li key={k}><span className="code">{String.fromCharCode(65 + i)}</span><img src={`/img/garments/${k}.webp`} alt="" width="192" height="168" loading="lazy" /><span>{n}</span></li>)}
          </ol>
        </Sheet>

        <Sheet id="exports" title="Exports" page="5">
          <table className="t">
            <thead><tr><th scope="col">Item</th><th scope="col">What you get</th><th scope="col">Format</th></tr></thead>
            <tbody>{EXPORTS.map(([a, b, c]) => <tr key={a}><th scope="row">{a}</th><td>{b}</td><td className="fmt">{c}</td></tr>)}</tbody>
          </table>
        </Sheet>

        <Sheet id="techpack" title="Tech pack" page="6">
          <p className="intro">Every design comes with a tech pack. These are pages from the Overcast hoodie's, exactly as Mesis exported them.</p>
          <ul className="pages">
            {PAGES.map(([k, n]) => <li key={k}><a href={`/img/pack-${k}.webp`}><img src={`/img/pack-${k}.webp`} alt={`Tech pack page: ${n}`} width="1600" height="1131" loading="lazy" /></a><span>{n}</span></li>)}
          </ul>
          <h3 className="sub">Measurements</h3>
          <div className="scroll">
            <table className="t pom">
              <thead><tr><th scope="col" colSpan="2">Point of measure</th><th scope="col" className="how">How to measure</th><th scope="col" className="n">Tol. ±</th>{SIZES.map(s => <th key={s} scope="col" className={s === 'M' ? 'n base' : 'n'}>{s}</th>)}</tr></thead>
              <tbody>{POM.map(([c, n, h, t, v]) => <tr key={c}><td className="code">{c}</td><th scope="row">{n}</th><td className="how">{h}</td><td className="n">{t}</td>{v.map((x, i) => <td key={i} className="n">{x}</td>)}</tr>)}</tbody>
            </table>
          </div>
          <p className="hint">Centimeters, garment laid flat. Sample size underlined. Graded for every size, and also saved as a CSV.</p>
        </Sheet>

        <Sheet id="confirm" title="Still to confirm" page="7">
          <dl className="faq">{FAQ.map(([q, a]) => <div key={q}><dt>{q}</dt><dd>{a}</dd></div>)}</dl>
          <div className="tb signoff">
            <div className="cell name"><p className="big">Your next design, on a real garment.</p><p className="lede">Mockups for the store, print files for the printer, a tech pack for the factory.</p></div>
            <dl className="fields">
              <div><dt>Version</dt><dd><b>1.0</b>released 7 Dec 2026</dd></div>
              <div><dt>Price</dt><dd><b>Free</b>and open source</dd></div>
            </dl>
            <div className="cell ok"><span className="k">Approved</span><Download big /></div>
          </div>
          <table className="t rev">
            <thead><tr><th scope="col">Rev</th><th scope="col">Date</th><th scope="col">Change</th></tr></thead>
            <tbody><tr><td>1.0</td><td>7 Dec 2026</td><td>First release, for Windows and Mac</td></tr></tbody>
          </table>
        </Sheet>
      </main>

      <footer className="foot"><img src="/img/mesis.png" alt="" width="20" height="20" />Mesis. Designs and exports you make with it are yours. <a href={REPO}>Source on GitHub</a> · <a href="https://kaluroos.me">kaluroos.me</a></footer>
    </>
  )
}
