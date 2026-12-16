import { BufferGeometry, DoubleSide, Float32BufferAttribute, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial } from 'three/webgpu'
import { boltSprite, makeBolt } from './bolt.js'
import { enemyShot } from './shot.js'
import { clamp, vec, up } from './space.js'

const radius=1.24, reach=2.85, size=.13
const red=0xff2109, ink=0x140b0a, paper=0xffebcb

// Use the same sweep for the windup and release. If the visible prop
// pokes through a partition, both start on the near side of the pane.
function inkPath(g,e,start,aim,end) {
  const chest=up(e.pos,1.32), extension=start.clone().sub(chest)
  const blocked=g.space.trace(chest,extension,size)<=1 || g.scenery.first(chest,extension,size)
  const origin=blocked ? chest : start
  const axis=blocked ? end.clone().sub(origin).normalize() : aim
  const distance=origin.distanceTo(end)
  const delta=axis.clone().multiplyScalar(distance)
  const fraction=Math.min(1,g.space.trace(origin,delta,size))
  const hit=g.scenery.first(origin,delta,size,fraction)
  const mark=hit?.point ?? origin.clone().addScaledVector(delta,fraction)
  // Keep the promised endpoint even if another hit removes the glass
  // during flight. Leave a tiny tolerance to register contact there.
  const limit=Math.min(distance,origin.distanceTo(mark)+1e-6)
  mark.y=g.space.floor(mark)+.027
  return {origin,axis,limit,mark}
}

// A fixed destination makes the splash avoidable. The last stretch takes
// at least half a second even when the player closes during the windup.
export function fireInk(g,e,start,aim) {
  const {origin,axis,limit,mark}=inkPath(g,e,start,aim,e.lock)
  const b=g.bolt(origin.clone(),axis,e.kind,true,e.id)
  b.ink=true
  b.limit=limit
  b.speed=Math.min(g.shotSpeed*.56,limit*2)
  b.mark=mark
  e.wait=Math.max(1.48,e.wait)
  g.emit('enemyFire',{pos:origin.clone(),kind:e.kind})
  return b
}

// Test shielding before removing the partition. A panel saves the player
// from this pulse even though it won't be there for the next one.
function burst(g,b,direct) {
  b.remove=true
  const {pos,dir}=b
  const target=g.pos.clone()
  target.y=clamp(pos.y,g.pos.y+.1,g.pos.y+g.height-.1)
  const hurt=target.distanceTo(pos)<radius && g.space.clear(pos,target) && !g.scenery.obstructs(pos,target)
  g.emit('inkBurst',{pos:pos.clone(),dir:dir.clone().negate()})
  if(hurt) g.hurt(b.source,pos.clone())
  for(const prop of g.scenery.objects) {
    // An adjacent warning drum must not turn a blocked splash into
    // an unseen second hit. Only a direct contact triggers a cascade.
    if(!prop.intact || (prop.kind==='core' && prop!==direct)) continue
    // Sweep the face, not the centre. Long gallery partitions should
    // still splinter when just one end touches the splash.
    const [x,z,w,d,h,y]=prop.box
    const near=vec(clamp(pos.x,x-w/2,x+w/2),clamp(pos.y,y,y+h),clamp(pos.z,z-d/2,z+d/2))
    if(near.distanceTo(pos)>reach || !g.space.clear(pos,near)) continue
    const outward=near.clone().sub(pos)
    g.scenery.break(prop,near,outward.lengthSq() ? outward.normalize() : dir)
  }
}

export function stepInk(g,b,dt) {
  const left=Math.max(0,b.limit-b.source.distanceTo(b.pos))
  const travel=Math.min(dt*b.speed,left)
  const delta=b.dir.clone().multiplyScalar(travel)
  const wall=g.space.trace(b.pos,delta,size)
  const hit=g.scenery.first(b.pos,delta,size,Math.min(1,wall))
  b.age+=dt
  if(hit) b.pos.copy(hit.point)
  else b.pos.addScaledVector(delta,Math.min(1,wall))
  const d=Math.hypot(b.pos.x-g.pos.x,b.pos.z-g.pos.z), y=b.pos.y-g.pos.y
  if(hit || wall<=1 || left<=travel+1e-7 || (d<.325+size && y>-size && y<g.height+size))
    burst(g,b,hit?.prop)
}

export function inkBurst(fx,{pos,dir}) {
  fx.flash(pos,paper,1.45)
  fx.impact(pos,dir,red,2.25)
  fx.ring(pos,dir,ink,.315,radius+.085,.21,4.5)
  fx.ring(pos,dir,red,.35,radius,.17,-3)
  fx.ring(pos,vec(0,1,0),paper,.44,reach,.08,2)
}

// Cut tapered brush arcs into the silhouette. Sharing static geometry
// keeps repeated pulses inexpensive without using a rectangular billboard.
function strokes(count,extent,width) {
  const points=[]
  for(let i=0;i<count;i++) {
    const point=(k,edge)=>{
      const t=k/16
      const a=(i+t*extent)*Math.PI*2/count
      const r=1-edge*width*(.12+.88*t)+.008*Math.sin(13*a)
      return [r*Math.cos(a),r*Math.sin(a),0]
    }
    for(let j=0;j<16;j++) points.push(...point(j,0),...point(j,1),...point(j+1,1),...point(j,0),...point(j+1,1),...point(j+1,0))
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(points,3))
  return geometry
}
const arc=strokes(3,.91,.21), ticks=strokes(14,.61,.075)
const paint=color=>new MeshBasicMaterial({color,side:DoubleSide})
const scarlet=paint(red), black=paint(ink), ivory=paint(paper)
const stone=new IcosahedronGeometry(1,1)
const forward=vec(0,0,1)

function warning() {
  const root=new Group()
  const outer=new Mesh(ticks,black), inner=new Mesh(arc,scarlet)
  root.add(outer,inner)
  root.rotation.x=-Math.PI/2
  outer.scale.setScalar(radius*1.03)
  inner.position.z=.004
  return {root,update(t) {
    outer.rotation.z=-2*t
    inner.rotation.z=3*t
    inner.scale.setScalar(radius*(.92+.035*Math.sin(19*t)))
  }}
}

export function inkCharge(e) {
  const root=new Group(), mark=warning(), charge=new Group()
  const outer=new Mesh(ticks,black), inner=new Mesh(arc,scarlet)
  charge.add(outer,inner)
  root.add(charge,mark.root)
  return {root, update(time,_,g) {
    root.visible=!['fists','saber','maul'].includes(e.kind)
    if(!root.visible) return
    const end=e.lock || up(g.eye,-.39)
    const {source,axis:aim}=enemyShot(e,end)
    const {origin,axis,mark:target}=inkPath(g,e,source,aim,end)
    charge.position.copy(origin)
    charge.quaternion.setFromUnitVectors(forward,axis)
    outer.rotation.z=time*5
    inner.rotation.z=-time*8
    outer.scale.setScalar(.31+.16*(1-e.charge))
    inner.scale.setScalar(.28*e.charge)
    mark.root.visible=!!e.lock
    if(e.lock) {
      mark.root.position.copy(target)
      mark.update(time)
    }
  }}
}

export function inkPulse(b) {
  const root=new Group(), ball=new Group(), mark=warning()
  const returned=makeBolt(b)
  const core=new Mesh(stone,black), corona=new Mesh(arc,scarlet), sparks=new Mesh(ticks,ivory)
  const glow=boltSprite(true)
  core.scale.set(size,size,.24)
  glow.scale.setScalar(1.1)
  glow.position.z=.245
  sparks.scale.setScalar(.28)
  ball.add(core,glow,corona,sparks)
  root.add(ball,mark.root,returned.root)
  mark.root.position.copy(b.mark)
  return {root, update(time) {
    ball.visible=mark.root.visible=b.hostile
    returned.root.visible=!b.hostile
    if(!b.hostile) return returned.update()
    ball.position.copy(b.pos)
    ball.quaternion.setFromUnitVectors(forward,b.dir)
    corona.scale.setScalar(.23+.021*Math.sin(b.age*14))
    corona.rotation.z=-b.age*8
    sparks.rotation.z=b.age*4
    mark.update(time)
  }}
}
