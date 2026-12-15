// The rooftop windscreen is already chipped when the first group arrives.
// Keep the crack in pane space, and detach the slivers into world space.
import * as T from 'three/webgpu'
import {
  attribute, cameraViewMatrix, cameraProjectionMatrix, getScreenPosition, mix,
  normalFlat, positionView, screenUV, smoothstep, uniform, vec2, vec3, vec4, viewportSharedTexture,
} from 'three/tsl'

const {cos,sin,PI,min,max,hypot}=Math
const tau=PI*2
const geometry=(points,tones)=>{
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(tones,3))
  return geo
}

// Interrupted stress rings join the main cracks. The black edge is a
// little wider than the lit edge, keeping hairlines legible over sky.
function fracture(w,h) {
  const points=[], tones=[]
  let seed=197
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const triangle=(a,b,c,v)=>{
    for (const [x,y] of [a,b,c]) {
      points.push(x,y,.002)
      tones.push(v,v,v)
    }
  }
  const score=([x,y],[u,v],width)=>{
    const s=width/max(.0001,hypot(u-x,v-y))
    const dx=(y-v)*s,dy=(u-x)*s
    const a=[x-dx,y-dy],b=[x+dx,y+dy]
    const c=[u-dx*.33,v-dy*.33],d=[u+dx*.33,v+dy*.33]
    triangle(a,b,c,0)
    triangle(b,c,d,0)
    triangle([x-.53*dx,y-.53*dy],b,d,1)
    triangle([x-.53*dx,y-.53*dy],c,d,1)
  }
  const x=.44,y=1.356
  const center=[x,y], n=25
  const rays=Array.from({length:n},(_,i)=>tau*(i+.69*rand())/n)
  let prev=rays.map(()=>center)
  for(const radius of [.048,.107,.194,.33,.57,.85,1.29,1.95]) {
    const next=rays.map(a=>{
      const angle=a+.087*(rand()-.5), dx=cos(angle),dy=sin(angle)
      const r=min(radius*(.82+.34*rand()),
        ((dx>0?1:-1)*(w*.5-.021)-x)/dx,((dy>0?h-.021:.021)-y)/dy)
      return [x+dx*r,y+dy*r]
    })
    for(const [i,a] of next.entries()) {
      const b=prev[i], c=next[(i+1)%n]
      if(radius<.1) triangle(center,a,c,.005)
      if(radius<.18 || i%3 || rand()<.45) score(b,a,.021/(1+radius*1.42))
      if(rand()<.79/(1+radius*1.13)) score(a,c,.009)
      if(radius<.18 && rand()<.74) {
        triangle(b,a,[b[0]+(c[0]-b[0])*.31,b[1]+(c[1]-b[1])*.31],.985)
      } else if(radius<1.51 && rand()<.37) {
        const bend=[(a[0]+c[0])*.5,(a[1]+c[1])*.5]
        score(b,bend,.007)
      }
    }
    prev=next
  }
  // A small dark pit amid pulverized, light-catching flakes of glass.
  const polar=(a,r)=>[x+cos(a)*r,y+sin(a)*r]
  for(const a of rays) {
    const u=polar(a-.33,.08),v=polar(a+.29,.064)
    triangle(u,v,polar(a,.086+rand()**2*.263),1)
    triangle(center,u,v,1)
  }
  for(const a of rays) triangle(center,polar(a-.33,.046),polar(a+.29,.044+rand()*.033),.005)
  const mesh=new T.Mesh(geometry(points,tones),new T.MeshBasicMaterial({
    vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
  }))
  mesh.renderOrder=1
  return mesh
}

// Each large facet mirrors a moving patch of the opaque frame. Project
// the visible actor in the current pass so the floor reflection also
// samples from its own viewpoint. Off screen, the glass catches the city.
function silver() {
  const focus=uniform(new T.Vector3())
  const eye=cameraViewMatrix.mul(vec4(focus,1)).xyz
  const pigment=attribute('color','vec3')
  const offset=pigment.xy.add(normalFlat.xy.mul(.23))
  const projected=getScreenPosition(eye.add(vec3(offset,0)),cameraProjectionMatrix)
  const edge=projected.sub(.5).abs()
  const visibility=smoothstep(.46,.499,edge.x.max(edge.y)).oneMinus()
    .mul(smoothstep(.3,.89,eye.z.negate()))
  const fallback=screenUV.add(normalFlat.xy.mul(vec2(-.22,.32))).clamp(0,1)
  const live=viewportSharedTexture(mix(fallback,projected,visibility)).rgb
  const edgeInk=vec3(pigment.z.max(0))
  const material=new T.MeshBasicNodeMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  })
  material.colorNode=mix(live,edgeInk,pigment.z.greaterThanEqual(0).select(1,0))
  material.opacityNode=smoothstep(.26,.64,positionView.z.negate())
  return {focus,material}
}

// [x, y relative to the standing eye, z, length, inclination, lateral speed]
const cut=[
  [.69,-.062,8.84,.247,.694,.23],[-.318,-.433,8.84,.196,.812,-.31],
  [.81,.208,8.85,.131,.68,.34],[-.94,-.126,8.59,.118,1.33,-.31],
  [.51,-.063,8.86,.042,.51,.25],[-.86,.233,8.64,.089,.79,-.27],
  [.93,-.449,8.82,.139,.65,.24],[-.51,-.384,8.72,.035,1.16,-.39],
  [.88,.125,8.74,.027,.32,.27],[-.29,-.345,8.72,.023,.64,-.37],
]

function facets() {
  const {focus,material}=silver()
  const points=[], tones=[]
  const fragments=cut.map(([x,y,z,size,tilt,vx],i)=>{
    const corners=[[-.62,-.027],[.169,-.125],[.59,.04],[-.195,.122]]
    const start=points.length
    const face=(vertices,finish)=>{
      for(const [u,v,d] of vertices) {
        points.push(u*size,v*size,d*size)
        const q=i===0 ? 1.12 : 1.41
        // The higher plane picks up the head and collar, the lower one
        // the shoulder. A beveled edge catches a thin flash of white.
        tones.push(.093+(v*sin(tilt)-u*cos(tilt))*q*.62,
          (i===0 ? .147 : -.079)+(u*sin(tilt)+v*cos(tilt))*q,finish)
      }
    }
    for(const [j,a] of corners.entries()) {
      const b=corners[(j+1)%4]
      const inset=([u,v])=>[u*.84,v*.85,.009]
      const edge=([u,v])=>[u,v,-.054]
      const rim=([u,v])=>[u*1.048,v*1.13,-.07]
      face([[0,0,.009],inset(a),inset(b)],i<2 ? -1 : j%2)
      face([inset(a),edge(a),edge(b),inset(a),edge(b),inset(b)],j%2)
      face([edge(a),rim(a),rim(b),edge(a),rim(b),edge(b)],1-j%2)
    }
    return {start,end:points.length,x,y,z,tilt,vx}
  })
  const geo=geometry(points,tones)
  const pos=geo.attributes.position.setUsage(T.DynamicDrawUsage)
  const mesh=new T.Mesh(geo,material)
  mesh.frustumCulled=false
  mesh.renderOrder=2
  const m=new T.Object3D(),v=new T.Vector3()
  function fly(game,t,eye) {
    const actor=game.enemies.find(e=>!e.dead && !e.armored) || game.enemies.find(e=>!e.dead)
    if(actor) focus.value.copy(actor.pos).y+=1.31
    for(const [i,f] of fragments.entries()) {
      const {x,y,z,tilt,vx,start,end}=f
      m.position.set(x+vx*t,y+eye+(.24+.09*(i%3))*t-.78*t*t,z+.096*t)
      m.rotation.set((.26+.063*i)*t,sin(t*(i+1))*.33,tilt+vx*t*.55)
      m.scale.setScalar(1-T.MathUtils.smoothstep(t,.93,1.5))
      m.updateMatrix()
      for(let j=start;j<end;j+=3) v.fromArray(points,j).applyMatrix4(m.matrix).toArray(pos.array,j)
    }
    pos.needsUpdate=true
  }
  return {mesh,fly}
}

export function windscreen(scene,part) {
  const crack=fracture(part.w,part.h)
  part.root.add(crack)
  const {mesh,fly}=facets()
  scene.add(mesh)
  mesh.visible=false
  let start,eye
  return {
    crack,
    update(game,camera) {
      if(!game || !camera) return
      if(start===undefined && game.wave===1 && game.waveStart!==null && !part.broken) {
        start=game.waveStart
        eye=camera.position.y
      }
      if(start===undefined) return
      const t=game.time-start
      mesh.visible=t>=0 && t<1.5
      if(mesh.visible) fly(game,t,eye)
    },
    dispose() {
      for(const m of [mesh,crack]) {
        m.removeFromParent()
        m.material.dispose()
        m.geometry.dispose()
      }
    },
  }
}
