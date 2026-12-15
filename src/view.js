import * as T from 'three/webgpu'
import { uv, length, smoothstep } from 'three/tsl'
import { buildArena } from './levels.js'
import { Breakables } from './breakables.js'
import { Pipeline } from './pipeline.js'
import { createSentinel } from './sentinels.js'
import { createHands, makeRelic } from './relics.js'
import { contactShadow } from './contact.js'
import { Arrivals } from './arrival.js'
import { Brass } from './brass.js'
import { Effects } from './fx.js'
import { boltSprite, makeBolt, tickBolts } from './bolt.js'
import { objectProfiles } from './objects.js'
import { Follow, throwTime } from './motion.js'
import { graspTime } from './rearm.js'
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
const marker = new T.SpriteNodeMaterial({ transparent:true, depthWrite:false, fog:false })
// A mint enamel kite with a dark surround stays legible against silver architecture.
const kite = uv().sub(.5).abs()
const radius = kite.x.add(kite.y)
marker.opacityNode = smoothstep(.46,.495,radius).oneMinus()
marker.colorNode = radius.lessThan(.31).and(radius.greaterThan(.13))
  .select(new T.Color(0x47ffe0),new T.Color(0x051e2a))
const unit=vec(1,1,1), identity=new T.Quaternion()
const unitDrop = vec(1.2,1.2,1.2)
const maxDpr = { low:1, medium:1.38, high:2 }

function transferPose(model,transform) {
  model.updateWorldMatrix(true,false)
  const position=vec(),rotation=new T.Quaternion(),scale=vec()
  transform.clone().multiply(model.matrixWorld).decompose(position,rotation,scale)
  return {position,rotation,scale}
}

function makeDrop(d,release) {
  const profile=objectProfiles[d.kind]
  const tumble=vec(-1,.23,.27).normalize()
  const group = new T.Group()
  const pivot = new T.Group()
  const model = makeRelic(d.kind,true)
  const bounds = new T.Box3().setFromObject(model)
  const center=bounds.getCenter(vec())
  model.position.sub(center)
  if (release) release.offset=release.position.add(center.multiply(release.scale)
    .applyQuaternion(release.rotation)).sub(release.origin)
  pivot.add(model)
  const shade = shadow()
  const badge = new T.Sprite(marker)
  group.add(pivot,shade,badge)
  return { root:group, model, update(time,target,g) {
    group.position.copy(d.pos)
    const chosen = d === target, dist = g.eye.distanceTo(d.pos)
    const wave = Math.sin(2.7*time+d.id)
    group.visible = dist > .43 && (!d.swapped || d.age > .11)
    const still = d.ground && (profile || d.stock)
    if (still) {
      // Furniture collision includes dividers and seat backs. Rest each mesh
      // on its visible support instead of placing it on top of the collider.
      const [rx,ry,rz]=profile?.ground ?? [Math.PI/2,0,0]
      pivot.rotation.set(rx,ry+.28*Math.sin(d.id*3.7),rz,'YXZ')
      pivot.scale.setScalar(1)
      pivot.position.y=(d.surfaceOffset ?? 0)-.24+(profile?.height ?? .145)
    } else if (d.ground) {
      pivot.position.y = .08 + .018 * wave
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
        pivot.rotation.set(blade ? .34 : .13, angle, blade ? .16 : .24, 'YXZ')
      }
      pivot.scale.setScalar(blade ? 1.16 : 1.34)
    } else {
      pivot.position.y = 0
      if (release) {
        // The model leaves the actual palm, including any recoil in progress.
        // Close the gap to its physics center over the first part of the arc.
        const t=T.MathUtils.smoothstep(d.age,0,.084)
        if (t<1) group.visible=true
        group.position.addScaledVector(release.offset,1-t)
        pivot.quaternion.setFromAxisAngle(tumble,d.spin)
        pivot.quaternion.premultiply(release.rotation)
        pivot.scale.copy(release.scale).lerp(unitDrop,t)
      } else {
        pivot.rotation.set(d.spin,d.id + d.spin*.49,.38 + d.spin*.62)
        pivot.scale.setScalar(1.2)
      }
    }
    badge.visible = !d.swapped && !d.thrown && !chosen && (!still || dist<6.8)
    badge.position.y = pivot.position.y + (still ? .225 : .4) + .035 * wave
    badge.scale.setScalar(clamp(.024*dist,.105,.26))
    shade.visible = d.ground
    if (d.ground) {
      shade.position.y = (d.surfaceOffset ?? 0)-.222
      const long = ['saber','lance','maul','scatter'].includes(d.kind)
      shade.scale.set(still ? .24 : long ? .36 : .48,still ? .32 : long ? 1.4 : .68,1)
      shade.rotation.set(-Math.PI/2,pivot.rotation.y,0,'YXZ')
    }
  } }
}

function actor(e,releases) {
  const sentinel = createSentinel(e.type)
  const group = sentinel.root
  let item = makeRelic(e.kind)
  sentinel.socket.add(item)
  const shade = contactShadow(sentinel), light = boltSprite(true)
  const prints = sentinel.feet.map(shadow)
  group.add(shade.mesh,...prints)
  sentinel.socket.add(light)
  return {root:group, get item(){ return item }, dispose(){ group.children[0].material.dispose(); shade.mesh.material.dispose() }, update(time, target, g) {
    group.position.copy(e.pos)
    group.rotation.y = e.gait.yaw
    const armed = e.kind !== 'fists'
    if (armed && item.name!==e.kind) {
      item.removeFromParent()
      item=makeRelic(e.kind)
      sentinel.socket.add(item)
    }
    item.visible = armed
    const melee = !!gear[e.kind].range
    const firingPose = melee ? null : enemyPose(e.kind, ((e.flyby || e.lock)?.clone() || up(g.eye,-.39)).sub(e.pos))
    sentinel.animate({ ...e, time, armed, melee, firingPose })
    // Preserve the actual orientation of the ground model at contact.
    // Re-evaluate it relative to the moving socket as the actor rises.
    const ground=e.pickup?.held && releases.get(e.pickup)
    if (ground) {
      const t=T.MathUtils.smoothstep(e.pickup.time,graspTime,graspTime+.13)
      sentinel.socket.updateWorldMatrix(true,false)
      const local=sentinel.socket.matrixWorld.clone().invert().multiply(ground)
      local.decompose(item.position,item.quaternion,item.scale)
      item.position.multiplyScalar(1-t)
      item.quaternion.slerp(identity,t)
      item.scale.lerp(unit,t)
      if(t===1) releases.delete(e.pickup)
    } else {
      item.position.set(0,0,0)
      item.quaternion.identity()
      item.scale.setScalar(1)
    }
    const focus = Math.max(e.charge, e.attack * .87) * (1 - e.stun)
    light.visible = focus > .16 && !e.dead && !gear[e.kind].range
    if (light.visible) light.position.fromArray(tips[e.kind])
    light.scale.setScalar(focus * (e.lock && !e.attack ? 1.46 : 1.12))
    shade.update(e,g)
    for (let i=0; i<prints.length; i++) {
      const foot=sentinel.feet[i].position
      const contact=(1-e.death)*clamp(1-foot.y*4)
      prints[i].position.set(foot.x,.019,foot.z)
      prints[i].scale.set(.35*contact,.55*contact,1)
    }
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
    this.brass = new Brass(this.scene)
    this.arrivals = new Arrivals(this.scene)
    this.props = new Breakables(this.scene,this.effects)
    this.figures = new Map()
    this.releases = new WeakMap()
    this.stage = -1
    this.kick = this.lean = this.flash = this.shake = this.elapsed = 0
    this.bob = 0
    this.stride = new Follow(17)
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
    this.brass.clear()
    this.arrivals.clear()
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
    this.stride.reset()
    this.lastYaw=game.yaw
    this.lastPitch=game.pitch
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
      // Evaluate the exact release between frames, even on a slow display.
      this.hands.update(0,{windup:1})
      const hand=transferPose(this.hands.item,this.camera.matrixWorld)
      hand.origin=data.pos.clone()
      this.releases.set(data,hand)
      this.hands.equip(game.item.kind,name)
    } else if (name === 'catch') {
      const drop=this.figures.get(data)
      const incoming=drop?.root.visible && transferPose(drop.model,this.camera.matrixWorldInverse)
      this.hands.equip(game.item.kind,name,incoming && incoming.position.z<-.35 ? incoming : null)
    }
    if (name!=='disarm' || !(data.thrown || data.punched)) this.hands.play(name === 'disarm' ? 'punch' : name)
    switch (name) {
      case 'rearm': {
        const model=this.figures.get(data.drop)?.model
        if(model) {
          model.updateWorldMatrix(true,false)
          this.releases.set(data.enemy.pickup,model.matrixWorld.clone())
        }
        break
      }
      case 'fire':
        this.launch = { ...data.shot, depth:data.depth, scale:data.scale }
        this.burst.position.copy(data.shot.source)
        this.flash = .045
        this.impulse = data.kind === 'stream' ? .013 : data.kind === 'scatter' ? .059 : .031
        this.shake = this.impulse * .25
        break
      case 'break': this.props.break(data.index,data.pos,data.dir); break
      case 'dash': fx.dash(data.pos,data.dir); this.lean += .052; break
      case 'kick': this.lean-=.045; break
      case 'kickHit':
        fx.impact(data.pos,data.dir.clone().negate(),mint,1.22)
        this.impulse=.045
        this.shake=.015
        break
      case 'objectHit':
        fx.impact(data.pos,data.dir.clone().negate(),data.kind==='mug'?0xffffff:mint,.87)
        break
      case 'parry': fx.flash(data.pos,mint,1.45); this.kick = .048; break
      case 'disarm': {
        // Preserve the held transform right through the first tumbling frame.
        const held=this.figures.get(data.enemy)?.item
        if (held && data.loose) {
          const release=transferPose(held,new T.Matrix4())
          release.origin=data.loose.pos.clone()
          this.releases.set(data.loose,release)
        }
        const dir=data.dir || game.dir
        fx.impact(up(data.pos,1.3),dir.clone().negate(),mint)
        if (data.thrown) this.shake=.009
        break
      }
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
    for (const e of game.enemies) sync(e,o=>actor(o,this.releases))
    for (const d of game.drops) if (!d.remove) sync(d,makeDrop)
    for (const b of game.bolts) sync(b,makeBolt)
    for (const [o,f] of this.figures) if (!seen.has(o)) {
      this.scene.remove(f.root)
      this.figures.delete(o)
      f.dispose?.()
    }
    const speed = clamp(Math.hypot(input.x,input.z)), shake = settings.shake ? 1 : 0
    const stride = this.stride.step(speed,dt)
    this.bob += dt * stride * 12
    // Angular travel over the whole frame is independent of input polling
    // rate. It also includes arrow keys, touch gestures and replay turns.
    const range = Math.max(dt,1/240)*4
    const swayX = clamp((this.lastYaw-game.yaw)/range,-1,1)
    const swayY = clamp((this.lastPitch-game.pitch)/range,-1,1)
    this.lastYaw=game.yaw
    this.lastPitch=game.pitch
    this.lean += (-.024 * input.x - this.lean) * (1 - Math.exp(-11*dt))
    const tremor = () => this.shake * Math.sin(this.elapsed*72) * shake
    camera.position.copy(game.eye)
    camera.position.y += Math.sin(this.bob) * stride * .014 * shake
    if (game.finished === 'lost') camera.position.y -= .18
    camera.rotation.set(game.pitch + this.kick * shake + tremor(),game.yaw + tremor()*.68,
      (this.lean + tremor()) * shake,'YXZ')
    camera.updateMatrixWorld()
    const windup=game.throwing ? 1-game.throwing.left/throwTime(game.throwing.item.kind) : 0
    hands.update(dt, { windup, time:this.elapsed, speed, side:input.x, air:clamp(game.vy/7.7,-1,1),
      slide:game.slide, swayX, swayY, launch:this.launch, camera,
      depth:this.launch?.depth ?? focusDistance(game) })
    this.arrivals.update(game.warnings,dt,camera)
    this.brass.update(world,camera,game.space)
    if (this.launch && this.hands.item.name===this.launch.kind) this.brass.release(this.hands.item,camera)
    this.launch = null
    this.burst.visible = this.flash > 0
    this.burst.scale.setScalar(.128 * this.flash / .045)
    // Let the camera follow the hand over the next few frames.
    const settle=Math.exp(-dt*15), strike=Math.exp(-dt*42)
    this.kick = this.kick*settle + this.impulse*(settle-strike)*42/27
    this.impulse *= strike
    this.shake *= Math.exp(-dt * 21)
    this.flash = Math.max(0,this.flash - dt)
    const breaking = game.enemies.some(e => e.dead)
    this.props.update(world)
    this.effects.update(breaking && !game.stop ? Math.max(world,dt * .47) : world,camera)
    this.pipeline.render(this.scene,camera,this.quality,this.front,this.lens,settings.optics)
  }
}
