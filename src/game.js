import { fireInk, stepInk } from './breaker.js'
import { barrage } from './barrage.js'
import { stepVault, cancelVault } from './vault.js'
import { bossFor, startBoss, advanceBoss, defend, closeCounter } from './bosses.js'
import { suitContact, suitPose } from './armor.js'
import { warningTime, beginEntrance, advanceEntrances } from './entrances.js'
import { LooseItems } from './loose.js'
import { steerEnemy, followPatrol } from './navigation.js'
import { settlePlayer, settleActor } from './crowd.js'
import { recoverItem } from './rearm.js'
import { landing, prone, touchesActor, canFinish, groundTarget } from './landing.js'
import { knockdownTime, reactionStep } from './knockdown.js'
import { Gait } from './gait.js'
import { Space, vec, clamp, up, flat } from './space.js'

import { objectProfiles } from './objects.js'
import { bladeCutStart, bladeContact, bladeLift, bladeDuration, kickContact, kickDuration, punchContact, punchDuration, throwTime } from './motion.js'
import { enemyShot, playerShot, tips, focusDistance } from './shot.js'
import { Scenery } from './scenery.js'
import { groupPairs } from './pairs.js'
import { loadouts } from './levels.js'
// Bolts share a single speed in world time, including volleys and reversals.
export const boltSpeed = 7.5
export const bladeReach = 1.13
export const returnAngle = 7
const returnCosine = Math.cos(returnAngle*Math.PI/180)
export const guardCooldown = 1.65
export const guardWindow = 1
const guardRadius = .18
// Tune flight in world seconds, including the return trip. A throw takes
// longer to cross a lane than a bolt. Heavy props dip sooner on long arcs.
export const throwSpeed = kind => kind==='disc' ? 7.2 : kind==='brick' ? 5.8 : 6.6
const heavyProps=new Set(['brick','maul','lance','scatter'])
const throwGravity=kind=>heavyProps.has(kind) ? 2.6 :
  ['pulse','stream','stapler','book'].includes(kind) ? 1.87 : 1.2
const spinRate=kind=>kind==='disc' ? 18 : kind==='saber' ? 12 : (objectProfiles[kind]?.spin ?? 14)*.46
const discTurn = .95
const discReturn = 7.4
const turnEase=t=>Math.sin(clamp(t/.085)*Math.PI*.5)
export const gear = {
  pulse:   { name: 'Pistol', ammo: 5, delay: .29, speed: boltSpeed },
  scatter: { name: 'Shotgun', ammo: 3, delay: .54, speed: boltSpeed },
  stream:  { name: 'SMG', ammo: 14, delay: .098, speed: boltSpeed },
  lance:   { name: 'Rifle', ammo: 3, delay: .54, speed: boltSpeed },
  saber:   { name: 'Blade', range: 2.85, delay: bladeDuration },
  maul:    { name: 'Bat', range: 3.25, delay: .68 },
  fists:   { name: 'Fists', range: 2.15, delay: punchDuration },
  shard:   { name: 'Bottle', ammo: 1 },
  disc:    { name: 'Disc', ammo: 1 },
  ...Object.fromEntries(Object.entries(objectProfiles).map(([kind,{name}]) => [kind,{name,ammo:1}])),
}
export const dashCooldown = 1.65
// Even before the first input, the world creeps forward while play is active.
export const idleRate = .07
export const movingRate = .74
export { warningTime }
export const waveSize=(size,difficulty)=>difficulty===0 ? Math.round(size*.6) : size
const horizontal = v => Math.hypot(v.x, v.z)
const dec = (n, dt) => Math.max(0, n - dt)
const forward = (y, p = 0) => vec(-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p))
const armed = kind => ({ kind, ammo: gear[kind].ammo ?? Infinity })
export class Game {
  constructor(map, index, difficulty, endless, emit = () => {}, shuffle = false, random = Math.random, events = []) {
    this.events = map.tutorial ? [] : events
    this.rules = Object.fromEntries(this.events.map(id=>[id,true]))
    const rules=this.rules
    this.dashRecovery=rules.rush ? dashCooldown*.5 : dashCooldown
    this.shotSpeed=boltSpeed*(rules.drifter ? .65 : 1)
    this.restRate=rules.still ? .01 : rules.unrest ? .24 : idleRate
    this.only=rules.scatter ? 'scatter' : rules.pistols ? 'pulse' : null
    this.map = map
    this.scenery = new Scenery(this)
    this.space = new Space(map, this.scenery.objects.filter(o => o.kind === 'core'))
    this.index = index
    this.shuffle = shuffle
    this.random = random
    this.emit = emit
    this.endless = endless
    this.finale = !endless && map.entries ? bossFor(index,map.stage) : undefined
    this.difficulty = difficulty
    this.maxLife = this.life = [4, 2, 1][difficulty]+(rules.reserve ? 1 : 0)
    const [px,pz,py] = map.start || [0,map.bounds[1]-3.2,0]
    this.pos = vec(px,py,pz)
    this.yaw = this.pitch = this.vy = this.slide = this.air = 0
    // Rise from the low rooftop entrance stance on the first step.
    this.entry = index===0 && !map.stage && !shuffle && map.spawns.length>10 ? .28 : 0
    this.item = this.equip(map.tutorial || rules.handsOff ? 'pulse' : rules.blades ? 'saber' : this.only ?? loadouts[index])
    this.real = this.time = this.beat = this.stop = this.focus = 0
    this.cool = this.invuln = this.dash = this.dashWait = this.turn = 0
    this.scale = this.restRate
    this.score = this.combo = this.kills = this.bestCombo = this.catches = this.parries = 0
    this.lastKill = -10
    this.bolts = []
    this.drops = []
    this.enemies = []
    this.entryCues = []
    this.wave = 0
    this.next = null
    this.finished = ''
    this.volleyIndex = 0
    this.id = 0
    this.throwing = null
    this.kicking = this.punching = this.slicing = this.meleeWait = 0
    let stockId = 0
    for (const [x,z,kind,y=0,displayY,yaw] of map.items) {
      // Give the additional dressing its own IDs so it never changes patrol phases.
      const stock = displayY !== undefined && yaw === undefined
      if (this.only && !gear[kind].speed) continue
      if ((rules.guns || rules.handsOff) && !gear[kind].speed && !gear[kind].range) continue
      const obj = this.drop(armed(this.only ?? kind),vec(x,y+.24,z),vec(),false,stock ? --stockId : undefined)
      if (stock) obj.stock = true
      if (displayY!==undefined) obj.surfaceOffset=displayY-y
      obj.yaw=yaw ?? (obj.id*2.39996 % Math.PI)
      obj.ground = true
      obj.grace = 0
    }
    this.spawnWave()
  }

  equip(kind,ammo=gear[kind].ammo ?? Infinity) {
    if (this.map.tutorial || (gear[kind].speed && (this.rules.bottomless || this.rules.handsOff))) ammo=Infinity
    return {kind,ammo}
  }

  canTake(kind) {
    if (this.rules.handsOff) return false
    if (this.rules.blades && gear[kind].speed) return false
    if (this.rules.guns && !gear[kind].speed && !gear[kind].range) return false
    return !this.only || this.only===kind
  }

  routePoint() {
    // Route the player around intact props, even those agents can break.
    this.playerRoutes ??= new Space(this.map,this.scenery.objects)
    return this.playerRoutes.waypoint(this.pos,this.destination.point)
  }

  viewport(aspect) { this.aspect = aspect }
  get windingBlade() { return this.slicing>bladeLift-bladeContact+1e-8 }
  get height() { return 1.82 - .75*this.slide - this.entry*(1-this.slide) }
  get eye() { return up(this.pos, this.height - .2) }
  get dir() { return forward(this.yaw, this.pitch) }
  get remaining() { return this.enemies.filter(e => !e.dead).length }
  get threat() { return 1 + Math.min(this.index,3) * .078 + (this.difficulty - 1) * .16 + Math.min(.7, .065 * (this.wave - 1)) }

  startSection() {
    this.destination=null
    this.spawnWave()
    const stock=this.drops.filter(d=>d.stock)
    const loose=this.drops.filter(d=>!d.stock && (!d.ground || d.age<20))
    this.drops=stock.concat(loose.slice(-24))
    if (this.endless && this.wave % 3 === 1) this.life = Math.min(this.maxLife,this.life + 1)
  }

  spawnWave() {
    const i = this.wave++
    const layout = this.map.waves[Math.min(i,2)]
    const spawns = this.map.spawns.map(([x,z,y=0])=>vec(x,y,z))
    this.entrances = spawns
    this.waveStart = null
    this.waveKills = this.kills
    this.warnings = []
    const slots = i < 3 ? layout : Array.from({length:Math.min(12,5+i)},(_,n) =>
      [n,layout[n%layout.length][1],Math.max(0,n-2)*.92])
    // Shuffle without replacement. Keep the authored pacing, introduce a
    // small timing variance and choose a fresh mix of enemy roles each wave.
    const available = spawns.map((_,j)=>j)
    const pool = ['pulse','scatter','stream','lance','saber','maul']
    this.pending = slots.map(([spot,kind,at,armored=false,down=0],j) => {
      if (this.shuffle || i >= 3) {
        spot = available.splice(Math.floor(this.random()*available.length),1)[0]
        kind = pool[Math.floor(this.random()*pool.length)]
        if (at) at *= .83 + this.random() * .34
      }
      if (i>=3) armored = j>0 && j%5===1
      return { spot, kind, at, j, armored, down }
    }).sort((a,b)=>a.at-b.at)
    if(this.difficulty===0) {
      // Sample across the whole script to keep the opener and the finale.
      // Only retained earlier entrances can count toward a kill gate.
      const full=this.pending, count=waveSize(full.length,this.difficulty)
      const indices=Array.from({length:count},(_,n)=>Math.round(n*(full.length-1)/Math.max(1,count-1)))
      this.pending=indices.map((index,n)=>{
        const slot=full[index]
        slot.down=indices.slice(0,n).filter(i=>i<slot.down).length
        return slot
      })
    }
    // Select from the actual wave, without consuming shuffle randomness.
    // Never combine a guard with armor or make the tutorial lead a guard.
    const eligible=this.pending.filter(s=>!s.armored && !(i===0 && !this.map.stage && s.j===0))
    const quota=this.difficulty===2 ? Math.ceil(eligible.length/3)
      : this.difficulty===1 && (i>0 || this.map.stage) ? 1 : 0
    for(let n=0;n<quota && n<eligible.length;n++) {
      const index=Math.floor((n+.5)*eligible.length/quota)
      eligible[index].deflector=true
    }
    if (this.rules.pairs) this.pending=groupPairs(this.pending,spawns)
    for (const slot of this.pending) {
      if (this.rules.blackout || this.rules.blue) {
        slot.armored=!!this.rules.blackout
        slot.deflector=!!this.rules.blue
      }
      if(this.only) slot.kind=this.only
      if(this.rules.brawl) slot.kind=slot.j%2 ? 'maul' : 'saber'
    }
    this.next = null
    this.reinforce()
  }

  // Every queued slot remains in pending until it becomes a live actor. Only
  // announced slots appear in warnings, so the HUD can count pending once.
  warn(slot) {
    const clear = p => p.distanceTo(this.pos)>3.3 &&
      this.enemies.every(e=>e.dead || e.pos.distanceTo(p)>1.2) &&
      this.warnings.every(w=>w.pos.distanceTo(p)>1.2)
    let pos=this.entrances[slot.spot]
    if (!clear(pos)) {
      // Announce a distant free entrance if a route is occupied. Keep an
      // unannounced slot in the queue if the arena is temporarily packed.
      pos=undefined
      for (const point of this.entrances) {
        if (clear(point) && (!pos || point.distanceTo(this.pos)>pos.distanceTo(this.pos))) pos=point
      }
      if (!pos) return
    }
    const kind=slot.kind
    const type=kind==='maul' ? 'warden' : kind==='saber' ? 'runner' : 'ranger'
    const spot=this.entrances.indexOf(pos)
    const flyby=this.wave===1 && this.index===0 && !this.shuffle && slot.j===2 && kind==='pulse'
    const runner=this.index===0 && !this.map.stage && !this.shuffle && this.wave===1 && spot===11
    const path=!flyby && !runner && this.map.patrols?.[spot]
    const facing=path ? this.space.waypoint(pos,this.entrances[path[0]]) : undefined
    slot.warning={path,facing,id:++this.id,pos:pos.clone(),left:this.rules.sudden ? 0 : warningTime,kind,type,armored:slot.armored,deflector:!!slot.deflector}
    const routes=this.map.entries
    const entry=routes?.[spot-this.entrances.length+routes.length]
    if(!this.rules.sudden && entry && this.map.spawns[spot]===entry.to &&
        !this.entryCues.some(c=>c.entry===entry)) beginEntrance(this,slot.warning,entry)
    this.warnings.push(slot.warning)
  }

  reinforce(dt=0) {
    if(this.entryCues.length) advanceEntrances(this,dt)
    // Offsets belong to world time after the first materialization. Once
    // announced each entrance gets five active seconds, even in slow motion.
    const elapsed=this.waveStart===null ? 0 : this.time-this.waveStart
    if (this.rules.sudden && !dt) return
    const count=this.rules.pairs ? 2 : 1
    for (let i=0; i<this.pending.length;) {
      const first=this.pending[i]
      if (first.at>elapsed+1e-9) break
      if (first.down>this.kills-this.waveKills) { i+=count;continue }
      // Announce, validate and commit a whole pair together. A camped
      // marker sends both actors back through the same countdown.
      const slots=this.pending.slice(i,i+count)
      const fresh=!first.warning
      if (fresh) this.announce(slots)
      if (!first.warning || (fresh && !this.rules.sudden)) { i+=count;continue }
      const left=dec(first.warning.left,dt)
      for(const slot of slots) slot.warning.left=left
      if (left>1e-9) { i+=count;continue }
      const blocked=slots.some(({warning:{pos}})=>this.pos.distanceTo(pos)<1.6 ||
        this.enemies.some(e=>!e.dead && e.pos.distanceTo(pos)<.8))
      if (blocked) {
        this.withdraw(slots)
        this.announce(slots)
        i+=count
        continue
      }
      this.pending.splice(i,count)
      for(const slot of slots) this.arrive(slot)
    }
  }

  announce(slots) {
    for(const slot of slots) {
      this.warn(slot)
      if (!slot.warning) { this.withdraw(slots);break }
    }
  }

  withdraw(slots) {
    for(const slot of slots) {
      const w=slot.warning
      if(!w) continue
      w.cancelled=true
      if(w.cue) w.cue.cancelled=true
      this.warnings.splice(this.warnings.indexOf(w),1)
      slot.warning=null
    }
  }

  arrive(slot) {
    const warning=slot.warning
    warning.left=0
    this.warnings.splice(this.warnings.indexOf(warning),1)
    const {id,pos,kind,type,armored}=warning
    if (this.waveStart===null) {
      this.waveStart=this.time
      if (this.wave>1) this.emit('wave')
    }
    const j=slot.j
    const e = {
      pos:pos.clone(), type, kind, id, armored, deflector:warning.deflector, guard:0, life:!armored && type==='warden' ? 2 : 1,
      phase:j*1.55, speed:0, strafe:0, side:j%2?-1:1, attack:0,
      wait:(.45 + (j%4)*.205 + (this.wave>1?.14:0)) / this.threat, charge:0,
      stun:0, dead:false, death:0, path:0, burst:0, aim:0, vy:0,
    }
    if (this.index===0 && !this.map.stage && !this.shuffle && this.wave===1 && slot.j===0)
      e.advanceUntil=this.time+.32
    if (warning.path) {
      e.patrol={path:warning.path,index:0,goal:warning.facing,
        left:(type==='ranger' ? 1.95 : 1.12)/this.threat}
    }
    if(warning.cue) {
      e.arrived=warning.entry.key
      // Keep planted boots through the preview-to-combat handoff.
      e.gait=warning.entry.walkStart===undefined ?
        new Gait(e,warning.cue.facing) : warning.cue.actor.gait
    } else e.gait = new Gait(e,warning.facing || this.pos)
    this.enemies.push(e)
    this.emit('spawn',e)
    if (this.wave===1 && this.index===0 && !this.shuffle && j===2 && kind==='pulse')
      this.flyby(e)
  }

  flyby(enemy) {
    // The opening near miss starts at the same animated socket as a
    // normal shot. Leave it out if the player has already moved away.
    const start=vec(0,0,this.map.bounds[1]-3.2)
    if (this.pos.distanceTo(start)>.45 || this.slide>.05 || this.waveStart!==this.time) return
    const target=this.eye.add(vec(-3.32,.64,0))
    const {source,axis}=enemyShot(enemy,target)
    if (!this.space.clear(source,target,.04) || this.scenery.obstructs(source,target)) return
    enemy.attack=1
    enemy.flyby=target
    enemy.gait=new Gait(enemy,target)
    this.bolt(source,axis,enemy.kind,true,enemy.id)
  }

  look(x, y) {
    if (this.intro) return
    this.yaw -= x
    this.pitch = clamp(this.pitch - y, -1.41, 1.41)
    this.turn = Math.max(this.turn, Math.min(.35, Math.hypot(x,y) * 4))
  }

  moveDir(input) {
    const v = forward(this.yaw).multiplyScalar(input.z)
      .addScaledVector(forward(this.yaw - Math.PI / 2), input.x)
    return v.clampLength(0, 1)
  }

  drop(item, pos, vel, thrown = false, id = ++this.id) {
    const d = { ...item, restricted: !this.canTake(item.kind), pos, vel, thrown, playerThrown: thrown, age: 0, ground: false, grace: thrown ? .23 : 0,
      id, hit: new Set(), spin: 0 }
    this.drops.push(d)
    return d
  }

  dislodge(e, toward) {
    // The prize belongs to its boss until defeat, even after the last
    // guard mark. Blunt impacts can still interrupt the actor.
    if (e.kind === 'fists' || (e.boss && !e.dead)) return
    const d = flat(this.pos.clone().sub(e.pos))
    const speed = toward ? Math.min(5, d.length() * 1.9) : 2.1
    const v = d.normalize().multiplyScalar(speed)
    v.y = toward ? 3.35 : 2.95
    const loot=armed(e.kind)
    if(e.gold) loot.gold=e.gold
    e.gold=null
    if(e.boss==='drummer') e.recovery=0
    if(e.lootAmmo!=null) loot.ammo=e.lootAmmo
    e.lootAmmo=null
    const loose=this.drop(loot, up(e.pos, 1.36), v)
    e.kind = 'fists'
    e.patrol=null
    e.pickup=e.seek=e.lock=null
    e.searchAt=this.time+.95
    e.path=0
    e.burst = e.attack = e.charge = 0
    return loose
  }

  thrownHit(e,d,dir,contact) {
    if (d.kind==='saber' || d.kind==='disc') {
      this.hit(e,dir,2,d.kind==='saber' ? 'Blade' : d.returning ? 'Return' : 'Disc',contact)
      return
    }
    if(e.armored && contact?.zone==='coat') this.block(e,dir,contact.pos)
    return this.stagger(e,dir,d.kind,d.pos)
  }

  // Stagger itself never removes health.
  // Only a bare follow-up during a stagger can start a knockdown.
  stagger(e,dir,kind,point) {
    if(defend(this,e,dir,point)) return
    if(e.leap) cancelVault(e)
    if(e.knockdown) return
    const melee=kind==='punch' || kind==='kick'
    const topple=melee && e.stun>0
    // Save the approach in the actor's frame. Looking away after release
    // must not redirect either the recoil or the step that catches it.
    const push=flat(dir).normalize()
    if(!push.lengthSq()) push.copy(flat(e.pos.clone().sub(this.pos))).normalize()
    if(topple) {
      e.knockdown=landing(this,e.pos,push)
      push.copy(e.knockdown.axis)
    }
    const c=Math.cos(e.gait.yaw), s=Math.sin(e.gait.yaw)
    const lateral=push.x*c-push.z*s, back=-push.x*s-push.z*c
    const side=(point.x-e.pos.x)*push.z-(point.z-e.pos.z)*push.x
    const turn=Math.abs(side)>.035 ? clamp(side*3,-1,1) : e.id%2 ? .62 : -.62
    const heavy=heavyProps.has(kind), light=['can','phone','shard'].includes(kind)
    const force=kind==='kick' ? 1.18 : kind==='punch' ? .9 :
      (heavy ? 1.24 : light ? .81 : 1)*(e.type==='warden' ? .78 : 1)
    const loose=this.dislodge(e,true)
    const scatter=side>0 ? -1 : 1
    if (loose && !melee) {
      // Keep the airborne reward separate from the rebounding object.
      loose.vel.x+=push.z*2.85*scatter
      loose.vel.z-=push.x*2.85*scatter
    }
    const duration=kind==='kick' ? .85 : kind==='punch' ? .69 : .56+.24*force
    if(topple) {
      Object.assign(e.knockdown,{back,lateral,turn,kind})
      // Blend the rise into a planted stance, never the interrupted step.
      e.gait=new Gait(e,e.pos.clone().add(vec(s,0,c)))
    }
    e.check=null
    e.reel=topple ? null : {back,lateral,turn,force,duration,melee}
    e.push=push.multiplyScalar(topple ? 3 : kind==='kick' ? 5.35 : kind==='punch' ? 3.2 : 3.26*force)
    e.attack=e.charge=e.speed=e.strafe=e.path=e.burst=0
    e.flyby=e.patrol=e.lock=e.pickup=e.seek=null
    e.guardContact=e.guardBrace=null
    e.stun=1
    e.wait=.14
    this.focus=Math.max(this.focus,.24)
    this.beat=Math.max(this.beat,.18)
    if (loose) this.score+=50
    if (melee) this.emit(kind+'Hit',{enemy:e,loose,pos:point,dir,disarmed:!!loose,knockdown:topple})
    else if(loose) this.emit('disarm',{enemy:e,loose,pos:e.pos,dir,thrown:true})
    return scatter
  }

  hurt(origin,contact=up(this.pos,1.18)) {
    if (this.intro || this.next!==null || this.map.tutorial || this.invuln || this.dash || this.finished) return
    this.invuln = 1.12
    this.combo = 0
    this.focus = .23
    this.life--
    this.emit('hurt', { pos: origin })
    if (!this.life) {
      this.impact={source:origin.clone(),point:contact.clone()}
      this.finished='lost'
    }
  }

  block(e,dir,pos) {
    // Each pellet still resolves its own surface. Coalesce sparks and
    // sound without making the whole volley inherit the first contact.
    if(this.real < e.sparkUntil) return
    e.sparkUntil=this.real+.065
    this.emit('armor',{pos:pos?.clone() ?? up(e.pos,1.23-prone(e)),dir:dir.clone(),enemy:e})
  }

  hit(e, dir, strength = 1, style = '', contact, projectile) {
    if (e.dead) return
    if (e.armored && contact?.zone!=='shirt' && contact?.zone!=='head') return this.block(e,dir,contact?.pos)
    if (e.boss && defend(this,e,dir,contact?.pos ?? up(e.pos,1.3),style==='Reversal')) return
    if (e.armored) {
      // Multiple pellets can land together. Allow exactly one Tank
      // segment per volley, and never let bonus damage skip a segment.
      if(e.boss==='tank' && this.time<e.resistUntil) return
      if(e.boss==='tank') e.resistUntil=this.time+.18
      strength=e.boss==='tank' ? 1 : e.life
      if (!style) style=contact.zone==='head' ? 'Headshot' : 'Precision'
    }
    if(e.leap) cancelVault(e)
    e.reel=e.lock=e.pickup=e.seek=null
    e.burst=0
    e.patrol=null
    e.life -= strength
    e.charge = 0
    e.attack = 0
    e.wait = .45
    e.stun = 1
    const pos = up(e.pos, 1.23-prone(e))
    if (e.life > 0) {
      this.emit('hit', { pos, dir, enemy: e, style })
      return
    }
    e.dead = true
    this.dislodge(e, false)
    this.kills++
    this.combo = this.time - this.lastKill < 2.65 ? this.combo + 1 : 1
    this.lastKill = this.time
    this.bestCombo = Math.max(this.bestCombo, this.combo)
    this.score += (style ? 150 : 100) * Math.min(8, this.combo)
    this.stop = .047
    this.emit('kill', { pos, dir, enemy: e, style, projectile })
  }

  // Rank with both view angle and distance so a tumbling item can be caught
  // after it has passed below the crosshair. Cover always blocks the reach.
  target() {
    if (this.intro || this.map.tutorial || this.rules.handsOff) return
    if (this.throwing || this.kicking || this.punching || this.windingBlade) return
    const eye = this.eye, dir = this.dir
    let best, value = -Infinity
    for (const d of this.drops) {
      if (d.restricted || d.grace || d.remove || (d.swapped && !d.ground)) continue
      // A throw cannot be caught on its way out. Once the other item is
      // caught, wait for the rebound to land before offering another swap.
      if (d.playerThrown && (d.thrown || (!d.ground && this.item.kind!=='fists'))) continue
      const ray = d.pos.clone().sub(eye), dist = ray.length()
      // Air catches require close contact in 3D. Both the prompt and E
      // sample this position, so leaving reach cancels a pending catch.
      if (dist > (d.ground ? 3.6 : 1.5)) continue
      const dot = ray.normalize().dot(dir)
      if (dot < (dist < 1.95 ? -.55 : .57) || !this.space.clear(eye,d.pos) || this.scenery.obstructs(eye,d.pos)) continue
      // Favor the item under the cursor when the desk holds several objects.
      const precision = d.ground ? 1.8 * clamp((dot-.92)/.08) : 0
      const rank = 2.3 * dot - .56 * dist + (d.ground ? precision : d.playerThrown ? 2.25 : 3.25) - (d.stock ? .38 : 0)
      if (rank > value) { best = { action: d.ground ? 'Take' : 'Catch', obj:d }; value = rank }
    }
    for (const e of this.enemies) {
      if (e.dead || e.armored || e.boss || e.leap || e.kind === 'fists') continue
      const p = up(e.pos,1.36), ray = p.clone().sub(eye), dist = ray.length()
      if (dist > 2.85 || !this.space.clear(eye,p) || this.scenery.obstructs(eye,p)) continue
      const dot = ray.normalize().dot(dir), rank = 2 * dot - dist * .45 + 1
      if (dot > .55 && rank > value) { best = { action:'Disarm', obj:e }; value = rank }
    }
    return best
  }

  take() {
    const target = this.target()
    if (!target) return
    const { action, obj } = target
    if (action === 'Disarm') {
      this.dislodge(obj, true)
      obj.stun = 1
      obj.wait = .6
      obj.charge = 0
      this.score += 50
      this.stop = .035
      this.focus = .52
      this.beat = .3
      this.emit('disarm',obj)
      return
    }
    this.slicing=0
    obj.remove = true
    if (this.item.kind !== 'fists' && this.item.ammo) {
      const v = forward(this.yaw + 1.3).multiplyScalar(2)
      // Drop a swapped item below the elbow, clear of the line of sight.
      const origin = up(this.eye, -.61)
      const offset = v.clone().multiplyScalar(.25)
      origin.addScaledVector(offset, clamp(this.space.trace(origin,offset,.19)-.02))
      v.y = -.85
      this.drop(this.item, origin, v).swapped = true
    }
    this.item = this.equip(obj.kind,obj.ammo)
    if(obj.gold) this.item.gold=obj.gold
    this.cool = .1
    if (!obj.ground && !obj.playerThrown) { this.catches++; this.score += 75; this.focus = .18 }
    this.emit('catch', obj)
  }

  toss() {
    if (this.intro) return
    if (this.map.tutorial || this.rules.handsOff || (this.rules.guns && !gear[this.item.kind].speed)) return
    if (this.item.kind === 'fists' || this.kicking || this.punching || this.windingBlade || this.throwing) return
    this.slicing=0
    const item=this.item, duration=throwTime(item.kind)
    // Preserve the point chosen on input while the player sidesteps.
    const target=this.eye.addScaledVector(this.dir,clamp(focusDistance(this),1,14))
    this.throwing={item,target,left:duration}
    this.item=armed('fists')
    this.cool=duration+.11
    this.emit('windup',item)
  }

  release() {
    const {item,target}=this.throwing
    this.throwing=null
    const eye=this.eye
    const dir=target.sub(eye).normalize()
    const offset=dir.clone().multiplyScalar(.58)
    offset.y-=.055
    const edge=this.scenery.first(eye,offset,.19)
    const fraction=Math.min(this.space.trace(eye,offset,.19),edge ? eye.distanceTo(edge.point)/offset.length() : 1)
    const origin=eye.addScaledVector(offset,clamp(fraction-.015))
    const speed=throwSpeed(item.kind)
    const d=this.drop(item,origin,dir.multiplyScalar(speed),true)
    if (item.kind!=='disc') d.vel.y+=.48
    d.vel.clampLength(0,speed)
    d.grace=.23-throwTime(item.kind)
    this.beat=.25
    this.emit('throw',d)
  }

  kick() {
    if (this.intro) return
    if (this.rules.handsOff) return
    if (this.cool>.001 || this.meleeWait>.001 || this.throwing) return
    this.kicking=kickContact
    this.cool=this.meleeWait=kickDuration
    this.beat=.24
    this.emit('kick')
  }

  // Resolve range, cover and facing at extension. A missed windup
  // still spends the recovery time on the player's real-time clock.
  strikeImpact(kind) {
    const kick=kind==='kick', reach=kick ? 1.95 : 1.75
    if (!kick && this.parry(gear.fists.range+.65)) return
    const dir=this.dir, origin=kick ? up(this.eye,-.5) : this.eye
    const sweep=dir.clone().multiplyScalar(reach)
    const barrier=this.scenery.first(origin,sweep,kick ? .19 : .14,Math.min(1,this.space.trace(origin,sweep,.09)))
    let nearest=barrier ? origin.distanceTo(barrier.point) : reach
    let target,point
    for(const e of this.enemies) {
      if(e.dead || (e.knockdown && !canFinish(e))) continue
      // Test the torso at the height of the aim line. A fixed chest
      // point would make a level punch miss at very close range.
      const delta=e.pos.clone().sub(origin)
      const range=horizontal(delta)
      if(delta.x*dir.x+delta.z*dir.z<range*horizontal(dir)*Math.cos(Math.PI/6)) continue
      const y=clamp(dir.y*range-delta.y,.65,1.62)
      const p=e.knockdown ? groundTarget(e,origin) : up(e.pos,y)
      const ray=p.clone().sub(origin), distance=ray.length()
      // A low kick starts below the camera. Assess aim from the eye
      // so looking over a fallen opponent cannot trigger a finisher.
      if(e.knockdown) ray.subVectors(p,this.eye)
      if(distance>nearest || (e.knockdown && prone(e)>.5 && ray.y<0 && dir.y>=0) ||
        ray.normalize().dot(dir)<Math.cos(Math.PI/6) ||
        !this.space.clear(origin,p) || this.scenery.obstructs(origin,p)) continue
      nearest=distance
      target=e
      point=p
    }
    if (!target && !barrier) return
    this.stop=kick ? .057 : .038
    if (target) {
      if(canFinish(target)) {
        const contact=target.armored && suitContact(this,target,this.eye,dir.clone().multiplyScalar(reach+.55))
        this.hit(target,dir,target.life,'Finisher',contact)
      } else {
        if(target.armored) this.block(target,dir,point)
        this.stagger(target,dir,kind,point)
      }
    } else {
      if(barrier.prop.kind!=='core') this.scenery.break(barrier.prop,barrier.point,dir)
      this.emit(kind+'Hit',{pos:barrier.point,dir})
    }
  }

  bolt(pos, dir, kind, hostile = false, attackerId) {
    const b = { pos, dir:dir.clone().normalize(), speed:this.shotSpeed, kind, hostile, attackerId, hit: new Set(), age: 0, source: pos.clone() }
    this.bolts.push(b)
    return b
  }

  volley(source,axis,kind,hostile=false,attackerId) {
    const center=this.bolt(source,axis,kind,hostile,attackerId)
    if (kind!=='scatter') return center

    // Build the cone around the actual trajectory, including steep shots.
    // Pair opposite samples so the pattern stays centered. Rotate the next
    // volley without consuming the encounter RNG or changing replay timing.
    const n=center.dir
    const right=vec().crossVectors(n,Math.abs(n.y)>.99 ? vec(0,0,1) : vec(0,1,0)).normalize()
    const up=vec().crossVectors(right,n)
    const pairs=hostile ? 2 : 4
    const phase=.58+this.volleyIndex++*2.39996323
    for (let i=0;i<pairs;i++) {
      const angle=phase+i*Math.PI/pairs
      const radius=pairs===4 && i%2 ? .09 : .138
      const offset=right.clone().multiplyScalar(Math.cos(angle)*radius)
        .addScaledVector(up,Math.sin(angle)*radius)
      for (const sign of [-1,1]) {
        const dir=n.clone().addScaledVector(offset,sign)
        this.bolt(source.clone(),dir,kind,hostile,attackerId)
      }
    }
    return center
  }

  // A glancing block leaves a short, harmless trail. Both player and
  // defender use the same spent state, including against glass or cover.
  glance(b,side) {
    b.hostile=false
    b.deflected=true
    b.source.copy(b.pos)
    b.age=0
    const lateral=vec(-b.dir.z,0,b.dir.x).normalize()
    b.dir.multiplyScalar(-.29).addScaledVector(lateral,side)
    b.dir.y=-.68
    b.dir.normalize()
  }

  parry(range) {
    const dir=this.dir, eye=this.eye, blade=this.item.kind==='saber'
    if(blade) range=Math.min(range,bladeReach)
    let count=0, returned=0, contact
    for(const b of this.bolts) {
      if (!b.hostile || b.remove) continue
      const delta=b.pos.clone().sub(eye)
      if(delta.length()>range || dir.dot(delta.normalize())<(blade ? .4 : .12) ||
        !this.space.clear(eye,b.pos) || this.scenery.obstructs(eye,b.pos)) continue
      if(blade) {
        // Only intercept approaching trails. Require both the shooter
        // and the actual return path to be close to the reticle. Never
        // steer the outgoing shot to follow a moving actor.
        if(delta.dot(b.dir)>=0) continue
        const shooter=this.enemies.find(e=>e.id===b.attackerId)
        const aligned=-dir.dot(b.dir)>=returnCosine && (!shooter ||
          dir.dot(up(shooter.pos,1.32).sub(eye).normalize())>=returnCosine)
        if(!aligned) {
          this.glance(b,dir.x*b.dir.z-dir.z*b.dir.x>=0 ? 1 : -1)
          contact ??= b.pos.clone()
          count++
          continue
        }
      }
      b.hostile=false
      b.dir.negate()
      b.reflected=true
      b.source=b.pos.clone()
      b.age=0
      contact ??= b.pos.clone()
      count++
      returned++
    }
    if(count) {
      this.stop=.06
      this.parries+=count
      this.score+=count*100
      this.focus=.28
      this.emit('parry',{pos:blade ? contact : eye.addScaledVector(dir,1.2),returned,blade})
    }
    return count
  }

  swingImpact(kind) {
    const reach=gear[kind].range
    if (kind!=='saber' && this.parry(reach+.65)) return
    const eye=this.eye, dir=this.dir
    const sweep=dir.clone().multiplyScalar(reach)
    const prop=this.scenery.first(eye,sweep,.14,Math.min(1,this.space.trace(eye,sweep,.1)))
    if (prop) this.scenery.break(prop.prop,prop.point,dir)
    for (const e of this.enemies) {
      if(e.dead) continue
      const finish=canFinish(e)
      const p=finish ? groundTarget(e,eye) : up(e.pos,1.2-prone(e))
      const d=p.clone().sub(eye)
      if (d.length()>reach || (finish && prone(e)>.5 && d.y<0 && dir.y>=0) ||
        d.normalize().dot(dir)<(finish ? Math.cos(Math.PI/6) : .2) ||
        !this.space.clear(eye,p) || this.scenery.obstructs(eye,p)) continue
      const contact=e.armored && suitContact(this,e,eye,sweep)
      if(finish) this.hit(e,dir,e.life,'Finisher',contact)
      else this.hit(e,dir,kind==='maul' ? 2 : 1,'Cleave',contact)
    }
  }

  attack(forceFist = false) {
    if (this.intro) return
    if (this.cool > .001) return
    const kind = forceFist ? 'fists' : this.item.kind
    const g = gear[kind]
    if (this.rules.handsOff && !g.speed) return
    if (this.rules.blades && g.speed) return
    if (kind === 'disc' || kind === 'shard' || objectProfiles[kind]) return this.toss()
    if (kind==='fists') {
      if (this.meleeWait>.001) return
      this.punching=punchContact
      this.cool=this.meleeWait=g.delay
      this.beat=.17
      this.emit('punch',{kind})
      return
    }
    if (kind==='saber') {
      if(this.meleeWait>1e-8) return
      this.slicing=bladeLift
      this.cool=this.meleeWait=bladeDuration
      this.beat=.19
      this.emit('swing',{kind})
      return
    }
    this.cool = g.delay
    if (g.range) {
      this.beat=.17
      this.emit('swing',{kind})
      this.swingImpact(kind)
      return
    }
    if (!this.item.ammo) {
      this.cool = .19
      this.emit('dry')
      return
    }
    this.item.ammo--
    this.beat = kind === 'stream' ? .09 : .225
    const {source,axis,depth,scale} = playerShot(this,kind)
    const shot = this.volley(source,axis,kind)
    this.emit('fire',{ kind,shot,depth,scale })
  }

  stepEnemy(e, dt, elapsed) {
    if (e.dead) {
      // Keep the first fracture moving through hit-stop, then hang in time.
      e.death += Math.max(dt, this.stop ? 0 : elapsed * .53) / .24
      return
    }
    if(e.guard) {
      e.guard=dec(e.guard,dt)
      if(!e.guard) e.guardContact=e.guardBrace=null
    }
    if(e.knockdown) {
      e.knockdown.time+=dt
      e.stun=clamp(1-e.knockdown.time/knockdownTime)
      if(!e.stun) {
        e.knockdown=null
        const yaw=e.gait.yaw
        e.gait=new Gait(e,e.pos.clone().add(vec(Math.sin(yaw),0,Math.cos(yaw))))
        e.searchAt=this.time+.2
        e.wait=.36
      }
    } else {
      e.stun=dec(e.stun,e.reel ? dt/e.reel.duration : dt*1.5)
      if(!e.stun && e.reel) e.reel=null
    }
    e.attack = dec(e.attack, dt * 2.75)
    if (!e.attack) e.followThrough=false
    if (e.stun || e.pickup || e.kind==='fists') e.check=null
    if (e.flyby && !e.attack) e.flyby=null
    if (!e.burst && e.wait>0 && e.attack<.55) e.lock=null
    e.path -= dt
    if (e.push && !e.stun) e.push=null
    if (e.push) {
      const damping=6.6, drag=Math.exp(-damping*dt)
      const floor=this.space.move(e.pos,e.push.clone().multiplyScalar((1-drag)/damping),.365)
      this.scenery.resolve(e.pos,.365,1.84,e.push)
      e.push.multiplyScalar(drag)
      e.vy -= 22*dt
      e.pos.y=Math.max(floor,e.pos.y+e.vy*dt)
      if (e.pos.y===floor) e.vy=0
      // Keep applying gravity if the step carried the actor off an edge.
      if (e.push.lengthSq()<.01 && e.pos.y===floor) e.push=null
    }
    if (e.knockdown || e.reel || e.stun > .15) { e.speed = 0; return }
    if (this.map.tutorial) return
    if (!e.leap && (e.kind==='fists' || e.pickup) && recoverItem(this,e,dt)) return
    if(e.boss==='vault' && stepVault(this,e,dt)) return
    if(e.boss && this.boss && !gear[e.kind].range && closeCounter(this,e,dt)) return
    // Commit to the point signalled by the glint. A burst shares one
    // world-space target, even when the player crosses the room mid-volley.
    const ray = (e.lock?.clone() || this.eye).sub(up(e.pos,1.35))
    const delta = flat(ray), distance = delta.length()
    e.aim = e.seek ? -.14 : Math.atan2(ray.y, distance)
    delta.normalize()
    const melee = !!gear[e.kind].range
    const los = this.space.clear(up(e.pos,1.35),this.eye,.04)
    const range = melee ? gear[e.kind].range * .69 : 23
    if (e.patrol) followPatrol(this,e,dt,los && distance<2.65 && Math.abs(ray.y)<1.8)
    const valid = !e.patrol && !e.seek && (e.lock || (los && distance <= range && Math.abs(ray.y) < (melee ? 1.55 : 10)))
    const ease = this.threat
    const chase = !valid || distance > (melee ? 1.25 : this.time<e.advanceUntil ? 2.94 : 8)
    let speed = e.type === 'warden' ? 2.34 : melee ? 3.5 : 1.65
    speed *= (1 - .85 * e.charge) * (1 - .62 * e.attack) * ease * (this.rules.hurry ? 1.25 : 1)
    const dodge=e.evadeStep>0 && !e.lock && !e.charge && !e.burst
    if(dodge) speed=Math.max(speed,3.1)
    const stride = steerEnemy(this,e,delta,distance,ray.y,chase,melee,speed,dt)
    if(dodge) {
      stride.set(delta.z*e.side,0,-delta.x*e.side).addScaledVector(delta,distance<4 ? -.62 : .18)
      e.strafe=e.side
    }
    if(e.evadeStep) e.evadeStep=dec(e.evadeStep,dt)
    e.speed = clamp(stride.length() * speed / 3.1)
    e.phase += e.speed * dt * 10.2
    const floor = this.space.move(e.pos,stride.clampLength(0,1).multiplyScalar(speed*dt),.365)
    this.scenery.resolve(e.pos,.365,1.84,null,true)
    e.vy -= 22*dt
    e.pos.y = e.pos.y-floor < .2 ? floor : Math.max(floor,e.pos.y + e.vy*dt)
    if (e.pos.y===floor) e.vy=0
    e.wait = dec(e.wait,dt)
    if(dodge) return
    if (barrage(this,e,dt,valid,distance)) return
    if (!valid) { e.charge = dec(e.charge, dt * 2); e.burst = 0; return }
    if (e.wait) return
    // Difficulty changes the warning. The flight time saved by starting at
    // the prop is constant, so compensate for it in world seconds.
    const windup = melee ? .48/ease : (e.kind === 'lance' ? 1.13 : .79)/ease +
      (.06 - tips[e.kind][2]) / this.shotSpeed
    e.charge += dt / windup
    if (!melee && !e.lock && e.charge>=.72) {
      // Back out of contact range instead of spawning a bolt inside the
      // player's collision volume. Leave a readable final beat to evade.
      // Keep the last flash and volley distinct when several opponents
      // round a corner together. Earlier shots can still be in flight.
      if (distance<1.85 || this.enemies.some(other=>other!==e && other.lock)) {
        e.charge=.71
        return
      }
      e.lock=up(this.eye,-.39)
    }
    if (e.charge < 1 && !e.burst) return
    e.charge = 0
    e.attack = 1
    e.wait = (melee ? .62 : .96 + (e.id % 3) * .19) / ease
    if (melee) {
      this.emit('enemySwing',e)
      const swing = this.scenery.first(up(e.pos,1.35),ray,.16)
      if (swing) this.scenery.break(swing.prop,swing.point,ray.normalize())
      else this.hurt(e.pos)
      return
    }
    let {source:start,axis:aim} = enemyShot(e,e.lock)
    if(e.boss==='breaker') return fireInk(this,e,start,aim)
    // The animated prop can extend beyond a pane or a narrow corner.
    // In that case start inside the actor so the normal sweep hits cover.
    const chest=up(e.pos,1.35), offset=start.clone().sub(chest)
    if(this.space.trace(chest,offset,.028)<=1 || this.scenery.first(chest,offset,.04)) {
      start=chest
      aim=e.lock.clone().sub(chest).normalize()
    }
    this.volley(start,aim,e.kind,true,e.id)
    if (e.kind === 'stream') {
      e.burst = (e.burst + 1) % 3
      if (e.burst) e.wait = .155
    }
    this.emit('enemyFire',{ pos:start.clone(), kind:e.kind })
  }

  // The sleeve covers a small patch relative to the moving suit. Repeated
  // impacts animate it but never move the patch or extend the original timer.
  deflect(e,pos,dir,bolt=false) {
    if(!e.deflector || e.stun || e.pickup) return false
    // Throws and bosses retain their one-contact guard.
    const brace=bolt && !e.boss
    if(e.guard) {
      if(!brace || !e.guardBrace || guardCooldown-e.guard>=guardWindow ||
          pos.clone().sub(e.pos).distanceToSquared(e.guardContact)>guardRadius**2) return false
    } else {
      e.guard=e.guardTime ?? guardCooldown
      e.guardContact=pos.clone().sub(e.pos)
      e.attack=e.charge=e.burst=0
      e.lock=e.flyby=null
      e.wait=Math.max(e.wait,brace ? guardWindow+.25 : .36)
    }
    if(brace) e.guardBrace=e.guard
    this.emit('deflect',{enemy:e,pos:pos.clone(),dir:dir.clone()})
    return true
  }

  stepBolt(b, dt) {
    if(b.ink && b.hostile) return stepInk(this,b,dt)
    const dx = b.dir.clone().multiplyScalar(dt * b.speed)
    const wall = this.space.trace(b.pos,dx,.028)
    const hit = this.scenery.first(b.pos,dx,.04,Math.min(1,wall))
    // The spent trail glances off to one side, then fades at cover.
    // It never becomes a new hostile shot or damages scenery.
    if (b.deflected) {
      b.age+=dt
      b.pos.addScaledVector(dx,hit ? b.pos.distanceTo(hit.point)/dx.length() : Math.min(1,wall))
      if(hit || wall<=1 || b.age>.38) b.remove=true
      return
    }
    if (hit) {
      this.scenery.break(hit.prop,hit.point,b.dir)
      if (hit.prop.kind!=='glass' && b.kind!=='lance') { b.remove=true; return }
    }
    b.age += dt
    b.pos.addScaledVector(dx, Math.min(1,wall))
    if (wall <= 1) { this.emit('wall',b); b.remove = true; return }
    if (b.hostile) {
      const dist = horizontal(b.pos.clone().sub(this.pos)), height = b.pos.y - this.pos.y
      if (dist < .325 && height > .02 && height < this.height) {
        this.hurt(b.source,b.pos)
        b.remove = true
      } else if (!b.near && dist < .85 && height > 0 && height < 2.1) {
        b.near = true
        this.emit('near',b)
      }
      return
    }
    for (const e of this.enemies) {
      if (e.dead || b.hit.has(e.id)) continue
      let contact
      if (e.armored) {
        if (b.pos.distanceToSquared(e.pos)>5.76) continue
        contact=suitContact(this,e,b.pos.clone().sub(dx),dx,dt)
        if (!contact) continue
      } else if (!touchesActor(e,b.pos,e.type==='warden' ? .53 : .435,2.1,.02)) continue
      b.hit.add(e.id)
      if(this.deflect(e,b.pos,b.dir,true)) {
        this.glance(b,e.side)
        return
      }
      const piercing = b.kind === 'lance'
      this.hit(e,b.dir,piercing || b.reflected ? 2 : 1,b.reflected ? 'Reversal' : piercing ? 'Pierce' : '',contact,b)
      if (!piercing || contact?.zone==='coat') { b.remove = true; return }
    }
    for (const other of this.bolts) {
      if (!other.hostile || other.remove || b.pos.distanceTo(other.pos) > .235) continue
      other.remove = true
      b.remove = b.kind !== 'lance'
      this.emit('cancel',b)
      this.score += 40
      return
    }
  }

  turnDisc(d,at=d.age) {
    // Lock the line once. Even a second contact on the way back must
    // not steer the disc toward a player who has since moved.
    if(d.returning) return
    d.returning=true
    d.turnAt=at
    d.returnAxis=this.eye.sub(d.pos).normalize()
    d.vel.set(0,0,0)
  }

  stepDisc(d,dt) {
    // Coast into the turn and ease back out. Use elapsed world time,
    // not frames, and leave the rotation clock running through a rebound.
    if (d.age < discTurn && !d.returning) {
      d.vel.setLength(throwSpeed('disc')*turnEase(discTurn-d.age+dt*.5))
      return
    }
    this.turnDisc(d,discTurn)
    const eye=this.eye
    if (eye.distanceTo(d.pos)<.45 && this.space.clear(d.pos,eye,.19) &&
        !this.scenery.obstructs(d.pos,eye)) {
      if (this.item.kind==='fists' && !this.throwing && !this.kicking && !this.punching) {
        this.item = armed('disc')
        d.remove = true
        this.catches++
        this.emit('catch', d)
      } else {
        // A full hand lets the disc fall at the player's feet. Never
        // orbit inside the camera or replace a newly acquired item.
        d.thrown=false
        d.vel.set(0,-1,0)
      }
      return
    }
    const elapsed=d.age-d.turnAt
    d.vel.copy(d.returnAxis).multiplyScalar(discReturn*turnEase(elapsed+dt*.5))
    if(elapsed>6) d.thrown=false
  }

  stepDrop(d,dt,realDt,batch=false) {
    // The flight sweep has already consumed this step on first contact.
    const inFlight=d.thrown
    this.advanceDrop(d,dt,realDt)
    if (!inFlight && !d.remove && !d.thrown && !d.ground) {
      this.loose ??= new LooseItems(this)
      this.loose.add(d)
    }
    if (!batch) this.loose?.step(dt)
  }

  advanceDrop(d, dt, realDt) {
    d.grace = dec(d.grace,realDt)
    d.age += dt
    if (!d.thrown || d.remove) return
    d.spin += dt*spinRate(d.kind)
    const delta = d.vel.clone()
    if (d.kind === 'disc') {
      this.stepDisc(d,dt)
      if (d.remove || !d.thrown) return
      delta.copy(d.vel)
    } else {
      d.vel.y-=dt*throwGravity(d.kind)*(this.rules.pitch ? .2 : 1)
      d.vel.clampLength(0,throwSpeed(d.kind))
      // Integrate the arc with the mean of the start and end velocity.
      delta.lerp(d.vel,.5)
    }
    delta.multiplyScalar(dt)
    const t = this.space.trace(d.pos,delta,.19)
    const hit = this.scenery.first(d.pos,delta,.15,Math.min(1,t))
    if (hit?.prop.kind==='core' && d.kind!=='saber' && d.kind!=='disc') {
      d.thrown=false
      return
    }
    if (hit) this.scenery.break(hit.prop,hit.point,delta.clone().normalize())
    d.pos.addScaledVector(delta,clamp(t - .01))
    if (t <= 1) {
      if (d.kind === 'disc' && !d.returning) {
        this.turnDisc(d)
        return
      }
      if (d.kind==='mug' || d.kind==='shard') {
        this.emit('objectHit',{kind:d.kind,pos:d.pos,dir:d.vel.clone().normalize()})
        d.remove=true
      } else if (!objectProfiles[d.kind]) {
        this.emit('wall',{kind:d.kind,pos:d.pos.clone(),dir:d.vel.clone().normalize()})
      }
      d.thrown=false
      return
    }
    for (const e of this.enemies) {
      if (e.dead || d.hit.has(e.id)) continue
      let contact
      if(e.armored) {
        if(d.pos.distanceToSquared(e.pos)>5.76) continue
        contact=suitContact(this,e,d.pos.clone().sub(delta),delta,dt)
        if(!contact) continue
      } else if (!touchesActor(e,d.pos,.58,2.16)) continue
      const dir = d.vel.clone().normalize()
      d.hit.add(e.id)
      if(this.deflect(e,d.pos,dir)) {
        if(d.kind==='disc') {
          this.turnDisc(d)
        } else {
          d.thrown=false
          d.vel.set(-dir.x-2.65*e.side*dir.z,.64,-dir.z+2.65*e.side*dir.x)
        }
        return
      }
      if (objectProfiles[d.kind] || d.kind==='shard') this.emit('objectHit',{kind:d.kind,pos:d.pos.clone(),dir})
      const scatter=this.thrownHit(e,d,dir,contact) ?? 1
      if(d.kind==='disc') {
        this.turnDisc(d)
        return
      }
      if (d.kind === 'shard') {
        // The bottle still bursts. Neighbours recoil away from its centre.
        for (const other of this.enemies) {
          if (other===e || other.dead || other.pos.distanceTo(e.pos)>=3.6) continue
          const center=up(other.pos,1)
          if (this.space.clear(d.pos,center) && !this.scenery.obstructs(d.pos,center))
            this.thrownHit(other,d,center.sub(d.pos).normalize())
        }
        this.emit('cancel', {pos:d.pos,dir})
        d.remove = true
        return
      }
      d.thrown = false
      if (d.kind==='saber') d.vel.copy(dir).multiplyScalar(.82)
      else d.vel.set(-dir.x*1.7-dir.z*3.55*scatter,-1.25,-dir.z*1.7+dir.x*3.55*scatter)
      if (d.kind==='mug') d.remove = true
      return
    }
  }

  evade(input) {
    if (this.intro) return
    if (this.rules.noDash || this.dashWait) return
    this.dashDir = this.moveDir(input)
    if (!this.dashDir.lengthSq()) this.dashDir.copy(forward(this.yaw))
    this.dash = .185
    this.dashWait = this.dashRecovery
    this.emit('dash',{ pos:this.eye,dir:this.dashDir })
  }

  jump() {
    if (this.intro) return
    if (this.air) return
    this.air = 1
    this.vy = 7.7*(this.rules.jump ? Math.sqrt(1.4) : 1)
    this.emit('jump')
  }

  skipIntro() {
    if(this.intro) advanceBoss(this,warningTime)
  }

  update(dt,input) {
    // Substep both clocks to limit tunneling during a jump or a fast cast.
    const steps = Math.ceil(dt * 144)
    const before = this.time
    const warningStep=(input.activeSeconds ?? dt)/steps
    for (let i = 0; i < steps && !this.finished; i++) this.tick(dt / steps,input,warningStep)
    this.enemies = this.enemies.filter(e => e.death < 1)
    this.drops = this.drops.filter(d => !d.remove)
    this.bolts = this.bolts.filter(b => !b.remove)
    return this.time - before
  }

  tick(dt,input,warningStep=dt) {
    if(this.intro) {
      this.real+=dt
      this.time+=dt
      // Let abandoned props land while the camera follows the entrance.
      for(const d of this.drops) if(!d.ground) this.stepDrop(d,dt,dt,true)
      this.loose?.step(dt)
      advanceBoss(this,warningStep)
      return
    }
    const move = this.moveDir(input)
    const walking = move.lengthSq() > .01
    if (input.fire && this.item.kind === 'stream' && this.item.ammo) this.attack()
    this.real += dt
    if (this.throwing && (this.throwing.left-=dt)<=1e-8) this.release()
    if (this.slicing) {
      // Test the full outgoing arc on every simulation substep. A
      // deflected bolt loses hostility, so each can score only once.
      const beforeContact=this.windingBlade
      this.slicing=dec(this.slicing,dt)
      if(this.slicing<1e-8) this.slicing=0
      if(bladeLift-this.slicing>=bladeCutStart-1e-8) this.parry(bladeReach)
      if(beforeContact && !this.windingBlade) this.swingImpact('saber')
    }
    if (this.kicking && (this.kicking-=dt)<=1e-8) {
      this.kicking=0
      this.strikeImpact('kick')
    }
    if (this.punching && (this.punching-=dt)<=1e-8) {
      this.punching=0
      this.strikeImpact('punch')
    }
    if (walking || this.air || this.dash || input.crouch) this.entered=true
    if (this.entered) this.entry *= Math.exp(-9*dt)
    const targetSlide = this.dash ? .68 : input.crouch ? 1 : 0
    this.slide += (targetSlide - this.slide) * (1 - Math.exp(-18 * dt))
    let rate = walking || this.air ? movingRate :
      Math.max(this.restRate,movingRate*Math.max(this.turn,Math.abs(targetSlide - this.slide)))
    if (this.beat) rate = Math.max(rate, movingRate*.92)
    if (this.focus) rate *= .36
    if (this.dash) rate = .12
    if (this.stop) rate = .012
    this.scale += (rate - this.scale) * (1 - Math.exp(-dt * (rate > this.scale ? 28 : 37)))
    const world = this.scale * dt
    this.time += world
    if(this.boss?.counter) this.boss.counter=dec(this.boss.counter,world)
    this.turn = dec(this.turn,dt * 2)
    this.stop = dec(this.stop,dt)
    this.focus = dec(this.focus,dt)
    this.beat = dec(this.beat,dt)
    this.cool = dec(this.cool,dt)
    this.meleeWait=dec(this.meleeWait,dt)
    this.dashWait = dec(this.dashWait,world + .17 * dt)
    this.invuln = dec(this.invuln,world + .16 * dt)
    if (this.time - this.lastKill > 2.65) this.combo = 0
    const displacement = this.dash ? this.dashDir.clone().multiplyScalar(21 * dt) :
      move.multiplyScalar((5.32 - 2.15 * this.slide) * dt)
    this.dash = dec(this.dash,dt)
    const height = this.height
    let floor = this.space.move(this.pos,displacement,.33,height)
    this.scenery.resolve(this.pos,.33,height,this.dash ? this.dashDir : null)
    floor = settlePlayer(this) ?? floor
    if (!this.air && floor>=this.pos.y-.20) this.pos.y = floor
    const cap = this.space.ceiling(this.pos,.33) - height
    this.vy -= 22 * dt
    this.pos.y += this.vy * dt
    if (this.pos.y > cap && this.vy>0) { this.pos.y=cap; this.vy=0 }
    if (this.pos.y <= floor) {
      if (this.vy < -3.8) this.emit('land')
      this.pos.y = floor
      this.vy = this.air = 0
    } else this.air = 1
    for (const e of this.enemies) {
      const pace=e.boss==='ghost' ? world*(2-clamp((this.scale-.18)/.36)) : world
      const actorTime=this.stop || e.dead ? pace : reactionStep(e,pace,dt)
      this.stepEnemy(e,actorTime,dt)
      settleActor(this,e)
      const facing=e.patrol?.goal || e.pickup?.drop.pos || (e.seek && e.goal) || e.flyby || e.lock || this.pos
      if(!e.knockdown && !e.leap) e.gait.update(e,facing,actorTime,this.space)
      // Sample before any impact changes the pose. The next step can
      // then blend a stagger or fall from the actual interrupted motion.
      if(e.armored && !e.dead) suitPose(this,e)
    }
    for (const b of this.bolts) if (!b.remove) this.stepBolt(b,world)
    for (const d of this.drops) this.stepDrop(d,world,dt,true)
    this.loose?.step(world)
    if ((this.pending.length || this.entryCues.length) && !this.finished) {
      // Keep reinforcement pacing when the room is empty. Never accelerate
      // the initial warning or charge an interval to a newly created marker.
      if (this.waveStart!==null && !this.remaining) this.waveStart -= dt-world
      this.reinforce(warningStep)
    }
    if (this.destination) {
      // A doorway beyond a wall or on another floor cannot be reached
      // by brushing the opposite side of the same partition.
      const {point}=this.destination
      if(this.pos.distanceTo(point)<1.25 && this.space.clear(up(this.pos,.9),up(point,.9)))
        this.startSection()
    } else if (this.next !== null) {
      this.next -= dt
      if (this.next <= 0) this.finished = 'won'
    } else if (!this.pending.length && !this.remaining && !this.finished) {
      this.bolts.forEach(b => { b.remove = true })
      this.beat = .47
      if(this.boss) {
        this.emit('bossClear',{kind:this.boss.id})
        this.next=1.32
        return
      }
      // Let the last regular fracture before cutting away and clearing FX.
      if(this.wave===3 && this.finale && this.enemies.some(e=>e.death<.63)) return
      if(this.rules.echo) this.life=Math.min(this.maxLife,this.life+1)
      this.emit('clear')
      if(this.wave===3 && this.finale) return startBoss(this)
      if ((this.wave === 3 || this.map.tutorial) && !this.endless) {
        this.next = 1.32
        return
      }
      const stop=!this.endless && !this.shuffle && this.map.checkpoints?.[this.wave-1]
      if(stop) {
        const [label,x,z,y=0]=stop
        this.destination={label,point:vec(x,y,z)}
      } else this.startSection()
    }
  }
}
