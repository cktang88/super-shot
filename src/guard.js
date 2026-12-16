import { MathUtils } from 'three/webgpu'
import { playerShot } from './shot.js'
import { gear, guardCooldown, guardWindow, boltSpeed, throwSpeed } from './game.js'
import { clamp, vec, up } from './space.js'

const anticipation=.23

// Let the cuff meet the incoming trail. This estimate is purely visual.
// A near miss can draw a flinch but only real contact consumes the guard.
export function prepareGuard(e,g,contact,ready=false) {
  if(!e.deflector || e.dead || e.guard || e.stun || e.pickup) return 0
  let soonest=anticipation
  function approach(p,v,speed,radius) {
    if (Math.abs(p.x-e.pos.x)>3 || Math.abs(p.z-e.pos.z)>3) return
    const x=e.pos.x-p.x, z=e.pos.z-p.z
    const vx=v.x*speed-e.gait.vx, vz=v.z*speed-e.gait.vz
    const closing=x*vx+z*vz, rate=vx*vx+vz*vz
    if(closing<=0 || rate<.001) return
    const gap=closing*closing-rate*(x*x+z*z-radius*radius)
    if(gap<0) return
    const t=Math.max(0,(closing-Math.sqrt(gap))/rate)
    const height=p.y-e.pos.y+t*v.y*speed
    if(t>=soonest || height<0 || height>2.16) return
    const center=up(e.pos,height)
    if(g.space.clear(p,center) && !g.scenery.obstructs(p,center)) {
      soonest=t
      contact?.set(t*vx-x,height,t*vz-z)
    }
  }
  for(const b of g.bolts) if(!b.hostile && !b.deflected && !b.remove && !b.hit.has(e.id))
    approach(b.pos,b.dir,b.speed,e.type==='warden' ? .53 : .435)
  for(const d of g.drops) if(d.thrown && !d.remove && !d.hit.has(e.id))
    approach(d.pos,d.vel,1,.58)
  let weight=1-MathUtils.smoothstep(soonest,.022,anticipation)
  if(ready && g.item && !e.attack && !e.charge) {
    // Very short flights leave almost no time to lift the sleeve.
    // Start from a raised guard while facing a nearby threat, and
    // read a visible throw windup. Only a real collision spends it.
    const distance=e.pos.distanceTo(g.pos)
    const closeness=1-MathUtils.smoothstep(distance,1.35,2.06)
    const kind=g.throwing?.item.kind ?? g.item.kind
    if(closeness>0 && kind!=='fists' && g.dir.dot(e.pos.clone().sub(g.pos).normalize())>.57) {
      if(soonest===anticipation) {
        if(!g.throwing && gear[kind].speed) {
          const {source,axis}=playerShot(g,kind)
          approach(source,axis,boltSpeed,e.type==='warden' ? .53 : .435)
        } else {
          const p=g.eye
          const axis=g.throwing ? g.throwing.target.clone().sub(p).normalize() : g.dir
          p.addScaledVector(axis,.58)
          p.y-=.055
          approach(p,axis,throwSpeed(kind),.58)
        }
      }
      if(soonest<anticipation) weight=Math.max(weight,closeness)
    }
  }
  return weight
}

// Track the leading object in the actor's moving frame. On contact the
// pose follows the recorded intercept, never the outgoing ricochet.
export class GuardPose {
  point=vec()
  contact=vec()
  weight=0
  turn=0
  recoil=0

  update(e,g,time) {
    const dt=this.last===undefined ? .1 : time-this.last
    this.last=time
    const yaw=e.gait.yaw
    const hit=e.guard && e.guardContact
    const age=(e.guardTime ?? guardCooldown)-e.guard
    let weight=prepareGuard(e,g,this.contact,true)
    if(hit) {
      this.contact.copy(hit)
      const release=e.guardBrace ? guardWindow : .13
      weight=1-MathUtils.smoothstep(age,release,release+.30)
    }
    // A close object can cross the entire warning zone between draws.
    // Show the contact on the same frame as the flash in that case.
    this.weight=hit ? weight : this.weight+clamp(weight-this.weight,-dt*9,dt*15)
    if(e.stun || e.dead || e.pickup) this.weight=0
    if(!this.weight) {
      this.turn=this.recoil=0
      return yaw
    }
    const {x,y,z}=this.contact
    const bearing=Math.atan2(x,z)-yaw
    // Leave part of the turn for the shoulder. Unwrap the bearing so
    // a crossing at the back of the stance cannot reverse the pivot.
    const residual=.26*Math.sin(bearing)
    const delta=bearing-residual-this.turn
    this.turn+=Math.atan2(Math.sin(delta),Math.cos(delta))
    const radius=Math.hypot(x,z)
    this.point.set(radius*Math.sin(residual),y,radius*Math.cos(residual))
    // A small give in the cuff marks each contact, staying inside the
    // defended patch. Keep the collision anchor independent of this recoil.
    if(e.guardBrace) {
      const impulse=.031*(1-MathUtils.smoothstep(e.guardBrace-e.guard,.015,.058))
      this.recoil+=(impulse-this.recoil)*(1-Math.exp(-dt*72))
      this.point.z-=this.recoil
    }
    return yaw+this.turn*this.weight
  }
}
