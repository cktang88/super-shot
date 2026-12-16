import { itinerary } from './itinerary.js'
import { advanceEntrances, beginEntrance, warningTime } from './entrances.js'
import { vec, clamp, up } from './space.js'

// Every third stop, including direct selections and Shuffle. Difficulty
// changes the ordinary cast, never the promised finale on a location card.
const defaultOrder=['tank','counter','twins','ghost','breaker','vault','drummer','duet','king']
export const bosses={
  tank:{name:'The Tank',hint:'Three exposed hits',cast:['maul'],armor:true,life:3},
  counter:{name:'The Counter',hint:'Rapid deflection',cast:['pulse'],guard:.68},
  twins:{name:'The Twins',hint:'Two opponents',cast:['pulse','stream']},
  ghost:{name:'The Ghost',hint:'Double speed in slow time',cast:['saber']},
  vault:{name:'The Vault',hint:'Escape the landing ring',cast:['maul']},
  breaker:{name:'The Breaker',hint:'Ink blasts shatter glass',cast:['lance']},
  duet:{name:'The Duet',hint:'Alternating shots',cast:['stream']},
  drummer:{name:'The Drummer',hint:'Long burst · Long recovery',cast:['stream']},
  king:{name:'The King',hint:'Armor and deflection',cast:['pulse'],armor:true,guard:1.65},
}
export function bossFor(index,stage=0,order=defaultOrder) {
  const stop=itinerary.indexOf(index)
  if(stop<0) return
  const mission=stop+1+stage*itinerary.length
  return mission>0 && mission%3===0 ? order[mission/3-1] : undefined
}

const point=([x,z,y=0])=>vec(x,y,z)
function route(entry) {
  const start=point(entry.from), direction=point(entry.to).sub(start)
  // Stop before the desk, catwalk or stack of steel opposite the doors.
  const end=start.clone().addScaledVector(direction.normalize(),Math.min(4.15,start.distanceTo(point(entry.to))))
  const side=vec(direction.z,0,-direction.x)
  return {entry,start,end,direction,side}
}

export function startBoss(g) {
  const id=g.finale, profile=bosses[id], stage=g.map.stage ?? 0
  const routes=g.map.entries.map(route)
  let path=routes[stage===1 || (stage===2 && g.index===8) ? 1 : 0]
  // Don't open a door on the player or walk through them.
  const offset=g.pos.clone().sub(path.start)
  const closest=path.start.clone().addScaledVector(path.direction,clamp(offset.dot(path.direction),0,path.start.distanceTo(path.end)))
  if(g.pos.distanceTo(closest)<3.65) path=routes.find(r=>r!==path)

  g.entryCues=[]
  g.enemies=[]
  g.bolts=[]
  // An object thrown before the cut must not take out the new cast.
  for(const d of g.drops) d.thrown=false
  if(g.throwing) g.item=g.throwing.item
  g.throwing=null
  g.dash=g.cool=g.beat=g.focus=g.stop=g.turn=0
  g.kicking=g.punching=g.slicing=g.meleeWait=0
  g.combo=0
  g.lastKill=-10
  g.scale=g.restRate
  const {entry,end,side}=path
  const actors=profile.cast.map((base,i)=>{
    // These attacks require their own props even during Street Fight.
    const signature=['duet','breaker','drummer'].includes(id)
    const kind=signature ? base : g.only ?? (g.rules.brawl ? (i?'maul':'saber') : base)
    const type=kind==='maul'?'warden':kind==='saber'?'runner':'ranger'
    const lane=id==='twins' ? (i===0?-1:1) : 0
    const w={id:++g.id,pos:end.clone().addScaledVector(side,lane*.61),type,kind,
      armored:!!profile.armor,deflector:!!profile.guard}
    beginEntrance(g,w,entry,side.clone().multiplyScalar(lane*.302))
    const actor=w.cue.actor
    return Object.assign(actor,{boss:id,gold:id,twin:i,life:profile.life ?? 1,guardTime:profile.guard})
  })
  const marks=2+g.difficulty
  g.boss={id,actors,marks,maxMarks:marks,counter:0}
  g.intro={...path,id,actors,age:0}
  g.emit('bossIntro',{kind:id})
}

export function advanceBoss(g,elapsed) {
  const intro=g.intro
  const dt=Math.min(warningTime-intro.age,elapsed)
  intro.age+=dt
  advanceEntrances(g,dt)
  if(intro.age<warningTime-1e-8) return
  // Keep the entrance actors, wardrobes and planted feet across the cut.
  for(const [i,e] of intro.actors.entries()) {
    Object.assign(e,{approaching:false,age:0,entryPose:null,arrived:intro.entry.key,phase:0,
      speed:0,side:i?-1:1,wait:1.05+.45*i,dead:false,path:0,burst:0,aim:0,vy:0})
    g.enemies.push(e)
  }
  g.yaw=Math.atan2(g.pos.x-intro.end.x,g.pos.z-intro.end.z)
  g.pitch=0
  g.invuln=Math.max(g.invuln,.78)
  g.dashWait=0
  g.intro=null
  g.emit('bossFight',{kind:intro.id})
}

// One shared guard for the encounter. An area hit on both Twins or a
// multi-contact volley can never consume more than one mark. A successful
// reversal can break through the retaliation early.
export const counterTime=3.75
export function guarded(g,e) {
  return !!(e.boss && g.boss && (g.boss.marks || g.boss.counter))
}

export function defend(g,e,dir,point,reversal=false) {
  if(!guarded(g,e)) return false
  const duel=g.boss
  if(duel.counter && (!reversal || duel.counter>counterTime-1)) {
    if(g.real>=(duel.sparkAt ?? 0)) {
      g.emit('armor',{pos:point,dir,enemy:e,gold:true})
      duel.sparkAt=g.real+.14
    }
    return true
  }
  if(!duel.marks) {
    duel.counter=0
    return false
  }
  duel.marks--
  duel.counter=counterTime
  for(const actor of duel.actors) {
    // Preserve committed moves, including all 13 beats of the Drummer.
    if(actor.lock || actor.leap || actor.burst || actor.recovery || actor.charge) continue
    actor.wait=Math.min(actor.wait,.34)
    actor.evadeStep=.62
    actor.side*=-1
  }
  g.emit('armor',{pos:point,dir,enemy:e,gold:true,broken:true})
  return true
}

// Close pressure can otherwise disable every ranged move indefinitely.
// Commit to the initial direction and leave a visible beat to dodge.
export function closeCounter(g,e,dt) {
  const offset=g.pos.clone().sub(e.pos)
  const dy=offset.y
  offset.y=0
  const reachable=offset.length()<2.15 && Math.abs(dy)<1.3 &&
    g.space.clear(up(e.pos,1.25),g.eye,.04) && !g.scenery.obstructs(up(e.pos,1.25),g.eye)
  if(!e.check) {
    if(!reachable || e.burst || e.attack || e.lock || e.pickup || e.wait>.3) return false
    e.check=offset.normalize()
    e.charge=0
  }
  e.speed=e.strafe=0
  e.charge=Math.min(1,e.charge+dt/.68)
  if(e.charge>=1) {
    if(reachable && offset.normalize().dot(e.check)>.52) g.hurt(e.pos)
    e.check=null
    e.followThrough=true
    e.charge=0
    e.attack=1
    e.wait=.86
    g.emit('enemySwing',e)
  }
  return true
}
