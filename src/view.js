import * as T from 'three/webgpu'
import { uv, length, smoothstep } from 'three/tsl'
import { createArena } from './arena.js'
import { Pipeline } from './pipeline.js'
import { createSentinel } from './sentinels.js'
import { createHands, makeRelic } from './relics.js'
import { Effects } from './fx.js'
import { boltSprite, tickBolts } from './bolt.js'
import { gear } from './game.js'
import { vec, up, clamp } from './space.js'

const mint = 0x3bffe5, fire = 0xff4c1c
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
const traceMat = [basic(0x38ffed,.76),basic(0xff330e,.9)]
const fadeMat = [basic(0x22eccd,.2),basic(0xff370a,.23)]
const coreMat = basic(0xfff6c1)
const ray = new T.CylinderGeometry(1,.016,1,7,1,true)
const orb = new T.OctahedronGeometry(1,1)
const ring = new T.RingGeometry(.335,.35,40)
const ringMat = basic(mint,.62)
const vertical = vec(0,1,0)
const maxDpr = { low:1, medium:1.38, high:2 }

function makeDrop(d) {
  const group = new T.Group()
  const model = makeRelic(d.kind)
  const arc = new T.Mesh(ring,ringMat)
  arc.rotation.x = Math.PI / 2
  const shade = shadow()
  group.add(model,arc,shade)
  return { root:group, update(time,target) {
    group.position.copy(d.pos)
    const chosen = d === target
    model.position.y = d.ground ? .05 + .06 * Math.sin(2.7*time + d.id) : 0
    model.rotation.set(d.ground ? .1 : d.spin, d.ground ? d.id + time * .76 : d.id + d.spin * .49,
      d.ground ? Math.PI * .46 : .38 + d.spin * .62)
    if (d.ground && (d.kind === 'saber' || d.kind === 'maul')) model.rotation.x = Math.PI * .47
    shade.position.y = arc.position.y = d.ground ? -.222 : -d.pos.y + .017
    arc.position.y += .012
    shade.scale.set(.92,.63,1)
    arc.visible = d.ground
    arc.scale.setScalar(chosen ? 1.34 : .8)
  } }
}

function makeBolt(b) {
  const root = new T.Group()
  const center = new T.Mesh(orb,coreMat)
  const trail = new T.Mesh(ray,traceMat[+b.hostile])
  const glow = new T.Mesh(ray,fadeMat[+b.hostile])
  let hostile = b.hostile, sprite = boltSprite(hostile)
  root.add(center,sprite,trail,glow)
  return {root,update() {
    if (hostile !== b.hostile) {
      root.remove(sprite)
      hostile = b.hostile
      sprite = boltSprite(hostile)
      root.add(sprite)
      trail.material = traceMat[+hostile]
      glow.material = fadeMat[+hostile]
    }
    root.position.copy(b.pos)
    root.quaternion.setFromUnitVectors(vertical,b.dir)
    const len = Math.min(hostile ? 3.4 : 2.25,b.speed * b.age) + .001
    const r = b.kind === 'lance' ? .057 : hostile ? .033 : .023
    center.scale.set(r*1.45,r*4,r*1.45)
    trail.scale.set(r,len,r)
    glow.scale.set(r*2.65,len,r*2.65)
    trail.position.y = glow.position.y = -len/2
  }}
}

function actor(e) {
  const sentinel = createSentinel(e.type)
  const group = sentinel.root
  const item = makeRelic(e.kind)
  if (e.kind === 'maul' || e.kind === 'saber') item.rotation.x = Math.PI/2
  sentinel.socket.add(item)
  const shade = shadow(), light = boltSprite(true)
  group.add(shade,light)
  return {root:group, dispose(){ group.children[0].material.dispose() }, update(time, target, g) {
    group.position.copy(e.pos)
    const heading = g.pos.clone().sub(e.pos)
    if (!e.dead) group.rotation.y = Math.atan2(heading.x,heading.z)
    const armed = e.kind !== 'fists'
    item.visible = armed
    sentinel.animate({ ...e, time, armed, melee: !!gear[e.kind].range })
    const focus = Math.max(e.charge, e.attack * .87) * (1 - e.stun)
    light.visible = focus > .09 && !e.dead
    light.position.set(0,1.49,.42)
    light.scale.setScalar(focus * 1.46)
    shade.scale.set(1.66 * (1-e.death),1.08 * (1-e.death),1)
  }}
}

export class View {
  constructor(canvas) {
    this.renderer = new T.WebGPURenderer({ canvas, powerPreference:'high-performance' })
    this.scene = new T.Scene()
    this.front = new T.Scene()
    this.camera = new T.PerspectiveCamera(71, 1,.045,180)
    this.lens = new T.PerspectiveCamera(62,1,.01,6)
    this.front.add(this.lens)
    this.hands = createHands()
    this.lens.add(this.hands.root)
    this.burst = boltSprite(false)
    // Add the flare into foreground RGB while preserving coverage for the world pass.
    this.burst.material = this.burst.material.clone()
    Object.assign(this.burst.material, {blending:T.CustomBlending, blendSrc:T.SrcAlphaFactor, blendDst:T.OneFactor, blendSrcAlpha:T.ZeroFactor, blendDstAlpha:T.OneFactor})
    this.hands.tip.add(this.burst)
    this.effects = new Effects(this.scene)
    this.figures = new Map()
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
    for (const f of this.figures.values()) { this.scene.remove(f.root); f.dispose?.() }
    this.figures.clear()
    if (this.stage !== game.index) {
      this.arena?.dispose()
      this.stage = game.index
      this.arena = createArena(this.scene,game.index)
    }
    this.elapsed = this.kick = this.lean = this.flash = this.shake = this.bob = 0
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
    if (name === 'throw' || name === 'catch') this.hands.equip(game.item.kind)
    this.hands.play(name === 'disarm' ? 'punch' : name)
    switch (name) {
      case 'fire':
        this.flash = .073
        this.kick = data.kind === 'stream' ? .013 : data.kind === 'scatter' ? .059 : .031
        this.shake = this.kick * .25
        break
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
        f = make(obj)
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
    camera.fov += ((71 + (game.dash ? 8 : 0) * shake + Math.abs(this.kick) * 23) - camera.fov) *
      (1-Math.exp(-dt*14))
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    hands.update(dt, { time:this.elapsed, speed, side:input.x, air:clamp(game.vy/7.7,-1,1),
      slide:game.slide, swayX:input.dx, swayY:input.dy, charge:game.cool })
    this.burst.visible = this.flash > 0
    this.burst.scale.setScalar(.245 * this.flash / .073)
    this.kick *= Math.exp(-dt * 15)
    this.shake *= Math.exp(-dt * 21)
    this.flash = Math.max(0,this.flash - dt)
    this.effects.update(world,camera)
    this.pipeline.render(this.scene,camera,this.quality,this.front,this.lens)
  }
}
