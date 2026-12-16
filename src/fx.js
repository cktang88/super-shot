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
const white = 0xfff7dc, sparkColor = 0xff3a19, fire = 0xff1d07, silver = 0xbbd2dc, ink = 0x161721
const range = (a, b) => a + random() * (b - a)
const pick = a => a[Math.floor(random() * a.length)]
const randomUnit = () => new V().randomDirection()

// Solve linear drag and gravity over the whole frame. An Euler step made
// the same shard fall several centimetres farther on slower displays.
export function advanceDebris(pos, velocity, dt, drag, gravity) {
  const travel = drag ? -Math.expm1(-drag * dt) / drag : dt
  pos.addScaledVector(velocity, travel)
  pos.y -= gravity * (drag ? (dt - travel) / drag : .5 * dt * dt)
  velocity.multiplyScalar(1 - drag * travel)
  velocity.y -= gravity * travel
}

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

// Shards use a quaternion for axis. Strokes get a direction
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
  base.assign(mix(base, vec3(1, .058, .015), edge.mul(smoothstep(.12,.62,lighting))))
  base.addAssign(vec3(1.5, 1.2, .80).mul(glint).mul(edge.add(.52)))
  base.addAssign(vec3(.48, .48, .48).mul(step(.63, r.y)).mul(dot(v, out).oneMinus().max(0)))
  base.addAssign(vec3(1.3,.14,.02).mul(center.w).mul(edge.add(.2)))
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

// Layered, hard-edged smoke shapes with a faint halftone shadow.
// Each billow spins and stretches in the plane facing the camera.
const smokePaint = Fn(() => {
  const p = uv().mul(2).sub(1)
  const cell = (x,y,radius) => p.sub(vec2(x,y)).length().div(radius)
  const edge = cell(.02,.14,.69).min(cell(-.37,-.12,.50))
    .min(cell(.38,-.22,.53)).min(cell(-.08,-.46,.4)).min(cell(.59,.14,.36)).toVar()
  const tone = uv().mul(21).fract().sub(.5).length()
  const grain = smoothstep(.2,.37,tone).mul(.12)
  const alpha = smoothstep(.78,1,edge).oneMinus().sub(grain).max(0).mul(paint.a)
  const light = step(.1,p.y.sub(p.x.mul(.37))).mul(.24)
  return vec4(paint.rgb.mul(light.add(.76)),alpha)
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
    p.realTime = false
    p.life = life
    p.age = p.drag = p.gravity = p.twist = p.offset = 0
    p.width = width
    p.length = length
    p.fade = 1
    return p
  }
  step(world, write, real=world) {
    if (!this.active) return
    const g = this.mesh.geometry
    const {fxCenter: center, fxAxis: axis, fxExtent: extent, fxTint: tint} = g.attributes
    // Preserve draw order as billows expire. Moving the last puff into a
    // hole made overlapping translucent layers visibly flicker.
    let used = 0
    for (let j = 0; j < this.active; j++) {
      const p = this.objects[j]
      const dt=p.realTime ? real : world
      p.age += dt
      if (p.age >= p.life) continue
      const i = used++
      if (i !== j) {
        this.objects[j] = this.objects[i]
        this.objects[i] = p
      }
      advanceDebris(p.pos, p.vel, dt, p.drag, p.gravity)
      const t = p.age / p.life
      write(p, t, axis, extent, i, dt)
      center.setXYZW(i, p.pos.x, p.pos.y, p.pos.z, max(0, 1 - t * 7))
      tint.setXYZW(i, p.tint.r, p.tint.g, p.tint.b, p.fade)
    }
    this.active = used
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

function billow(p, t, axis, extent, i) {
  const a = p.twist + p.offset * t
  const s = .36 + 1.1 * (1 - (1-t)**3)
  axis.setXYZW(i, cos(a), sin(a), 0, 0)
  extent.setXYZ(i, p.length * s, p.width * s, 0)
  p.fade = .45 * min(1, t*9) * (1-t)**1.4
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
    this.smoke = new Batch(scene, 180, new THREE.PlaneGeometry(2, 2), halo, smokePaint)
    this.lights = new Batch(scene, 128, new THREE.PlaneGeometry(2, 2), halo, haloPaint, true, 3)
    this.batches = [this.glass, this.rays, this.smoke, this.lights]
  }
  update(dt, camera, real=dt) {
    this.glass.step(dt, tumble)
    this.rays.step(dt, streak, real)
    this.smoke.step(dt, billow)
    this.lights.step(dt, glow, real)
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
  dust(pos, dir, size, count, dark = false) {
    for (let i=0; i<count; ++i) {
      const shade = dark ? pick([0x31313b, 0x524a4e, 0x807977]) : pick([0x93939c, 0xbfbeb9, 0x686874])
      const p = this.smoke.add(pos, shade, range(.4,1.14), range(.11,.29)*size, range(.19,.35)*size)
      p.vel.randomDirection().multiplyScalar(range(.6,2.4)*size).addScaledVector(dir,1.3*size)
      p.vel.y += size*.62
      p.drag=4
      p.gravity=-.67
      p.twist=range(-1,1)
      p.offset=range(-.9,.9)
    }
  }
  // A pressure front kicks loose dust and hot flecks out across the surface.
  ring(pos, normal, color, life, radius, width, speed) {
    const rotation = new THREE.Quaternion().setFromUnitVectors(up,normal)
    let last
    for (let i=0; i<17; ++i) {
      const a = tau * (i + random()) / 17
      const aim = new V(cos(a),range(.02,.3),sin(a)).applyQuaternion(rotation)
      const p = this.smoke.add(pos, pick([0x685e59,0x433d40,0xaaaaab]), life*range(.7,1.44), width, width*1.84)
      p.vel.copy(aim).multiplyScalar(range(.9,2)*radius/life)
      p.drag=2.5
      p.twist=range(-.33,.33)
      p.offset=speed*.09
      const streak=this.rays.add(pos,color,life*range(.33,.87),width*.08,width*range(.68,2))
      streak.dir.copy(aim).normalize()
      streak.vel.copy(p.vel).multiplyScalar(1.22)
      last=p
    }
    return last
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
  // Tight anamorphic flares, kept horizontal in the camera plane.
  flare(pos, color, size, time) {
    const a = range(-.043, .043)
    this.lights.add(pos, color, time, size, size).tint.multiplyScalar(2.1)
    this.lights.add(pos, white, time * .8, size * .056, size * 1.96).twist = a
    this.lights.add(pos, color, time * .66, size * .25, size * .71).twist = a
  }
  // Close contacts stay small on screen. The spark follows the wrist
  // clock so hit-stop cannot leave a white patch over the opponent.
  bladeSpark(pos, color, distance) {
    const scale=Math.min(1.35,distance)
    const glint=this.lights.add(pos,color,.095,.012*scale,.24*scale)
    glint.realTime=true
    glint.twist=.19
    const core=this.lights.add(pos,white,.079,.115*scale,.115*scale)
    core.realTime=true
    for(let i=0;i<7;i++) {
      const p=this.rays.add(pos,i%2 ? color : white,range(.072,.126),.008*scale,range(.052,.125)*scale)
      p.realTime=true
      p.dir.randomDirection()
      p.vel.copy(p.dir).multiplyScalar(1.8*scale)
      p.offset=-.46
    }
  }
  // An ivory star snaps shut in real time. Flecks remain on
  // the world clock so their arcs are still readable when time slows.
  armor(pos,dir) {
    const point=pos.clone().addScaledVector(dir,-.038)
    const flash=this.lights.add(point,white,.105,.265,.265)
    flash.realTime=true
    for(let i=0;i<16;i++) {
      const v=randomUnit().addScaledVector(dir,-.62).normalize()
      const length=range(.06,.28)
      const stroke=this.rays.add(point,i%4 ? white : 0xffce76,range(.11,.23),range(.008,.018),length)
      stroke.dir.copy(v)
      stroke.vel.copy(v).multiplyScalar(range(1.8,5.3))
      stroke.pos.addScaledVector(v,.042)
      stroke.gravity=8
      stroke.drag=4
      stroke.offset=-.38
      if(i%4===0) {
        const slash=this.rays.add(point,white,.13,.025,length+.18)
        slash.realTime=true
        slash.dir.copy(v)
        slash.offset=.4
      }
    }
  }
  flash(pos, color, size = 1) {
    this.flare(pos, color, .59 * size, .12)
    this.dust(pos,up,.48*size,3)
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
    this.flare(hot, fire, 1.35 * scale, .23)
    this.dust(pos,dir,1.54*scale,12,true)
    const palette = [0x960e22, 0xff2621, 0xe33719, 0xdb1813, 0x570d25, ink, 0xa5211b, 0x262332]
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
      const slash = i < 26
      const color = slash ? pick([ink, ink, 0xe71510, white]) : pick([white,sparkColor,fire])
      const length = slash ? range(.78, 1.86) : range(.083, .41)
      const spark = this.rays.add(hot, color, slash ? range(.11, .25) : range(.28, .85),
        (slash ? range(.012,.062) : range(.008,.026)) * scale, length * scale)
      spark.dir.randomDirection().addScaledVector(dir, slash ? .25 : .8).normalize()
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
    this.dust(tip,dir,size*.76,5)
    for (let i = 0; i < 16; i++) {
      const v = randomUnit().addScaledVector(dir, 1.04).normalize()
      const p = this.rays.add(tip, i % 3 ? color : white, range(.14,.38), range(.006,.021) * size, range(.17,.49) * size)
      p.vel.copy(v).multiplyScalar(range(2, 8) * size)
      p.gravity = 5
      p.drag = 3.5
      if (i % 3 === 0) this.chunk(tip, i % 2 ? ink : color, range(.04,.12) * size, v.multiplyScalar(range(1.5, 4)), range(.32,.72))
    }
  }
  spawn(pos) {
    const base = pos.clone().addScaledVector(up,.04)
    this.dust(base,up,1.2,7)
    for (let i=0; i<12; ++i) {
      const p=this.rays.add(base,i%3 ? ink : silver,range(.12,.34),.012,range(.14,.46))
      p.dir.randomDirection()
      p.dir.y = range(.04,.26)
      p.dir.normalize()
      p.vel.copy(p.dir).multiplyScalar(range(1,4))
      p.drag=3
      p.offset=-.52
    }
  }
  dash(pos, dir) {
    const rotation = new THREE.Quaternion().setFromUnitVectors(front, dir)
    for (let i = 0; i < 30; i++) {
      const a = i * tau / 30
      const offset = new V(cos(a), sin(a), 0).applyQuaternion(rotation)
      const p = this.rays.add(pos, i % 4 ? silver : ink, range(.13,.34), range(.003,.014), range(1.2,3.3))
      p.dir.copy(dir)
      p.pos.addScaledVector(dir, range(.42,2.5)).addScaledVector(offset, range(.47,1.1))
      p.vel.copy(dir).multiplyScalar(range(1, 6))
    }
  }
}
