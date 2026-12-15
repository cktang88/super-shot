import * as T from 'three/webgpu'
import { uv, length, positionView, smoothstep } from 'three/tsl'
import { buildArena } from './levels.js'
import { Breakables } from './breakables.js'
import { Pipeline } from './pipeline.js'
import { createSentinel } from './sentinels.js'
import { createHands, makeRelic } from './relics.js'
import { Effects } from './fx.js'
import { boltSprite, tickBolts } from './bolt.js'
import { gear } from './game.js'
import { focusDistance, enemyPose, tips } from './shot.js'
import { vec, up, clamp } from './space.js'

// Use one vertical FOV for both passes. Wider canvases reveal more of the
// level horizontally, without zooming either pass during a dash or recoil.
export const verticalFov = 60
const mint = 0xffcd91, fire = 0xff4c1c
const ink = new T.MeshBasicNodeMaterial({ color:0x0b0920, transparent:true, depthWrite:false })
ink.opacityNode = smoothstep(.07,.5,length(uv().sub(.5))).oneMinus().mul(.74)
const plane = new T.PlaneGeometry()
const shadow = () => {
  const m = new T.Mesh(plane, ink)
  m.rotation.x = -Math.PI/2
  m.position.y = .016
  m.scale.set(1.52,1.02,1)
  return m
}
const basic = (color,opacity=1) => new T.MeshBasicMaterial({
  color, transparent: opacity < 1, opacity, depthWrite:opacity === 1, side:T.DoubleSide,
})
const streak = (color,alpha=1) => {
  const material = new T.MeshBasicNodeMaterial({
    color,transparent:true,depthWrite:false,side:T.FrontSide,
  })
  material.opacityNode = smoothstep(.14,.94,positionView.z.negate()).mul(alpha)
  return material
}
const traceMat = [streak(0xffab31,.92),streak(0xff1804)]
const fadeMat = [streak(0xffe488,.28),streak(0xff2605,.24)]
const coreMat = streak(0xfff6c1)
const ray = new T.CylinderGeometry(1,.016,1,7,1,true)
const orb = new T.OctahedronGeometry(1,1)
const ring = new T.RingGeometry(.326,.344,44,1,.65,4.8)
const ringMat = basic(0x127c83,.65)
const marker = new T.SpriteNodeMaterial({ transparent:true, depthWrite:false, fog:false })
// A mint enamel kite with a dark surround stays legible against silver architecture.
const kite = uv().sub(.5).abs()
const radius = kite.x.add(kite.y)
marker.opacityNode = smoothstep(.46,.495,radius).oneMinus()
marker.colorNode = radius.lessThan(.31).and(radius.greaterThan(.13))
  .select(new T.Color(0x47ffe0),new T.Color(0x051e2a))
const jacketMat = [streak(0x4a2019),streak(0x720319)]
const unitDrop = vec(1.2,1.2,1.2)
const vertical = vec(0,1,0)
const maxDpr = { low:1, medium:1.38, high:2 }

function transferPose(model,transform) {
  model.updateWorldMatrix(true,false)
  const position=vec(),rotation=new T.Quaternion(),scale=vec()
  transform.clone().multiply(model.matrixWorld).decompose(position,rotation,scale)
  return {position,rotation,scale}
}

function makeDrop(d,release) {
  const group = new T.Group()
  const pivot = new T.Group()
  const model = makeRelic(d.kind,true)
  const bounds = new T.Box3().setFromObject(model)
  const center=bounds.getCenter(vec())
  model.position.sub(center)
  if (release) release.position.add(center.multiply(release.scale).applyQuaternion(release.rotation))
  pivot.add(model)
  const arc = new T.Mesh(ring,ringMat)
  arc.rotation.x = Math.PI/2
  const shade = shadow()
  const badge = new T.Sprite(marker)
  group.add(pivot,arc,shade,badge)
  return { root:group, model, update(time,target,g) {
    group.position.copy(d.pos)
    const chosen = d === target, dist = g.eye.distanceTo(d.pos)
    const wave = Math.sin(2.7*time+d.id)
    group.visible = dist > .43 && (!d.swapped || d.age > .11)
    if (d.ground) {
      pivot.position.y = .15 + .028 * wave
      const blade = d.kind === 'saber' || d.kind === 'maul'
      const turn = Math.sin(time * .67 + d.id * .51)
      const bearing = Math.atan2(g.pos.x-d.pos.x, g.pos.z-d.pos.z)
      // Read the hole in a disc, the neck on a bottle and the long profile
      // of a dropped item even when approached from the end of its axis.
      if (d.kind === 'disc') {
        pivot.rotation.set(-.4, bearing + turn * .36, time * .6, 'YXZ')
      } else if (d.kind === 'shard') {
        pivot.rotation.set(1.22, bearing - 1.57 + turn * .3, 0, 'YXZ')
      } else {
        const angle = bearing - 1.57 + .37 * turn
        pivot.rotation.set(blade ? .56 : .13, angle, blade ? .16 : .24, 'YXZ')
      }
      pivot.scale.setScalar(blade ? 1.16 : 1.34)
    } else {
      pivot.position.y = 0
      if (release) {
        // The model leaves the actual palm, including any recoil in progress.
        // Close the gap to its physics center over the first part of the arc.
        const t=T.MathUtils.smoothstep(d.age,0,.1)
        if (t<1) group.visible=true
        group.position.lerp(release.position,1-t)
        pivot.rotation.set(d.spin,d.spin*.49,d.spin*.62)
        pivot.quaternion.premultiply(release.rotation)
        pivot.scale.copy(release.scale).lerp(unitDrop,t)
      } else {
        pivot.rotation.set(d.spin,d.id + d.spin*.49,.38 + d.spin*.62)
        pivot.scale.setScalar(1.2)
      }
    }
    badge.visible = !d.swapped && !d.thrown && !chosen
    badge.position.y = pivot.position.y + .4 + .035 * wave
    badge.scale.setScalar(clamp(.024*dist,.105,.26))
    shade.position.y = arc.position.y = d.ground ? -.222 : -d.pos.y + .017
    arc.position.y += .012
    shade.scale.set(.94,.77,1)
    arc.visible = d.ground && chosen
    arc.scale.setScalar(chosen ? 1.19 : .89)
  } }
}

function makeBolt(b) {
  const root = new T.Group()
  const center = new T.Mesh(orb,coreMat)
  const body = new T.Mesh(orb,jacketMat[+b.hostile])
  const trail = new T.Mesh(ray,traceMat[+b.hostile])
  const glow = new T.Mesh(ray,fadeMat[+b.hostile])
  let hostile = b.hostile, sprite = boltSprite(hostile)
  root.add(center,body,sprite,trail,glow)
  trail.renderOrder = 1
  body.renderOrder = 2
  center.renderOrder = 3
  return {root,update() {
    if (hostile !== b.hostile) {
      root.remove(sprite)
      hostile = b.hostile
      sprite = boltSprite(hostile)
      root.add(sprite)
      body.material = jacketMat[+hostile]
      trail.material = traceMat[+hostile]
      glow.material = fadeMat[+hostile]
    }
    root.position.copy(b.pos)
    root.quaternion.setFromUnitVectors(vertical,b.dir)
    const len = Math.min(hostile ? 3.4 : 2.25,b.pos.distanceTo(b.source)) + .001
    const r = hostile ? (b.kind === 'lance' ? .057 : .045) : .012
    center.scale.set(r*1.43,r*2.84,r*1.43)
    center.position.y = r * 2.66
    body.scale.set(r*2.25,r*4,r*2.25)
    body.position.y = -r
    sprite.scale.setScalar(hostile ? .82 : .21)
    sprite.position.y = r*4.8
    trail.scale.set(r,len,r)
    glow.scale.set(r*2.65,len,r*2.65)
    trail.position.y = glow.position.y = -len/2
  }}
}

function actor(e) {
  const sentinel = createSentinel(e.type)
  const group = sentinel.root
  const item = makeRelic(e.kind)
  sentinel.socket.add(item)
  const shade = shadow(), light = boltSprite(true)
  group.add(shade)
  sentinel.socket.add(light)
  return {root:group, dispose(){ group.children[0].material.dispose() }, update(time, target, g) {
    group.position.copy(e.pos)
    const heading = g.pos.clone().sub(e.pos)
    if (!e.dead) group.rotation.y = Math.atan2(heading.x,heading.z)
    const armed = e.kind !== 'fists'
    item.visible = armed
    const melee = !!gear[e.kind].range
    const firingPose = melee ? null : enemyPose(e.kind, up(g.eye,-.39).sub(e.pos))
    sentinel.animate({ ...e, time, armed, melee, firingPose })
    const focus = Math.max(e.charge, e.attack * .87) * (1 - e.stun)
    light.visible = focus > .16 && !e.dead && !gear[e.kind].range
    if (light.visible) light.position.fromArray(tips[e.kind])
    light.scale.setScalar(focus * 1.12)
    shade.scale.set(1.66 * (1-e.death),1.08 * (1-e.death),1)
  }}
}

export class View {
  constructor(canvas) {
    this.renderer = new T.WebGPURenderer({ canvas, powerPreference:'high-performance' })
    this.scene = new T.Scene()
    this.front = new T.Scene()
    this.camera = new T.PerspectiveCamera(verticalFov, 1,.045,180)
    this.lens = new T.PerspectiveCamera(verticalFov,1,.01,6)
    this.front.add(this.lens)
    this.hands = createHands()
    this.lens.add(this.hands.root)
    this.burst = boltSprite(false)
    this.scene.add(this.burst)
    this.effects = new Effects(this.scene)
    this.props = new Breakables(this.scene,this.effects)
    this.figures = new Map()
    this.releases = new WeakMap()
    this.stage = -1
    this.kick = this.lean = this.flash = this.shake = this.elapsed = 0
    this.bob = 0
  }

  async init() {
    await this.renderer.init()
    this.pipeline = new Pipeline(this.renderer)
    const backend = this.renderer.backend
    const gl = backend.gl
    const ext = gl?.getExtension('WEBGL_debug_renderer_info')
    const device = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : backend.device?.adapterInfo?.description || ''
    this.software = /swiftshader|llvmpipe|software/i.test(device + backend.device?.adapterInfo?.architecture)
    this.backend = backend.isWebGPUBackend ? 'WebGPU' : 'WebGL2'
  }

  start(game,settings) {
    this.effects.clear()
    this.props.reset(game.map.props)
    for (const f of this.figures.values()) { this.scene.remove(f.root); f.dispose?.() }
    this.figures.clear()
    if (this.stage !== game.index) {
      this.arena?.dispose()
      this.stage = game.index
      this.arena = buildArena(this.scene,game.index)
    }
    this.elapsed = this.kick = this.lean = this.flash = this.shake = this.bob = 0
    this.launch = null
    this.impulse = 0
    this.hands.equip(game.item.kind)
    this.resize(settings)
  }

  resize(settings) {
    const w = innerWidth,h = innerHeight
    const auto = this.software ? 'low' : matchMedia('(pointer:coarse)').matches ? 'medium' : 'high'
    const q = this.quality = settings.quality === 'auto' ? auto : settings.quality
    const area = this.software && settings.quality === 'auto' ? 780000 :
      {low:1250000, medium:1900000, high:3200000}[q]
    this.renderer.setPixelRatio(Math.min(maxDpr[q], devicePixelRatio,Math.sqrt(area / (w*h))))
    this.renderer.setSize(w,h,false)
    this.lens.aspect = this.camera.aspect = w/h
    this.lens.updateProjectionMatrix()
    this.camera.updateProjectionMatrix()
  }

  event(name,data,game) {
    const fx = this.effects
    if (name === 'throw') {
      this.releases.set(data,transferPose(this.hands.item,this.camera.matrixWorld))
      this.hands.equip(game.item.kind,name)
    } else if (name === 'catch') {
      const drop=this.figures.get(data)
      const incoming=drop?.root.visible && transferPose(drop.model,this.camera.matrixWorldInverse)
      this.hands.equip(game.item.kind,name,incoming && incoming.position.z<-.35 ? incoming : null)
    }
    this.hands.play(name === 'disarm' ? 'punch' : name)
    switch (name) {
      case 'fire':
        this.launch = { ...data.shot, depth:data.depth, scale:data.scale }
        this.burst.position.copy(data.shot.source)
        this.flash = .045
        this.impulse = data.kind === 'stream' ? .013 : data.kind === 'scatter' ? .059 : .031
        this.shake = this.impulse * .25
        break
      case 'break': this.props.break(data.index,data.pos,data.dir); break
      case 'dash': fx.dash(data.pos,data.dir); this.lean += .052; break
      case 'parry': fx.flash(data.pos,mint,1.45); this.kick = .048; break
      case 'disarm': fx.impact(up(data.pos,1.3),game.dir.clone().negate(),mint); break
      case 'enemyFire': fx.flash(data.pos,fire,.83); break
      case 'wall': fx.impact(data.pos.clone().addScaledVector(data.dir,-.046),data.dir.clone().negate(),data.hostile ? fire : mint,.6); break
      case 'cancel': fx.impact(data.pos,data.dir,mint,1.25); break
      case 'hit': fx.impact(data.pos,data.dir.clone().negate(),0xffac38,1.4); this.shake = .011; break
      case 'kill':
        this.shake = .012
        fx.shatter(data.pos,data.dir,data.enemy.type === 'warden')
        break
      case 'spawn': fx.spawn(data.pos); break
      case 'land': this.kick = -.027; break
      case 'hurt': this.lean = .085; this.shake = .03; break
    }
  }

  render(game,dt,world,input,settings,target) {
    const {camera,hands} = this
    this.elapsed += dt
    this.arena.update(game.time)
    tickBolts(game.time)
    const seen = new Set()
    const sync = (obj,make) => {
      seen.add(obj)
      let f = this.figures.get(obj)
      if (!f) {
        f = make(obj,this.releases.get(obj))
        this.figures.set(obj,f)
        this.scene.add(f.root)
      }
      f.update(game.time,target?.obj,game)
    }
    for (const e of game.enemies) sync(e,actor)
    for (const d of game.drops) if (!d.remove) sync(d,makeDrop)
    for (const b of game.bolts) sync(b,makeBolt)
    for (const [o,f] of this.figures) if (!seen.has(o)) {
      this.scene.remove(f.root)
      this.figures.delete(o)
      f.dispose?.()
    }
    const speed = clamp(Math.hypot(input.x,input.z)), shake = settings.shake ? 1 : 0
    this.bob += dt * speed * 12
    this.lean += (-.024 * input.x - this.lean) * (1 - Math.exp(-11*dt))
    const tremor = () => this.shake * Math.sin(this.elapsed*163) * shake
    camera.position.copy(game.eye)
    camera.position.y += Math.sin(this.bob) * speed * .022 * shake
    if (game.finished === 'lost') camera.position.y -= .18
    camera.rotation.set(game.pitch + this.kick * shake + tremor(),game.yaw + tremor()*.68,
      (this.lean + tremor()) * shake,'YXZ')
    camera.updateMatrixWorld()
    hands.update(dt, { time:this.elapsed, speed, side:input.x, air:clamp(game.vy/7.7,-1,1),
      slide:game.slide, swayX:input.dx, swayY:input.dy, launch:this.launch, camera,
      depth:this.launch?.depth ?? focusDistance(game) })
    this.launch = null
    this.burst.visible = this.flash > 0
    this.burst.scale.setScalar(.128 * this.flash / .045)
    // Let the camera follow the hand over the next few frames.
    this.kick = this.kick*Math.exp(-dt*15) + this.impulse*(1-Math.exp(-dt*42))
    this.impulse *= Math.exp(-dt*42)
    this.shake *= Math.exp(-dt * 21)
    this.flash = Math.max(0,this.flash - dt)
    const breaking = game.enemies.some(e => e.dead)
    this.props.update(world)
    this.effects.update(breaking && !game.stop ? Math.max(world,dt * .47) : world,camera)
    this.pipeline.render(this.scene,camera,this.quality,this.front,this.lens)
  }
}
