import { exposure, fabricClock } from './drape.js'
import * as T from 'three/webgpu'
import { attribute, mix, positionWorld, uniform, smoothstep, texture, uv, vec2, vec3 } from 'three/tsl'
import { warningTime } from './game.js'
import { createSentinel } from './sentinels.js'
import { makeRelic } from './relics.js'
import { Gait } from './gait.js'

const { sin, cos, min, max, floor, PI } = Math
const saturate = x => min(1,max(0,x))
const side = new T.Vector3(), top = new T.Vector3()

// A small tile of smoothed turbulence drives both the floor and heated air.
// Bake it once. The two channels use different frequencies and phases.
function turbulence() {
  const dim = 128, pixels = new Uint8Array(dim*dim*4)
  let state = 3867
  const random = () => (state=Math.imul(state,1664525)+1013904223>>>0)/4294967296
  const field = Float32Array.from({length:dim*dim},random)
  const at = (x,y) => field[(y&127)*dim+(x&127)]
  const fade = x => x*x*(3-2*x)
  const noise = (x,y,scale) => {
    const i=floor(x), j=floor(y), a=fade(x-i), b=fade(y-j)
    const l=(i+1)%scale, k=(j+1)%scale
    return (at(i,j)*(1-a)+at(l,j)*a)*(1-b)+(at(i,k)*(1-a)+at(l,k)*a)*b
  }
  for(let i=0; i<dim*dim; ++i) {
    const x=(i%dim)/dim, y=floor(i/dim)/dim
    let n=0
    for(let f=4; f<=64; f*=2) n+=noise(x*f,y*f,f)*2/f
    pixels[4*i]=255*n
    pixels[4*i+1]=255*noise(x*16,y*16,16)
    pixels[4*i+2]=255*random()
    pixels[4*i+3]=255
  }
  const tex=new T.DataTexture(pixels,dim,dim)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.magFilter=T.LinearFilter
  tex.generateMipmaps=tex.needsUpdate=true
  return tex
}

const params=attribute('arrival','vec4')
const base = () => new T.MeshBasicNodeMaterial({
  side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,fog:false,
})

// Preserve floor seams beneath the heat until the last second. The edge
// stays fixed in world space while the colour builds from ember to flash.
function ground(tex) {
  const material=base()
  material.side=T.FrontSide
  material.polygonOffset=true
  material.polygonOffsetFactor=-1
  material.polygonOffsetUnits=-1
  const p=uv().mul(2).sub(1)
  const fire=params.x, flash=params.y, age=params.w
  const grain=texture(tex,uv())
  const hot=texture(tex,uv().mul(1.53).add(vec2(age.mul(.06),age.mul(.031))))
  const d=p.length().add(grain.r.sub(.5).mul(.25)).add(grain.g.sub(.5).mul(.08))
  const edge=smoothstep(.12,.86,d).oneMinus()
  const heat=edge.mul(fire.mul(.43).add(.67)).add(hot.r.sub(.45).mul(.38)).add(flash.mul(.34))
  const char=mix(vec3(.062,.011,.015),vec3(.94,.03,.004),smoothstep(.28,.63,heat))
  const red=mix(char,vec3(2.25,.27,.018),smoothstep(.57,.93,heat))
  const gleam=smoothstep(.66,.81,hot.g).mul(edge).mul(fire)
  const ash=grain.b.mul(.09)
  material.colorNode=red.add(vec3(1.8,.76,.19).mul(smoothstep(.88,1.21,heat).add(gleam)))
    .add(ash.mul(red))
  material.opacityNode=smoothstep(.39,.92,d).oneMinus().mul(params.z).mul(fire.mul(.53).add(.47))
  return material
}

// View-facing heat shimmer with a soft upper edge. On arrival the same
// field surges upwards in a split-second burst, then breaks into wisps.
function air(tex) {
  const material=base()
  const p=uv(), height=p.y
  const age=params.w, heat=params.x, flash=params.y
  const drift=texture(tex,p.mul(vec2(.82,.46)).sub(vec2(0,age.mul(.56))))
  const tongues=texture(tex,p.mul(vec2(1.9,.42)).sub(vec2(.21,age.mul(.99))))
  const x=p.x.sub(.5).add(drift.r.sub(.5).mul(.26)).abs()
  const density=drift.r.mul(.86).add(tongues.r.mul(.53)).add(.15).sub(x.mul(1.55))
  const alpha=density.sub(height.mul(.68)).add(flash.mul(.36))
  const life=smoothstep(.06,.6,alpha).mul(smoothstep(.34,.49,x).oneMinus())
    .mul(smoothstep(.52,.97,height).oneMinus())
  const fire=vec3(1.8,.073,.003).add(vec3(1.36,.58,.057).mul(alpha.max(0).pow(2)))
  material.colorNode=mix(vec3(.15,.029,.018),fire,smoothstep(.09,.47,alpha))
    .add(vec3(1.22,.91,.45).mul(flash))
  material.opacityNode=life.mul(heat.mul(.31).add(.27).add(flash.mul(.31))).mul(params.z).min(.96)
  return material
}

function pigment() {
  const material=base()
  material.colorNode=params.rgb
  material.opacityNode=params.a
  return material
}

// Stream only the active prefix. One draw each for scorches, hot air
// and sparks regardless of how many arrivals overlap.
class Batch {
  constructor(scene,material,order,capacity) {
    const g=new T.BufferGeometry()
    const indices=[], coords=[]
    for(let i=0; i<capacity; i++) {
      const j=i*4
      indices.push(j,j+1,j+2,j,j+2,j+3)
      coords.push(0,0,1,0,1,1,0,1)
    }
    g.setIndex(indices)
    g.setAttribute('uv',new T.Float32BufferAttribute(coords,2))
    this.pos=new T.BufferAttribute(new Float32Array(capacity*12),3).setUsage(T.DynamicDrawUsage)
    this.rgba=new T.BufferAttribute(new Float32Array(capacity*16),4).setUsage(T.DynamicDrawUsage)
    g.setAttribute('position',this.pos)
    g.setAttribute('arrival',this.rgba)
    this.mesh=new T.Mesh(g,material)
    this.mesh.renderOrder=order
    this.mesh.frustumCulled=false
    this.mesh.visible=false
    scene.add(this.mesh)
    this.n=0
  }
  // Four corners in world space or in the camera's local screen axes.
  quad(x,y,z,w,h,a,b,c,d,plane=false,shear=0) {
    for(let k=0;k<4;k++) {
      const v=k<2 ? -h : h
      const u=(k===1 || k===2 ? w : -w)+v*shear
      if (plane) this.pos.setXYZ(this.n,x+u,y,z-v)
      else this.pos.setXYZ(this.n,x+side.x*u+top.x*v,y+side.y*u+top.y*v,z+side.z*u+top.z*v)
      this.rgba.setXYZW(this.n++,a,b,c,d)
    }
  }
  flush() {
    if(this.n>0) {
      for(const attr of [this.pos,this.rgba]) {
        attr.clearUpdateRanges()
        attr.addUpdateRange(0,this.n*attr.itemSize)
        attr.needsUpdate=true
      }
    }
    this.mesh.geometry.setDrawRange(0,this.n/4*6)
    this.mesh.visible=this.n>0
    this.n=0
  }
  dispose() {
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}

// A warning has its own rendering rig, never added to the simulation. Both the
// clothes and the carried object share a travelling band of heat in world space.
// Above it a translucent sketch shows where the rest of the figure will appear.
export function preview(w,tex) {
  const {root,socket,animate}=createSentinel(w.type)
  const gait=new Gait(w,w.pos)
  const item=makeRelic(w.kind)
  socket.add(item)
  root.position.copy(w.pos)
  const phase=uniform(new T.Vector3())
  const progress=phase.x
  const h=positionWorld.y.sub(phase.z)
  const profile=vec2(positionWorld.x.add(positionWorld.z.mul(.79)),h)
  const smoke=texture(tex,profile.mul(vec2(.8,.4)).sub(vec2(0,progress.mul(.47))))
  const flecks=texture(tex,profile.mul(1.8))
  const line=progress.mul(1.96).sub(h)
    .add(smoke.r.sub(.48).mul(.77)).add(flecks.g.sub(.5).mul(.098))
  const lit=smoothstep(-.036,.036,line)
  const rim=smoothstep(.014,.105,line.abs()).oneMinus()
  const core=smoothstep(.005,.047,line.abs()).oneMinus()
  const glow=vec3(2.36,.19,.009).mul(rim).add(vec3(2.1,1.44,.43).mul(core))
  const wash=w.deflector ? vec3(.018,.136,.93) : vec3(.66,.076,.015)
  const underpainting=wash.mul(smoke.r.add(.52))
  const opacity=mix(smoke.r.mul(.24).add(.036),1,lit.max(rim)).mul(phase.y)
  const surfaces=[]
  // The rig owns its suit, whereas item materials are shared with live actors.
  item.traverse(mesh=>{ if(mesh.isMesh) mesh.material=mesh.material.clone() })
  root.traverse(mesh=>{
    if (!mesh.isMesh) return
    const mat=mesh.material
    mat.transparent=mat.forceSinglePass=true
    mat.colorNode=mix(underpainting,mat.colorNode,lit).add(glow)
    mat.opacityNode=opacity
    mesh.renderOrder=-1
    surfaces.push(mat)
  })
  return {root,dispose(){ for(const mat of surfaces) mat.dispose() },update(time,target,g) {
    const p=saturate(1-w.left/warningTime)
    // The figure is solid, so the player stops at arm's length. Only fade
    // it if something places the camera inside the silhouette.
    const dim=T.MathUtils.smoothstep(g.pos.distanceTo(w.pos),.3,.6)
    phase.value.set(p,dim*T.MathUtils.smoothstep(p,0,.14),w.pos.y)
    root.visible=dim>0
    const look=w.facing || g.pos
    const yaw=Math.atan2(look.x-w.pos.x,look.z-w.pos.z)
    root.rotation.y=gait.yaw=yaw
    animate({...w,gait,time,clothTime:fabricClock(time,g.real), windStrength:exposure[g.index]})
  }}
}

// Physical arrivals start as an ink drawing. Register the spot color up
// the moving silhouette as combat approaches. A blocked landing wipes the
// drawing away instead of making a fully solid figure disappear in a frame.
export function entryInk(body,item) {
  const phase=uniform(new T.Vector3())
  const height=positionWorld.y.sub(phase.y)
  const slash=positionWorld.x.sub(positionWorld.z).mul(.45).add(height)
  const tooth=slash.mul(73).sin().mul(.029).add(slash.mul(31).cos().mul(.047))
  const edge=height.add(tooth)
  const color=smoothstep(-.08,.08,phase.x.sub(edge))
  const paper=smoothstep(-.2,.3,slash.mul(116).sin()).mul(.102).add(.05)
  // Break a cancelled figure up across its whole silhouette. The coarse
  // ink flecks are anchored in space, so a camera turn cannot slide them.
  const grain=positionWorld.mul(vec3(37,51,37)).floor()
    .dot(vec3(12.9898,78.233,37.719)).sin().mul(43758.5).fract()
  const materials=[]
  item.traverse(m=>{
    if(!m.isMesh) return
    m.material=m.material.clone()
    materials.push(m.material)
  })
  for(const mat of [body.material,...materials]) {
    const original=mat.colorNode.rgb
    const wash=original.dot(vec3(.42,.5,.08)).mul(.55).add(paper)
    mat.colorNode=mix(vec3(wash),original,color)
    mat.maskNode=grain.lessThan(phase.z)
  }
  return {
    update(e) {
      // During a cut-in the real colors identify the incoming role.
      // Back in play the wash follows the actual warning countdown.
      const age=e.inkAge ?? e.age
      const tint=T.MathUtils.smoothstep(age,3.54,warningTime)
      phase.value.set(tint*2.3-.18,e.pos.y,1-T.MathUtils.smoothstep(age,5,5.36))
    },
    dispose(){ for(const mat of materials) mat.dispose() },
  }
}

const capacity=32
const sparks=46
// Subpixel embers should not become large reflected dots when a single
// spark crosses the reduced resolution mirror. The heat haze still reflects.
export const sparkLayer=2

export class Arrivals {
  constructor(scene) {
    this.tex=turbulence()
    this.floor=new Batch(scene,ground(this.tex),0,capacity)
    this.cloud=new Batch(scene,air(this.tex),1,capacity)
    this.sparks=new Batch(scene,pigment(),2,capacity*sparks)
    this.sparks.mesh.layers.set(sparkLayer)
    this.batches=[this.floor,this.cloud,this.sparks]
    this.active=new Map()
  }
  clear() {
    this.active.clear()
    for(const b of this.batches) b.flush()
  }
  dispose() {
    this.clear()
    for(const b of this.batches) b.dispose()
    this.tex.dispose()
  }
  update(warnings,dt,camera) {
    side.setFromMatrixColumn(camera.matrixWorld,0)
    top.setFromMatrixColumn(camera.matrixWorld,1)
    for(const p of this.active.values()) p.present=false
    for(const w of warnings) {
      if(w.entry) continue
      let p=this.active.get(w.id)
      if(!p) {
        p={pos:new T.Vector3(),warning:w}
        this.active.set(w.id,p)
      }
      p.pos.copy(w.pos)
      p.left=max(0,min(warningTime,w.left))
      p.present=true
      p.release=0
    }
    let count=0
    for(const [key,p] of this.active) {
      if(!p.present) {
        p.release+=dt
        if(p.warning.cancelled || p.release>.47) { this.active.delete(key);continue }
      }
      if(count++>=capacity) continue
      this.draw(p,camera.position.distanceTo(p.pos))
    }
    for(const b of this.batches) b.flush()
  }
  draw(p,distance) {
    const {x,y,z}=p.pos
    const t=p.release
    const elapsed=p.present ? warningTime-p.left : warningTime+t
    const heat=saturate(elapsed/warningTime)
    const pulse=(1-elapsed%1)**7
    const flash=p.present ? 0 : (1-saturate(t/.19))**1.7
    const fade=p.present ? 1 : 1-T.MathUtils.smoothstep(t,.086,.47)
    const seed=x*.47+z*.77
    const width=1.01+heat*.42+.084*pulse+.57*(1-Math.exp(-13*t))
    this.floor.quad(x,y+.021,z,width,width,heat,flash,fade,elapsed+seed,true)

    const height=.37+heat*heat*1.04+1.24*(1-Math.exp(-46*t))+flash*.63
    const alpha=fade*saturate((distance-.46)*1.8)
    this.cloud.quad(x,y+height*.48,z,width*.72,height*.52,heat,flash,alpha,elapsed+seed)

    // Phase offsets give a populated first frame, even with a frozen world.
    const size=min(2.4,max(1,distance*.14))
    for(let i=0; i<sparks; ++i) {
      const phase=i*.618034+elapsed*(.96+.54*sin(i*18.2))
      const age=phase-floor(phase)
      const angle=i*2.4+seed
      const radius=(.15+.4*(1+cos(4*i))*.5)*(1+.26*heat)+age*.11
      const drift=.083*sin(8*elapsed+angle*3)
      const intensity=sin(age*PI)*alpha*saturate(1.1+heat*1.18-i*.039)
      if(intensity<=.02) continue
      const spread=radius+t*(.66+sin(i)*.67)
      const lift=age*(.55+.89*heat)*(.68+.32*sin(i*2.3))+t*(2.11+sin(i)*1.75)
      const w=(.008+.005*cos(i*9.3))*size
      this.sparks.quad(x+cos(angle)*spread+drift,y+.032+lift,z+sin(angle)*spread,
        w,w*(2.56+1.8*sin(angle)+flash*9),2.28,i%4 ? .225 : 1.11,i%4 ? .008 : .24,
        intensity,false,cos(angle)*.29)
    }
  }
}
