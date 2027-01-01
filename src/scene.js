// Everything that is drawn: the sky, the glass board, the planets and the sparks.
import * as THREE from 'three'
import { Planet, planet, LEVELS } from './planets.js'
import { value } from './board.js'

const SLIDE = 0.15 // seconds a planet needs to slide
const CAPTURE = 4.72 // how many cells fit in the board area on the page
const ORBIT = 0.462

const QUAD = 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, 0., 1.); }'
const PLACED = 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }'

// Painted once per window size, then shown as a picture, so it costs almost nothing
const SKY = /* glsl */ `
  precision highp float; varying vec2 vAt; uniform float uAspect;
  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 6; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7; a *= .5; } return s; }
  void main() {
    float y = vAt.y * .5 + .5; vec2 p = vec2(vAt.x * uAspect, vAt.y);
    vec3 c = mix(vec3(1., .74, .56), vec3(.87, .45, .5), smoothstep(.0, .2, y));
    c = mix(c, vec3(.46, .23, .46), smoothstep(.12, .42, y));
    c = mix(c, vec3(.19, .13, .36), smoothstep(.34, .7, y));
    c = mix(c, vec3(.075, .07, .21), smoothstep(.62, 1.05, y));
    // A faint river of star dust from corner to corner
    vec2 w = p + .35 * vec2(fbm(p * 1.3 + 4.), fbm(p * 1.3 + 9.));
    float band = exp(-pow((w.y - .42 * w.x - .42) * 1.9, 2.));
    float dust = fbm(w * 2.3 + 11.);
    c += vec3(.36, .2, .42) * band * smoothstep(.34, .8, dust) * smoothstep(.25, .6, y) * .85;
    // Long evening clouds near the horizon
    float cloud = smoothstep(.5, .78, fbm(vec2(p.x * 1.1 + 2., p.y * 6.5))) * smoothstep(.5, .2, y);
    c = mix(c, vec3(1., .68, .6), cloud * .34);
    // Hills, each one closer and darker
    for (int i = 0; i < 4; i++) {
      float k = float(i), h = .17 - k * .042 + (fbm(vec2(p.x * (.8 + k * .35) + k * 7.3, k)) - .5) * (.17 - k * .015);
      float hill = smoothstep(h + .0016, h - .0016, y);
      vec3 ground = mix(vec3(.62, .31, .45), vec3(.13, .08, .24), k / 3.);
      ground = mix(ground, vec3(.96, .58, .54), smoothstep(h - .1, h - .0, y) * .0 + (1. - smoothstep(h - .11, h, y)) * (.34 - k * .09));
      c = mix(c, ground, hill);
    }
    c += (hash(gl_FragCoord.xy) - .5) / 128.;
    gl_FragColor = vec4(c, 1.);
  }`

const GLASS = /* glsl */ `
  precision highp float; varying vec2 vAt; uniform float uTime, uVeil; uniform vec4 uWell[16];
  float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
  void main() {
    float d = box(vAt, vec2(2.28), .5), e = fwidth(d);
    float inside = smoothstep(e, -e, d), shadow = exp(-max(d, 0.) * 5.) * .2 * (1. - inside);
    float lit = clamp(.5 + dot(vAt, vec2(-.16, .2)), 0., 1.);
    vec3 c = mix(vec3(.1, .05, .22), vec3(.72, .55, .8), lit * .3);
    float a = .46 * inside;
    float edge = smoothstep(e * 1.6, 0., abs(d + e)) * (.16 + .74 * lit * lit);
    float inner = smoothstep(-.3, 0., d) * inside * .1 * lit;
    c = mix(c, vec3(1., .92, .86), clamp(edge + inner, 0., 1.)); a = max(a, edge * .85) + inner;
    // Sixteen orbits. An orbit takes the colour of the planet resting in it.
    vec2 cell = floor(vAt + 2.), q = fract(vAt + 2.) - .5;
    if (cell.x >= 0. && cell.x < 4. && cell.y >= 0. && cell.y < 4.) {
      int i = int(cell.x + (3. - cell.y) * 4.); vec4 well = uWell[i];
      float r = length(q), f = length(vec2(dFdx(vAt.x), dFdy(vAt.y))) * .75;
      float floorShade = smoothstep(${ORBIT}, .2, r) * .1;
      c = mix(c, vec3(.06, .03, .16), floorShade * inside); a = max(a, a + floorShade * .6);
      c += well.rgb * well.a * smoothstep(${ORBIT}, .0, r) * .16;
      float line = smoothstep(f * 1.3, 0., abs(r - ${ORBIT}) - .0035);
      float turn = atan(q.y, q.x) - uTime * .32 - float(i) * 2.4;
      float tail = pow(.5 + .5 * sin(turn), 5.);
      vec3 ink = mix(vec3(1., .9, .88), well.rgb, well.a * .7);
      float ring = line * mix(.15 + .35 * tail, .5, well.a);
      c = mix(c, ink, ring); a = max(a, ring * .9);
    }
    a = max(a, shadow); if (inside < .01) c = mix(vec3(.05, .02, .12), c, edge);
    c = mix(c, vec3(.09, .05, .2), uVeil * inside * .5);
    gl_FragColor = vec4(c, a);
  }`

const STARS = {
  vertexShader: /* glsl */ `
    attribute vec4 aStar; uniform float uTime, uDpr; uniform vec2 uLean; varying float vLight; varying float vTint;
    void main() {
      vLight = smoothstep(-.3, .5, position.y) * (.35 + .65 * (.5 + .5 * sin(uTime * aStar.y + aStar.z * 40.))) * (.35 + aStar.x);
      vTint = aStar.w; gl_Position = vec4(position.xy + uLean * aStar.x * .012, 0., 1.);
      gl_PointSize = uDpr * (1.3 + 4.2 * pow(aStar.x, 5.));
    }`,
  fragmentShader: /* glsl */ `
    precision highp float; varying float vLight; varying float vTint;
    void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(mix(vec3(1., .86, .78), vec3(.82, .88, 1.), vTint), smoothstep(1., .1, d) * vLight); }`,
}

const SPARKS = {
  vertexShader: /* glsl */ `
    attribute vec4 aPath; attribute vec3 aColor; attribute vec2 aLife; uniform float uTime, uSize; varying vec4 vColor;
    void main() {
      float t = (uTime - aLife.x) / aLife.y, out2 = 1. - pow(1. - clamp(t, 0., 1.), 3.);
      vec3 p = position + vec3(aPath.xy * out2, .3); vColor = vec4(aColor, (1. - t) * step(0., t) * step(t, 1.));
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      gl_PointSize = uSize * aPath.z * (1. - .6 * clamp(t, 0., 1.)) * vColor.a;
    }`,
  fragmentShader: /* glsl */ `
    precision highp float; varying vec4 vColor;
    void main() { float d = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., 0., d); gl_FragColor = vec4(mix(vColor.rgb, vec3(1.), a * a * .7), a * vColor.a); }`,
}

const WAVE = /* glsl */ `
  precision highp float; varying vec2 vAt; uniform float uT; uniform vec3 uColor;
  void main() {
    float r = length(vAt), e = 1. - pow(1. - uT, 3.), R = .35 + .6 * e, w = .16 * (1. - e) + .012;
    float a = smoothstep(w, 0., abs(r - R)) * (1. - uT) + smoothstep(.5, 0., r) * pow(1. - uT, 4.) * .8;
    gl_FragColor = vec4(uColor, a);
  }`

const HEART = new THREE.Vector3(0, 0.62, 0) // where the winning galaxy comes to rest
const raw = (hex) => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace) // colours used as typed
const spot = (x, y) => new THREE.Vector3(x - 1.5, 1.5 - y, 0)
const ease = (t) => 1 - (1 - t) ** 3
const pop = (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2 // goes a little past 1, then settles

const tags = new Map()
function tag(level) {
  if (!tags.has(level)) {
    const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 96 })
    const pen = canvas.getContext('2d')
    pen.font = '600 62px Figtree, sans-serif'
    const text = String(value(level)), width = Math.max(92, pen.measureText(text).width + 46)
    pen.fillStyle = 'rgba(36, 20, 66, 0.9)'
    pen.beginPath()
    pen.roundRect(128 - width / 2, 6, width, 84, 42)
    pen.fill()
    pen.fillStyle = '#fff3e6'
    pen.textAlign = 'center'
    pen.fillText(text, 128, 70)
    const map = new THREE.CanvasTexture(canvas)
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 4
    tags.set(level, new THREE.SpriteMaterial({ map, transparent: true, depthTest: false }))
  }
  return tags.get(level)
}

export class Scene {
  constructor(canvas, area, calm) {
    this.area = area
    this.calm = calm
    this.sharp = 2 // the most pixels per point; goes down by itself on slow phones
    this.time = 0
    this.views = new Map()
    this.later = []
    this.timers = []
    this.ready = []
    this.lean = new THREE.Vector2()
    this.leanTo = new THREE.Vector2()
    this.push = new THREE.Vector2()
    this.veil = 0
    this.veilTo = 0
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    this.renderer.autoClear = false
    this.renderer.setClearColor(0x000000, 0)
    this.camera = new THREE.PerspectiveCamera(16, 1, 1, 200)
    this.scene = new THREE.Scene()
    this.board = new THREE.Group()
    this.scene.add(this.board)

    this.wells = Array.from({ length: 16 }, () => new THREE.Vector4(0, 0, 0, 0))
    this.glass = this.plane(5.6, { vertexShader: PLACED, fragmentShader: GLASS, uniforms: { uTime: { value: 0 }, uVeil: { value: 0 }, uWell: { value: this.wells } } }, 0)
    this.glass.position.z = -0.02
    this.board.add(this.glass)

    this.makeSky()
    this.makeSparks()
    this.waves = Array.from({ length: 8 }, () => {
      const wave = this.plane(2, { vertexShader: PLACED, fragmentShader: WAVE, uniforms: { uT: { value: 1 }, uColor: { value: new THREE.Color() } }, blending: THREE.AdditiveBlending, depthTest: false }, 6)
      wave.visible = false
      this.board.add(wave)
      return wave
    })
  }

  plane(size, settings, order) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, ...settings }))
    mesh.renderOrder = order
    mesh.frustumCulled = false
    return mesh
  }

  makeSky() {
    this.skyPaint = this.plane(2, { vertexShader: QUAD, fragmentShader: SKY, uniforms: { uAspect: { value: 1 } }, transparent: false, depthTest: false }, 0)
    this.skyTarget = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false })
    this.back = new THREE.Scene()
    this.back.add(this.plane(2, {
      vertexShader: QUAD, transparent: false, depthTest: false, uniforms: { uPicture: { value: this.skyTarget.texture } },
      fragmentShader: 'varying vec2 vAt; uniform sampler2D uPicture; void main() { gl_FragColor = texture2D(uPicture, vAt * .5 + .5); }',
    }, 0))
    const count = 520, at = new Float32Array(count * 3), star = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) {
      at.set([Math.random() * 2 - 1, 1 - Math.random() ** 1.3 * 1.5, 0], i * 3)
      star.set([Math.random(), 0.4 + Math.random() * 1.6, Math.random(), Math.random()], i * 4)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(at, 3))
    geometry.setAttribute('aStar', new THREE.BufferAttribute(star, 4))
    this.stars = new THREE.Points(geometry, new THREE.ShaderMaterial({
      ...STARS, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uDpr: { value: 1 }, uLean: { value: this.lean } },
    }))
    this.stars.frustumCulled = false
    this.stars.renderOrder = 1
    this.back.add(this.stars)
  }

  makeSparks() {
    this.sparkCount = 480
    this.nextSpark = 0
    const geometry = new THREE.BufferGeometry()
    for (const [name, size] of [['position', 3], ['aPath', 4], ['aColor', 3], ['aLife', 2]]) {
      geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(this.sparkCount * size).fill(name === 'aLife' ? -9 : 0), size))
    }
    geometry.attributes.aLife.array.forEach((_, i, all) => { if (i % 2) all[i] = 1 })
    this.sparks = new THREE.Points(geometry, new THREE.ShaderMaterial({
      ...SPARKS, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uSize: { value: 1 } },
    }))
    this.sparks.frustumCulled = false
    this.sparks.renderOrder = 7
    this.board.add(this.sparks)
  }

  // Small pictures of all planets for the list on the page
  portraits(size = 144) {
    const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-0.56, 0.56, 0.56, -0.56, 0.1, 10)
    camera.position.z = 5
    this.renderer.setPixelRatio(1)
    this.renderer.setSize(size, size, false)
    return LEVELS.slice(0, 11).map((_, i) => {
      const model = new Planet(i + 1, 3.2)
      model.update(0, 0)
      model.halo.visible = false
      scene.add(model)
      this.renderer.clear()
      this.renderer.render(scene, camera)
      const picture = this.renderer.domElement.toDataURL()
      scene.remove(model) // not disposed, so its shader stays ready and the first merge never stutters
      this.ready.push(model)
      return picture
    })
  }

  // Lines the 3D board up with the empty square the page keeps for it
  resize() {
    const wide = innerWidth, high = innerHeight, dpr = Math.min(devicePixelRatio, this.sharp), box = this.area.getBoundingClientRect()
    this.renderer.setPixelRatio(dpr)
    this.renderer.setSize(wide, high, false)
    const perPixel = CAPTURE / box.width, tan = Math.tan((this.camera.fov * Math.PI) / 360)
    this.camera.aspect = wide / high
    this.camera.position.z = (high * perPixel) / 2 / tan
    this.camera.near = this.camera.position.z * 0.3
    this.camera.far = this.camera.position.z * 2
    this.camera.setViewOffset(wide, high, wide / 2 - (box.left + box.width / 2), high / 2 - (box.top + box.height / 2), wide, high)
    this.sparks.material.uniforms.uSize.value = (dpr / perPixel) * 0.17
    this.stars.material.uniforms.uDpr.value = dpr
    this.skyPaint.material.uniforms.uAspect.value = wide / high
    if (!this.warm) { this.renderer.compile(this.scene, this.camera); this.warm = true }
    this.skyTarget.setSize(wide * dpr, high * dpr)
    this.renderer.setRenderTarget(this.skyTarget)
    this.renderer.render(this.skyPaint, this.camera)
    this.renderer.setRenderTarget(null)
  }

  add(tile, how = 'pop', wait = 0) {
    const group = new THREE.Group(), model = new Planet(tile.level), label = new THREE.Sprite(tag(tile.level))
    label.scale.set(0.63, 0.236, 1)
    label.position.set(0, -0.43, 0)
    label.renderOrder = 5
    group.add(model, label)
    group.position.copy(spot(tile.x, tile.y))
    this.board.add(group)
    const view = { group, model, level: tile.level, born: how === 'still' || this.calm ? -9 : this.time + wait, merged: how === 'merge' ? this.time : -9, from: null, to: group.position.clone(), moveAt: -9 }
    group.scale.setScalar(view.born < 0 ? 1 : 0.001)
    this.views.set(tile.id, view)
    return view
  }

  drop(id) {
    const view = this.views.get(id)
    if (!view) return
    this.board.remove(view.group)
    view.model.dispose()
    this.views.delete(id)
  }

  // Shows a whole board at once: a loaded game, a new game or an undo. Planets that stay put are kept.
  show(tiles) {
    this.finish()
    const old = [...this.views]
    for (const tile of tiles) {
      const target = spot(tile.x, tile.y)
      const same = old.findIndex(([, v]) => v.level === tile.level && v.to.equals(target))
      if (same < 0) this.add(tile)
      else {
        const [[id, view]] = old.splice(same, 1)
        this.views.delete(id)
        this.views.set(tile.id, view)
      }
    }
    old.forEach(([id]) => this.drop(id))
  }

  // Plays one move. onMerge is called at the moment planets touch.
  play({ slides, merges, spawned }, direction, onMerge) {
    this.finish()
    const long = this.calm ? 0 : SLIDE
    for (const slide of slides) {
      const view = this.views.get(slide.id)
      view.from = view.group.position.clone()
      view.to = spot(slide.x, slide.y)
      view.moveAt = this.time
    }
    if (!this.calm) this.push.set({ left: -1, right: 1 }[direction] ?? 0, { up: 1, down: -1 }[direction] ?? 0)
    this.later.push({ at: this.time + long, run: () => {
      for (const made of merges) {
        made.from.forEach((id) => this.drop(id))
        this.add(made, 'merge')
        if (!this.calm) this.burst(made)
      }
      if (spawned) this.add(spawned, 'pop', merges.length ? 0.09 : 0)
      if (merges.length) onMerge(merges)
    } })
  }

  // Jumps to the end of whatever is still moving, so quick players never wait
  finish() {
    for (const view of this.views.values()) { view.group.position.copy(view.to); view.from = null }
    for (const step of this.later.splice(0)) step.run()
  }

  burst({ level, x, y }) {
    const at = spot(x, y), look = planet(level), color = raw(look.glow), pale = raw(look.b), count = 14 + level * 3
    const { position, aPath, aColor, aLife } = this.sparks.geometry.attributes
    for (let i = 0; i < count; i++) {
      const n = this.nextSpark++ % this.sparkCount, angle = Math.random() * 6.283, far = 0.35 + Math.random() * (0.45 + level * 0.035)
      const tint = Math.random() < 0.5 ? color : pale
      position.setXYZ(n, at.x + Math.cos(angle) * 0.2, at.y + Math.sin(angle) * 0.2, 0)
      aPath.setXYZW(n, Math.cos(angle) * far, Math.sin(angle) * far, 0.35 + Math.random() * 0.8, 0)
      aColor.setXYZ(n, tint.r, tint.g, tint.b)
      aLife.setXY(n, this.time, 0.45 + Math.random() * 0.6)
    }
    for (const a of [position, aPath, aColor, aLife]) a.needsUpdate = true
    const wave = this.waves.find((w) => !w.visible) ?? this.waves[0]
    wave.visible = true
    wave.userData.at = this.time
    wave.position.set(at.x, at.y, 0.35)
    wave.scale.setScalar(0.62 + level * 0.025)
    wave.material.uniforms.uColor.value.copy(color)
  }

  // The galaxy leaves the board and fills the view
  celebrate(tile) {
    this.calmDown()
    this.hero = new Planet(tile.level, 2)
    this.hero.children.forEach((part) => { part.renderOrder += 20; part.material.depthTest = false })
    this.hero.userData = { from: spot(tile.x, tile.y), at: this.time }
    this.board.add(this.hero)
    this.veilTo = 1
  }

  // Calls run after some seconds of game time
  after(seconds, run) { this.timers.push({ at: this.time + seconds, run }) }

  dim() { this.veilTo = 0.96 }

  calmDown() {
    this.veilTo = 0
    if (this.hero) { this.board.remove(this.hero); this.hero.dispose(); this.hero = null }
  }

  tick(step) {
    this.time += step
    const now = this.time, slow = this.calm ? 0 : now
    for (const due of this.later.filter((s) => s.at <= now)) {
      this.later.splice(this.later.indexOf(due), 1)
      for (const view of this.views.values()) { view.group.position.copy(view.to); view.from = null }
      due.run()
    }
    for (const due of this.timers.filter((s) => s.at <= now)) {
      this.timers.splice(this.timers.indexOf(due), 1)
      due.run()
    }
    this.veil += (this.veilTo - this.veil) * (this.calm ? 1 : 1 - Math.exp(-step * 5))

    // While the galaxy grows it swallows everything else on the board
    const pull = !this.hero ? 0 : this.calm ? 1 : Math.min(1, (now - this.hero.userData.at) / 0.9) ** 2
    const filled = new Map()
    for (const view of this.views.values()) {
      if (view.from) view.group.position.lerpVectors(view.from, view.to, ease(Math.min(1, (now - view.moveAt) / SLIDE)))
      const age = (now - view.born) / (view.merged > 0 ? 0.36 : 0.3)
      view.group.scale.setScalar(Math.max(0.001, age <= 0 ? 0 : age >= 1 ? 1 : view.merged > 0 ? 0.62 + 0.38 * pop(age) : pop(age)))
      if (this.hero) {
        view.group.position.copy(view.to).lerp(HEART, pull)
        view.group.scale.multiplyScalar(Math.max(0.001, 1 - pull))
      } else if (!view.from) view.group.position.copy(view.to)
      view.model.update(slow, this.calm ? 0 : Math.max(0, 1 - (now - view.merged) / 0.34) ** 2 * 0.9)
      filled.set(Math.round(view.to.x + 1.5) + Math.round(1.5 - view.to.y) * 4, view.model.look.glow)
      const quiet = 1 - this.veil * 0.86
      view.group.children[1].visible = this.veil < 0.3
      view.model.body.material.uniforms.uDim.value = quiet
      view.model.halo.material.uniforms.uPower.value = view.model.power * quiet
    }
    this.wells.forEach((well, i) => {
      const glow = filled.get(i), speed = 1 - Math.exp(-step * 9)
      if (glow) { const c = raw(glow); well.x = c.r; well.y = c.g; well.z = c.b }
      well.w += ((glow ? 1 - this.veil : 0) - well.w) * speed
    })
    for (const wave of this.waves) {
      if (!wave.visible) continue
      const t = (now - wave.userData.at) / 0.55
      wave.material.uniforms.uT.value = Math.min(1, t)
      wave.visible = t < 1
    }
    if (this.hero) {
      const t = this.calm ? 1 : ease(Math.min(1, (now - this.hero.userData.at) / 1.5))
      this.hero.position.lerpVectors(this.hero.userData.from, HEART, t)
      this.hero.scale.setScalar(1 + 3.1 * t)
      this.hero.update(slow, this.calm ? 0 : (1 - t) ** 2 * 0.8)
    }

    this.lean.lerp(this.leanTo, 1 - Math.exp(-step * 4))
    this.push.multiplyScalar(Math.exp(-step * 9))
    this.board.rotation.set(-this.lean.y * 0.07 - this.push.y * 0.05, this.lean.x * 0.07 + this.push.x * 0.05, 0)
    this.board.position.set(this.push.x * 0.06, this.push.y * 0.06, 0)
    this.glass.material.uniforms.uTime.value = slow
    this.glass.material.uniforms.uVeil.value = this.veil
    this.stars.material.uniforms.uTime.value = slow
    this.sparks.material.uniforms.uTime.value = now

    this.renderer.clear()
    this.renderer.render(this.back, this.camera)
    this.renderer.clearDepth()
    this.renderer.render(this.scene, this.camera)
  }
}
