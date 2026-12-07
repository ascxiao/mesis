'use client'
import {useEffect, useRef, useState} from 'react'

// Mesis's own tee model and its printable-panel map; the art is placed the way the app places it: cm from the neck seam
const NECK = 12.8      // the tee's neck seam sits this far below the front panel's origin
const COLORS = [['Jet Black', '#2b2a2c'], ['Egret', '#f2ece1'], ['Navy Blazer', '#2e3441'], ['Sage', '#a9b49a']]

/** the hero: a real 3D tee you can turn, blank on one side of the handle and printed on the other, with a panel to put your own art on it */
export function Studio() {
  const stage = useRef(null), api = useRef(null)
  const [split, setSplit] = useState(42), [ready, setReady] = useState(false), [failed, setFailed] = useState(false)
  const [color, setColor] = useState(0), [w, setW] = useState(14), [top, setTop] = useState(7), [art, setArt] = useState(null), [name, setName] = useState('')

  useEffect(() => {
    let stop = false, raf = 0
    ;(async () => {
      try {
        const THREE = await import('three'), {GLTFLoader} = await import('three/addons/loaders/GLTFLoader.js'), {OrbitControls} = await import('three/addons/controls/OrbitControls.js'), {RoomEnvironment} = await import('three/addons/environments/RoomEnvironment.js')
        const [gltf, meta, sprout] = await Promise.all([new GLTFLoader().loadAsync('/3d/tee.glb'), fetch('/3d/tee.json').then(r => r.json()), loadImage('/3d/sprout.png')])
        if (stop) return
        const el = stage.current, r = new THREE.WebGLRenderer({antialias: true}); r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.toneMapping = THREE.NeutralToneMapping; r.setClearColor('#f5f5f2')
        el.prepend(r.domElement)
        const s = new THREE.Scene(); s.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), .04).texture; s.environmentIntensity = .42
        const cam = new THREE.PerspectiveCamera(24, 1, .05, 20); s.add(cam)
        const key = new THREE.DirectionalLight('#fff', 2.2), rim = new THREE.DirectionalLight('#fff', .9), aim = new THREE.Object3D()
        key.position.set(-1.8, 1.5, 0); rim.position.set(1.6, .7, -4.8); aim.position.set(0, 0, -2.2); cam.add(key, rim, aim); key.target = rim.target = aim
        const g = gltf.scene; s.add(g)
        const box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3())
        const o = new OrbitControls(cam, r.domElement); o.target.copy(c); o.enableDamping = true; o.dampingFactor = .12; o.enablePan = false; o.minPolarAngle = Math.PI * .3; o.maxPolarAngle = Math.PI * .62
        const d = size.y * 1.18 / 2 / Math.tan(THREE.MathUtils.degToRad(12)); cam.position.set(c.x, c.y + size.y * .04, c.z + d); o.minDistance = d * .45; o.maxDistance = d * 1.4
        o.autoRotate = !matchMedia('(prefers-reduced-motion: reduce)').matches; o.autoRotateSpeed = 1.6; o.addEventListener('start', () => { o.autoRotate = false })
        // two pattern maps: the blank tee and the printed one
        const N = Math.min(4096, r.capabilities.maxTextureSize), k = N / meta.atlas_cm, mk = () => { const cv = Object.assign(document.createElement('canvas'), {width: N, height: N}); return {cv, tex: Object.assign(new THREE.CanvasTexture(cv), {flipY: false, anisotropy: 8, colorSpace: THREE.SRGBColorSpace})} }
        const blank = mk(), printed = mk(), front = meta.panels.front
        const mats = []; g.traverse(m => {
          if (!m.isMesh) return
          if (/^(Fabric|Inside|Rib|InsideRib)$/.test(m.material.name)) { const a = m.material, b = new THREE.MeshPhysicalMaterial(); THREE.MeshStandardMaterial.prototype.copy.call(b, a); b.name = a.name; b.sheen = 1; b.sheenRoughness = .5; m.material = b }
          mats.push(m.material)
        })
        const fuzz = hex => { const q = new THREE.Color(hex), t = Math.max(q.r, q.g, q.b, .004), f = Math.max(0, 1 - q.getHSL({}).l / .5) ** 2 * .13; return q.multiplyScalar(1 / t).lerp(new THREE.Color('#fff'), t < .02 ? 1 : .3).multiplyScalar(f) }      // dark cotton still catches light on its fuzz
        let split = .42, dirty = true
        const paint = ({hex, img, w, top}) => {
          for (const [t, withArt] of [[blank, false], [printed, true]]) {
            const x = t.cv.getContext('2d'); x.fillStyle = hex; x.fillRect(0, 0, N, N)
            if (withArt && img) {
              const h = w * img.height / img.width, [a, b, cc, dd] = front.bbox_cm, m = .9
              x.save(); x.beginPath(); x.rect((a - m) * k, N - (dd + m) * k, (cc - a + 2 * m) * k, (dd - b + 2 * m) * k); x.clip()
              x.translate(front.offset_cm[0] * k, N - front.offset_cm[1] * k); x.imageSmoothingQuality = 'high'
              x.drawImage(img, -w * k / 2, (NECK + top) * k, w * k, h * k); x.restore()
            }
            t.tex.needsUpdate = true
          }
          for (const M of mats) { if (/^(Fabric|Rib)$/.test(M.name)) M.color.set('#fff'); else M.color.set(hex); if (M.sheenColor) M.sheenColor.copy(fuzz(hex)) }
          dirty = true
        }
        const setMap = t => { for (const M of mats) if (/^(Fabric|Rib)$/.test(M.name) && M.map !== t.tex) { M.map = t.tex; M.needsUpdate = true } }
        const fit = () => { const W = el.clientWidth, H = el.clientHeight; r.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); dirty = true }
        new ResizeObserver(fit).observe(el); fit()
        let seen = true; new IntersectionObserver(e => { seen = e[0].isIntersecting }).observe(el)
        const loop = () => {
          raf = requestAnimationFrame(loop); if (!seen) return
          if (o.update() || o.autoRotate) dirty = true
          if (!dirty) return; dirty = false
          const W = r.domElement.width, H = r.domElement.height, sx = Math.round(W * split)
          r.setScissorTest(true)
          setMap(blank); r.setScissor(0, 0, sx, H); r.setViewport(0, 0, W, H); r.render(s, cam)
          setMap(printed); r.setScissor(sx, 0, W - sx, H); r.render(s, cam)
          r.setScissorTest(false)
        }
        api.current = {paint, sprout, split: v => { split = v; dirty = true }}
        loop(); setReady(true)
      } catch (e) { console.error(e); setFailed(true) }
    })()
    return () => { stop = true; cancelAnimationFrame(raf) }
  }, [])

  // repaint whenever a control changes
  useEffect(() => { const a = api.current; if (a) a.paint({hex: COLORS[color][1], img: art || a.sprout, w, top}) }, [ready, color, w, top, art])
  useEffect(() => { api.current?.split(split / 100) }, [ready, split])

  const drag = e => {
    const el = stage.current, move = ev => { const b = el.getBoundingClientRect(); setSplit(Math.min(100, Math.max(0, (ev.clientX - b.left) / b.width * 100))) }
    e.currentTarget.setPointerCapture(e.pointerId); move(e)
    const up = () => { e.target.removeEventListener('pointermove', move); e.target.removeEventListener('pointerup', up) }
    e.target.addEventListener('pointermove', move); e.target.addEventListener('pointerup', up)
  }
  const pick = async f => { if (!f || !f.type.startsWith('image/')) return; const url = URL.createObjectURL(f); try { setArt(await loadImage(url)); setName(f.name); setSplit(s => Math.min(s, 42)) } catch {} }

  return (
    <section className="studio" aria-label="Try Mesis with your own art" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); pick(e.dataTransfer.files[0]) }}>
      <div ref={stage} className={ready ? 'stage on' : 'stage'} style={{'--x': `${split}%`}}>
        <img className="still" src="/img/spin/00.webp" alt="The sprout drawing on a black Mesis tee" width="1350" height="900" />
        <span className="tag l" aria-hidden="true">Blank</span><span className="tag r" aria-hidden="true">With your art</span>
        <span className="split" onPointerDown={drag} aria-hidden="true"><span className="knob"><svg viewBox="0 0 24 24"><path d="M9 6l-6 6 6 6M15 6l6 6-6 6" /></svg></span></span>
        <input className="sr" type="range" min="0" max="100" value={Math.round(split)} onChange={e => setSplit(+e.target.value)} aria-label="Compare the blank tee with the printed tee" />
        <p className="turnhint" aria-hidden="true">{failed ? '3D could not load on this device' : ready ? 'Drag to turn' : 'Loading 3D…'}</p>
      </div>
      <div className="panel">
        <h2>Try it with your art</h2>
        <label className="drop"><input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={e => pick(e.target.files[0])} /><b>{name ? 'Change artwork' : 'Add your artwork'}</b><span>{name || 'or drop a file here'}</span></label>
        <p className="note">A PNG with a transparent background works best. Your file stays in your browser.</p>
        <fieldset><legend>Color</legend><div className="sw">{COLORS.map(([n, hex], i) => <button key={n} type="button" aria-pressed={i === color} title={n} aria-label={n} style={{'--c': hex}} onClick={() => setColor(i)} />)}</div></fieldset>
        <label className="range"><span>Width <output>{w} cm</output></span><input type="range" min="4" max="30" value={w} onChange={e => setW(+e.target.value)} /></label>
        <label className="range"><span>Below the neck seam <output>{top} cm</output></span><input type="range" min="2" max="24" value={top} onChange={e => setTop(+e.target.value)} /></label>
        {art && <button type="button" className="link" onClick={() => { setArt(null); setName('') }}>Back to the sprout</button>}
      </div>
    </section>
  )
}

const loadImage = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src })
