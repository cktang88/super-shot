import * as T from 'three/webgpu'
import { normalView, mix, smoothstep, vec3 } from 'three/tsl'
import { Masonry, randomGenerator, panorama, palettes } from './arena.js'
import { Pipeline } from './pipeline.js'
import { spire } from './skyline.js'
import { createSentinel } from './sentinels.js'
import { lineUp, tips } from './shot.js'
import { makeRelic } from './relics.js'
import { boltSprite, tickBolts } from './bolt.js'

const { sin, cos } = Math

// Compose a dedicated view of the roof's eclipse and stepped tower. Leave
// the brightest stretch of sky around the actor's dark hair and glasses.
function city(scene, random) {
  scene.background = new T.Color(0xededed)
  scene.fog = new T.Fog(0xc9c9c9,-1,26)
  const sky = panorama(scene,palettes[0],0,randomGenerator(148),{x:-.258,y:.226,radius:.163,horizonDrop:112})
  sky.position.set(0,1.43,1.6)
  const tower = new Masonry()
  tower.at(-5.05,1,-18,.29,()=>spire(tower,.286))
  tower.mesh(scene).material.fog=false
  const b = new Masonry()
  for (let row=0;row<3;row++) {
    for (let j=-6;j<5;j++) {
      const x=j*2.58+row-1.8, z=-7.8-row*6-random()*1.7
      if (Math.abs(x/(1.6-z)+.258)<.095 && row>0) continue
      const top=-2.01+random()*2.34+row*.94
      const w=1.42+random()*.93
      const face=random()>.5?'#979797':'#555555'
      b.at(x,top,z,.47,()=>{
        b.box(0,-5,0,w,10,w,face)
        b.box(0,.025,0,w+.1,.12,w+.1,'#ededed')
        b.box(.09,.14,.04,w*.75,.21,w*.76,'#787878')
        if (random()>.48) b.box(.18,.66,.1,.035,1.34,.035,'#363636')
        for (let f=1;f<=30;f++) {
          const y=-f*.33
          b.box(0,y,0,w+.05,.059,w+.05,'#222222')
          if (f%7===0) b.box(0,y+.07,0,w+.054,.105,w+.054,'#e4e4e4')
        }
        const count=6+row
        for (let i=0;i<=count;i++) {
          const p=w*(i/count-.5)
          b.box(p,-5,w*.5,.049,9.94,.08,'#dadada')
          b.box(-w*.5,-5,p,.08,9.94,.043,'#8d8d8d')
          if (i<count) for(let j=0;j<12;j++) {
            if(random()<.67) b.panel(p+w/count*.5,-.17-.33*Math.floor(random()*30),w*.5+.003,
              w/count*.73,.255,random()<.36?'#ededed':'#232323')
          }
        }
      })
    }
  }
  b.mesh(scene)
}

// A handful of torn marks trail off into fine droplets behind the head.
// Each strand is drawn in space so the camera can drift past the ends.
function wind(scene,random) {
  const strokes = new Masonry()
  for (const [x,y,length,width] of [[.18,1.83,1.49,.065],[.45,1.81,1.27,.036],[-1.19,.60,.73,.046]]) {
    for (let i=0;i<82;i++) {
      const t=random()*.82, h=(1-t)*width
      const start=x+t*length, z=-.62-random()*.43
      const v=y+(start-x)*.292+(random()-.5)*h
      const w=(1-t)*length*(.03+random()*.95)
      const dy=w*(.26+random()*.087)
      const a=.0006+h*.25*random()
      strokes.face([[start,v,z],[start+w*.33,v+dy*.33+a,z],
        [start+w,v+dy,z],[start+w*.15,v+dy*.15-a,z]],'#0f0f0f')
    }
  }
  strokes.mesh(scene)
}

// A small live view of the cast supplies the reverse image in the two
// nearest glass slivers. The angled facets use flat black and white edges.
function lookingGlass(scene,lead) {
  const image=new T.RenderTarget(320,320)
  const reverse=new T.PerspectiveCamera(40,1,.02,5)
  reverse.layers.set(1)
  lead.root.traverse(part=>part.layers.enable(1))
  const silver=new T.MeshBasicMaterial({map:image.texture,side:T.DoubleSide})
  const glass = new T.Group()
  scene.add(glass)
  const pieces=[
    [-.291,1.232,.73,.191,.59],
    [.302,1.565,.48,.209,.71],
  ].map(([x,y,z,scale,tilt])=>{
    const frame=new T.Group()
    const corners=[[-.72,-.05],[.18,-.143],[.58,.043],[-.18,.134]]
    const b=new Masonry()
    for(let i=0;i<corners.length;i++) {
      const p=corners[i], q=corners[(i+1)%corners.length]
      const a=([u,v])=>[u,v,.003]
      const edge=([u,v])=>[u*1.127,v*1.29,-.022]
      const rim=([u,v])=>[u*1.16,v*1.45,-.032]
      b.face([edge(p),edge(q),a(q),a(p)],i%2?'#161616':'#ffffff')
      b.face([rim(p),rim(q),edge(q),edge(p)],i%2?'#ffffff':'#161616')
    }
    b.mesh(frame)
    const surface=new T.BufferGeometry()
    const values=corners.flatMap(([u,v])=>[u,v,.004])
    surface.setAttribute('position',new T.Float32BufferAttribute(values,3))
    // The reflection stays upright as the cut edge moves diagonally.
    // The upper shard catches the glasses, the lower one the lapel.
    const [cx,cy,crop]=x>0 ? [.5,.407,1.09] : [.582,.718,.53]
    const uv=corners.flatMap(([u,v])=>[
      cx+(v*sin(tilt)-u*cos(tilt))*crop,
      cy-(u*sin(tilt)+v*cos(tilt))*crop,
    ])
    surface.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    surface.setIndex([0,1,2,0,2,3])
    frame.add(new T.Mesh(surface,silver))
    frame.scale.setScalar(scale)
    glass.add(frame)
    return {frame,tilt,x,y,z}
  })
  return (renderer,camera,t)=>{
    glass.visible=camera.aspect>1
    if(!glass.visible) return
    reverse.position.set(-.48+sin(t*.5)*.065,1.635,.882)
    reverse.lookAt(.046,1.588,.18)
    const old=renderer.getRenderTarget()
    try {
      renderer.setRenderTarget(image)
      renderer.render(scene,reverse)
    } finally {
      renderer.setRenderTarget(old)
    }
    for(const {frame,tilt,x,y,z} of pieces) {
      const wave=t*.31+x*4
      frame.position.set(x+.019*sin(wave),y+.013*cos(wave),z+.032*cos(wave))
      frame.rotation.set(.25*sin(wave),.15*cos(wave),tilt+.079*sin(wave))
    }
  }
}

// Fracture a prism into long slivers. The plane facing the sky flashes
// white for only a few frames as each piece tumbles past the lens.
function splinters(scene, random, red) {
  const count = red ? 128 : 64
  const geometry = new T.OctahedronGeometry()
  const material = new T.MeshBasicNodeMaterial()
  const n=normalView
  const key = n.dot(vec3(-.51,.78,.33))
  const light = smoothstep(-.58,.57,key)
  const flash = smoothstep(.86,.9,key)
  const base = red ? mix(vec3(.19,.0001,.004),vec3(1,.011,.008),light)
    : mix(vec3(.003),vec3(.89),smoothstep(.3,.49,key))
  material.colorNode = mix(base,red ? vec3(1,.26,.2) : vec3(1),flash)
  const mesh=new T.InstancedMesh(geometry,material,count)
  mesh.frustumCulled=false
  scene.add(mesh)
  const transform = new T.Object3D()
  const pieces = Array.from({length:count},(_,i)=>{
    let x,y,z,s
    if(red) {
      const angle=random()*2.35-.56
      const d=random()**1.65
      x=.094+(.07+d*.75)*cos(angle)
      y=1.65+(.07+d*.56)*sin(angle)
      z=.112+random()*.32-d*1.1
      s=.0009+random()**4*.018
      if(i%5===0) {
        x=.25+random()*.41
        y=.8+random()*.66
        z=random()*.31
      }
    } else {
      x=random()*2.3-1.25
      y=.6+random()*1.65
      z=random()*1.58-.8
      if (Math.abs(x)<.32 && y>1.06 && y<1.91) z-=1.1
      s=.0012+random()**3*.033
    }
    return {x,y,z,s,speed:random()-.5,spin:random()*6.28,stretch:random()*2+.68}
  })
  return time=>{
    pieces.forEach(({x,y,z,s,speed,spin,stretch},i)=>{
      const u=time*speed+spin
      transform.position.set(x+.026*sin(u),y+.024*cos(u),z+.03*cos(2*u))
      transform.rotation.set(u,spin+time*.26,spin+u*.76)
      transform.scale.set(s*stretch,s*.57,s*.19)
      transform.updateMatrix()
      mesh.setMatrixAt(i,transform.matrix)
    })
    mesh.instanceMatrix.needsUpdate=true
  }
}

// Project the end of the tracer into the gap between the title and the
// character. Its other end stays fixed to the animated socket in 3D.
function freezeFrame(scene,flash) {
  const bullet = new T.Group()
  const ink = new T.MeshBasicNodeMaterial()
  const key = normalView.dot(vec3(-.43,.76,.47))
  const black = mix(vec3(.007,.003,.008),vec3(.085,.023,.027),smoothstep(-.7,.86,key))
  ink.colorNode = mix(black,vec3(.92,.34,.15),smoothstep(.72,.79,key))
  const slug = new T.Mesh(new T.LatheGeometry([
    [0,-.023],[.013,-.023],[.013,-.002],[.012,.008],[.009,.016],[.004,.022],[0,.023],
  ].map(a=>new T.Vector2(...a)),10).toNonIndexed(),ink)
  slug.geometry.computeVertexNormals()
  const red = new T.MeshBasicMaterial({color:0xff1006})
  const lip = new T.Mesh(new T.CylinderGeometry(.0131,.0131,.0023,10),red)
  lip.position.y=-.014
  bullet.add(slug,lip)
  const trail = new T.Mesh(new T.CylinderGeometry(.011,.0002,1,8),red)
  const wake = new T.Mesh(new T.CylinderGeometry(.022,.0001,1,8),
    new T.MeshBasicMaterial({color:0xff2607,transparent:true,opacity:.21,depthWrite:false}))
  scene.add(trail,wake,bullet)
  const start=new T.Vector3(), dir=new T.Vector3(), axis=new T.Vector3(0,1,0)
  return (camera,t)=>{
    const portrait=camera.aspect<=1
    trail.visible=wake.visible=bullet.visible=!portrait
    const prop=flash.parent
    prop.quaternion.identity()
    if (portrait) return
    flash.getWorldPosition(start)
    const p=bullet.position.copy(start).project(camera)
    p.x=Math.max(camera.aspect < 1.5 ? -.091 : -.13,p.x-.303-.028*sin(t*.73))
    p.y-=.302+.028*sin(t*.73)
    p.unproject(camera).lerp(camera.position,.408)
    // Turn the prop about the hand, then measure from its new tip.
    lineUp(prop.position,prop.quaternion,flash.position.clone().multiply(prop.scale).toArray(),
      prop.parent.worldToLocal(dir.copy(p)))
    flash.getWorldPosition(start)
    dir.subVectors(p,start)
    trail.scale.y=wake.scale.y=dir.length()-.018
    bullet.quaternion.setFromUnitVectors(axis,dir.normalize())
    trail.quaternion.copy(bullet.quaternion)
    wake.quaternion.copy(bullet.quaternion)
    trail.position.copy(start).addScaledVector(dir,trail.scale.y*.5)
    wake.position.copy(trail.position)
  }
}

export class Title {
  constructor(renderer,software) {
    this.renderer=renderer
    this.software=software
    const scene=this.scene=new T.Scene()
    const random=randomGenerator(351)
    city(scene,random)
    wind(scene,random)
    this.pipeline=new Pipeline(renderer)
    this.shards=[splinters(scene,random,false),splinters(scene,random,true)]
    this.camera=new T.PerspectiveCamera(43,1,.025,140)
    this.lead=createSentinel()
    const prop=makeRelic('pulse')
    prop.scale.setScalar(1.18)
    const flash=boltSprite(true)
    flash.position.fromArray(tips.pulse)
    flash.scale.setScalar(.155)
    prop.add(flash)
    this.lead.socket.add(prop)
    scene.add(this.lead.root)
    this.mirrors=lookingGlass(scene,this.lead)
    this.tracer=freezeFrame(scene,flash)
    this.x=this.y=this.targetX=this.targetY=this.time=this.last=0
    this.still=matchMedia('(prefers-reduced-motion: reduce)').matches
  }

  resize() {
    const w=innerWidth, h=innerHeight
    const cap=this.software ? 1152000 : 3200000
    this.renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio,1.25),Math.sqrt(cap/(w*h))))
    this.renderer.setSize(w,h,false)
    const aspect=w/h, portrait=aspect<=1
    const camera=this.camera
    camera.fov=portrait ? 68 : aspect < 1.45 ? 48 : 43
    const offset=portrait ? .192 : Math.min(.282,.346/aspect)
    camera.setViewOffset(w,h,-offset*w,portrait ? .196*h : 0,w,h)
    this.last=0
  }

  render(now) {
    if (this.last && (this.still || now-this.last < (this.software ? 85 : 31))) return
    const dt=this.last ? Math.min(.125,(now-this.last)*.001) : 0
    this.time+=dt
    this.last=now
    const t=this.time
    const damp=this.still ? 0 : 1-Math.exp(-dt*4)
    this.x+=(this.targetX-this.x)*damp
    this.y+=(this.targetY-this.y)*damp
    const x=this.x*.05+.025*sin(t*.36)
    const camera=this.camera
    camera.position.set(x,1.43+this.y*.047+.02*sin(t*.49),1.59+.027*cos(t*.3))
    camera.lookAt(0,1.402,0)
    camera.rotateZ(-.135+.027*sin(t*.41))
    this.lead.animate({ time:t*.136,clothTime:t*.67,charge:.74,pose:({torso,hip,head,hand,i})=>{
      if(torso) {
        hip.position.set(.041,.912,0)
        torso.position.copy(hip.position)
        torso.rotation.set(.225,.46,.17,'YXZ')
        head.position.set(0,.77,.07).applyQuaternion(torso.quaternion).add(hip.position)
        head.rotation.set(.194,-.35,.028,'YXZ')
      } else if(i===0) {
        hand.position.set(camera.aspect<1.5 ? -.095 : -.131,1.382+.006*sin(t*.68),.767)
        hand.rotation.set(-.027,-.225,-.36,'YXZ')
      } else {
        hand.position.set(.607,.93,-.09)
        hand.rotation.set(-.62,-.59,1.2)
      }
    }})
    for (const update of this.shards) update(t*.37)
    camera.updateMatrixWorld()
    this.tracer(camera,t)
    tickBolts(t*.092)
    this.mirrors(this.renderer,camera,t)
    this.pipeline.render(this.scene,camera,'low')
  }
}
