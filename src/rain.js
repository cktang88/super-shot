import * as T from 'three/webgpu'
import { attribute, cameraPosition, mix, smoothstep, uv, vec3 } from 'three/tsl'
import { clip, vec } from './space.js'

const { sin, cos, min, max, abs } = Math
const count=2200, ceiling=11, lifetime=.46
const fade=T.MathUtils.smoothstep

// Weather also stops at structures above head height that the navigation
// mesh leaves out. Short wind-driven trajectories can still enter from a side.
export const roofs=[
  [],
  [[0,7.84,12.95,3.64,.12,4.46],[-9.84,9.12,1.68,7.66,.13,3.265],
    [-3.32,5.11,3.78,2.32,.067,3.165],[3.32,5.11,3.78,2.32,.067,3.165]],
  [[0,-8,10.59,4.92,.347,3.172]],
]

// A track has a fixed slant and impact time. Trace it once, including
// the still-intact panes, then animate analytically for scrubbing/replays.
function trace(track,solids) {
  const {start,dx,dz}=track
  let end=1
  for(const box of solids) end=min(end,clip(start,dx,-ceiling,dz,box,.019))
  track.end=end
  // Leave enough space for an entire expanding ring on the deck.
  track.splash=end===1 && track.size>.29 && !solids.some(box=>
    abs(track.x-box[0])<box[2]*.5+.19 && abs(track.z-box[1])<box[3]*.5+.19)
}

function makeTrack(rand,xLimit,zLimit) {
  const x=(rand()*2-1)*(xLimit-.25), z=(rand()*2-1)*(zLimit-.25)
  const size=rand()**1.4
  // Larger drops fall faster and bend less under a common crosswind.
  const speed=4.15+4.68*size, fall=ceiling/speed
  const dx=(1.84+rand()*.82)*fall, dz=(.24+rand()*.54)*fall
  const start=vec(x-dx,ceiling,z-dz)
  const enter=max(0,(-xLimit+.06-start.x)/dx,(-zLimit+.06-start.z)/dz)
  return {x,z,size,speed,fall,dx,dz,start,enter,
    period:fall+lifetime+rand()*1.26,phase:rand(),angle:rand()*6.28,bright:rand()<.34}
}

// A single draw for all drops, including the spray, and one for all rings.
// Alpha and density vary along the exposure instead of using opaque lines.
class Sheet {
  constructor(scene,capacity,rings) {
    const g=new T.BufferGeometry()
    const index=new Uint16Array(capacity*6)
    const coords=new Float32Array(capacity*8)
    for(let i=0;i<capacity;i++) {
      const j=i*4
      index.set([j,j+1,j+2,j,j+2,j+3],i*6)
      coords.set([0,0,1,0,1,1,0,1],i*8)
    }
    g.setIndex(new T.BufferAttribute(index,1))
    g.setAttribute('uv',new T.BufferAttribute(coords,2))
    this.pos=new T.BufferAttribute(new Float32Array(capacity*12),3).setUsage(T.DynamicDrawUsage)
    this.tint=new T.BufferAttribute(new Float32Array(capacity*8),2).setUsage(T.DynamicDrawUsage)
    g.setAttribute('position',this.pos)
    g.setAttribute('rainTone',this.tint)
    const material=new T.MeshBasicNodeMaterial({
      side:T.DoubleSide,forceSinglePass:true,fog:false,transparent:true,depthWrite:false,
    })
    const pigment=attribute('rainTone','vec2')
    const opacity=pigment.y.mul(cameraPosition.y.greaterThan(0).select(1,0))
    const p=uv().mul(2).sub(1)
    if (rings) {
      const r=p.length()
      // A dark outer rim, pale inward-facing bevel, and delayed second wave.
      const lead=smoothstep(.052,.16,r.sub(.82).abs()).oneMinus()
      const echo=smoothstep(.031,.107,r.sub(.49).abs()).oneMinus().mul(pigment.x)
      const lit=smoothstep(.67,.788,r).oneMinus().mul(smoothstep(-.44,.52,p.x).mul(.74).add(.26))
      material.colorNode=vec3(lit)
      material.opacityNode=opacity.mul(lead.add(echo))
    } else {
      const edge=smoothstep(.55,1,p.x.abs()).oneMinus()
      const head=smoothstep(.85,1,uv().y).oneMinus()
      const body=smoothstep(0,.53,uv().y).mul(.47).add(.53)
      material.colorNode=mix(vec3(.002),vec3(1.17),pigment.x)
      material.opacityNode=opacity.mul(edge).mul(body).mul(head)
    }
    this.mesh=new T.Mesh(g,material)
    this.mesh.name=rings ? 'Rain ripples' : 'Rain strokes'
    this.mesh.frustumCulled=false
    this.mesh.visible=false
    this.n=0
    scene.add(this.mesh)
  }

  quad(x,y,z,dx,dy,dz,wx,wy,wz,taper,light,opacity) {
    const i=this.n
    this.pos.setXYZ(i,x-dx-wx*taper,y-dy-wy*taper,z-dz-wz*taper)
    this.pos.setXYZ(i+1,x-dx+wx*taper,y-dy+wy*taper,z-dz+wz*taper)
    this.pos.setXYZ(i+2,x+wx,y+wy,z+wz)
    this.pos.setXYZ(i+3,x-wx,y-wy,z-wz)
    for(let k=0;k<4;k++) this.tint.setXY(i+k,light,opacity)
    this.n+=4
  }

  flush() {
    this.mesh.visible=this.n>0
    this.mesh.geometry.setDrawRange(0,this.n*1.5)
    if(this.n) for(const buffer of [this.pos,this.tint]) {
      buffer.clearUpdateRanges()
      buffer.addUpdateRange(0,this.n*buffer.itemSize)
      buffer.needsUpdate=true
    }
    this.n=0
  }

  dispose() {
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}

export class Rain {
  constructor(scene) {
    this.streaks=new Sheet(scene,count*3,false)
    this.rings=new Sheet(scene,count,true)
    this.tracks=[]
    this.side=vec()
    this.forward=vec()
  }

  reset(game) {
    this.streaks.flush()
    this.rings.flush()
    this.tracks=[]
    if(!game.raining || !roofs[game.index]) return
    let seed=8593+game.index*1427
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    const [x,z]=game.map.bounds
    this.tracks=Array.from({length:count},()=>makeTrack(rand,x,z))
    this.cover(game)
  }

  cover(game) {
    const solids=game.space.solids.concat(roofs[game.index])
    const props=game.scenery.objects.filter(o=>o.intact)
    for(const prop of props) solids.push(prop.box)
    this.intact=props.length
    for(const track of this.tracks) trace(track,solids)
  }

  update(game,camera) {
    if(!game.raining || !roofs[game.index]) {
      this.streaks.flush()
      this.rings.flush()
      return
    }
    if(!this.tracks.length) this.reset(game)
    if(game.scenery.objects.reduce((n,o)=>n+Number(o.intact),0)!==this.intact) this.cover(game)
    const side=this.side.setFromMatrixColumn(camera.matrixWorld,0)
    const forward=this.forward.setFromMatrixColumn(camera.matrixWorld,2).negate()
    const eye=camera.position
    // Retain a little drift even in deep slow motion. A paused game freezes
    // both clocks and cannot generate a second impact at the same instant.
    const clock=game.time*.87+game.real*.13
    for(const d of this.tracks) {
      const age=(clock+d.phase*d.period)%d.period
      const t=min(age/d.fall,1)
      if(t<d.enter || t>d.end || (age>d.fall && (!d.splash || age>d.fall+lifetime))) continue
      const x=d.start.x+t*d.dx,y=ceiling*(1-t),z=d.start.z+t*d.dz
      const rx=x-eye.x,ry=y-eye.y,rz=z-eye.z
      const depth=rx*forward.x+ry*forward.y+rz*forward.z
      if(depth<1.12) continue
      const radial=rx*rx+ry*ry+rz*rz-depth*depth
      // Soften the aiming corridor and prevent foreground drops from filling
      // the screen. Leave depth testing to the renderer at characters.
      const alpha=fade(depth,1.12,2.9)*(.14+.86*fade(radial/depth**2,.003,.045))
      if(age>=d.fall) {
        this.impact(d,age-d.fall,alpha,side)
        continue
      }
      const size=d.size
      const exposure=min(t-d.enter,(.028+.052*size)/d.fall)
      const width=(.006+.007*size+.00158*min(depth,18))
      const strength=d.bright ? .61 : .99
      const density=alpha*strength*(.84+.16*size)*fade(t-d.enter,0,.055)
      this.streaks.quad(x,y,z,d.dx*exposure,-ceiling*exposure,d.dz*exposure,
        side.x*width,side.y*width,side.z*width,.15,+d.bright,density)
    }
    this.rings.flush()
    this.streaks.flush()
  }

  impact(d,age,alpha,side) {
    const radius=.025+age*(.23+.14*d.size)
    const strength=alpha*(.85+.14*d.size)*(1-fade(age,.075,lifetime))
    this.rings.quad(d.x,.012,d.z+radius,0,0,radius*2,radius,0,0,1,
      fade(age,.068,.236)*.7,strength)
    // The first crown ejects two short-lived beads on independent arcs.
    for(let i=0;i<2;i++) {
      const angle=d.angle+i*2.68
      const h=age*(.63+.53*d.size-i*.23-4.905*age)
      if(h<=0) continue
      const x=cos(angle)*.52, z=sin(angle)*.52
      const w=.012*(1-fade(age,.06,.19))
      this.streaks.quad(d.x+x*age,h+.014,d.z+z*age,x*.021,min(.038,h),z*.021,
        side.x*w,side.y*w,side.z*w,.34,i,strength)
    }
  }

  dispose() {
    this.streaks.dispose()
    this.rings.dispose()
  }
}
