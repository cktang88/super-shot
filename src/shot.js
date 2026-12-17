import { Euler, Quaternion, Vector3 } from 'three/webgpu'
import { clamp, up, vec } from './space.js'

// The same camera-space landmarks drive the foreground rig and the world
// simulation. The split model has its central tracer between the two openings.
export const tips = {
  pulse: [0,.078,-.226], stream: [0,.081,-.318], scatter: [0,.087,-.565],
  lance: [0,.081,-.768], saber: [0,0,-.784], maul: [0,0,-.765],
  disc: [0,0,0], shard: [0,0,-.252], fists: [0,0,-.055],
}
const grips = {
  pulse: [.132,-.157,-.376], stream: [.152,-.210,-.412],
  scatter: [.169,-.24,-.442], lance: [.175,-.239,-.473],
}
const forward = vec(0,0,-1)
// The foreground draws each long gun, with both gloves, larger than life
// and scaled about its muzzle. Real proportions read as a thin rod from
// behind. The launch point and axis stay those of the life-size pose, so
// only the picture changes.
export const presence = { pulse: 1, stream: 1.2, scatter: 1.3, lance: 1.16 }
// The shotgun is drawn turned about its own bore, top away from the eye, so
// the receiver's flank and its shell carrier face the player. The muzzle and
// the line of fire are unchanged.
export const cant = { scatter: -.3 }

// Rotate around the grip, accounting for the offset between the palm and
// the local axis. R solves R * (0, offsetY, -distance) = target - palm.
export function lineUp(position, rotation, tip, target) {
  const delta = target.clone().sub(position)
  const along = Math.sqrt(Math.max(.001,delta.lengthSq()-tip[1]**2))
  const local = vec(0,tip[1],-along).normalize()
  rotation.premultiply(new Quaternion().setFromUnitVectors(
    local.applyQuaternion(rotation),delta.normalize()))
}

export function focusDistance(game) {
  const eye=game.eye, dir=game.dir
  const ray=dir.clone().multiplyScalar(64)
  let depth=Math.min(1,game.space.trace(eye,ray))*64
  const prop=game.scenery.first(eye,ray)
  if (prop && prop.prop.kind!=='glass') depth=Math.min(depth,eye.distanceTo(prop.point))
  for (const e of game.enemies) {
    if (e.dead) continue
    const axis=up(e.pos,1.05).sub(eye)
    const distance=axis.dot(dir)
    if (distance<=0 || distance>=depth) continue
    axis.addScaledVector(dir,-distance)
    if (Math.abs(axis.y)<1.08 && Math.hypot(axis.x,axis.z)<.5) depth=distance
  }
  return depth
}

export function neutralPose(kind, depth, aspect = 16/9) {
  depth = Math.max(2.4,depth)
  const position = new Vector3(...grips[kind])
  const width = Math.min(1,aspect/1.35)
  position.x *= width
  position.z -= .155*(1-width)
  position.y -= .124*(1-width)
  const rotation = new Quaternion()
  lineUp(position,rotation,tips[kind],vec(0,0,-depth))
  return {position,rotation}
}

export function playerShot(game,kind) {
  const clearance=focusDistance(game)
  const depth=Math.max(2.4,clearance)
  const {position,rotation}=neutralPose(kind,depth,game.aspect)
  const camera = new Quaternion().setFromEuler(new Euler(game.pitch,game.yaw,0,'YXZ'))
  const offset = vec(...tips[kind]).applyQuaternion(rotation).add(position).applyQuaternion(camera)
  const eye = game.eye
  const axis = forward.clone().applyQuaternion(rotation).applyQuaternion(camera)
  // Keep a long prop from reaching through a nearby surface or actor.
  // Foreshorten the whole foreground pass along its projection rays.
  const first = game.scenery.first(eye,offset,.04)
  const limit = Math.min((clearance-.08)/offset.length(),game.space.trace(eye,offset,.04),
    first ? eye.distanceTo(first.point)/offset.length() : 1)
  const scale = limit<1 ? clamp(limit-.01,.06,1) : 1
  if (scale < 1) {
    offset.multiplyScalar(scale)
    axis.copy(game.dir).multiplyScalar(depth).sub(offset).normalize()
  }
  return {source:eye.add(offset),axis,depth,scale}
}

// Enemy joints are expressed in the character's frame, facing positive Z.
// Both animation and simulation sample this same pose at the end of a windup.
const reverse = new Quaternion().setFromAxisAngle(vec(0,1,0),Math.PI)
export function enemyPose(kind,offset) {
  const target=vec(0,offset.y,Math.hypot(offset.x,offset.z))
  // The compact animation traces an arc centered between the shoulders.
  // Use the same control point in the rig and in the simulation so
  // changing elevation doesn't shorten the arms or detach the flash.
  const compact=kind==='pulse'
  const pitch=Math.atan2(target.y-(compact ? 1.5 : 0),target.z)
  const position=compact
    ? vec(-.032,1.427+.61*Math.sin(pitch),.097+.61*Math.cos(pitch))
    : vec(-.056,1.326+.37*Math.sin(pitch),.44*Math.cos(pitch))
  const rotation=reverse.clone()
  lineUp(position,rotation,tips[kind],target)
  return {position, rotation:rotation.multiply(reverse)}
}

export function enemyShot(enemy,target) {
  const offset=target.clone().sub(enemy.pos)
  const {position,rotation}=enemyPose(enemy.kind,offset)
  const yaw=new Quaternion().setFromAxisAngle(vec(0,1,0),Math.atan2(offset.x,offset.z))
  const socket=yaw.clone().multiply(rotation).multiply(reverse)
  const source=vec(...tips[enemy.kind]).applyQuaternion(socket)
    .add(position.applyQuaternion(yaw)).add(enemy.pos)
  return {source,axis:forward.clone().applyQuaternion(socket)}
}
