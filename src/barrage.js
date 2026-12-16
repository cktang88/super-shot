import { Quaternion } from 'three/webgpu'
import { enemyShot, lineUp, tips } from './shot.js'
import { up, vec } from './space.js'

export const hasDuet=e=>e.boss==='duet' && !e.pickup && (e.kind==='stream' || e.kind==='pulse')
const active=e=>(e.boss==='drummer' || e.boss==='duet') &&
  (e.kind==='stream' || e.kind==='pulse' || e.kind==='scatter' || e.kind==='lance')

const vertical=vec(0,1,0)
const reverse=new Quaternion().setFromAxisAngle(vertical,Math.PI)

// Share both wrist transforms with the renderer. The two paths meet at
// the same locked point, even when looking up at a balcony.
export function duetPose(offset,kind='stream') {
  const target=vec(0,offset.y,Math.hypot(offset.x,offset.z))
  const pitch=Math.atan2(target.y-1.43,target.z)
  function wrist(x) {
    const position=vec(x,1.36+.475*Math.sin(pitch),.475*Math.cos(pitch))
    const rotation=reverse.clone()
    lineUp(position,rotation,tips[kind],target)
    return {position,rotation:rotation.multiply(reverse)}
  }
  return {...wrist(-.231),second:wrist(.231)}
}

function release(e) {
  if(!hasDuet(e)) return enemyShot(e,e.lock)
  const offset=e.lock.clone().sub(e.pos)
  const pose=duetPose(offset,e.kind)
  const {position,rotation}=e.offhand ? pose.second : pose
  const yaw=new Quaternion().setFromAxisAngle(vertical,Math.atan2(offset.x,offset.z))
  const socket=yaw.clone().multiply(rotation).multiply(reverse)
  const source=vec(...tips[e.kind]).applyQuaternion(socket)
    .add(position.applyQuaternion(yaw)).add(e.pos)
  return {source,axis:vec(0,0,-1).applyQuaternion(socket)}
}

// At touching distance the normal strafe can pin itself against a wall.
// Choose a short supported sidestep, feeding it through existing movement
// and collision so even an exact overlap leaves a way out.
export function barrageStride(g,e,stride,distance) {
  if(!active(e) || e.lock || e.pickup || distance>=2.15 || !g.space.clear(up(e.pos,1.35),g.eye,.04)) return
  if(!e.exitStep || g.time>=e.exitStep.until) {
    let best=-Infinity
    e.exitStep=null
    for(let i=0;i<16;i++) {
      const angle=i*Math.PI/8
      const dir=vec(Math.sin(angle),0,Math.cos(angle))
      const end=e.pos.clone().addScaledVector(dir,1.32)
      if(Math.abs(end.x)>g.map.bounds[0]-.365 || Math.abs(end.z)>g.map.bounds[1]-.365) continue
      end.y=g.space.floor(end,.365)
      if(!g.space.walkable(e.pos,end,.36499) || g.scenery.obstructs(up(e.pos,1),up(end,1))) continue
      const gap=Math.hypot(end.x-g.pos.x,end.z-g.pos.z)
      if(gap>best) {
        best=gap
        e.exitStep={dir,until:g.time+.27}
      }
    }
  }
  if(e.exitStep) stride.copy(e.exitStep.dir)
}

// Called after ordinary steering and the wait clock. At the glint, commit
// to one lane for the entire phrase. A sidestep clears every later beat.
export function barrage(g,e,dt,valid,distance) {
  const drummer=e.boss==='drummer'
  if(!active(e)) return false
  if(e.recovery) e.recovery=e.wait
  if(!valid || (!e.lock && distance<2.15)) {
    e.charge=Math.max(0,e.charge-2*dt)
    e.burst=0
    return true
  }
  if(e.wait) {
    // Pass the glint to the other wrist between the two beats.
    if(e.burst && !drummer && e.wait<.11) {
      e.offhand=true
      e.charge=1-e.wait*4
    }
    return true
  }
  if(!e.burst) {
    e.offhand=false
    const windup=(drummer ? 1.08 : .77)/g.threat + (.06-tips[e.kind][2])/g.shotSpeed
    e.charge+=dt/windup
    if(!e.lock && e.charge>=.62) {
      if(g.enemies.some(o=>o!==e && o.lock)) {
        e.charge=.61
        return true
      }
      e.lock=up(g.eye,-.39)
    }
    if(e.charge<1) return true
  }
  e.offhand=!drummer && !!e.burst
  e.charge=0
  const {source,axis}=release(e)
  const chest=up(e.pos,1.35)
  // Don't emit behind a wall or directly on top of someone crossing
  // the actor during a long burst. Resume steering into a new lane.
  if(!g.space.clear(chest,source,.04) || g.scenery.obstructs(chest,source) ||
      Math.hypot(g.pos.x-source.x,g.pos.z-source.z)<.89) {
    e.wait=.48
    e.burst=0
    e.lock=null
    return true
  }
  e.attack=1
  // One bolt per beat also caps the density under global gear changes.
  g.bolt(source,axis,e.kind,true,e.id)
  g.emit('enemyFire',{pos:source.clone(),kind:e.kind})
  e.burst=(e.burst+1)%(drummer ? 13 : 2)
  if(e.burst) e.wait=drummer ? .156 : .24
  else if(drummer) e.wait=e.recovery=2.8
  else e.wait=.52
  return true
}
