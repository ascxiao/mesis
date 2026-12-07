'use client'
import {useEffect, useRef, useState} from 'react'

// Mesis's own tee model and its printable-panel map; the art is placed the way the app places it: cm from the neck seam
const NECK = 12.8      // the tee's neck seam sits this far below the front panel's origin
const COLORS = [['Jet Black', '#2b2a2c'], ['Egret', '#f2ece1'], ['Navy Blazer', '#2e3441'], ['Sage', '#a9b49a']]

/** the hero: a real 3D tee you move around yourself, blank on one side of the handle and printed on the other, with a panel and drag and drop for your own art */
export function Studio() {
  const stage = useRef(null), api = useRef(null)
  const [split, setSplit] = useState(42), [ready, setReady] = useState(false), [failed, setFailed] = useState(false), [over, setOver] = useState(false)
  const [color, setColor] = useState(0), [w, setW] = useState(14), [top, setTop] = useState(7), [dx, setDx] = useState(0), [art, setArt] = useState(null), [name, setName] = useState('')
  const live = useRef({}); live.current = {w, top, dx, art}

  useEffect(() => {
    let stop = false, raf = 0
    ;(async () => {
      try {
        const THREE = await import('three'), {GLTFLoader} = await import('three/addons/loaders/GLTFLoader.js'), {OrbitControls} = await import('three/addons/controls/OrbitControls.js'), {RoomEnvironment} = await import('three/addons/environments/RoomEnvironment.js'), {MeshBVH, acceleratedRaycast} = await import('three-mesh-bvh')
        const [gltf, meta, sprout] = await Promise.all([new GLTFLoader().loadAsync('/3d/tee.glb'), fetch('/3d/tee.json').then(r => r.json()), loadImage('/3d/sprout.png')])
        if (stop) return
        const el = stage.current, r = new THREE.WebGLRenderer({antialias: true}); r.setPixelRatio(Math.min(devicePixelRatio, 1.5)); r.toneMapping = THREE.NeutralToneMapping; r.setClearColor('#f5f5f2')
        el.prepend(r.domElement)
        const s = new THREE.Scene(); s.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), .04).texture; s.environmentIntensity = .5
        const cam = new THREE.PerspectiveCamera(24, 1, .05, 20); s.add(cam)
        const key = new THREE.DirectionalLight('#fff', 2.2), rim = new THREE.DirectionalLight('#fff', .9), aim = new THREE.Object3D()
        key.position.set(-1.8, 1.5, 0); rim.position.set(1.6, .7, -4.8); aim.position.set(0, 0, -2.2); cam.add(key, rim, aim); key.target = rim.target = aim
        const g = gltf.scene; s.add(g)
        const box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3())
        const o = new OrbitControls(cam, r.domElement); o.target.copy(c); o.enableDamping = true; o.dampingFactor = .12; o.enablePan = false; o.minPolarAngle = .12 * Math.PI; o.maxPolarAngle = .88 * Math.PI
        const d = size.y * 1.18 / 2 / Math.tan(THREE.MathUtils.degToRad(12)); cam.position.set(c.x, c.y + size.y * .04, c.z + d); o.minDistance = d * .35; o.maxDistance = d * 1.5

        // two pattern maps, blank and printed; one draw: the shader picks the map by which side of the handle a pixel is on
        const N = Math.min(2048, r.capabilities.maxTextureSize), A = meta.atlas_cm, k = N / A, front = meta.panels.front
        const mk = () => { const cv = Object.assign(document.createElement('canvas'), {width: N, height: N}); return {cv, x: cv.getContext('2d'), tex: Object.assign(new THREE.CanvasTexture(cv), {flipY: false, anisotropy: 8, colorSpace: THREE.SRGBColorSpace})} }
        const blank = mk(), printed = mk(), U = {map2: {value: printed.tex}, splitX: {value: 0}}
        const fabric = [], tinted = [], hits = []
        g.traverse(m => {
          if (!m.isMesh) return
          const M = m.material
          if (/^(Fabric|Rib)$/.test(M.name)) {
            M.map = blank.tex; M.color.set('#fff'); fabric.push(M)
            M.onBeforeCompile = sh => { Object.assign(sh.uniforms, U); sh.fragmentShader = 'uniform sampler2D map2; uniform float splitX;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#ifdef USE_MAP\n vec4 sampledDiffuseColor = gl_FragCoord.x < splitX ? texture2D(map, vMapUv) : texture2D(map2, vMapUv);\n diffuseColor *= sampledDiffuseColor;\n#endif') }
            M.needsUpdate = true
          } else if (/^(Inside|InsideRib|Thread)$/.test(M.name)) tinted.push(M)
          if (M.name === 'Fabric') hits.push(m)
        })
        let dirty = true, wantArt = true, wantBase = true, hex = COLORS[0][1], splitF = .42
        const paintBase = () => { blank.x.fillStyle = hex; blank.x.fillRect(0, 0, N, N); blank.tex.needsUpdate = true; for (const M of tinted) M.color.set(hex) }
        const paintArt = () => {
          const {w, top, dx, art} = live.current, img = art || sprout, x = printed.x, h = w * img.height / img.width, [a, b, cc, dd] = front.bbox_cm, m = .9
          x.fillStyle = hex; x.fillRect(0, 0, N, N)
          x.save(); x.beginPath(); x.rect((a - m) * k, N - (dd + m) * k, (cc - a + 2 * m) * k, (dd - b + 2 * m) * k); x.clip()
          x.translate(front.offset_cm[0] * k, N - front.offset_cm[1] * k); x.imageSmoothingQuality = 'high'
          x.drawImage(img, (dx - w / 2) * k, (NECK + top) * k, w * k, h * k); x.restore(); printed.tex.needsUpdate = true
        }
        const fit = () => { const W = el.clientWidth, H = el.clientHeight; r.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); dirty = true }
        new ResizeObserver(fit).observe(el); fit()
        let seen = true; new IntersectionObserver(e => { seen = e[0].isIntersecting }).observe(el)
        o.addEventListener('change', () => { dirty = true })
        const loop = () => {
          raf = requestAnimationFrame(loop); if (!seen) return
          if (wantBase) { wantBase = false; paintBase(); dirty = true }
          if (wantArt) { wantArt = false; paintArt(); dirty = true }
          o.update(); if (!dirty) return; dirty = false
          U.splitX.value = r.domElement.width * splitF; r.render(s, cam)
        }

        // drag the art on the shirt: find where the pointer meets the front panel, in cm
        THREE.Mesh.prototype.raycast = acceleratedRaycast
        const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); ray.firstHitOnly = true
        const idle = window.requestIdleCallback || (f => setTimeout(f, 200)); idle(() => { for (const m of hits) m.geometry.boundsTree = new MeshBVH(m.geometry) })
        const onFront = e => {
          const b = r.domElement.getBoundingClientRect(); ndc.set((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1); ray.setFromCamera(ndc, cam)
          const h = ray.intersectObjects(hits, false)[0]; if (!h?.uv) return null
          const ax = h.uv.x * A, ay = A - h.uv.y * A, [a, b0, cc, dd] = front.bbox_cm
          return ax > a && ax < cc && ay > b0 && ay < dd ? {x: ax - front.offset_cm[0], y: front.offset_cm[1] - ay} : null      // x right, y down from the panel origin
        }
        const onArt = p => { if (!p) return false; const {w, top, dx, art} = live.current, img = art || sprout, h = w * img.height / img.width; return Math.abs(p.x - dx) < w / 2 && p.y > NECK + top && p.y < NECK + top + h }
        let grab = null
        r.domElement.addEventListener('pointerdown', e => { const p = onFront(e); if (!onArt(p)) return; grab = {p, dx: live.current.dx, top: live.current.top}; o.enabled = false; r.domElement.setPointerCapture(e.pointerId) })
        r.domElement.addEventListener('pointermove', e => {
          if (!grab) { r.domElement.style.cursor = e.buttons ? '' : onArt(onFront(e)) ? 'move' : ''; return }
          const p = onFront(e); if (!p) return
          api.current.moved(Math.round((grab.dx + p.x - grab.p.x) * 2) / 2, Math.max(0, Math.round((grab.top + p.y - grab.p.y) * 2) / 2))
        })
        const release = () => { if (grab) { grab = null; o.enabled = true } }
        r.domElement.addEventListener('pointerup', release); r.domElement.addEventListener('pointercancel', release)

        api.current = {color: v => { hex = v; wantBase = wantArt = true }, art: () => { wantArt = true }, split: v => { splitF = v; dirty = true }, moved: () => {}}
        loop(); setReady(true)
      } catch (e) { console.error(e); setFailed(true) }
    })()
    return () => { stop = true; cancelAnimationFrame(raf) }
  }, [])

  // repaint on the next frame whenever something changes (several changes in one frame cost one paint)
  useEffect(() => { if (api.current) api.current.moved = (x, t) => { setDx(x); setTop(t) } }, [ready])
  useEffect(() => { api.current?.color(COLORS[color][1]) }, [ready, color])
  useEffect(() => { api.current?.art() }, [ready, w, top, dx, art])
  useEffect(() => { api.current?.split(split / 100) }, [ready, split])

  const drag = e => {
    const el = stage.current, move = ev => { const b = el.getBoundingClientRect(); setSplit(Math.min(100, Math.max(0, (ev.clientX - b.left) / b.width * 100))) }
    e.currentTarget.setPointerCapture(e.pointerId); move(e)
    const t = e.currentTarget, up = () => { t.removeEventListener('pointermove', move); t.removeEventListener('pointerup', up) }
    t.addEventListener('pointermove', move); t.addEventListener('pointerup', up)
  }
  const pick = async f => { setOver(false); if (!f || !f.type.startsWith('image/')) return; const url = URL.createObjectURL(f); try { setArt(await loadImage(url)); setName(f.name); setDx(0); setSplit(s => Math.min(s, 42)) } catch {} }
  const files = e => [...(e.dataTransfer?.types || [])].includes('Files')

  return (
    <section className={over ? 'studio over' : 'studio'} aria-label="Try Mesis with your own art"
      onDragEnter={e => { if (files(e)) { e.preventDefault(); setOver(true) } }} onDragOver={e => { if (files(e)) e.preventDefault() }}
      onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(false) }} onDrop={e => { e.preventDefault(); pick(e.dataTransfer.files[0]) }}>
      <div ref={stage} className={ready ? 'stage on' : 'stage'} style={{'--x': `${split}%`}}>
        <img className="still" src="/img/spin/00.webp" alt="The sprout drawing on a black Mesis tee" width="1350" height="900" />
        <span className="tag l" aria-hidden="true">Blank</span><span className="tag r" aria-hidden="true">With your art</span>
        <span className="split" onPointerDown={drag} aria-hidden="true"><span className="knob"><svg viewBox="0 0 24 24"><path d="M9 6l-6 6 6 6M15 6l6 6-6 6" /></svg></span></span>
        <input className="sr" type="range" min="0" max="100" value={Math.round(split)} onChange={e => setSplit(+e.target.value)} aria-label="Compare the blank tee with the printed tee" />
        <p className="turnhint" aria-hidden="true">{failed ? '3D could not load on this device' : ready ? 'Drag to turn, scroll to zoom, drag the art to move it' : 'Loading 3D…'}</p>
        <div className="dropzone" aria-hidden="true"><span>Drop your artwork on the shirt</span></div>
      </div>
      <div className="panel">
        <h2>Try it with your art</h2>
        <label className="drop"><input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={e => pick(e.target.files[0])} /><b>{name ? 'Change artwork' : 'Add your artwork'}</b><span>{name || 'or drag and drop it here or on the shirt'}</span></label>
        <p className="note">A PNG with a transparent background works best. Your file stays in your browser.</p>
        <fieldset><legend>Color</legend><div className="sw">{COLORS.map(([n, hex], i) => <button key={n} type="button" aria-pressed={i === color} title={n} aria-label={n} style={{'--c': hex}} onClick={() => setColor(i)} />)}<span className="more">More colors in the app</span></div></fieldset>
        <label className="range"><span>Width <output>{w} cm</output></span><input type="range" min="4" max="30" value={w} onChange={e => setW(+e.target.value)} /></label>
        <label className="range"><span>Below the neck seam <output>{top} cm</output></span><input type="range" min="0" max="30" step="0.5" value={top} onChange={e => setTop(+e.target.value)} /></label>
        {(art || dx || top !== 7 || w !== 14) ? <button type="button" className="link" onClick={() => { setArt(null); setName(''); setDx(0); setTop(7); setW(14) }}>Start over with the sprout</button> : null}
      </div>
    </section>
  )
}

const loadImage = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src })
