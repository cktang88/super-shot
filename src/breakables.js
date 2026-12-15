import * as T from 'three/webgpu'
import {
  attribute, normalFlat, cameraViewMatrix, positionView, smoothstep, step, mix,
  uv, vec3, uniform,
} from 'three/tsl'
import { Effects } from './fx.js'

const { PI, sin, cos, max, min, random } = Math
const tau = PI * 2
const V = T.Vector3
const up = new V(0,1,0)
const range = (a,b) => a + random() * (b-a)
const chalk = 0xf7f5ea, silver = 0xc1cde0, navy = 0x354767, brass = 0xe5ba7d
const orange = 0xff610a, amber = 0xffb229, hot = 0xffec8d
const col = new T.Color()
const temp = new V()
const spin = new T.Quaternion()

// Flat faces keep sharp changes in value even when a large pane breaks
// into hundreds of small, independently turning pieces.
function materials() {
  const pulse = uniform(1)
  const paint = attribute('pigment','vec4')
  const n = normalFlat.transformNormalByInverseViewMatrix(cameraViewMatrix)
  const light = n.dot(vec3(-.52,.79,.31))
  const value = light.mul(.24).add(.69).add(step(.6,light).mul(.23))
  const rim = smoothstep(.71,1,normalFlat.dot(positionView.normalize()).abs().oneMinus())
  const reflection = n.y.mul(.5).add(.5)
  const color = paint.rgb.mul(value).add(vec3(.065,.058,.17).mul(rim))
  const solid = new T.MeshBasicNodeMaterial({side:T.DoubleSide})
  solid.colorNode = color.add(paint.rgb.mul(paint.a).mul(pulse))

  const translucent = {side:T.DoubleSide, transparent:true, depthWrite:false, forceSinglePass:true}
  const fragment = new T.MeshBasicNodeMaterial(translucent)
  const flash = step(.78,reflection).mul(.47).add(rim.mul(.39))
  fragment.colorNode = color.add(vec3(.95,1,1).mul(flash))
  fragment.opacityNode = paint.a.add(flash).mul(smoothstep(.1,.72,positionView.z.negate())).min(1)

  // Frosted double lines with diamond filigree, brighter at grazing angles.
  const pane = new T.MeshBasicNodeMaterial(translucent)
  const u = uv().x.sub(.5), v = uv().y.sub(.5)
  const x = u.abs(), y = v.abs()
  const edge = x.max(y)
  const line = (d,r) => smoothstep(r, d.fwidth().max(.0001).add(r), d.abs()).oneMinus()
  const border = line(edge.sub(.493),.006).max(line(edge.sub(.469),.0012))
  const corner = x.add(y).sub(.824)
  const mitre = line(corner,.0018).max(line(corner.sub(.033),.0008)).mul(step(.335,edge))
  const cut = x.add(v.add(.055).abs().mul(.72))
  const motif = line(cut.sub(.042),.002).max(line(cut.sub(.021),.001))
  const band = line(v.add(.055),.002).max(line(v.add(.068),.0009))
    .mul(step(.059,x)).mul(step(x,.441))
  const etching = border.max(mitre).max(motif).max(band)
  const slant = u.sub(v.mul(.51)).add(positionView.normalize().x.mul(.13))
  const glint = line(slant.add(.29),.003).mul(.58)
    .max(line(slant.add(.311),.012).mul(.38))
    .max(line(slant.sub(.24),.026).mul(.29))
    .max(line(slant.sub(.29),.004).mul(.38))
  const stroke = line(edge.sub(.492),.0047).max(line(edge.sub(.5),.0018))
  const ice = mix(vec3(.13,.35,.54), vec3(.56,.85,1), v.add(.5))
  pane.colorNode = mix(mix(ice, vec3(1,1.16,1.24), etching.max(glint.mul(1.8)).min(1)), vec3(.09,.21,.36), stroke)
  pane.opacityNode = v.negate().add(.5).mul(.18).add(.105).add(rim.mul(.42))
    .add(glint).add(etching.mul(.46)).add(stroke.mul(.25)).min(.96)

  const shade = new T.MeshBasicNodeMaterial({...translucent, color:0x282039})
  shade.opacityNode = smoothstep(.13,.5,uv().sub(.5).length()).oneMinus().mul(.4)
  const glow = new T.SpriteNodeMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  glow.colorNode = vec3(1,.17,.005).mul(pulse)
  glow.opacityNode = smoothstep(.03,.5,uv().sub(.5).length()).oneMinus().pow(3)
  return {solid, fragment, pane, shade, glow, pulse}
}

// A chunk is a contiguous range of triangles with its own pivot. Every
// object remains a single draw before and after breaking apart.
class Model {
  points = []
  colors = []
  pieces = []
  first = 0

  face(hex, points, intensity=0) {
    col.set(hex)
    for (let i=2; i<points.length; ++i) {
      this.points.push(...points[0], ...points[i-1], ...points[i])
      for (let j=0; j<3; ++j) this.colors.push(col.r, col.g, col.b, intensity)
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

function crate(w,h,d) {
  const body = new Model()
  const timber = [0xb09e93,0xb6a297,0xa9978d,0xbfaea0,0xcbb9a5]
  for (let side=0; side<4; ++side) {
    const yaw = PI*side/2
    const X = (side%2 ? d : w)*.5, Z = (side%2 ? w : d)*.5
    for (let i=0; i<5; ++i) {
      const y = (i+.5)*h/5
      body.beam([-X+.042,y],[X-.042,y],Z-.090,h/5-.01,.066,yaw,timber[i])
      // Dark and light slivers across the grain of each board.
      for (let j=0; j<3; ++j) {
        const x = (j-1)*.55*X
        const v = y + sin(i*5+j*2)*.075
        body.beam([x-.09,v],[x+.17,v+.009],Z-.056,.006,.002,yaw,j%2?0xded2bc:0x937f71)
      }
      body.split()
    }
    for (const s of [-1,1]) {
      const y = h/2+s*(h/2-.055)
      body.beam([-X,y],[X,y],Z-.04,.11,.08,yaw,0x827c80)
      body.beam([-X+.02,y+.04],[X-.02,y+.04],Z+.002,.008,.004,yaw,silver)
      for (const t of [-1,1]) {
        const x = t*(X-.058)
        body.beam([x-.054,y],[x+.054,y],Z+.003,.111,.014,yaw,navy)
        body.beam([x-.013,y],[x+.013,y],Z+.013,.026,.011,yaw,brass)
      }
      body.split()
      const x=s*(X-.058)
      body.beam([x,.11],[x,h-.11],Z-.032,.102,.064,yaw,0xbfae9e)
      body.split()
    }
    body.beam([-.74*X,.14],[.74*X,h-.14],Z-.034,.113,.056,yaw,0xd4c7b4)
    body.beam([-.74*X,.115],[.74*X,h-.165],Z-.005,.007,.003,yaw,0x927c70)
    body.split()
  }
  for (let i=-2; i<=2; ++i) {
    body.beam([-w*.5,h-.044],[w*.5,h-.044],d*i/5,.08,d/5-.008,0,timber[i+2])
    body.split()
  }
  return body
}

function vessel(w,h,d,core) {
  const body = new Model()
  const count = core ? 16 : 24
  const ceramic = 0xe3e9ec, blue = 0x53789b
  // Height, radius, glaze and emission of the band below each profile point.
  const rows = core ? [
    [0,.43],[.04,.49,navy],[.11,.49,navy],[.145,.47,brass],[.17,.42,navy],
    [.19,.32,orange,1.3],[.31,.34,amber,1.2],[.36,.34,orange,1.8],
    [.50,.34,amber,1.8],[.61,.34,hot,1.1],[.68,.34,orange,1.4],
    [.82,.32,amber,1.4],[.84,.43,navy],[.87,.48,brass],[.94,.48,navy],
    [.98,.44,silver],[.98,.29,navy],[1,.25,orange,1.4],[1,0,hot,1.5],
  ] : [
    [0,.27],[.030,.29,navy],[.054,.28,brass],[.095,.23,blue],[.18,.30,ceramic],
    [.28,.43,ceramic],[.31,.451,blue],[.325,.455,brass],[.43,.49,ceramic],
    [.55,.50,ceramic],[.61,.48,ceramic],[.635,.464,blue],[.65,.45,brass],
    [.68,.42,blue],[.725,.368,ceramic],[.80,.205,ceramic],[.898,.165,ceramic],
    [.925,.172,navy],[.955,.235,blue],[1,.24,brass],[1,.192,chalk],[.86,.14,navy],[.85,0,0x22344a],
  ]
  const profile = (i,j) => {
    const angle = tau*i/count
    let [y,r] = rows[j]
    if (!core && j>=8 && j<=9) y += (i%2 ? .038 : -.038)
    return [r*w*sin(angle),h*y,r*d*cos(angle)]
  }
  for (let i=0; i<count; ++i) {
    for (let j=1; j<rows.length; ++j) {
      const [,,c,light] = rows[j]
      const a=profile(i,j-1), b=profile(i+1,j-1), p=profile(i+1,j), q=profile(i,j)
      body.face(!core && j===9 ? blue : c,[a,b,p,q],light)
      if (!core && j===9) {
        const gloss = (x,y) => x.map((v,k) => (v+y[k])*.5*(k===1 ? 1 : 1.02))
        body.face(i%2 ? silver : brass,[gloss(a,b),gloss(b,p),gloss(p,q),gloss(a,q)])
      }
      if (j%5===i%3) body.split()
    }
    body.split()
    if (core && i%2===0) {
      const yaw = tau*i/count
      body.beam([0,.12*h],[0,.89*h],.395*w,.061,.068,yaw,navy)
      body.beam([0,.19*h],[0,.81*h],.438*w,.014,.013,yaw,brass)
      for (const s of [-1,1]) {
        const y = (.5+s*.25)*h
        body.beam([0,y],[0,y+s*.12*h],.39*w,.126,.12,yaw,navy)
        body.beam([-.042,y],[.042,y],.46*w,.027,.01,yaw,amber)
      }
      body.split()
    }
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
      body.face(i%2 ? 0x527088 : 0xf4fcff,[inside[i],inside[j],outer[j],outer[i]],.90)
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
    p.speed.multiplyScalar(1/(1+step*1.35))
    p.speed.y-=16*step
    p.center.addScaledVector(p.speed,step)
    if (p.center.y<.026 && p.speed.y<0) {
      p.center.y=.026
      p.speed.multiplyScalar(.63)
      p.speed.y*=-.47
      p.turn*=.56
    }
    p.rotation.multiply(spin.setFromAxisAngle(p.axis,p.turn*step))
    const scale=max(0,1-t**4)
    for (let i=p.first; i<p.last; i+=3) {
      temp.fromArray(model.points,i).sub(p.origin).multiplyScalar(scale)
        .applyQuaternion(p.rotation).add(p.center).toArray(position.array,i)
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
    for (const part of this.props) this.remove(part)
    if (this.owned) this.fx.clear()
    this.time=0
    const mat=this.materials
    this.props=props.map(([x,z,width,depth,h,kind,y=0])=>{
      const glass=kind==='glass', core=kind==='core'
      const w=glass ? max(width,depth) : width
      const root=new T.Group()
      root.position.set(x,y,z)
      if (glass && depth>width) root.rotation.y=PI/2
      const model=glass ? null : kind==='crate' ? crate(w,h,depth) : vessel(w,h,depth,core)
      const mesh=new T.Mesh(glass ? this.quad : model.geometry(), glass ? mat.pane : mat.solid)
      if (glass) {
        mesh.position.y=h*.5
        mesh.scale.set(w,h,1)
      }
      const shade=new T.Mesh(this.quad,mat.shade)
      shade.rotation.x=-PI/2
      shade.position.y=.012
      shade.scale.set(w*1.68,glass ? .35 : depth*1.5,1)
      root.add(mesh,shade)
      let glow
      if (core) {
        glow=new T.Sprite(mat.glow)
        glow.scale.set(1.85,1.96,1)
        glow.position.y=h*.52
        root.add(glow)
      }
      this.scene.add(root)
      return {root,mesh,model,shade,glow,w,h,kind}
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
    part.broken=true
    part.time=0
    part.shade.visible=false
    if (part.glow) part.glow.visible=false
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
      fx.flare(center,orange,3.3,.48)
      fx.ring(center,up,orange,.53,3.3,.34,4.8)
      fx.ring(center,dir,hot,.34,2.2,.18,-5)
      fx.impact(center,up,amber,2.6)
    } else {
      const color=kind==='crate' ? brass : 0xe4fcff
      fx.impact(pos,dir.clone().negate(),color,kind==='glass' ? 1.15 : .69)
    }
    launch(part.model,local,dir.clone().applyAxisAngle(up,-root.rotation.y),kind)
  }
  update(dt) {
    this.time+=dt
    this.materials.pulse.value=1+.19*sin(this.time*6.4)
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
