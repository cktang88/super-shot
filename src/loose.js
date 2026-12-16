// Only loose props are dynamic. The authored pickups stay exactly on their
// shelves, and the deliberate throw arc stays on the gameplay clock until
// it makes contact. All loose bodies share a single world per encounter.
import { Body, Box, Material, ObjectCollisionMatrix, SAPBroadphase, Vec3, World } from 'cannon-es'
import { Box3, Euler, Quaternion } from 'three/webgpu'
import { makeRelic } from './relics.js'
import { vec } from './space.js'

const sizes=new Map()
const heavy=new Set(['scatter','lance','maul','brick'])
const soft=new Set(['book','brick'])
const up=vec(0,1,0)
const step=1/480
function dimensions(kind) {
  if (!sizes.has(kind)) {
    const size=new Box3().setFromObject(makeRelic(kind,true),true).getSize(vec())
    sizes.set(kind,size.multiplyScalar(.5))
  }
  return sizes.get(kind)
}

// The building accounts for almost all bodies, even more so on stairs.
// Keep the sweep order for deterministic contacts, but only compare
// pairs containing an awake item. The narrow phase uses oriented boxes.
class LooseBroadphase extends SAPBroadphase {
  active=[]
  collisionPairs(world,first,second) {
    this.sortList()
    const all=this.axisList, active=this.active
    active.length=0
    for(const b of all) if(b.mass && b.sleepState!==Body.SLEEPING) active.push(b)
    let next=0
    for(let i=0;i<all.length && next<active.length;i++) {
      const a=all[i], moving=active[next]===a
      const candidates=moving ? all : active
      for(let j=moving ? i+1 : next;j<candidates.length;j++) {
        const b=candidates[j]
        if(b.aabb.lowerBound.x>a.aabb.upperBound.x) break
        if(a.aabb.overlaps(b.aabb)) {
          first.push(a)
          second.push(b)
        }
      }
      if(moving) next++
    }
  }
}

export class LooseItems {
  constructor(game) {
    this.game=game
    const world=this.world=new World({gravity:new Vec3(0,-10.5,0),allowSleep:true})
    world.broadphase=new LooseBroadphase(world)
    world.collisionMatrix=new ObjectCollisionMatrix()
    world.collisionMatrixPrevious=new ObjectCollisionMatrix()
    world.solver.iterations=14
    world.defaultContactMaterial.friction=.47
    world.defaultContactMaterial.contactEquationStiffness=2e6
    this.remainder=0
    this.bodies=new Map()
    this.props=new Map()
    this.surface=new Material({restitution:1})
    const [x,z]=game.map.bounds
    this.fixed([0,0,2*x+2,2*z+2,1,-1])
    this.fixed([0,0,2*x,2*z,1,16])
    for(const side of [-1,1]) {
      this.fixed([side*(x+.5),0,1,2*z,16])
      this.fixed([0,side*(z+.5),2*x,1,16])
    }
    for(const box of game.space.boxes) this.fixed(box)
    // The player walks a ramp. A dropped prop should strike each of
    // the 21 visible treads, including when sliding down to a landing.
    for(const [cx,cz,w,d,h,axis,y=0] of game.space.stairs) {
      const sign=axis.startsWith('-') ? -1 : 1
      for(let i=0;i<21;i++) {
        const t=sign*((i+.5)/21-.5)
        this.fixed(axis.endsWith('x') ? [cx+w*t,cz,w/21,d,h*(i+1)/21,y]
          : [cx,cz+d*t,w,d/21,h*(i+1)/21,y])
      }
    }
    for (const o of game.scenery.objects) if(o.intact) this.props.set(o,this.fixed(o.box))
  }

  fixed([x,z,w,d,h,y=0]) {
    const body=new Body({mass:0,material:this.surface,position:new Vec3(x,y+h/2,z),
      shape:new Box(new Vec3(w/2,h/2,d/2))})
    this.world.addBody(body)
    return body
  }

  add(d) {
    if (this.bodies.has(d)) return
    const half=dimensions(d.kind)
    const {x,y,z}=d.pos
    const q=new Quaternion().setFromEuler(new Euler(d.spin,d.id+d.spin*.49,.38+d.spin*.62))
    // Preserve axial orientation on release from a straight or banked arc.
    if(d.playerThrown && d.vel.lengthSq()>.001) {
      const forward=d.vel.clone().normalize()
      if(d.kind==='saber') q.setFromUnitVectors(vec(0,0,-1),forward)
      if(d.kind==='disc') q.setFromUnitVectors(vec(0,0,1),up)
    }
    const body=new Body({
      mass:heavy.has(d.kind) ? 2.4 : d.kind==='can' ? .26 : 1,
      material:new Material({restitution:soft.has(d.kind) ? .10 : .24}),
      position:new Vec3(x,y,z),velocity:new Vec3().copy(d.vel),
      angularVelocity:d.kind==='disc' ? new Vec3(.5,7,.4) : new Vec3(4.7,Math.sin(d.id*3.7)*3.3,3.1),
      shape:new Box(new Vec3().copy(half)),
      angularDamping:.76,linearDamping:.035,sleepSpeedLimit:.16,sleepTimeLimit:.14,
    })
    body.quaternion.copy(q)
    this.fit(body)
    d.orientation=q
    d.looseAge=0
    d.pos.copy(body.position)
    const state={body,lastSound:-1}
    this.bodies.set(d,state)
    body.addEventListener('collide',({contact})=>{
      const speed=Math.abs(contact.getImpactVelocityAlongNormal())
      if(speed<.48 || this.world.time-state.lastSound<.045) return
      const first=contact.bi===body
      const normal=vec().copy(contact.ni).multiplyScalar(first ? -1 : 1)
      const pos=vec().copy(body.position).add(first ? contact.ri : contact.rj)
      state.lastSound=this.world.time
      this.game.emit('clatter',{pos,normal,kind:d.kind,speed})
    })
    this.world.addBody(body)
  }

  // An elongated item can leave a hand very close to a wall. Ensure
  // the initial oriented bounds start outside the solid so the solver
  // doesn't inject energy while resolving a deep initial penetration.
  fit(body) {
    const p=body.position
    for(let pass=0;pass<4;pass++) {
      body.updateAABB()
      const radius=vec().copy(body.aabb.upperBound).sub(p)
      let moved=false
      for(const other of this.world.bodies) {
        if(other.mass) continue
        const s=other.shapes[0].halfExtents, c=other.position
        const dx=radius.x+s.x-Math.abs(p.x-c.x)
        const dy=radius.y+s.y-Math.abs(p.y-c.y)
        const dz=radius.z+s.z-Math.abs(p.z-c.z)
        if(Math.min(dx,dy,dz)<=.00001) continue
        const axis=dy<=dx && dy<=dz ? 'y' : dx<=dz ? 'x' : 'z'
        p[axis]=c[axis]+Math.sign(p[axis]-c[axis] || 1)*(radius[axis]+s[axis]+.0001)
        moved=true
      }
      if(!moved) break
    }
    body.aabbNeedsUpdate=true
  }

  step(dt) {
    // Removing a support should wake its stack, leaving unrelated
    // objects asleep. Propagate to any items balanced on that stack.
    const removed=[]
    const unsupported=body=>{
      body.updateAABB()
      const {lowerBound:lo,upperBound:hi}=body.aabb
      return removed.some(({lowerBound:a,upperBound:b})=>
        Math.abs(lo.y-b.y)<.025 && lo.x<=b.x && hi.x>=a.x && lo.z<=b.z && hi.z>=a.z)
    }
    for(const [o,body] of this.props) if (!o.intact) {
      this.world.removeBody(body)
      this.props.delete(o)
      body.updateAABB()
      removed.push(body.aabb)
    }
    for(const [d,{body}] of this.bodies) if(d.remove || !this.game.drops.includes(d)) {
      this.world.removeBody(body)
      this.bodies.delete(d)
      body.updateAABB()
      removed.push(body.aabb)
    }
    if(removed.length) {
      let before
      do {
        before=removed.length
        for(const {body} of this.bodies.values()) if(body.sleepState===Body.SLEEPING && unsupported(body)) {
          body.wakeUp()
          removed.push(body.aabb)
        }
      } while(before!==removed.length)
    }
    if(!this.bodies.size) return
    let moving=false
    for(const {body} of this.bodies.values()) {
      if(body.sleepState!==Body.SLEEPING) moving=true
    }
    if(!moving) return
    // Bound the travel in a step even for thin glass or a fast rebound.
    this.remainder+=dt
    while (this.remainder+1e-10>=step) {
      this.world.step(step)
      this.remainder-=step
    }
    for(const [d,{body}] of this.bodies) {
      d.looseAge+=dt
      d.orientation.copy(body.quaternion)
      d.vel.copy(body.velocity)
      d.pos.copy(body.position)
      d.ground=body.sleepState===Body.SLEEPING
      body.updateAABB()
      const bottom=body.aabb.lowerBound.y
      d.support=0
      for (const other of this.world.bodies) {
        if(other.mass) continue
        const s=other.shapes[0].halfExtents, c=other.position
        const top=c.y+s.y
        if(top<=bottom+.024 && top>d.support && Math.abs(d.pos.x-c.x)<=s.x &&
          Math.abs(d.pos.z-c.z)<=s.z) d.support=top
      }
      d.bottom=Math.max(bottom,d.support)
      // Keep the existing pickup and AI reach point above the support,
      // while the rendering pivot follows the actual centre of mass.
      if(d.ground) d.pos.y=d.bottom+.24
      d.centerY=body.position.y+d.bottom-bottom
    }
  }
}
