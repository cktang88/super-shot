import { clamp, up, vec } from './space.js'
import { fallTime, knockdownTime } from './knockdown.js'

// Trace the footprint at hip height. The root slides about .44 during
// impact, so the head needs more free space than the feet behind it.
export function landing(game,pos,axis) {
  const origin=up(pos,.36)
  let best=-Infinity, compact=1, direction=axis
  for(const angle of [0,.45,-.45,.9,-.9,1.35,-1.35,1.7,-1.7,2.15,-2.15,Math.PI]) {
    const c=Math.cos(angle),s=Math.sin(angle)
    const aim=vec(axis.x*c+axis.z*s,0,axis.z*c-axis.x*s)
    let room=1
    for(const [along,across] of [[1.6,0],[-.63,0],[.92,.45],[.92,-.45],[.26,.44],[.26,-.44]]) {
      const ray=aim.clone().multiplyScalar(along).add(vec(aim.z*across,0,-aim.x*across))
      room=Math.min(room,game.space.trace(origin,ray,.13))
      const obstacle=game.scenery.first(origin,ray,.13,room)
      if(obstacle) room=origin.distanceTo(obstacle.point)/ray.length()
      const end=pos.clone().addScaledVector(ray,room)
      if(Math.abs(game.space.floor(end,.08)-pos.y)>.22) room=Math.min(room,.4)
    }
    const score=room-.16*(1-c)
    if(score>best) {
      direction=aim
      compact=clamp((1-room)*2.5)
      best=score
    }
    if(room>=1) break
  }
  return {axis:direction,compact,time:0}
}

// Shift from an upright column to a low, elongated body during the fall.
// Preserve the relative amount of padding for larger actors and props.
export function prone(e) {
  if(!e.knockdown) return 0
  const t=e.knockdown.time
  return Math.min(clamp((t-.08)/.44),clamp((knockdownTime-t)/.95))
}

export function touchesActor(e,point,radius,height,base=0) {
  const low=prone(e)
  const y=point.y-e.pos.y
  if(y<base || y>height+(.5-height)*low) return false
  let x=point.x-e.pos.x,z=point.z-e.pos.z
  if(low) {
    const {axis,compact}=e.knockdown
    const along=clamp(x*axis.x+z*axis.z,-.61,.8)*low*(1-.22*compact)
    x-=along*axis.x
    z-=along*axis.z
  }
  return x*x+z*z<=radius*radius
}

// The hips must land first. Recovery stays vulnerable through the last
// frame of the rise, including the final transfer onto the leading foot.
export function canFinish(e) {
  const t=e.knockdown?.time
  return t>=fallTime-.22 && t<knockdownTime
}

export function groundTarget(e,origin) {
  const {axis,compact}=e.knockdown
  const low=prone(e)
  const along=clamp(axis.dot(origin.clone().sub(e.pos)),-.48,.55)
  return up(e.pos,1.23-.9*low).addScaledVector(axis,along*low*(1-.22*compact))
}
