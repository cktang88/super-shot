import { vec, clamp, up } from './space.js'

// Ease apart as another actor enters the lane. A pair meeting head-on
// both sidestep to their own right, instead of pushing against each other.
function separate(game,e,stride) {
  for (const other of game.enemies) {
    if (e===other || other.dead || e.pos.distanceToSquared(other.pos)>=1.44) continue
    if (!game.space.clear(up(e.pos,.68),up(other.pos,.68))) continue
    const away=vec(e.pos.x-other.pos.x,0,e.pos.z-other.pos.z)
    const gap=away.length()
    if (!gap) away.x=e.id<other.id ? 1 : -1
    else away.multiplyScalar(1/gap)
    const weight=clamp((1.2-gap)/.54)
    const approach=clamp(-stride.dot(away))
    if (approach>.7) {
      const shift=weight*approach*.56
      stride.x+=away.z*shift
      stride.z-=away.x*shift
    }
    stride.addScaledVector(away,weight*weight*(3-2*weight)*1.16)
  }
}

// Move along an authored approach. Short routes can finish early, and
// a nearby player in sight interrupts the approach. Bound the time spent
// on it even if another actor blocks the way or the scenery changes.
export function followPatrol(game,e,dt,alert) {
  const p=e.patrol
  p.left-=dt
  let target=game.entrances[p.path[p.index]]
  if (e.pos.distanceTo(target)<.32) {
    target=game.entrances[p.path[++p.index]]
    e.path=0
  }
  if (!target || alert || p.left<=0) {
    e.patrol=e.goal=e.travel=null
    e.path=0
    e.wait=Math.max(e.wait,.23)
    return
  }
  if (e.path<=0 || e.pos.distanceToSquared(p.goal)<.055) {
    p.goal=game.space.waypoint(e.pos,target)
    e.path=.27
  }
  e.goal=p.goal
  e.aim=0
}

export function steerEnemy(game,e,delta,distance,height,chase,melee,speed,dt) {
  const stride=vec()
  e.strafe=0
  if (e.lock) {
    e.travel=null
    return stride
  }
  // A target at the foot of the stairs can look close in plan while
  // still a full stride below the attacker.
  const level=Math.abs(e.pos.y-game.pos.y)<.95
  if (melee && !level) chase=true
  if (!e.patrol && !e.seek && (!e.goal || e.path<=0 || e.goal.distanceToSquared(e.pos)<.055)) {
    e.goal=game.space.waypoint(e.pos,game.pos)
    e.path=.27
  }
  if (chase) {
    stride.copy(e.goal).sub(e.pos).setY(0)
    // Carry some momentum around corners, but never overshoot a waypoint
    // when the next movement tick is longer than the remaining segment.
    const reach=stride.length()
    stride.normalize()
    if (e.travel) stride.lerp(e.travel,Math.exp(-18*dt))
    if (reach<speed*dt) stride.multiplyScalar(reach/(speed*dt))
    e.travel ??= vec()
    e.travel.copy(stride)
  } else {
    e.travel=null
    if (!melee) {
      e.strafe=e.side*Math.sin(game.time*1.43+e.id)*.72
      stride.copy(delta).multiplyScalar(distance<4 ? -.54 : .14)
        .addScaledVector(vec(delta.z,0,-delta.x),e.strafe)
    }
  }
  separate(game,e,stride)
  if (level && !e.seek && distance<1 && Math.abs(height)<2.1) stride.addScaledVector(delta,-1.6)
  return stride
}
