import * as THREE from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {MeshBVH, acceleratedRaycast} from 'three-mesh-bvh'
import {png} from './png.js'
import {surfaceNormals, SURFACES} from './cloth.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'

export const VIEWS = {front: 0, back: 180, left: 90, right: -90, 'three-quarter': 28, 'three-quarter back': 205}   // left = wearer's left
// print textures are uploaded without sRGB conversion (see app.js), so decode here
const decode = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', THREE.ShaderChunk.map_fragment.replace('diffuseColor *= sampledDiffuseColor;', 'diffuseColor *= sRGBTransferEOTF(sampledDiffuseColor);')) }
/** print finishes: rough / metal / cover in fxA, height / sparkle / retro in fxB (see finish.js) */
const FX = {fxA: {value: null}, fxB: {value: null}, fxOn: {value: 0}, fxCm: {value: 100}}
const blank1 = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank1.needsUpdate = true; FX.fxA.value = FX.fxB.value = blank1
const finishes = sh => {
  Object.assign(sh.uniforms, FX); decode(sh)
  sh.fragmentShader = sh.fragmentShader.replace('void main() {', `uniform sampler2D fxA, fxB; uniform float fxOn, fxCm; float fxC = 0., fxG = 0.;
    vec3 fxHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yxx) * q.zyx); }
    float fxNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(fxHash(i).x, fxHash(i + vec2(1., 0.)).x, f.x), mix(fxHash(i + vec2(0., 1.)).x, fxHash(i + 1.).x, f.x), f.y); }
    void main() {`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    #ifdef USE_MAP
    if (fxOn > .5) {
      vec2 fu = vMapUv, dx = dFdx(fu), dy = dFdy(fu), px = vec2(1. / 4096.); vec4 a = texture2D(fxA, fu), b = texture2D(fxB, fu); fxC = a.b;
      dx = length(dx) < px.x ? dx / max(length(dx), 1e-9) * px.x : dx; dy = length(dy) < px.x ? dy / max(length(dy), 1e-9) * px.x : dy;
      vec3 sx = dFdx(-vViewPosition) * (length(dx) / max(length(dFdx(fu)), 1e-9)), sy = dFdy(-vViewPosition) * (length(dy) / max(length(dFdy(fu)), 1e-9));
      float hk = .003 * 1.25, hx = (texture2D(fxB, fu + dx).r - texture2D(fxB, fu - dx).r) * .5 * hk, hy = (texture2D(fxB, fu + dy).r - texture2D(fxB, fu - dy).r) * .5 * hk;
      vec3 V = normalize(vViewPosition);
      normal = normalize(mix(normal, nonPerturbedNormal, fxC * .9)); diffuseColor.rgb *= mix(1., .62 + .38 * smoothstep(0., .62, b.r), fxC * smoothstep(.16, .5, texture2D(fxB, fu, 3.).r));
      if (abs(hx) + abs(hy) > 0.) { vec3 R1 = cross(sy, normal), R2 = cross(normal, sx); float det = dot(sx, R1) * faceDirection; normal = normalize(abs(det) * normal - sign(det) * (hx * R1 + hy * R2)); }
      if (fxC > .004) {
        float fr = a.r / max(a.b, .02), fm = min(1., a.g / max(a.b, .02)), sp = smoothstep(.72, .95, b.g) * fxC, ho = (1. - smoothstep(.12, .3, abs(b.g - .5))) * fxC, re = b.b;
        roughnessFactor = mix(roughnessFactor, fr, fxC); metalnessFactor = mix(metalnessFactor, fm, fxC);
        vec2 q = fu * fxCm * 18.; vec2 fw = fwidth(q); float fade = smoothstep(1.6, .4, max(fw.x, fw.y)); vec3 rn = fxHash(floor(q));
        float foil = fm * fxC * (1. - sp); vec2 wr = fu * fxCm; normal = normalize(normal + foil * (vec3(fxNoise(wr * .9), fxNoise(wr * .9 + 31.), .5) - .5) * .24 + foil * (vec3(fxNoise(wr * 4.), fxNoise(wr * 4. + 17.), .5) - .5) * .10); fxG = (1. - smoothstep(.12, .42, fr)) * fxC * (1. - fm);
        normal = normalize(normal + (rn - .5) * mix(.5, 1.25, fade) * sp); diffuseColor.rgb *= mix(1., .5 + rn.y, sp * mix(.35, 1., fade)); totalEmissiveRadiance += diffuseColor.rgb * sp * fade * step(.965, rn.z) * 1.6;
        float ang = dot(normal, V) * 1.9 + dot(fu * fxCm, vec2(.045, .07)); vec3 rain = .62 + .38 * cos(6.2832 * (ang + vec3(0., .33, .67))); diffuseColor.rgb = mix(diffuseColor.rgb, rain * (.55 + .45 * diffuseColor.rgb), ho * .9);
        totalEmissiveRadiance += diffuseColor.rgb * (fm * fxC * .07 + re * .30 * pow(max(dot(normal, V), 0.), 6.));
      }
    }
    #endif`)
    .replace('#include <lights_physical_fragment>', THREE.ShaderChunk.lights_physical_fragment.replace('material.sheenColor = sheenColor;', 'material.sheenColor = sheenColor * (1. - fxC);') + `
material.specularColor = mix(material.specularColor, vec3(.2), fxG); material.specularColorBlended = mix(material.specularColorBlended, vec3(.2), fxG); material.specularF90 = max(material.specularF90, fxG);`)
}
/** light presets: env = light from all around, key = main light, rim = light from behind, fill = second rim on the other side, warm = colour of the key */
export const LIGHTS = {studio: ['Studio', {env: .42, key: 2.2, rim: .9, fill: 0}], soft: ['Soft', {env: .85, key: 1, rim: .5, fill: 0}], bright: ['Catalogue', {env: 1.25, key: .75, rim: 0, fill: 0}], edge: ['Edge light', {env: .3, key: 1.5, rim: 4.2, fill: 4.2}], drama: ['Dramatic', {env: .1, key: 3, rim: 1.8, fill: .4}], warm: ['Golden hour', {env: .35, key: 2.6, rim: 1.4, fill: 0, warm: '#ffeedb'}]}
export function createView(host) {
  const r = new THREE.WebGLRenderer({antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance'})
  host.append(r.domElement); r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.toneMapping = THREE.NeutralToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap
  const s = new THREE.Scene(); s.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), .04).texture; s.environmentIntensity = .42
  const cam = new THREE.PerspectiveCamera(24, 1, .05, 20), o = new OrbitControls(cam, r.domElement); o.enableDamping = true; o.dampingFactor = .12; o.minDistance = .25; o.maxDistance = 6; s.add(cam)
  const rig = new THREE.Group(); s.add(rig)      // lights turn with the view so every side is lit, at a fixed distance so zooming never changes the light
  const key = new THREE.DirectionalLight('#fff', 2.2); key.position.set(-1.8, 1.5, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, {left: -.8, right: .8, top: .8, bottom: -.8, near: .1, far: 6}); key.shadow.bias = -.0006; key.shadow.normalBias = .004
  const rim = new THREE.DirectionalLight('#fff', .9); rim.position.set(1.6, .7, -2.6); key.target.position.set(0, 0, -2.2); rig.add(key, rim, key.target); rim.target = key.target
  const fill = new THREE.DirectionalLight('#fff', 0); fill.position.set(-1.7, .5, -2.7); rig.add(fill); fill.target = key.target; let fuzzK = 1      // less fuzz glow under light from all around, or black turns grey
  const fuzzed = () => cur?.traverse(m => { const M = m.isMesh && m.material; if (M?.userData.fuzz) M.sheenColor.copy(M.userData.fuzz).multiplyScalar(fuzzK) })
  const aim = (c, m) => { rig.quaternion.copy(c.quaternion); rig.position.set(0, 0, 2.2).applyQuaternion(c.quaternion).add(m); rig.updateMatrixWorld(true) }
  const gltf = new GLTFLoader(), ray = new THREE.Raycaster(); ray.firstHitOnly = true
  let solid = [], cur = null, box = new THREE.Box3(), centre = new THREE.Vector3(), dirty = true, tex = null, seq = 0
  const invalidate = () => { dirty = true }
  o.addEventListener('change', invalidate)
  const need = a => { const d = box.getSize(new THREE.Vector3()); return Math.max(d.y, Math.max(d.x, d.z) / a) }
  const size = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; r.setSize(w, h); if (cur) cam.position.sub(o.target).multiplyScalar(need(w / h) / need(cam.aspect)).add(o.target)      // keep the garment in frame when the window changes shape
    cam.aspect = w / h; cam.updateProjectionMatrix(); dirty = true }
  new ResizeObserver(size).observe(host); size()
  r.setAnimationLoop(() => { o.update(); if (dirty) { dirty = false; aim(cam, centre); r.render(s, cam) } })

  function frame(c, angle, pitch = .06, pad = 1.16) {
    const a = THREE.MathUtils.degToRad(angle), m = box.getCenter(new THREE.Vector3()), d = box.getSize(new THREE.Vector3())
    const wide = Math.abs(Math.cos(a)) * d.x + Math.abs(Math.sin(a)) * d.z, deep = Math.abs(Math.sin(a)) * d.x + Math.abs(Math.cos(a)) * d.z
    const D = Math.max(d.y, wide / c.aspect) * pad / (2 * Math.tan(THREE.MathUtils.degToRad(c.fov / 2))) + deep * .4
    c.position.set(m.x + Math.sin(a) * D, m.y + D * pitch, m.z + Math.cos(a) * D); c.lookAt(m); return m
  }
  const dispose = g => g.traverse(m => { if (m.isMesh) { m.geometry.dispose(); m.material.userData.own?.normalMap?.dispose(); m.material.normalMap?.dispose(); m.material.dispose() } })
  return {
    dom: r.domElement, controls: o, invalidate, maxTexture: r.capabilities.maxTextureSize,
    async load(name) {
      const n = ++seq, g = (await gltf.loadAsync(`app://local/models/out/${name}.glb`)).scene
      if (n !== seq) { dispose(g); return false }        // a newer pick won
      if (cur) { s.remove(cur); dispose(cur) }
      cur = g; s.add(g); solid = []; g.traverse(m => { if (m.isMesh && !/^(Trim|Metal|Drawstrings|Thread|Eyelets)$/.test(m.material.name)) solid.push(m) }); g.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; if (/^(Fabric|Inside|Rib|InsideRib)$/.test(m.material.name)) { const a = m.material, b = new THREE.MeshPhysicalMaterial(); THREE.MeshStandardMaterial.prototype.copy.call(b, a); b.defines = {STANDARD: '', PHYSICAL: ''}; b.name = a.name; b.sheen = 1; b.sheenRoughness = .55; b.sheenColor = new THREE.Color(0, 0, 0); m.material = b; a.dispose() } if (/^(Fabric|Rib)$/.test(m.material.name)) m.material.onBeforeCompile = finishes; else if (/^Inside/.test(m.material.name)) m.material.onBeforeCompile = decode; m.geometry.boundsTree = new MeshBVH(m.geometry, {maxLeafSize: 10}); m.raycast = acceleratedRaycast } }); box.setFromObject(g); box.getCenter(centre); tex = null; return true
    },
    /** colours: {base, rib, thread, cord}; canvas = the painted pattern atlas */
    material(canvas, colors, inside) {
      if (!cur) return
      if (tex?.image !== canvas) { tex = canvas.__tex || (canvas.__tex = Object.assign(new THREE.CanvasTexture(canvas), {flipY: false, anisotropy: 16})) }
      tex.needsUpdate = true; const lining = inside && (inside.__tex ||= Object.assign(new THREE.CanvasTexture(inside), {flipY: false})); if (lining) lining.needsUpdate = true
      const fuzz = c => { const q = new THREE.Color(c), top = Math.max(q.r, q.g, q.b, .004), k = Math.max(0, 1 - q.getHSL({}).l / .5) ** 2 * .13; return q.multiplyScalar(1 / top).lerp(new THREE.Color('#fff'), top < .02 ? 1 : .3).multiplyScalar(k) }      // dark cotton still catches light on its fuzz, otherwise it is a black cut-out
      const by = {Fabric: '#fff', Rib: '#fff', Inside: colors.base, InsideRib: colors.rib, Thread: colors.thread, Drawstrings: colors.cord, Trim: colors.cord, Eyelets: colors.thread}
      cur.traverse(m => { if (!m.isMesh) return; const M = m.material; if (M.sheenColor) M.userData.fuzz = fuzz(/Rib/.test(M.name) ? colors.rib : colors.base); if (/^(Fabric|Rib)$/.test(M.name) && M.map !== tex) { M.map = tex; M.needsUpdate = true } if (by[M.name]) M.color.set(by[M.name]); if (/^Inside/.test(M.name) && lining && m.geometry.attributes.uv) { if (M.map !== lining) { M.map = lining; M.needsUpdate = true } } if (/^Inside/.test(M.name) && M.map) M.color.set('#fff') }); fuzzed(); dirty = true
    },
    /** print finish maps as two canvases, or null for none */
    fx(A, B, cm) {
      FX.fxOn.value = A ? 1 : 0; FX.fxCm.value = cm || 100
      if (A) for (const [k, c] of [['fxA', A], ['fxB', B]]) { const t = c.__tex ||= Object.assign(new THREE.CanvasTexture(c), {flipY: false, anisotropy: 8, generateMipmaps: true}); t.needsUpdate = true; FX[k].value = t }
      else FX.fxA.value = FX.fxB.value = blank1
      dirty = true
    },
    /** fabric texture: a key of SURFACES, or 'auto' for the one the garment came with */
    surface(key, cm) {
      cur?.traverse(m => {
        const M = m.isMesh && m.material; if (M?.name !== 'Fabric') return
        const own = M.userData.own ||= {normalMap: M.normalMap, scale: M.normalScale.x, rough: M.roughness}, Q = SURFACES[key]; if ((M.userData.surface || 'auto') === key) return
        if (M.normalMap !== own.normalMap) M.normalMap?.dispose()
        M.userData.surface = key
        if (!Q) { M.normalMap = own.normalMap; M.normalScale.setScalar(own.scale); M.roughness = own.rough }
        else { const n = surfaceNormals(key), t = new THREE.DataTexture(n.data, n.size, n.size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 16; t.repeat.setScalar(cm / Q[1]); t.needsUpdate = true; M.normalMap = t; M.normalScale.setScalar(Q[2]); M.roughness = Q[3] }
        M.needsUpdate = true
      }); dirty = true
    },
    onTurn(f) { const g = () => f(THREE.MathUtils.radToDeg(o.getAzimuthalAngle())); o.addEventListener('change', g); g() },
    look(angle) { if (cur) { o.target.copy(frame(cam, angle, .06, 1.28)); o.update(); dirty = true } },
    /** {p: preset, b: brightness, a: direction in degrees} */
    light(q) { const L = (LIGHTS[q.p] || LIGHTS.studio)[1], b = q.b, t = THREE.MathUtils.degToRad(q.a); s.environmentIntensity = L.env * b; key.intensity = L.key * b; rim.intensity = L.rim * b; fill.intensity = L.fill * b; key.color.set(L.warm || '#fff'); fuzzK = Math.min(1, (.5 / (.1 + L.env)) ** 1.6); fuzzed(); key.position.set(-1.8 * Math.cos(t), 1.5, 1.8 * Math.sin(t)); dirty = true },
    /** one full turn as canvases for a video; the distance never changes, so the garment does not pulse */
    turntable(w, h, bg, n) {
      const c = new THREE.PerspectiveCamera(24, w / h, .05, 20), m = box.getCenter(new THREE.Vector3()), d = box.getSize(new THREE.Vector3()), wide = Math.max(d.x, d.z), D = Math.max(d.y * 1.04, wide / c.aspect) * 1.1 / (2 * Math.tan(THREE.MathUtils.degToRad(12))) + Math.min(d.x, d.z) * .5, copy = new OffscreenCanvas(w, h), x = copy.getContext('2d')
      return i => {
        const keepBg = s.background, ratio = r.getPixelRatio(), keep = r.getSize(new THREE.Vector2()), a = i / n * 2 * Math.PI; c.position.set(m.x + Math.sin(a) * D, m.y + D * .05, m.z + Math.cos(a) * D); c.lookAt(m); c.updateMatrixWorld(true); s.background = new THREE.Color(bg)
        try { r.setPixelRatio(1); r.setSize(w, h, false); aim(c, centre); r.render(s, c); x.drawImage(r.domElement, 0, 0) } finally { s.background = keepBg; r.setPixelRatio(ratio); r.setSize(keep.x, keep.y); dirty = true }
        return copy
      }
    },
    background(c) { s.background = c ? new THREE.Color(c) : null; dirty = true },
    /** garment texture position under the pointer, as atlas uv (v up), or null */
    pick(e) {
      if (!cur) return null
      const b = r.domElement.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam)
      const h = ray.intersectObjects(solid, false)[0]      // cords, zips and buttons do not block the cloth under them
      return h && h.object.material.name === 'Fabric' ? {u: h.uv.x, v: 1 - h.uv.y, cmPerPx: h.distance * 200 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) / b.height} : null
    },
    /** renders one view to a PNG blob without touching what is on screen */
    shot(view, w, h, bg, type) {
      const keepBg = s.background, ratio = r.getPixelRatio(), keep = r.getSize(new THREE.Vector2()), c = view === 'current' ? cam.clone(false) : new THREE.PerspectiveCamera(24, w / h, .05, 20), copy = new OffscreenCanvas(w, h)
      c.aspect = w / h; if (view === 'current') { const a = keep.x / keep.y; if (a > c.aspect) c.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * Math.max(1, need(c.aspect) / need(a)))) } else frame(c, VIEWS[view])
      c.updateProjectionMatrix(); c.updateMatrixWorld(true); s.background = bg ? new THREE.Color(bg) : null
      try { r.setPixelRatio(1); r.setSize(w, h, false); aim(c, centre); r.render(s, c); copy.getContext('2d').drawImage(r.domElement, 0, 0) }      // the WebGL canvas itself never answers toBlob in a hidden window
      finally { s.background = keepBg; r.setPixelRatio(ratio); r.setSize(keep.x, keep.y); dirty = true }
      return png(copy, type)
    },
  }
}
