// Every planet is painted by one shader. To change a planet, change its line in LEVELS.
import * as THREE from 'three'

// kind: 0 rock with craters, 1 cloud bands, 2 sea and land, 3 star, 4 galaxy
export const LEVELS = [
  { name: 'a pebble', short: 'Pebble', kind: 0, size: 0.27, a: '#8f86b8', b: '#d9d0ee', c: '#5d5488', glow: '#a99bdc' },
  { name: 'a moon', short: 'Moon', kind: 0, size: 0.3, a: '#c9c2d6', b: '#fff6ea', c: '#8a819f', glow: '#e9dfff' },
  { name: 'a rose desert', short: 'Rose desert', kind: 0, size: 0.325, a: '#d9737d', b: '#ffc0a8', c: '#8f3858', glow: '#ff8f8f' },
  { name: 'an ocean world', short: 'Ocean world', kind: 2, size: 0.345, a: '#1d62b8', b: '#57c9e0', c: '#f4fbff', glow: '#5db4ff', land: 0.64 },
  { name: 'a garden world', short: 'Garden world', kind: 2, size: 0.36, a: '#1f7f93', b: '#8fd67a', c: '#fffdf2', glow: '#7fe8b4', land: 0.47 },
  { name: 'a candy giant', short: 'Candy giant', kind: 1, size: 0.385, a: '#ff9ec2', b: '#fff0e2', c: '#e0629e', glow: '#ff9ccb' },
  { name: 'a ringed planet', short: 'Ringed planet', kind: 1, size: 0.3, a: '#f0c070', b: '#fff0c9', c: '#c98646', glow: '#ffd98a', ring: '#ffe2ae' },
  { name: 'an ice giant', short: 'Ice giant', kind: 1, size: 0.395, a: '#57c5cf', b: '#dcfff8', c: '#2b7fb0', glow: '#7ff2ef' },
  { name: 'a red star', short: 'Red star', kind: 3, size: 0.38, a: '#ff5a3c', b: '#ffc27a', c: '#b81f3e', glow: '#ff6a4a' },
  { name: 'a sun', short: 'Sun', kind: 3, size: 0.4, a: '#ffb52e', b: '#fff6c8', c: '#f0702a', glow: '#ffc04d' },
  { name: 'a whole galaxy', short: 'Galaxy', kind: 4, size: 0.48, a: '#ff9ce0', b: '#fff3da', c: '#7f7bff', glow: '#c79bff' },
  { name: 'a blue galaxy', kind: 4, size: 0.48, a: '#6fd8ff', b: '#f2fbff', c: '#3f6bff', glow: '#7fc4ff' },
  { name: 'a golden galaxy', kind: 4, size: 0.48, a: '#ffcb6b', b: '#fffbe6', c: '#ff6f91', glow: '#ffd27f' },
]
export const planet = (level) => LEVELS[Math.min(level, LEVELS.length) - 1]

const NOISE = /* glsl */ `
float hash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
`

const ballGeometry = new THREE.SphereGeometry(1, 48, 32)
const flatGeometry = new THREE.PlaneGeometry(2, 2)
const ringGeometry = new THREE.RingGeometry(1.3, 2.05, 96, 1)

const BALL = {
  vertexShader: /* glsl */ `
    varying vec3 vObject; varying vec3 vNormal2;
    uniform mat3 uSpin;
    void main() { vObject = uSpin * position; vNormal2 = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec3 vObject; varying vec3 vNormal2;
    uniform vec3 uA, uB, uC, uGlow; uniform float uKind, uSeed, uTime, uLand, uFlash, uDim;
    ${NOISE}
    float craters(vec3 p) {
      float d = 1.;
      vec3 i = floor(p), f = fract(p);
      for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
        vec3 g = vec3(x, y, z); float h = hash(i + g);
        vec3 o = vec3(h, hash(i + g + 5.), hash(i + g + 9.));
        d = min(d, length(g + o - f) / (.45 + .4 * h));
      }
      return d;
    }
    void main() {
      vec3 p = normalize(vObject), n = normalize(vNormal2), L = normalize(vec3(-.58, .66, .46));
      vec3 color; float bump = 0., shine = 0.;
      if (uKind < .5) {
        float f = fbm(p * 2.6 + uSeed), d = craters(p * 2.3 + uSeed);
        color = mix(uA, uB, smoothstep(.3, .68, f));
        color = mix(color, uC, (1. - smoothstep(.22, .46, d)) * .62);
        color = mix(color, uB, smoothstep(.42, .5, d) * (1. - smoothstep(.5, .62, d)) * .5);
      } else if (uKind < 1.5) {
        float w = fbm(p * vec3(2.2, 3., 2.2) + uSeed + uTime * .02);
        float y = p.y * 5.2 + w * 1.9;
        color = mix(uA, uB, .5 + .5 * sin(y * 2.1));
        color = mix(color, uC, smoothstep(.35, 1., sin(y * 3.3 + 1.7)) * .6);
        vec3 spot = (p - normalize(vec3(.5, -.32, .8))) * vec3(1., 1.9, 1.);
        color = mix(color, uB, (1. - smoothstep(.1, .3, length(spot))) * .75);
      } else if (uKind < 2.5) {
        float h = fbm(p * 2.1 + uSeed), land = smoothstep(uLand - .015, uLand + .02, h);
        color = mix(uA * (.75 + h * .6), uB, land);
        color = mix(color, vec3(1., .93, .76), smoothstep(uLand - .05, uLand, h) * (1. - land) * .7);
        shine = (1. - land) * .8;
        float clouds = smoothstep(.5, .7, fbm(p * vec3(2.6, 4.2, 2.6) + uSeed * 2. + uTime * .03));
        color = mix(color, uC, max(clouds * .88, smoothstep(.82, .9, abs(p.y) + h * .12)));
      } else {
        // Slow streams of fire: noise bent by more noise, then fine grain on top
        float f = fbm(p * 2.2 + uSeed + vec3(0., uTime * .08, uTime * .05));
        float g = fbm(p * 3.2 + f * 3.4 - uTime * .05), grain = fbm(p * 15. + f * 4. + uTime * .12);
        float heat = g * .8 + grain * .32 + max(n.z, 0.) * .2;
        color = mix(uC, uA, smoothstep(.38, .62, heat)); color = mix(color, uB, smoothstep(.56, .92, heat) * .85);
      }
      float facing = max(n.z, 0.), rim = pow(1. - facing, 2.6);
      if (uKind < 2.5) {
        float light = smoothstep(-.3, .85, dot(n, L));
        vec3 shade = mix(vec3(.13, .08, .3), vec3(1.12, 1.06, 1.), light);
        color = color * shade;
        color += uGlow * rim * (.25 + .75 * light) * .85;
        color += vec3(1., .96, .9) * pow(max(dot(n, normalize(L + vec3(0., 0., 1.))), 0.), mix(26., 60., shine)) * mix(.16, .6, shine);
      } else {
        color = color * (.78 + .42 * facing) + uGlow * rim * .9;
      }
      color = mix(color, vec3(1., .97, .92), uFlash);
      gl_FragColor = vec4(mix(vec3(.03, .013, .08), color, uDim), 1.);
      #include <colorspace_fragment>
    }`,
}

const HALO = {
  vertexShader: 'varying vec2 vUv2; void main() { vUv2 = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: /* glsl */ `
    precision highp float; varying vec2 vUv2; uniform vec3 uGlow; uniform float uPower;
    void main() { float d = length(vUv2); float a = pow(max(0., 1. - d), 2.2) * uPower; gl_FragColor = vec4(uGlow, a);
      #include <colorspace_fragment>
    }`,
}

const RING = {
  vertexShader: 'varying vec2 vUv2; void main() { vUv2 = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: /* glsl */ `
    precision highp float; varying vec2 vUv2; uniform vec3 uColor; uniform float uDim;
    void main() {
      float r = length(vUv2), t = (r - 1.3) / .75;
      float a = smoothstep(0., .08, t) * (1. - smoothstep(.9, 1., t)) * (.55 + .45 * sin(t * 34.)) * (1. - .85 * smoothstep(.56, .6, t) * (1. - smoothstep(.64, .68, t)));
      gl_FragColor = vec4(uColor * (.75 + .35 * sin(t * 9.)), a * .92 * uDim);
      #include <colorspace_fragment>
    }`,
}

const GALAXY = {
  vertexShader: HALO.vertexShader,
  fragmentShader: /* glsl */ `
    precision highp float; varying vec2 vUv2; uniform vec3 uA, uB, uC; uniform float uTime, uFlash, uDim;
    ${NOISE}
    void main() {
      vec2 p = mat2(.94, -.34, .34, .94) * vUv2; p.y *= 1.5;
      float r = length(p), a = atan(p.y, p.x) + uTime * .22;
      float arm = .5 + .5 * cos(2. * (a + 2.9 * log(r + .09)));
      float dust = fbm(vec3(p * 5., uTime * .05));
      float body = pow(arm, 1.7) * smoothstep(1., .25, r) * (.5 + dust);
      float core = exp(-r * r * 26.) * 1.5 + exp(-r * 6.) * .55;
      float c = cos(uTime * .22), s = sin(uTime * .22);
      vec2 q = mat2(c, -s, s, c) * p * 24.; vec2 g = fract(q) - .5; g = g * mat2(c, -s, s, c); g.y /= 1.5; float h = hash(vec3(floor(q), 3.));
      float stars = step(.8, h) * smoothstep(.2, 0., length(g)) * smoothstep(1., .5, r) * (.35 + arm);
      vec3 color = mix(uA, uC, smoothstep(.15, .85, r)) * body * 1.5 + uB * core + vec3(1., .95, .98) * stars;
      color = mix(color, vec3(1.), uFlash * smoothstep(1., .2, r));
      gl_FragColor = vec4(color, clamp(body + core + stars, 0., 1.) * uDim);
      #include <colorspace_fragment>
    }`,
}

const col = (hex) => new THREE.Color(hex)
const spinAxis = new THREE.Vector3(0.28, 1, 0).normalize()
const matrix = new THREE.Matrix4()

export class Planet extends THREE.Group {
  constructor(level, seed = Math.random() * 40) {
    super()
    const look = planet(level)
    this.look = look
    this.turn = seed
    this.parts = []
    const add = (geometry, shader, uniforms, options, order) => {
      const material = new THREE.ShaderMaterial({ ...shader, uniforms, transparent: true, depthWrite: false, ...options })
      const mesh = new THREE.Mesh(geometry, material)
      mesh.renderOrder = order
      this.parts.push(material)
      this.add(mesh)
      return mesh
    }
    const star = look.kind >= 3
    this.power = star ? 0.95 : 0.42
    const halo = this.halo = add(flatGeometry, HALO, { uGlow: { value: col(look.glow) }, uPower: { value: this.power } },
      { blending: THREE.AdditiveBlending }, 1)
    halo.scale.setScalar(look.size * (star ? 2.3 : 1.7))
    halo.position.z = -0.3
    const shared = {
      uA: { value: col(look.a) }, uB: { value: col(look.b) }, uC: { value: col(look.c) }, uGlow: { value: col(look.glow) },
      uTime: { value: 0 }, uFlash: { value: 0 }, uDim: { value: 1 },
    }
    if (look.kind === 4) {
      this.body = add(flatGeometry, GALAXY, shared, { depthTest: false }, 3)
    } else {
      this.body = add(ballGeometry, BALL, {
        ...shared, uKind: { value: look.kind }, uSeed: { value: (seed % 7) * 3.1 }, uLand: { value: look.land ?? 0.5 },
        uSpin: { value: new THREE.Matrix3() },
      }, { transparent: false, depthWrite: true }, 2)
    }
    this.body.scale.setScalar(look.size)
    if (look.ring) {
      const ring = add(ringGeometry, RING, { uColor: { value: col(look.ring) }, uDim: shared.uDim }, { side: THREE.DoubleSide }, 3)
      ring.scale.setScalar(look.size * 0.78)
      ring.rotation.set(-1.22, 0.3, 0)
    }
    this.uniforms = this.body.material.uniforms
  }

  update(time, flash) {
    this.uniforms.uTime.value = time + this.turn
    this.uniforms.uFlash.value = flash
    if (this.uniforms.uSpin) {
      this.uniforms.uSpin.value.setFromMatrix4(matrix.makeRotationAxis(spinAxis, -(time * 0.28 + this.turn)))
    }
  }

  dispose() {
    this.parts.forEach((m) => m.dispose())
  }
}
