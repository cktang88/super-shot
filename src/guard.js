import { MathUtils } from 'three/webgpu'
import { guardCooldown } from './game.js'
import { clamp, vec, up } from './space.js'

// Let the cuff meet the incoming trail. This estimate is purely visual.
// A near miss can draw a flinch but only real contact consumes the guard.
export function prepareGuard(e,g,contact) {
  if(!e.deflector || e.dead || e.guard || e.stun || e.pickup) return 0
  let soonest=.16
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
  return 1-MathUtils.smoothstep(soonest,.018,.16)
}

// Track the leading object in the actor's moving frame. On contact the
// pose follows the recorded intercept, never the outgoing ricochet.
export class GuardPose {
  point=vec()
  contact=vec()
  weight=0
  turn=0

  update(e,g,time) {
    const dt=time-(this.last ?? time)
    this.last=time
    const yaw=e.gait.yaw
    const hit=e.guard && e.guardContact
    const age=guardCooldown-e.guard
    let weight=prepareGuard(e,g,this.contact)
    if(hit) {
      this.contact.copy(hit)
      weight=1-MathUtils.smoothstep(age,.13,.43)
    }
    // A close object can cross the entire warning zone between draws.
    // Show the contact on the same frame as the flash in that case.
    this.weight=hit ? weight : this.weight+clamp(weight-this.weight,-dt*9,dt*15)
    if(e.stun || e.dead || e.pickup) this.weight=0
    if(!this.weight) {
      this.turn=0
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
    return yaw+this.turn*this.weight
  }
}
