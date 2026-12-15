import * as THREE from 'three/webgpu'
import {
  Fn, attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix,
  cross, distance, dot, mix, normalize, normalGeometry, positionGeometry, reflect,
  smoothstep, step, uv, varyingProperty, vec2, vec3, vec4,
} from 'three/tsl'

const V = THREE.Vector3
const {min, max, random, sin, cos, PI} = Math
const tau = PI * 2
const up = new V(0, 1, 0)
const front = new V(0, 0, 1)
const spin = new THREE.Quaternion()
const white = 0xfff3ba, brass = 0xffac28, fire = 0xff4c14, teal = 0x4effef, ink = 0x361325
const range = (a, b) => a + random() * (b - a)
const pick = a => a[Math.floor(random() * a.length)]
const randomUnit = () => new V().randomDirection()

// Cut a glass sliver with a raised ridge, chipped corner and polished bevel.
// The facets have different values even on the unlit side.
function splinter() {
  const outline = [[-.50, -.38], [.30, -.47], [.51, -.24], [.13, .58], [-.34, .13]]
  const positions = [], facets = []
  function tri(a, b, c, k) {
    positions.push(...a, ...b, ...c)
    facets.push(k, k, k)
  }
  const cut = ([x, y], side, inset) => [x * inset, y * inset, side]
  for (const s of [-1, 1]) {
    for (let i = 0; i < outline.length; ++i) {
      const p = outline[i], q = outline[(i + 1) % outline.length]
      const a = cut(p, 0, 1), b = cut(q, 0, 1)
      const c = cut(p, s * .17, .89), d = cut(q, s * .17, .89)
      tri(a, b, c, 2)
      tri(c, b, d, 2)
      tri(c, d, [s * .17, -.14, s * .55], [.40, .91, 1.1, .56, .83][i])
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setAttribute('facet', new THREE.Float32BufferAttribute(facets, 1))
  g.computeVertexNormals()
  return g
}

// Shards and rings use a quaternion for axis. Strokes get a direction
// and tail offset. Halos store just an in-plane rotation.
const center = attribute('fxCenter', 'vec4')
const axis = attribute('fxAxis', 'vec4')
const extent = attribute('fxExtent', 'vec3')
const tint = attribute('fxTint', 'vec4')
const inView = world => cameraViewMatrix.mul(vec4(world, 1)).xyz
const paint = varyingProperty('vec4', 'fxPaint')
const place = (view, color = tint) => {
  const fade = smoothstep(.14, .8, view.z.negate())
  paint.assign(vec4(color.rgb, color.a.mul(fade)))
  return cameraProjectionMatrix.mul(vec4(view, 1))
}
const rotatePoint = p => p.add(cross(axis.xyz, cross(axis.xyz, p).add(p.mul(axis.w))).mul(2))

const glass = Fn(() => {
  const facet = attribute('facet', 'float')
  // Shrink very close shards instead of obscuring the first person view.
  const size = smoothstep(.15, 1.1, distance(cameraPosition, center.xyz))
  const world = center.xyz.add(rotatePoint(positionGeometry.mul(extent)).mul(size)).toVar()
  const n = normalize(rotatePoint(normalGeometry.div(extent.max(.00001)))).toVar()
  const v = normalize(cameraPosition.sub(world)).toVar()
  const out = dot(n, v).lessThan(0).select(n.negate(), n).toVar()
  const r = reflect(v.negate(), out).toVar()
  const lighting = dot(out, vec3(-.52, .81, .26)).toVar()
  const edge = step(1.5, facet)
  const glint = smoothstep(.82, .96, dot(r, vec3(-.50, .83, .24)))
  const cel = step(.10, lighting).mul(.60).add(.32).add(step(.68, lighting).mul(.46))
  const base = tint.rgb.mul(facet).mul(cel).toVar()
  base.addAssign(vec3(.037,.012,.064).mul(lighting.mul(.81).oneMinus()))
  base.assign(mix(base, vec3(1, .38, .055), edge.mul(smoothstep(.12,.62,lighting))))
  base.addAssign(vec3(1.5, 1.2, .80).mul(glint).mul(edge.add(.52)))
  base.addAssign(vec3(.28, .45, .58).mul(step(.63, r.y)).mul(dot(v, out).oneMinus().max(0)))
  base.addAssign(vec3(.94,.26,.05).mul(center.w).mul(edge.add(.2)))
  return place(inView(world), vec4(base, 1))
})

// The two stroke ends live at different depths, so dashing through them
// gives real parallax. Only the width is always facing the viewer.
const stroke = Fn(() => {
  const view = inView(center.xyz).toVar()
  const ray = cameraViewMatrix.mul(vec4(axis.xyz, 0)).xyz.toVar()
  const lateral = cross(view, ray).toVar()
  const width = lateral.mul(dot(lateral, lateral).max(1e-7).inverseSqrt()).toVar()
  view.addAssign(ray.mul(extent.x).mul(positionGeometry.x.sub(axis.w)))
  view.addAssign(width.mul(extent.y).mul(positionGeometry.y))
  return place(view)
})

function needle() {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute([
    -1,0,0, 0,1,0, 0,-1,0, 0,1,0, 1,0,0, 0,-1,0,
  ], 3))
  return g
}

const dial = Fn(() => {
  const a = uv().x.mul(tau)
  const r = extent.x.add(extent.y.mul(uv().y.sub(.5)))
  const p = center.xyz.add(rotatePoint(vec3(a.cos(), a.sin(), 0).mul(r)))
  return place(inView(p))
})

// Segmented, tapered arcs with minute ticks that rotate with the ring.
const dialPaint = Fn(() => {
  const a = uv().x
  const arc = a.mul(3).fract()
  const width = uv().y.sub(.5).abs()
  const aa = width.fwidth().max(.005)
  const brush = arc.pow(3).mul(.19).add(.032)
  const stroke = smoothstep(brush, brush.add(aa), width).oneMinus()
  const tick = smoothstep(.035, a.fwidth().mul(48).add(.035), a.mul(48).fract().sub(.5).abs()).oneMinus()
  const tickLength = mix(.18, .42, step(.74, a.mul(12).fract()))
  const marks = tick.mul(smoothstep(tickLength, tickLength.add(aa), width).oneMinus())
  const echo = smoothstep(.014, aa.add(.014), uv().y.sub(.84).abs()).oneMinus()
  const edge = stroke.max(marks).max(echo.mul(step(.55, arc)))
  const alpha = paint.a.mul(edge).mul(smoothstep(0, .14, arc))
  return vec4(paint.rgb.mul(step(.86, arc).mul(.65).add(1)), alpha)
})

const halo = Fn(() => {
  const v = positionGeometry.xy.mul(extent.xy)
  const offset = axis.xy.mul(v.x).add(vec2(axis.y.negate(), axis.x).mul(v.y))
  return place(inView(center.xyz).add(vec3(offset, 0)))
})
const haloPaint = Fn(() => {
  const t = uv().mul(2).sub(1).length().oneMinus().saturate()
  const falloff = t.mul(t)
  return vec4(paint.rgb, paint.a.mul(falloff).mul(falloff.mul(.86).add(.14)))
})

// Bounded CPU storage with a dense active prefix, drawn as one batch. The
// newest effects can always replace an older particle under sustained load.
class Batch {
  constructor(scene, count, mesh, vert, shade = null, additive = false, order = 0) {
    this.capacity = count
    this.active = this.cursor = 0
    this.objects = []
    const geom = new THREE.InstancedBufferGeometry()
    geom.index = mesh.index
    geom.attributes = mesh.attributes
    geom.instanceCount = 0
    for (const [name, n] of [['fxCenter',4], ['fxAxis',4], ['fxExtent',3], ['fxTint',4]]) {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(count * n), n)
      geom.setAttribute(name, a.setUsage(THREE.DynamicDrawUsage))
    }
    const mat = new THREE.NodeMaterial()
    mat.vertexNode = vert()
    mat.fragmentNode = shade ? shade() : paint
    mat.side = THREE.DoubleSide
    mat.transparent = true
    mat.depthWrite = false
    mat.fog = false
    mat.blending = additive ? THREE.AdditiveBlending : THREE.NormalBlending
    mat.forceSinglePass = true
    this.mesh = new THREE.Mesh(geom, mat)
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    this.mesh.renderOrder = order
    scene.add(this.mesh)
  }
  add(pos, color, life, width, length) {
    const i = this.active < this.capacity ? this.active++ : this.cursor++ % this.capacity
    const p = this.objects[i] ??= {
      pos: new V(), vel: new V(), q: new THREE.Quaternion(),
      dir: new V(), tint: new THREE.Color(),
    }
    p.pos.copy(pos)
    p.vel.set(0, 0, 0)
    p.q.identity()
    p.dir.copy(up)
    p.tint.set(color)
    p.life = life
    p.age = p.drag = p.gravity = p.twist = p.offset = 0
    p.width = width
    p.length = length
    p.fade = 1
    return p
  }
  step(dt, write) {
    if (!this.active) return
    const g = this.mesh.geometry
    const {fxCenter: center, fxAxis: axis, fxExtent: extent, fxTint: tint} = g.attributes
    for (let i = 0; i < this.active; i++) {
      const p = this.objects[i]
      p.age += dt
      if (p.age >= p.life) {
        this.objects[i] = this.objects[--this.active]
        this.objects[this.active] = p
        i--
        continue
      }
      p.vel.multiplyScalar(1 / (1 + dt * p.drag))
      p.vel.y -= dt * p.gravity
      p.pos.addScaledVector(p.vel, dt)
      const t = p.age / p.life
      write(p, t, axis, extent, i, dt)
      center.setXYZW(i, p.pos.x, p.pos.y, p.pos.z, max(0, 1 - t * 7))
      tint.setXYZW(i, p.tint.r, p.tint.g, p.tint.b, p.fade)
    }
    if (this.active) {
      for (const attr of [center, axis, extent, tint]) {
        attr.clearUpdateRanges()
        attr.addUpdateRange(0, this.active * attr.itemSize)
        attr.needsUpdate = true
      }
    }
    g.instanceCount = this.active
    this.mesh.visible = this.active > 0
  }
}

function tumble(p, t, axis, extent, i, dt) {
  const y = p.width * .24
  // Small fragments start to flutter as they lose momentum.
  if (p.length < .1 && p.vel.y < 0) {
    const drift = 2 * p.twist * p.age
    p.vel.x += dt * 7 * cos(drift)
    p.vel.z += dt * 7 * sin(drift)
  }
  if (p.pos.y <= y && p.vel.y < 0) {
    p.pos.y = y
    p.vel.multiplyScalar(.65)
    p.vel.y *= -.55
    p.twist *= .55
    if (p.vel.y < .5) {
      p.gravity = 0
      p.vel.set(0, 0, 0)
      p.twist = 0
    }
  }
  spin.setFromAxisAngle(p.dir, p.twist * dt)
  p.q.multiply(spin)
  const k = 1 - t ** 4
  extent.setXYZ(i, p.width * k, p.length * k, p.width * .42 * k)
  axis.setXYZW(i, p.q.x, p.q.y, p.q.z, p.q.w)
}

function streak(p, t, axis, extent, i) {
  if (p.gravity) p.dir.copy(p.vel).normalize()
  const k = 1 - t * t
  extent.setXYZ(i, p.length * k * .5, p.width * k * .5, 0)
  axis.setXYZW(i, p.dir.x, p.dir.y, p.dir.z, p.offset)
  p.fade = min(1, (1 - t) * 3)
}

function expand(p, t, axis, extent, i, dt) {
  spin.setFromAxisAngle(front, p.twist * dt)
  p.q.multiply(spin)
  extent.setXYZ(i, p.length * (1 - .72 * (1 - t) ** 3), p.width * (1 - .73 * t), 0)
  axis.setXYZW(i, p.q.x, p.q.y, p.q.z, p.q.w)
  p.fade = (1 - t ** 2) * .90
}

function glow(p, t, axis, extent, i) {
  const k = .67 + min(.33, 1.6 * t)
  extent.setXYZ(i, p.length * k, p.width * k, 0)
  axis.setXYZW(i, cos(p.twist), sin(p.twist), 0, 0)
  p.fade = (1 - t) ** 2
}

export class Effects {
  constructor(scene) {
    this.glass = new Batch(scene, 540, splinter(), glass)
    // Write real depth so shards participate in contact occlusion and
    // screen-space reflections on the polished deck.
    this.glass.mesh.material.transparent = false
    this.glass.mesh.material.depthWrite = true
    this.rays = new Batch(scene, 800, needle(), stroke, null, false, 1)
    this.dials = new Batch(scene, 40, new THREE.PlaneGeometry(1, 1, 96, 1), dial, dialPaint, false, 2)
    this.lights = new Batch(scene, 128, new THREE.PlaneGeometry(2, 2), halo, haloPaint, true, 3)
    this.batches = [this.glass, this.rays, this.dials, this.lights]
  }
  update(dt, camera) {
    this.glass.step(dt, tumble)
    this.rays.step(dt, streak)
    this.dials.step(dt, expand)
    this.lights.step(dt, glow)
  }
  clear() {
    for (const b of this.batches) {
      b.active = b.cursor = b.mesh.geometry.instanceCount = 0
      b.mesh.visible = false
    }
  }
  dispose() {
    for (const {mesh} of this.batches) {
      mesh.removeFromParent()
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
  }
  ring(pos, normal, color, life, radius, width, speed) {
    const p = this.dials.add(pos, color, life, width, radius)
    p.q.setFromUnitVectors(front, normal)
    p.twist = speed
    return p
  }
  chunk(pos, color, size, velocity, life) {
    const p = this.glass.add(pos, color, life, size * range(.29,.84), size)
    p.q.random()
    p.dir.randomDirection()
    p.twist = range(6, 19)
    p.vel.copy(velocity)
    p.gravity = range(10, 15)
    p.drag = range(1.1, 2.0)
  }
  // Light at the fracture, a horizontal lens streak and a perpendicular glint.
  flare(pos, color, size, time) {
    const a = range(-.22, .22)
    this.lights.add(pos, color, time, size, size).tint.multiplyScalar(2.1)
    this.lights.add(pos, white, time * .8, size * .09, size * 1.84).twist = a
    this.lights.add(pos, color, time * .66, size * .06, size * .86).twist = a + PI * .5
  }
  flash(pos, color, size = 1) {
    this.flare(pos, color, .57 * size, .16)
    for (let i = 0; i < 9; i++) {
      const p = this.rays.add(pos, i % 2 ? color : white, range(.07,.15), .032 * size, range(.18, .49) * size)
      p.dir.randomDirection()
      p.vel.copy(p.dir).multiplyScalar(1.3 * size)
      p.offset = -.67
    }
  }
  shatter(pos, dir, heavy = false) {
    const scale = heavy ? 1.2 : 1
    const hot = pos.clone().addScaledVector(up, .21).addScaledVector(dir, -.36)
    this.flare(hot, fire, 1.66 * scale, .35)
    this.ring(hot, dir, white, .24, 1.25 * scale, .135, 3.6)
    const oblique = new V(.31, .93, .16).normalize()
    this.ring(hot, oblique, brass, .41, 1.68 * scale, .18, -4.8)
    const palette = [0x9a112c, 0xed2921, 0xe33719, 0xdb1813, 0x570d25, ink, 0xff9b24, 0xbd6f26]
    // Big fragments come from the torso. Smaller pieces break from farther
    // down the body and carry much less momentum into the first bounce.
    for (let i = 0; i < 74 * scale; i++) {
      const k = i / (74 * scale)
      const body = pos.clone().addScaledVector(randomUnit(), range(.04, .25) * scale)
      body.y += range(-.63, .62) * (.33 + k)
      const v = randomUnit().multiplyScalar(range(1.8, 6.8))
      v.y = v.y * .72 + 2.5
      v.addScaledVector(dir, range(1.2, 4.5))
      this.chunk(body, pick(palette), (.058 + .30 * (1 - k) ** 3) * scale, v, range(.78, 2))
    }
    for (let i = 0; i < 88; ++i) {
      const slash = i < 22
      const color = slash && i % 3 === 0 ? ink : pick([white, white, brass, fire])
      const length = slash ? range(.54, 1.42) : range(.045, .32)
      const spark = this.rays.add(hot, color, slash ? range(.11, .25) : range(.28, .85),
        (slash ? range(.027,.079) : range(.009,.033)) * scale, length * scale)
      spark.dir.randomDirection()
      spark.pos.addScaledVector(spark.dir, range(0, .36))
      spark.vel.copy(spark.dir).multiplyScalar(range(5, 14) * scale)
      spark.drag = slash ? 5 : 3.6
      spark.offset = slash ? -.46 : .62
      if (!slash) spark.gravity = range(1, 6)
    }
  }
  impact(pos, dir, color, size = 1) {
    const tip = pos.clone().addScaledVector(dir, .028)
    this.flare(tip, color, .43 * size, .18)
    this.ring(tip, dir, color, .20, .38 * size, .074 * size, -4)
    for (let i = 0; i < 16; i++) {
      const v = randomUnit().addScaledVector(dir, 1.04).normalize()
      const p = this.rays.add(tip, i % 3 ? color : white, range(.10,.36), range(.011,.028) * size, range(.10,.36) * size)
      p.vel.copy(v).multiplyScalar(range(2, 8) * size)
      p.gravity = 5
      p.drag = 3.5
      if (i % 3 === 0) this.chunk(tip, i % 2 ? ink : color, range(.04,.12) * size, v.multiplyScalar(range(1.5, 4)), range(.32,.72))
    }
  }
  spawn(pos) {
    const base = pos.clone().addScaledVector(up, .046)
    this.ring(base, up, fire, .48, 1.12, .24, 3.3)
    this.ring(base, up, white, .52, .81, .13, -4).vel.y = 2.7
    this.flare(base, fire, .89, .43)
    for (let i = 0; i < 29; i++) {
      const angle = i * tau / 29
      const p = this.rays.add(base, i % 3 ? brass : white, range(.22,.71), .016, range(.12,.72))
      p.pos.x += cos(angle) * range(.34,.65)
      p.pos.z += sin(angle) * range(.34,.65)
      p.vel.y = range(1, 4)
      p.offset = -1
    }
  }
  dash(pos, dir) {
    const rotation = new THREE.Quaternion().setFromUnitVectors(front, dir)
    for (let i = 0; i < 30; i++) {
      const a = i * tau / 30
      const offset = new V(cos(a), sin(a), 0).applyQuaternion(rotation)
      const p = this.rays.add(pos, i % 4 ? teal : white, range(.13,.34), range(.005,.023), range(.8,2.5))
      p.dir.copy(dir)
      p.pos.addScaledVector(dir, range(.42,2.5)).addScaledVector(offset, range(.47,1.1))
      p.vel.copy(dir).multiplyScalar(range(1, 6))
    }
  }
}
