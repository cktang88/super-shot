import { Matrix4, Quaternion, Ray, Sphere } from 'three/webgpu'
import { GuardPose } from './guard.js'
import { createSentinel } from './sentinels.js'
import { shirtFront } from './suiting.js'
import { enemyPose } from './shot.js'
import { up, vec } from './space.js'

// The simulation has its own lightweight copy of the joint solver. Never
// query a rendered frame here: input tapes can run without a renderer.
const rigs=new WeakMap()
export function suitPose(game,e) {
  let rig=rigs.get(e)
  if(!rig) {
    rig=createSentinel(e.type,true)
    rig.current=new Matrix4()
    rig.previous=new Matrix4()
    rigs.set(e,rig)
  }
  if(rig.at!==game.time || rig.stance!==e.knockdown || rig.stun!==e.stun) {
    const melee=['fists','maul','saber'].includes(e.kind) || !!e.check || !!e.followThrough
    const firingPose=melee ? null : enemyPose(e.kind,((e.flyby || e.lock)?.clone() || up(game.eye,-.39)).sub(e.pos))
    // The King's guard alters which sleeve covers the shirt. Solve its
    // turn on simulation ticks and give the renderer the same contact.
    if(e.deflector) {
      e.shield ??= new GuardPose()
      e.shieldYaw=e.shield.update(e,game,game.time)
    }
    rig.root.rotation.y=e.shieldYaw ?? e.gait.yaw
    rig.animate({...e,time:game.time,armed:e.kind!=='fists',melee,firingPose,
      guard:e.guard/(e.guardTime ?? 1),guardPoint:e.shield?.point,guardPrep:e.shield?.weight})
    // The shirt is a thin moving surface. Keep the last chest frame
    // so it cannot move past a projectile between two simulation ticks.
    if(rig.at!==game.time) {
      rig.previous.copy(rig.current)
      rig.elapsed=game.time-rig.at
    }
    rig.current.makeRotationY(rig.root.rotation.y).setPosition(e.pos)
      .multiply(rig.landmarks.torso.matrix).invert()
    rig.at=game.time
    rig.stance=e.knockdown
    rig.stun=e.stun
  }
  return rig.landmarks
}

const yaw=new Quaternion(), inverse=new Quaternion(), vertical=vec(0,1,0)
const ray=new Ray(), unit=new Sphere(vec(),1)
const origin=vec(), dir=vec(), scaled=vec(), hit=vec()
const center=vec(), left=vec(), right=vec(), lastCenter=vec(), lastLeft=vec(), lastRight=vec()

// Sweep the actual substep in joint space. An ivory panel only counts on
// its outward side, and only if no sleeve or other surface was met first.
export function suitContact(game,e,start,delta,dt) {
  const length=delta.length()
  if (!length) return
  const rig=suitPose(game,e)
  const big=e.type==='warden', small=e.type==='runner'
  const bulk=big ? 1.18 : small ? .94 : 1
  yaw.setFromAxisAngle(vertical,-(e.shieldYaw ?? e.gait.yaw))
  const localStart=start.clone().sub(e.pos).applyQuaternion(yaw)
  const localDir=delta.clone().divideScalar(length).applyQuaternion(yaw)
  let distance=length+1e-7, zone, shirtScale=1
  function joint(j) {
    inverse.copy(j.quaternion).invert()
    origin.subVectors(localStart,j.position).applyQuaternion(inverse)
    dir.copy(localDir).applyQuaternion(inverse)
  }
  function oval(y,z,xr,yr,zr,area='coat') {
    scaled.set(xr,yr,zr)
    ray.origin.copy(origin)
    ray.origin.y-=y
    ray.origin.z-=z
    ray.origin.divide(scaled)
    ray.direction.copy(dir).divide(scaled).normalize()
    let t=0
    if(ray.origin.lengthSq()>1) {
      if(!ray.intersectSphere(unit,hit)) return
      t=hit.sub(ray.origin).multiply(scaled).length()
    }
    if(t<distance) { distance=t;zone=area }
  }
  function shirt(a,b,c) {
    if (!ray.intersectTriangle(a,b,c,true,hit)) return
    const t=hit.distanceTo(ray.origin)*shirtScale
    if(t<distance) { distance=t;zone='shirt' }
  }
  joint(rig.head)
  oval(0,.006,big?.096:small?.087:.091,big?.134:small?.125:.13,.119,'head')
  joint(rig.torso)
  oval(.651,.026,.066*bulk,.08,.063)
  oval(.388,0,.198*bulk,.223,.129*bulk)
  oval(.19,0,.17*bulk,.23,.108*bulk)
  // Use the same variable-width folded panel as the coat shader.
  ray.set(origin,dir)
  const pose=rigs.get(e)
  if(dt>0 && Math.abs(pose.elapsed-dt)<1e-8) {
    ray.origin.copy(start).applyMatrix4(pose.previous)
    ray.direction.copy(origin).addScaledVector(dir,length).sub(ray.origin)
    shirtScale=length/(ray.direction.length() || length)
    ray.direction.normalize()
  }
  if (ray.direction.z<0 && ray.origin.z>0 && origin.y+length>.20 && origin.y-length<.64) {
    let first=true
    for(const [y,w,z,edge] of shirtFront(e.type,rig.opening)) {
      center.set(0,y,z)
      left.set(-w,y,edge)
      right.set(w,y,edge)
      if(!first) {
        shirt(lastLeft,lastCenter,left)
        shirt(left,lastCenter,center)
        shirt(lastCenter,lastRight,center)
        shirt(center,lastRight,right)
      }
      first=false
      lastCenter.copy(center)
      lastLeft.copy(left)
      lastRight.copy(right)
    }
  }
  joint(rig.hip)
  oval(0,0,.18*bulk,.13,.123*bulk)
  for(let i=0;i<2;i++) {
    joint(rig.shoulders[i])
    oval(-.134,0,.081*bulk,.217,.084*bulk)
    joint(rig.elbows[i])
    oval(-.136,0,.059*bulk,.189,.06*bulk)
    joint(rig.hands[i])
    oval(0,.023,.046,.054,.061)
    joint(rig.thighs[i])
    oval(-.191,0,.102*bulk,.289,.107*bulk)
    joint(rig.shins[i])
    oval(-.189,0,.078*bulk,.252,.091*bulk)
    joint(rig.boots[i])
    oval(-.047,.061,.068,.066,.15)
  }
  if(zone) return {zone,pos:start.clone().addScaledVector(delta,distance/length)}
}
