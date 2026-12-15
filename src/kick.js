import * as T from 'three/webgpu'
import { kickContact } from './motion.js'
import {
  attribute, normalView, positionViewDirection, vec3, texture, mix, smoothstep
} from 'three/tsl'

const { cos, sin, PI, min, max } = Math
const V = T.Vector3
const tau = PI*2
// Fabric, black leather, welting, thread and gunmetal eyelets. The first
// number is the diffuse response, the second is the width and level of shine.
const cloth=[.54,.09], fold=[.32,.05], seam=[1.04,.12]
const leather=[.71,.78], vamp=[.81,1], heel=[.32,.37], rubber=[.27,.055]
const tongue=[.38,.17], cord=[.94,.12], stitch=[1.32,.16], eyelet=[1.48,1.7]

function surface() {
  // Project quiet diagonal twill across the trouser panels. Mipmaps keep the
  // weave and leather grain from vibrating at the edge of the moving leg.
  const size=128, pixels=new Uint8Array(size*size*4)
  let state=149
  for(let j=0;j<size;j++) for(let i=0;i<size;i++) {
    state=Math.imul(16807,state)>>>0
    const noise=state/4294967296
    const p=4*(j*size+i)
    pixels[p]=255*noise
    pixels[p+1]=100+52*noise+55*cos((i-j)*PI/2)+23*sin((i+j)*PI/4)
    pixels[p+2]=130+30*noise
    pixels[p+3]=255
  }
  const tile=new T.DataTexture(pixels,size,size)
  tile.wrapS=tile.wrapT=T.RepeatWrapping
  tile.magFilter=T.LinearFilter
  tile.minFilter=T.LinearMipmapLinearFilter
  tile.generateMipmaps=tile.needsUpdate=true
  const sample=texture(tile)
  const ink=attribute('finish','vec2')
  const sparkle=ink.y
  const noise=mix(sample.g,sample.r,smoothstep(.18,.64,sparkle)).sub(.5)
  const l=vec3(-.49,.84,.23).normalize()
  const key=normalView.dot(l)
  const face=normalView.dot(positionViewDirection).abs()
  const gloss=normalView.dot(positionViewDirection.add(l).normalize())
  const fill=smoothstep(-.7,.76,key).mul(.046).add(smoothstep(.68,1,key).mul(.054)).add(.0022)
  const rim=smoothstep(.01,.31,face).oneMinus().mul(smoothstep(-.41,.56,key)).mul(.084)
  const shine=smoothstep(.71,.995,gloss).mul(.09).add(smoothstep(.966,.998,gloss).mul(.24))
  const light=fill.add(rim).mul(ink.x).add(shine.mul(sparkle)).mul(noise.mul(.48).add(1))
  const mat=new T.MeshBasicNodeMaterial({toneMapped:false, fog:false, side:T.DoubleSide})
  mat.colorNode=vec3(.929,.974,1.054).mul(light)
  return mat
}

// Three rigid sections, each drawn in one call. Dimensions are in mm,
// +Y runs towards the hip and the toe points down local -Z.
class Pattern {
  positions=[]
  normals=[]
  uv=[]
  finish=[]
  put(point,normal,u,v,paint) {
    this.positions.push(point.x*.001,point.y*.001,point.z*.001)
    this.normals.push(normal.x,normal.y,normal.z)
    this.uv.push(u/71,v/71)
    this.finish.push(...paint)
  }
  panel(bands,paint,loop=true) {
    const cols=bands[0].length, last=bands.length-1
    const normals=bands.map((row,i)=>row.map((p,j)=>{
      const prev=loop?(j+cols-1)%cols:max(0,j-1)
      const next=loop?(j+1)%cols:min(cols-1,j+1)
      const across=row[next].clone().sub(row[prev])
      const rise=bands[min(last,i+1)][j].clone().sub(bands[max(i-1,0)][j])
      return across.cross(rise).normalize()
    }))
    const add=(i,j)=>{
      const k=j%cols
      const p=bands[i][k]
      this.put(p,normals[i][k],loop ? j*448/cols : p.x,p.y+p.z*.31,paint)
    }
    for(let i=1;i<=last;i++) for(let j=0;j<cols-(loop?0:1);j++) {
      add(i-1,j); add(i-1,j+1); add(i,j+1)
      add(i-1,j); add(i,j+1); add(i,j)
    }
  }
  loft(rows,paint,profile,count=32) {
    const bands=rows.map(([y,x,z,center=0],i)=>Array.from({length:count},(_,j)=>{
      const a=tau*j/count
      const p=new V(x*sin(a),y,z*cos(a)+center)
      if(profile) profile(p,a,i)
      return p
    }))
    this.panel(bands,paint)
    return bands
  }
  trim(points,r,paint,steps=points.length*2,loop=false) {
    const curve=new T.CatmullRomCurve3(points,loop)
    const geo=new T.TubeGeometry(curve,steps,r,6,loop)
    const {position,normal,uv}=geo.attributes
    const v=new V(),n=new V()
    for(const k of geo.index.array) {
      this.put(v.fromBufferAttribute(position,k),n.fromBufferAttribute(normal,k),
        uv.getX(k)*steps*6,uv.getY(k)*r*6,paint)
    }
    geo.dispose()
  }
  build() {
    const geo=new T.BufferGeometry()
    for(const [name,data,size] of [['position',this.positions,3],['normal',this.normals,3],
      ['uv',this.uv,2],['finish',this.finish,2]])
      geo.setAttribute(name,new T.Float32BufferAttribute(data,size))
    return geo
  }
}

function tailored(thigh) {
  const m=new Pattern()
  // A pressed crease and side seam continue through the diagonal compression
  // folds. The cuff sits just over the padded tongue of the boot.
  const rows=thigh ? [
    [-68,16,15],[-49,54,55],[-22,79,72],[13,91,85],[50,88,86],[66,85,82],
    [87,92,92],[146,99,101],[228,108,117],[380,111,130],[480,117,128],
  ] : [
    [54,57,66],[57,62,71],[63,63,72],[72,62,72],[93,61,69],
    [108,64,74],[123,59,68],[149,66,73],[168,63,70],[203,64,74,3],
    [255,67,79,9],[312,74,84,8],[353,74,76,3],[374,77,81],[386,73,77],
    [406,77,78],[439,83,84],[461,81,78],[484,63,67],[502,27,33],
  ]
  const bands=m.loft(rows,cloth,(p,a,i)=>{
    const crumple=thigh ? (i>3&&i<7) : (i>3&&i<9 || i>11&&i<16)
    const fold=crumple ? 1 : .21
    p.y+=fold*(10*sin(a+i*1.4)+6*cos(a*2+i*.63))
    p.x+=fold*(5*sin(a*3-i*.77)+2.5*sin(a*6+i))
    p.z+=fold*6*cos(a*3+i*.93)-6*max(0,-cos(a))**52
  },40)
  for (const j of [9,31]) {
    const path=bands.slice(1,-2).map(row=>row[j])
    m.trim(path,1.46,fold)
    m.trim(path.map(p=>p.clone().add(new V(0,0,-1.4))),.57,seam)
  }
  if (!thigh) {
    m.trim(bands[2],1.5,fold,52,true)
    m.trim(bands[3],.73,seam,52,true)
    m.loft([[-25,28,33],[0,45,51],[27,50,57],[61,51,58],[66,51,59]],fold)
  }
  return m.build()
}

function oxford() {
  const m=new Pattern()
  // The last swells under the ball of the foot, narrows at the arch and
  // rounds back out around the heel. A narrow turned lip runs above the sole.
  const last=(p,a)=>{
    const u=cos(a)
    p.x*=1+.24*u*u-.094*u-.17*Math.exp(-((u-.34)**2)/.14)
    p.y+=7*max(0,-u)**5
  }
  m.loft([[-99,1,1,-60],[-99,57,141,-65],[-96,61,146,-65],
    [-84,62,147,-65],[-80,61,146,-65]],rubber,last,48)
  const edge=m.loft([[-84,61,145,-65],[-82,63,148,-65],[-77,62,147,-65],
    [-74,59,144,-65]],heel,last,48)
  m.trim(edge[2],1.16,cord,58,true)
  const upper=m.loft([[-78,59,145,-65],[-72,59,144,-65],[-61,59,142,-64],
    [-49,58,135,-61],[-41,56,123,-52],[-34,54,104,-36],[-24,52,84,-20],
    [-7,50,71,-8],[17,48,63,-2],[42,46,58],[54,46,59],[60,45,58]],leather,last,48)
  m.trim(upper[10],2,tongue,48,true)
  m.loft([[53,44,55],[60,45,58],[65,43,53],[66,36,48],[61,22,30],[57,1,1]],tongue,last)
  for (const s of [-1,1]) {
    const join=[new V(56*s,-75,-115),new V(53*s,-55,-106),new V(45*s,-36,-91),
      new V(38*s,-10,-67),new V(35*s,36,-45),new V(31*s,55,-41)]
    m.trim(join,2.5,heel)
    m.trim(join.map(p=>p.clone().add(new V(.3*s,0,2))),.75,stitch)
  }

  // Intersect the last with the curved toe seam so the welt and stitching
  // continue around the full upper, including where the toe curves under.
  for (const z of [-140,-136,-132]) {
    const seam=[]
    function cross(a,b) {
      const d=a.z-z-a.x*.105, e=b.z-z-b.x*.105
      if(d*e<0) seam.push(a.clone().lerp(b,d/(d-e)))
    }
    for(let i=0;i<=6;i++) for(let j=12;j<36;j++){
      cross(upper[i][j],upper[i][j+1])
      cross(upper[i][j],upper[i+1][j])
    }
    seam.sort((a,b)=>Math.atan2(a.x,a.y+74)-Math.atan2(b.x,b.y+74))
    m.trim(seam,z===-136 ? 1.47 : .73,z===-136 ? heel : z===-132 ? vamp : stitch)
  }
  const laceRows=[[-118,-28,25],[-100,-21,24],[-84,-11,23],[-72,4,22],[-63,21,21],[-59,39,19]]
  const tongueRows=laceRows.map(([z,y,w])=>[-1,-.65,0,.65,1].map(u=>
    new V(u*(w+10),y+3-u*u*8,z-5+u*u*5)))
  m.panel(tongueRows,tongue,false)
  for (let i=0;i<laceRows.length;i++) {
    const [z,y,w]=laceRows[i]
    for (const s of [-1,1]) {
      const start=new V(w*s,y-1,z-4)
      const ring=Array.from({length:10},(_,k)=>new V(w*s+4*cos(k*tau/10),y+3*sin(k*tau/10),z-4+3*sin(k*tau/10)))
      m.trim(ring,1.65,eyelet,10,true)
      if (i===0) continue
      const [z0,y0,w0]=laceRows[i-1]
      const mid=new V(0,(y+y0)/2+9+s*2,(z+z0)/2-10-s*2)
      m.trim([start,mid,new V(-s*w0,y0-1,z0-4)],2.22,cord,9)
    }
  }
  return m.build()
}

let assets
export function createKick() {
  if(!assets) assets={material:surface(),thigh:tailored(true),shin:tailored(false),shoe:oxford()}
  const root=new T.Group()
  const thigh=new T.Mesh(assets.thigh,assets.material)
  const shin=new T.Mesh(assets.shin,assets.material)
  const shoe=new T.Mesh(assets.shoe,assets.material)
  root.add(thigh,shin,shoe)
  root.visible=false
  const ease=t=>t*t*(3-2*t)
  function update(age,aspect=1.6) {
    root.visible=age>=0 && age<.51
    if(!root.visible) return
    const ramp=(a,b)=>ease(max(0,min(1,(age-a)/(b-a))))
    // Raise the knee first. The shin unfolds towards the reticle and the
    // ankle flexes on contact before the knee drops out of frame.
    const lift=ramp(0,.089)-ramp(.294,.51)
    const snap=ramp(.052,kickContact)-ramp(.218,.457)
    const recoil=ramp(kickContact,.214)-ramp(.24,.385)
    const tuck=ramp(.024,.117)-ramp(.202,.46)
    const narrow=min(1,max(.54,aspect))
    const knee=thigh.position.set(
      (.239+.053*lift-.087*snap)*narrow,
      -.601+.395*lift-.063*snap-.026*recoil,
      -.171-.069*lift-.091*snap+.038*recoil
    )
    thigh.rotation.set(.94+.39*lift,.17+.37*tuck,.33,'YXZ')
    shin.rotation.set(.41+.61*lift+1.041*snap-.132*recoil,
      (.21+.326*snap+.04*recoil)*narrow,-.07+.038*tuck,'YXZ')
    shin.position.set(0,-.446,0).applyQuaternion(shin.quaternion).add(knee)
    shoe.position.copy(shin.position)
    shoe.rotation.set(.024+.506*tuck+.875*snap-.149*recoil,
      .15+.51*snap,.12+.17*tuck+.212*snap,'YXZ')
  }
  return {root,update}
}
