import * as T from 'three/webgpu'
import {
  attribute, normalFlat, cameraViewMatrix, positionView, smoothstep, step, mix,
  uniform, uv, vec2, vec3, screenUV, viewportSharedTexture,
} from 'three/tsl'
import { windscreen } from './splinters.js'
import { Effects, advanceDebris } from './fx.js'

const { PI, sin, cos, max, min, random } = Math
const tau = PI * 2
const V = T.Vector3
const up = new V(0,1,0)
const range = (a,b) => a + random() * (b-a)
const chalk = 0xf7f5ea, silver = 0xb5c2cb, navy = 0x272835, paper = 0xd8bf96
const orange = 0xff610a, amber = 0xffb229, hot = 0xffec8d
const col = new T.Color()
const temp = new V()
const spin = new T.Quaternion()
const transform = new T.Matrix4()

// Flat faces keep sharp changes in value even when a large pane breaks
// into hundreds of small, independently turning pieces.
function materials() {
  const paint = attribute('pigment','vec4')
  const n = normalFlat.transformNormalByInverseViewMatrix(cameraViewMatrix)
  const light = n.dot(vec3(-.52,.79,.31))
  const value = light.mul(.24).add(.69).add(step(.6,light).mul(.23))
  const rim = smoothstep(.71,1,normalFlat.dot(positionView.normalize()).abs().oneMinus())
  const reflection = n.y.mul(.5).add(.5)
  const color = paint.rgb.mul(value).add(vec3(.065,.058,.17).mul(rim))
  const solid = new T.MeshBasicNodeMaterial({side:T.DoubleSide})
  solid.colorNode = color

  const translucent = {side:T.DoubleSide, transparent:true, depthWrite:false, forceSinglePass:true}
  const fragment = new T.MeshBasicNodeMaterial(translucent)
  // Sample the opaque drawing once a pane has fractured. Each rotating
  // facet shears a different piece of the live image under its silver edge.
  const glimmer=step(.81,reflection).mul(.87).add(rim.mul(.36))
  const facet=screenUV.add(normalFlat.xy.mul(vec2(-.16,.19)))
  const image=viewportSharedTexture(facet.clamp(.002,.998)).rgb
  const foil=step(.88,paint.a)
  const stain=mix(image.mul(.74),vec3(.002),step(reflection,.19))
  fragment.colorNode=mix(stain.add(glimmer),color,foil)
  fragment.opacityNode=paint.a.add(glimmer).add(.25).mul(smoothstep(.1,.72,positionView.z.negate())).min(1)

  // Frosted office privacy stripe and interrupted decal under a steel edge.
  const pane = new T.MeshBasicNodeMaterial(translucent)
  const u = uv().x.sub(.5), v = uv().y.sub(.5)
  const x = u.abs(), y = v.abs()
  const edge = x.max(y)
  const line = (d,r) => smoothstep(r, d.fwidth().max(.0001).add(r), d.abs()).oneMinus()
  const steel = line(v.add(.49),.01).max(line(v.sub(.494),.006))
  const dash = step(.28,u.mul(27).fract()).mul(line(v.add(.297),.003))
  const etching = line(v.add(.269),.011).max(line(v.add(.248),.0015)).max(dash)
  const slant = u.sub(v.mul(.51)).add(positionView.normalize().x.mul(.13))
  const glint = line(slant.add(.29),.003).mul(.98)
    .max(line(slant.add(.311),.012).mul(.65))
    .max(line(slant.sub(.24),.026).mul(.29))
    .max(line(slant.sub(.29),.004).mul(.83))
  const stroke = line(edge.sub(.497),.0034).max(steel)
  const ice = mix(vec3(.13,.35,.54), vec3(.56,.85,1), v.add(.5))
  // The Breaker's destructible partitions carry a diagonal caution
  // stripe on the glass itself, including upper gallery balustrades.
  const breaker=uniform(0)
  const tape=line(v.sub(.196),.021).mul(breaker)
  const slash=step(.44,u.add(v.mul(.68)).mul(22).fract())
  const caution=mix(vec3(.003),vec3(.92,.019,.006),slash)
  const ordinary = mix(mix(ice, vec3(1,1.16,1.24), etching.max(glint.mul(1.8)).min(1)), vec3(.003,.003,.003), stroke)
  pane.colorNode = mix(ordinary,caution,tape)
  pane.opacityNode = v.negate().add(.5).mul(.18).add(.105).add(rim.mul(.42))
    .add(glint.mul(.97)).add(etching.mul(.26)).add(stroke.mul(.86)).max(tape).min(.96)

  const shade = new T.MeshBasicNodeMaterial({...translucent, color:0x282039})
  shade.opacityNode = smoothstep(.13,.5,uv().sub(.5).length()).oneMinus().mul(.4)
  // Keep a dark contact patch below the rim on pale upper floors. Exclude
  // this transparent footprint from the underside of the planar mirror.
  const contact=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,color:0x100c09})
  const radial=uv().sub(.5).length()
  contact.opacityNode=smoothstep(.22,.49,radial).oneMinus().mul(.88)
  return {solid, fragment, pane, shade, contact, breaker}
}

// A chunk is a contiguous range of triangles with its own pivot. Every
// object remains a single draw before and after breaking apart.
class Model {
  points = []
  colors = []
  pieces = []
  first = 0

  face(hex, points, alpha=1) {
    col.set(hex)
    for (let i=2; i<points.length; ++i) {
      this.points.push(...points[0], ...points[i-1], ...points[i])
      for (let j=0; j<3; ++j) this.colors.push(col.r, col.g, col.b, alpha)
    }
  }
  split() {
    const first = this.first, last = this.points.length
    if (first === last) return
    const center = new V()
    for (let i=first; i<last; i+=3) center.add(temp.fromArray(this.points,i))
    center.multiplyScalar(3/(last-first))
    this.pieces.push({first,last,center})
    this.first = last
  }
  geometry() {
    this.split()
    const g = new T.BufferGeometry()
    const attr = new T.Float32BufferAttribute(this.points,3)
    g.setAttribute('position',attr.setUsage(T.DynamicDrawUsage))
    g.setAttribute('pigment',new T.Float32BufferAttribute(this.colors,4))
    return g
  }
  // Draw a joist in side coordinates. Positive depth points outwards.
  beam(a,b,depth,width,thickness,yaw,color) {
    const dx = b[0]-a[0], dy = b[1]-a[1]
    const f = width/(2*Math.hypot(dx,dy))
    const cross = ([x,y]) => [[1,1],[1,-1],[-1,-1],[-1,1]].map(([s,t]) => {
      const u = x-s*dy*f, z = depth+t*thickness*.5
      return [u*cos(yaw)+z*sin(yaw), y+s*dx*f, z*cos(yaw)-u*sin(yaw)]
    })
    const p=cross(a), q=cross(b)
    this.face(color,p)
    this.face(color,q)
    for (let i=0; i<4; ++i) {
      const j=(i+1)%4
      this.face(color,[p[i],p[j],q[j],q[i]])
    }
  }
}

// A double-wall shipping carton with strapping, tape and parcel labels.
function crate(w,h,d) {
  const body = new Model()
  const kraft = 0xc49a72, tape = 0xe0bc8b
  for (let side=0; side<4; ++side) {
    const yaw=PI*side/2
    const X=(side%2 ? d : w)*.5, Z=(side%2 ? w : d)*.5
    const patch=(x,y,width,height,z,color)=>{
      body.beam([x-width/2,y],[x+width/2,y],Z+z,height,.004,yaw,color)
    }
    for (let j=0; j<3; ++j) {
      const y=h*(j+.5)/3
      body.beam([.01-X,y],[X-.01,y],Z-.015,h/3,.028,yaw,j===0 ? 0xb9906b : kraft)
      for (const sign of [-1,1]) patch((X-.02)*sign,y,.022,h/3,.001,0xb28965)
      if (j===1) {
        patch(-.05,y,.335,.258,.002,chalk)
        patch(-.05,y+.085,.292,.036,.006,navy)
        for (let k=0; k<3; ++k) patch(-.125,y+.045-.024*k,.124-k*.013,.011,.006,navy)
        for (let k=0; k<23; ++k) patch(-.183+k*.0118,y-.066,k%3 ? .005 : .009,.075,.006,navy)
        patch(.062,y+.025,.056,.051,.006,0xdf4624)
      }
      if (j===2) {
        patch(0,h-.066,.162,.132,.002,tape)
        for (const x of [-.179,-.089]) {
          const y=h-.18
          patch(x,y,.024,.118,.003,navy)
          for (const s of [-1,1]) body.beam([x,y+.06],[x+s*.038,y+.017],Z+.004,.019,.004,yaw,navy)
        }
        patch(-.134,h-.26,.17,.022,.003,navy)
      }
      body.split()
    }
    for (const x of [-X*.64,X*.64]) {
      body.beam([x,0],[x,h],Z+.004,.038,.014,yaw,navy)
      patch(x-.011,h/2,.003,h,.012,silver)
      patch(x,.24,.047,.068,.014,0x69717c)
      body.split()
    }
  }
  for (const s of [-1,1]) {
    body.beam([-w*.5,h-.017],[w*.5,h-.017],d*s*.25,.034,d*.5-.003,0,kraft)
    body.beam([-w*.5,h+.006],[w*.5,h+.006],d*s*.32,.01,.038,0,navy)
    body.beam([-d*.5,h+.014],[d*.5,h+.014],w*s*.32,.01,.038,PI/2,navy)
    body.split()
  }
  body.beam([-w*.5,h+.002],[w*.5,h+.002],0,.006,.162,0,tape)
  return body
}

// Revolve the sheet metal or glazed ceramic profile into bands that can
// separate at the seams. Each scrap carries a piece of the original paint.
function shell(body,w,h,d,rows,count=28) {
  for (let i=0; i<count; ++i) {
    const at=(k,j)=>{
      const [y,r]=rows[j]
      const a=tau*k/count
      return [r*w*sin(a),h*y,r*d*cos(a)]
    }
    for (let j=1; j<rows.length; ++j) {
      const [,,paint]=rows[j]
      body.face(paint,[at(i,j-1),at(i+1,j-1),at(i+1,j),at(i,j)])
      if ((i+j)%6===0) body.split()
    }
    body.split()
  }
}

function drum(w,h,d) {
  const body=new Model()
  const enamel=0xf34622, dark=0x9c231a, edge=0xff6034
  shell(body,w,h,d,[
    [0,.48],[.015,.50,navy],[.034,.50,silver],[.046,.474,dark],
    [.119,.474,enamel],[.168,.474,chalk],[.292,.474,enamel],
    [.313,.50,dark],[.329,.50,edge],[.345,.474,enamel],
    [.49,.474,enamel],[.655,.474,enamel],[.671,.50,dark],
    [.687,.50,edge],[.708,.474,enamel],[.831,.474,enamel],
    [.881,.474,chalk],[.958,.474,enamel],[.968,.50,dark],
    [.989,.50,navy],[1,.49,silver],[1,.455,chalk],[.977,.455,dark],[.977,0,enamel],
  ],32)
  // Printed warning triangles follow the drum's curvature.
  for (let side=0; side<4; ++side) {
    const mark=(x,y,r)=>[(.475+r)*w*sin(x+side*PI/2),h*y,(.475+r)*d*cos(x+side*PI/2)]
    for (const [width,top,bottom,r,color] of [[.376,.627,.387,.006,navy],[.304,.597,.408,.011,0xffcf44]]) {
      for (let i=-6; i<6; ++i) {
        const x=width*i/6, q=width*(i+1)/6
        const height=t=>top-(top-bottom)*Math.abs(t)/width
        body.face(color,[mark(x,bottom,r),mark(q,bottom,r),mark(q,height(q),r),mark(x,height(x),r)])
      }
    }
    for (const [y,Y,a] of [[.461,.535,.052],[.427,.448,.031]]) {
      body.face(navy,[mark(-.027,y,.018),mark(.027,y,.018),mark(a,Y,.018),mark(-a,Y,.018)])
    }
    body.split()
  }
  for (const x of [-.206,.206]) {
    body.beam([x-.057,h*.987],[x+.057,h*.987],0,.02,.114,0,navy)
    body.beam([x-.039,h*.996],[x+.039,h*.996],0,.016,.078,0,silver)
    body.split()
  }
  return body
}

function planter(w,h,d) {
  const body=new Model()
  shell(body,w,h,d,[
    [0,.366],[.024,.38,navy],[.037,.433,0x82828a],[.061,.449,silver],
    [.173,.457,0xc4cbd0],[.319,.476,0xd3d8d8],[.48,.498,0xe7eae9],
    [.495,.50,chalk],[.51,.50,0xdfdeda],[.51,.453,chalk],
    [.463,.453,0x76808a],[.463,0,0x3b3031],
  ])
  // Fold each leaf along the midrib. The blade sweeps out, then tips over.
  for (let i=0; i<25; ++i) {
    const f=i/24
    const a=2.4*i
    const height=.52-.23*f+.034*sin(11*i)
    const radius=.11+.54*f
    const width=.085+.063*f
    const left=i%3 ? 0x416451 : 0x688a5e
    const right=i%3 ? 0x24463f : 0x395a42
    const leaf=(t,s)=>{
      const off=width*s*sin(PI*t)
      const x=radius*(.4+.6*t*t)+.05*sin(a+t)-Math.abs(off)*.27
      const y=.451+height*(t+.58*f*sin(PI*t))
      return [w*(x*sin(a)-off*cos(a)),h*y,d*(x*cos(a)+off*sin(a))]
    }
    for (let j=0; j<6; ++j) {
      const u=j/6,v=(j+1)/6
      for (const [l,r,c] of [[-1,-.054,left],[-.054,.024,0x95a866],[.024,1,right]]) {
        body.face(c,[leaf(u,l),leaf(v,l),leaf(v,r),leaf(u,r)])
      }
    }
    body.split()
  }
  return body
}

// Clip a ring sector against each of the four sides of a window. The radial
// cracks all start at the actual impact, even when a corner is chipped.
function clip(poly, axis, sign, limit) {
  if (!poly.length) return poly
  const out = []
  let p = poly[poly.length-1]
  for (const q of poly) {
    const a=limit-sign*p[axis], b=limit-sign*q[axis]
    if ((a<0)!==(b<0)) {
      const f = a/(a-b)
      out.push([p[0]+f*(q[0]-p[0]), p[1]+f*(q[1]-p[1])])
    }
    if (b>=0) out.push(q)
    p=q
  }
  return out
}

function crack(w,h,hit) {
  const body = new Model()
  const x=max(-w*.5+.01,min(hit.x,w*.5-.01))
  const y=max(.01,min(hit.y,h-.01))
  function shard(poly) {
    let points=clip(clip(poly,0,1,w/2),0,-1,w/2)
    points=clip(clip(points,1,1,h),1,-1,0)
    if (points.length<3) return
    const n=points.length
    const cx=points.reduce((s,p)=>s+p[0],0)/n
    const cy=points.reduce((s,p)=>s+p[1],0)/n
    const inside=points.map(([x,y])=>[x+(cx-x)*.065,y+(cy-y)*.065,0])
    const outer=points.map(([x,y])=>[x,y,-.009])
    body.face(random()<.5 ? 0xb1daed : 0x6996b2, inside, range(.32,.71))
    for (let i=0; i<n; ++i) {
      const j=(i+1)%n
      body.face(i%2 ? 0x0b0b0b : 0xf4fcff,[inside[i],inside[j],outer[j],outer[i]],.90)
    }
    body.split()
  }
  const count=23
  const rays=Array.from({length:count},(_,i)=>{
    const a=tau*(i+range(-.43,.43))/count
    return [cos(a),sin(a)]
  })
  let prev
  for (const r of [.108,.32,.69,1.16,1.84,2.85,4.24,8]) {
    const next=rays.map(([dx,dy])=>{
      const radius=r*range(.82,1.19)
      return [x+dx*radius,y+dy*radius]
    })
    for (let i=0; i<count; ++i) {
      const j=(i+1)%count
      if (!prev) shard([[x,y],next[i],next[j]])
      else if (random()<.68) {
        shard([prev[i],next[i],next[j]])
        shard([prev[i],next[j],prev[j]])
      } else shard([prev[i],next[i],next[j],prev[j]])
    }
    prev=next
  }
  return body
}

function launch(model,hit,dir,kind) {
  const explosive=kind==='core'
  for (const p of model.pieces) {
    p.origin=p.center.clone()
    const delta=p.center.clone().sub(hit)
    const distance=delta.length()
    const influence=1/(1+distance*1.6)
    p.delay=kind==='glass' ? distance*.022 : 0
    p.life=range(.93,1.93)
    p.rotation=new T.Quaternion()
    p.axis=new V().randomDirection()
    p.turn=range(-14,14)
    p.speed=new V().randomDirection().multiplyScalar(range(.45,1.67))
    p.speed.addScaledVector(delta.normalize(),explosive ? range(4,8) : 3*influence)
    p.speed.addScaledVector(dir,explosive ? 1.5 : range(3,9)*influence)
    p.speed.y+=explosive ? 3.85 : kind==='glass' ? .58 : 1.65
  }
}

function move(part,dt) {
  if (dt===0) return true
  part.time+=dt
  const {model,mesh,time}=part
  const position=mesh.geometry.attributes.position
  let alive=false
  for (const p of model.pieces) {
    const t=(time-p.delay)/p.life
    if (p.finished) continue
    if (t<1) alive=true
    else p.finished=true
    if (t<0) continue
    const step=min(dt,time-p.delay)
    advanceDebris(p.center,p.speed,step,1.35,16)
    if (p.center.y<.026 && p.speed.y<0) {
      p.center.y=.026
      p.speed.multiplyScalar(.63)
      p.speed.y*=-.47
      p.turn*=.56
    }
    p.rotation.multiply(spin.setFromAxisAngle(p.axis,p.turn*step))
    const scale=max(0,1-t**4)
    // Compute the rigid transform once per piece, including its bevels.
    const e=transform.compose(p.center,p.rotation,temp.setScalar(scale)).elements
    const src=model.points, dst=position.array
    for (let i=p.first; i<p.last; i+=3) {
      const x=src[i]-p.origin.x, y=src[i+1]-p.origin.y, z=src[i+2]-p.origin.z
      dst[i]=e[0]*x+e[4]*y+e[8]*z+e[12]
      dst[i+1]=e[1]*x+e[5]*y+e[9]*z+e[13]
      dst[i+2]=e[2]*x+e[6]*y+e[10]*z+e[14]
    }
  }
  position.needsUpdate=true
  return alive
}

export class Breakables {
  constructor(scene,effects) {
    this.scene=scene
    this.materials=materials()
    this.owned=!effects
    this.fx=effects || new Effects(scene)
    this.quad=new T.PlaneGeometry()
    this.props=[]
    this.reset()
  }
  reset(props=[]) {
    this.wind?.dispose()
    this.wind=null
    for (const part of this.props) this.remove(part)
    if (this.owned) this.fx.clear()
    const mat=this.materials
    this.props=props.map(([x,z,width,depth,h,kind,y=0,detail])=>{
      const glass=kind==='glass', core=kind==='core'
      const w=glass ? max(width,depth) : width
      const root=new T.Group()
      root.position.set(x,y,z)
      if (glass && depth>width) root.rotation.y=PI/2
      const model=glass ? null : kind==='crate' ? crate(w,h,depth) : core ? drum(w,h,depth) : planter(w,h,depth)
      const mesh=new T.Mesh(glass ? this.quad : model.geometry(), glass ? mat.pane : mat.solid)
      if (glass) {
        mesh.position.y=h*.5
        mesh.scale.set(w,h,1)
      }
      const shade=new T.Mesh(this.quad,glass ? mat.shade : mat.contact)
      shade.rotation.x=-PI/2
      shade.position.y=.012
      shade.scale.set(w*(glass ? 1.68 : 1.96),glass ? .35 : depth*1.86,1)
      if (!glass) { shade.position.x=w*.06; shade.position.z=depth*.055 }
      root.add(mesh,shade)
      this.scene.add(root)
      const part={root,mesh,model,shade,w,h,kind}
      if (glass && detail==='wind') this.wind=windscreen(this.scene,part)
      return part
    })
  }
  remove(part) {
    if (part.disposed) return
    part.disposed=true
    part.root.removeFromParent()
    if (part.mesh.geometry!==this.quad) part.mesh.geometry.dispose()
  }
  break(index,pos,dir) {
    const part=this.props[index]
    if (!part || part.broken) return
    const {root,mesh,kind,w,h}=part
    if(this.wind?.crack.parent===root) this.wind.crack.visible=false
    part.broken=true
    part.time=0
    part.shade.visible=false
    const local=pos.clone().sub(root.position).applyAxisAngle(up,-root.rotation.y)
    if (kind==='glass') {
      part.model=crack(w,h,local)
      mesh.geometry=part.model.geometry()
      mesh.material=this.materials.fragment
      mesh.position.set(0,0,0)
      mesh.scale.setScalar(1)
    }
    mesh.frustumCulled=false
    const fx=this.fx
    if (kind==='core') {
      local.set(0,h*.5,0)
      const center=root.position.clone().add(local)
      fx.flash(center,orange,3.7)
      fx.flare(center,orange,3.8,.42)
      fx.dust(center,up,2.7,15,true)
      fx.ring(center,up,orange,.53,3.3,.34,4.8)
      fx.ring(center,dir,hot,.34,2.2,.18,-5)
      fx.impact(center,up,amber,2.6)
    } else {
      const color=kind==='crate' ? paper : 0xe4fcff
      fx.impact(pos,dir.clone().negate(),color,kind==='glass' ? 1.15 : .69)
    }
    launch(part.model,local,dir.clone().applyAxisAngle(up,-root.rotation.y),kind)
  }
  update(dt,game,camera) {
    this.materials.breaker.value=Number(game.boss?.id==='breaker')
    this.wind?.update(game,camera)
    if (this.owned) this.fx.update(dt)
    for (const p of this.props) {
      if (p.broken && p.root.parent && !move(p,dt)) this.remove(p)
    }
  }
  dispose() {
    this.reset()
    if (this.owned) this.fx.dispose()
    this.quad.dispose()
    for (const m of Object.values(this.materials)) if (m.isMaterial) m.dispose()
  }
}
