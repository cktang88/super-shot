import { ReplayActor } from './replay-actor.js'
import { ReplayCamera } from './replay-camera.js'
import { inkBurst, inkCharge, inkPulse } from './breaker.js'
import { vaultMarker } from './vault.js'
import { hasDuet, duetPose } from './barrage.js'
import { introCamera } from './intro.js'
import { Slash } from './slash.js'
import { GuardPose } from './guard.js'
export { prepareGuard } from './guard.js'
import { flightPose } from './flight.js'
import { ForegroundLight } from './exposure.js'
import { Rain } from './rain.js'
import { Shafts } from './shafts.js'
import { exposure, fabricClock } from './drape.js'
import * as T from 'three/webgpu'
import { uv, length, smoothstep } from 'three/tsl'
import { buildArena } from './levels.js'
import { Breakables } from './breakables.js'
import { Pipeline } from './pipeline.js'
import { createSentinel } from './sentinels.js'
import { createHands, makeRelic } from './relics.js'
import { Fall, resetCamera, resetDuration } from './fall.js'
import { contactShadow, castShadows } from './contact.js'
import { Arrivals, preview, sparkLayer, entryInk } from './arrival.js'
import { Brass } from './brass.js'
import { Effects } from './fx.js'
import { boltSprite, makeBolt, tickBolts } from './bolt.js'
import { objectProfiles } from './objects.js'
import { Follow, throwTime } from './motion.js'
import { graspTime } from './rearm.js'
import { gear, guardCooldown } from './game.js'
import { focusDistance, enemyPose, tips } from './shot.js'
import { vec, up, clamp } from './space.js'

// Use one vertical FOV for both passes. Wider canvases reveal more of the
// level horizontally, without zooming either pass during a dash or recoil.
export const verticalFov = 60
const ivory = 0xfff3ea, fire = 0xff2010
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
// An ivory lozenge with an ink border marks loose pickups.
const kite = uv().sub(.5).abs()
const radius = kite.x.add(kite.y)
marker.opacityNode = smoothstep(.46,.495,radius).oneMinus()
marker.colorNode = radius.lessThan(.31).and(radius.greaterThan(.13))
  .select(new T.Color(0xffffff),new T.Color(0x090808))
const unit=vec(1,1,1), identity=new T.Quaternion()
const unitDrop = vec(1.2,1.2,1.2)
const maxDpr = { low:1, medium:1.38, high:2 }

function transferPose(model,transform) {
  model.updateWorldMatrix(true,false)
  const position=vec(),rotation=new T.Quaternion(),scale=vec()
  transform.clone().multiply(model.matrixWorld).decompose(position,rotation,scale)
  return {position,rotation,scale}
}

export function makeDrop(d,release) {
  const profile=objectProfiles[d.kind]
  const tumble=vec(-1,.23,.27).normalize()
  const group = new T.Group()
  const pivot = new T.Group()
  const model = makeRelic(d.kind,true,false,d.gold)
  const bounds = new T.Box3().setFromObject(model)
  const center=bounds.getCenter(vec())
  model.position.sub(center)
  if (release) release.offset=release.position.add(center.multiply(release.scale)
    .applyQuaternion(release.rotation)).sub(release.origin)
  pivot.add(model)
  // The collision sphere is for flight. Rest the actual mesh against its
  // support, with one persistent angle in world space, even on camera turns.
  const yaw=d.yaw ?? (d.id*2.39996 % Math.PI)
  const disc=d.kind==='disc', upright=d.kind==='shard' && d.ground
  const flight=d.thrown && (disc || d.kind==='saber') ? flightPose(d,release) : null
  const [rx,ry,rz]=profile?.ground ?? (disc || upright ? [Math.PI/2,0,0] : [0,0,Math.PI/2])
  const rest=new T.Quaternion().setFromEuler(new T.Euler(rx,yaw+ry,rz,'YXZ'))
  let settle, landed=d.ground ? -1 : undefined
  const extents=bounds.getSize(vec())
  const halfHeight=(rx ? extents.z : extents.x)*.5
  const bed=profile?.height ?? halfHeight
  const shade = shadow()
  const longAxis=vec()
  let handoff
  const badge = new T.Sprite(marker)
  group.add(pivot,shade,badge)
  return { root:group, model, update(time,target,g) {
    group.position.copy(d.pos)
    const chosen = d === target, dist = g.eye.distanceTo(d.pos)
    group.visible = dist > .43 && (!d.swapped || d.age > .11)
    if (d.orientation) {
      // Fade the hand or directed throw into the free body's motion only
      // once. The same transform then drives impact, rocking and sleep.
      if (!handoff) handoff=pivot.quaternion.clone()
      const t=T.MathUtils.smoothstep(d.looseAge,0,.084)
      pivot.quaternion.copy(d.orientation)
      group.position.y=d.centerY+.0015
      pivot.scale.copy(unit)
      if (t<1) {
        if (release && !d.playerThrown) {
          group.position.addScaledVector(release.offset,1-t)
          pivot.scale.copy(release.scale).lerp(unit,t)
          pivot.quaternion.copy(release.rotation).slerp(d.orientation,t)
        } else if (d.playerThrown) {
          pivot.quaternion.copy(handoff).slerp(d.orientation,t)
          pivot.scale.copy(unitDrop).lerp(unit,t)
        }
      }
    } else if (d.ground) {
      if (landed===undefined) {
        landed=time
        settle=d.age>0 ? pivot.quaternion.clone() : null
      }
      const t=settle ? T.MathUtils.smoothstep(time-landed,0,.15) : 1
      if (t<1) pivot.quaternion.copy(settle).slerp(rest,t)
      else pivot.quaternion.copy(rest)
      pivot.position.y=(d.surfaceOffset ?? 0)+(.0015+bed-.24)*t
      pivot.scale.setScalar(1+(1-t)*.2)
    } else {
      pivot.position.y = 0
      if (release) {
        // The model leaves the actual palm, including any recoil in progress.
        // Close the gap to its physics center over the first part of the arc.
        const t=T.MathUtils.smoothstep(d.age,0,.084)
        if (t<1) group.visible=true
        group.position.addScaledVector(release.offset,1-t)
        pivot.scale.copy(release.scale).lerp(unitDrop,t)
      } else pivot.scale.copy(unitDrop)
      if (flight) flight(pivot.quaternion)
      else if (release) pivot.quaternion.setFromAxisAngle(tumble,d.spin).premultiply(release.rotation)
      else pivot.rotation.set(d.spin,d.id + d.spin*.49,.38 + d.spin*.62)
    }
    badge.visible = !d.restricted && !d.swapped && !d.thrown && !chosen && (!d.ground || dist<7.5)
    badge.position.y = pivot.position.y + (d.ground ? bed+.16 : .4)
    badge.scale.setScalar(clamp(.021*dist,.087,.23))
    shade.visible = d.ground
    if (d.orientation) {
      const height=d.centerY-d.bottom
      const gap=Math.max(0,d.bottom-d.support)
      shade.visible=gap<.32
      if (shade.visible) {
        longAxis.set(0,0,1).applyQuaternion(d.orientation)
        const length=disc ? extents.x : extents.z*Math.hypot(longAxis.x,longAxis.z)
        const width=disc ? extents.x : Math.max(extents.x,extents.y)
        shade.position.y=d.support-group.position.y+.004
        shade.rotation.set(-Math.PI/2,Math.atan2(longAxis.x,longAxis.z),0,'YXZ')
        shade.scale.set(width*1.54+gap,Math.max(width,length)*1.44+gap,1)
      }
      badge.position.y=height+.16
    } else if (d.ground) {
      shade.position.y = (d.surfaceOffset ?? 0)-.236
      const length=disc || upright ? extents.x : extents.z
      shade.scale.set(profile ? .24 : extents.y*1.52,profile ? .32 : length*1.46,1)
      shade.rotation.set(-Math.PI/2,yaw,0,'YXZ')
    }
  } }
}

function actor(e,releases) {
  const visualShield=e.deflector && (!e.approaching || e.boss) ? new GuardPose() : null
  const sentinel = createSentinel(e.type)
  const group = sentinel.root
  let item = makeRelic(e.kind,false,false,e.gold)
  sentinel.socket.add(item)
  let second
  const sketch=e.approaching && !e.boss ? entryInk(group.children[0],item) : null
  const shade = contactShadow(sentinel), light = boltSprite(true)
  const prints = sentinel.feet.map(shadow)
  group.add(shade.mesh,...prints)
  sentinel.socket.add(light)
  return {root:group, get item(){ return item }, dispose(){ sketch?.dispose(); group.children[0].material.dispose(); shade.dispose() }, update(time, target, g) {
    group.visible=e.entryPose?.visible!==false
    if(!group.visible) return
    sketch?.update(e)
    group.position.copy(e.pos)
    group.rotation.y = e.gait.yaw
    const armed = e.kind !== 'fists'
    if (armed && (item.name!==e.kind || item.userData.gold!==!!e.gold)) {
      item.removeFromParent()
      item=makeRelic(e.kind,false,false,e.gold)
      sentinel.socket.add(item)
    }
    item.visible = armed
    const melee = !!gear[e.kind].range || !!e.check || !!e.followThrough
    const dual=hasDuet(e)
    if(dual && (!second || second.name!==e.kind || second.userData.gold!==!!e.gold)) {
      second?.removeFromParent()
      second=makeRelic(e.kind,false,false,e.gold)
      sentinel.secondSocket.add(second)
    }
    if(second) second.visible=dual
    const lit=dual && e.offhand ? sentinel.secondSocket : sentinel.socket
    if(light.parent!==lit) lit.add(light)
    const offset=((e.flyby || e.lock)?.clone() || up(g.eye,-.39)).sub(e.pos)
    const firingPose=melee ? null : dual ? duetPose(offset,e.kind) : enemyPose(e.kind,offset)
    const shield=e.shield ?? visualShield
    if(shield && !e.approaching) group.rotation.y=e.shieldYaw ?? shield.update(e,g,time)
    sentinel.animate({ ...e, time, armed, melee, firingPose, guard:e.guard/(e.guardTime ?? guardCooldown),
      guardPoint:shield?.point,guardPrep:shield?.weight,
      clothTime:fabricClock(time,g.real), windStrength:exposure[g.index] })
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
    // A cancelled entrance breaks up after five seconds. A boss keeps its
    // entrance clock while the doors close, so test only approaching actors.
    const planted=!(e.leap?.lift>.06) && !(e.approaching && e.age>5.15) && (!e.entryPose || Math.abs(e.pos.y-g.space.floor(e.pos))<.1)
    shade.mesh.visible=planted
    if(planted) shade.update(e,g)
    for (let i=0; i<prints.length; i++) {
      prints[i].visible=planted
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
    this.camera.layers.enable(sparkLayer)
    this.lens = new T.PerspectiveCamera(verticalFov,1,.01,6)
    this.front.add(this.lens)
    this.hands = createHands()
    this.foreground = new ForegroundLight(this.hands)
    this.lens.add(this.hands.root)
    this.slash=new Slash(this.lens)
    this.burst = boltSprite(false)
    this.scene.add(this.burst)
    this.effects = new Effects(this.scene)
    this.brass = new Brass(this.scene)
    this.rain = new Rain(this.scene)
    this.shafts = new Shafts(this.scene)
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

  endReplay() {
    if(!this.replayActor) return
    this.replayActor.dispose()
    this.replayActor=this.director=null
    this.camera.fov=verticalFov
    this.camera.updateProjectionMatrix()
  }

  beginFall(game) {
    this.endReplay()
    this.fall ??= new Fall(this.scene)
    this.fall.begin(game,this.camera)
    this.burst.visible=false
    this.hands.root.visible=false
  }

  renderFall(game,seconds,settings) {
    this.fall.frame(game,this.camera,seconds)
    this.rain.update(game,this.camera)
    this.shafts.update(game,this.camera)
    castShadows(this.renderer,this.quality,this.camera)
    this.pipeline.render(this.scene,this.camera,this.quality,this.front,this.lens,settings.optics)
  }

  start(game,settings,playback) {
    this.endReplay()
    this.film=null
    this.camera.fov=verticalFov
    if(playback) {
      this.director=new ReplayCamera(playback.reduced)
      this.replayActor=new ReplayActor(this.scene)
      this.replayActor.update(game,0)
    }
    if (this.fall) this.fall.root.visible=false
    this.hands.root.visible=true
    this.resetTime=null
    this.effects.clear()
    this.slash.left=0
    this.brass.clear()
    this.arrivals.clear()
    this.props.reset(game.map.props)
    this.shafts.reset(game)
    this.rain.reset(game)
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
    this.hands.equip(game.item.kind,null,null,game.item.gold)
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
    if (this.replayActor) {
      this.replayActor.event(name,data,game)
      if(name==='throw' && this.replayActor.item?.visible) {
        const hand=transferPose(this.replayActor.item,new T.Matrix4())
        hand.origin=data.pos.clone()
        this.releases.set(data,hand)
      }
    } else if (name === 'throw') {
      // Evaluate the exact release between frames, even on a slow display.
      this.hands.update(0,{windup:1})
      const hand=transferPose(this.hands.item,this.camera.matrixWorld)
      hand.origin=data.pos.clone()
      this.releases.set(data,hand)
      this.hands.equip(game.item.kind,name,null,game.item.gold)
    } else if (name === 'catch') {
      const drop=this.figures.get(data)
      const incoming=drop?.root.visible && transferPose(drop.model,this.camera.matrixWorldInverse)
      this.hands.equip(game.item.kind,name,incoming && incoming.position.z<-.35 ? incoming : null,game.item.gold)
    }
    if (data?.loose && data.enemy) {
      // Preserve the held transform right through the first tumbling frame.
      const held=this.figures.get(data.enemy)?.item
      if (held) {
        const release=transferPose(held,new T.Matrix4())
        release.origin=data.loose.pos.clone()
        this.releases.set(data.loose,release)
      }
    }
    // A blade block is already moving through contact. Don't restart
    // the generic guard pose and interrupt the rest of that swing.
    if (!this.replayActor && name==='disarm') {
      if(!data.thrown && !data.punched) this.hands.play('punch')
    } else if(!this.replayActor && (name!=='parry' || !data.blade)) this.hands.play(name)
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
        if(this.replayActor) break
        this.launch = { ...data.shot, depth:data.depth, scale:data.scale }
        this.burst.position.copy(data.shot.source)
        this.flash = .045
        // Heavier guns kick the view harder.
        this.impulse = data.kind === 'stream' ? .013 : data.kind === 'scatter' ? .084 : data.kind === 'lance' ? .052 : .031
        this.shake = this.impulse * .25
        break
      case 'inkBurst': inkBurst(fx,data); this.shake=.017; break
      case 'slam': this.shake=.021; break
      case 'bossIntro':
        fx.clear()
        this.flash=this.shake=this.kick=this.impulse=0
        this.slash.left=0
        this.launch=null
        this.hands.equip(game.item.kind,null,null,game.item.gold)
        break
      case 'break': this.props.break(data.index,data.pos,data.dir); break
      case 'dash': fx.dash(data.pos,data.dir); this.lean += .052; break
      case 'kick': this.lean-=.045; break
      case 'armor': fx.armor(data.pos,data.dir); break
      case 'deflect':
        // A tight, real-time spark keeps the raised sleeve visible through a burst.
        fx.bladeSpark(data.pos,0x419bff,data.pos.distanceTo(game.eye))
        break
      case 'punchHit':
        fx.impact(data.pos,data.dir.clone().negate(),ivory,.86)
        this.impulse=.027
        this.shake=.01
        break
      case 'kickHit':
        fx.impact(data.pos,data.dir.clone().negate(),ivory,1.22)
        this.impulse=.045
        this.shake=.015
        break
      case 'objectHit':
        fx.impact(data.pos,data.dir.clone().negate(),data.kind==='mug'?0xffffff:ivory,.87)
        break
      case 'parry':
        if(data.blade) {
          fx.bladeSpark(data.pos,ivory,data.pos.distanceTo(game.eye))
          this.slash.strike(data.pos)
        }
        else fx.flash(data.pos,ivory,1.45)
        this.kick=data.blade ? .018 : .048
        break
      case 'disarm': {
        const dir=data.dir || game.dir
        fx.impact(up(data.pos,1.3),dir.clone().negate(),ivory)
        if (data.thrown) this.shake=.009
        break
      }
      case 'enemyFire': fx.flash(data.pos,fire,.83); break
      case 'wall': fx.impact(data.pos.clone().addScaledVector(data.dir,-.046),data.dir.clone().negate(),data.hostile ? fire : ivory,.6); break
      case 'cancel': fx.impact(data.pos,data.dir,ivory,1.25); break
      case 'hit': fx.impact(data.pos,data.dir.clone().negate(),0xf51c0a,1.4); this.shake = .011; break
      case 'kill':
        this.shake = .012
        fx.shatter(data.pos,data.dir,data.enemy.type === 'warden')
        break
      case 'spawn': if(!data.arrived) fx.spawn(data.pos); break
      case 'land': this.kick = -.027; break
      case 'hurt': this.lean = .085; this.shake = .03; break
    }
  }

  render(game,dt,world,input,settings,target,clip) {
    const {camera,hands} = this
    this.elapsed += dt
    const film=this.film
    const filming=film?.playing
    this.arena.update(game.time,film?.copies.size ? game.entryCues.map(c=>film.display(c)) : game.entryCues)
    this.pipeline.weather.set(fabricClock(game.time,game.real),Number(!!game.raining),Number(game.index>=3))
    tickBolts(game.time)
    const seen = new Set()
    const sync = (obj,make,flight) => {
      seen.add(obj)
      let f = this.figures.get(obj)
      if (!f) {
        f = make(obj,this.releases.get(obj))
        this.figures.set(obj,f)
        this.scene.add(f.root)
      }
      f.update(game.time,target?.obj,game,flight)
    }
    for (const w of game.warnings) {
      if(w.cue) sync((film?.display(w.cue) ?? w.cue).actor,o=>actor(o,this.releases))
      else sync(w,o=>preview(o,this.arrivals.tex))
    }
    for(const cue of game.entryCues) {
      if(cue.cancelled && cue.age<5.36) sync(cue.actor,o=>actor(o,this.releases))
    }
    if(game.intro) for(const e of game.intro.actors) sync(e,o=>actor(o,this.releases))
    for (const e of game.enemies) {
      sync(e,o=>actor(o,this.releases))
      if(e.boss==='breaker' && !e.check && e.charge>0 && !e.dead && !e.stun) sync(e.gait,()=>inkCharge(e))
      if(e.leap) sync(e.leap,()=>vaultMarker(e))
    }
    for (const d of game.drops) if (!d.remove) sync(d,makeDrop)
    for (const b of game.bolts) sync(b,b.ink && b.hostile ? inkPulse : makeBolt,clip?.cut?.focus.flight)
    for (const [o,f] of this.figures) if (!seen.has(o)) {
      this.scene.remove(f.root)
      this.figures.delete(o)
      f.dispose?.()
    }
    this.front.visible=!game.intro && !clip && !filming
    if(filming) film.camera(game,camera)
    else if(clip) {
      this.replayActor.root.visible=!game.intro
      if(game.intro) {
        camera.fov=verticalFov
        camera.updateProjectionMatrix()
        introCamera(game.intro,camera)
        this.director.reset()
      } else this.director.update(game,camera,clip,dt)
      dt=clip.recorded
    } else {
      if(camera.fov!==verticalFov) {
        camera.fov=verticalFov
        camera.updateProjectionMatrix()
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
      camera.rotation.set(game.pitch + this.kick * shake + tremor(),game.yaw + tremor()*.68,
        (this.lean + tremor()) * shake,'YXZ')
      camera.updateMatrixWorld()
      const windup=game.throwing ? 1-game.throwing.left/throwTime(game.throwing.item.kind) : 0
      hands.update(dt, { windup, time:this.elapsed, speed, side:input.x, air:clamp(game.vy/7.7,-1,1),
        slide:game.slide, swayX, swayY, launch:this.launch, camera,
        depth:this.launch?.depth ?? focusDistance(game) })
      if (this.resetTime!==null) {
        resetCamera(game,camera,this.resetTime)
        hands.root.visible=this.resetTime>resetDuration*.48
        hands.root.position.y=-.62*(1-T.MathUtils.smoothstep(this.resetTime,resetDuration*.48,resetDuration))
      } else hands.root.position.y=0
      if (game.intro) introCamera(game.intro,camera)
      this.slash.update(dt,camera,hands.item)
    }
    this.arrivals.update(game.warnings,dt,camera)
    this.brass.update(world,camera,game.space)
    if (this.launch && this.hands.item.name===this.launch.kind) this.brass.release(this.hands.item,camera)
    this.launch = null
    this.burst.visible = this.flash > 0
    if(!clip && !filming) this.foreground.update(game,camera,hands.item,dt,this.flash)
    this.burst.scale.setScalar(.128 * this.flash / .045)
    // Let the camera follow the hand over the next few frames.
    const settle=Math.exp(-dt*15), strike=Math.exp(-dt*42)
    this.kick = this.kick*settle + this.impulse*(settle-strike)*42/27
    this.impulse *= strike
    this.shake *= Math.exp(-dt * 21)
    this.flash = Math.max(0,this.flash - dt)
    const breaking = game.enemies.some(e => e.dead)
    this.props.update(world,game,camera)
    this.shafts.update(game,camera)
    this.rain.update(game,camera)
    this.effects.update(breaking && !game.stop ? Math.max(world,dt * .47) : world,camera,dt)
    castShadows(this.renderer,this.quality,this.camera)
    this.pipeline.render(this.scene,camera,this.quality,this.front,this.lens,settings.optics)
  }
}
