import * as T from 'three/webgpu'
import {
  Fn, attribute, cameraFar, cameraNear, cameraPosition, float, max, min,
  mix, perspectiveDepthToViewZ, positionView, positionWorld, sin, smoothstep,
  uv, vec3, viewportDepthTexture,
} from 'three/tsl'

// Each entry is an aperture centre, its footprint on the receiving level,
// two half-widths and the scattering strength. Follow the existing skylight
// baffles, the banking hall's west mullions and the station's tube spacing.
const sources = {
  6: [
    [2,2,20,-.8,0,19.1,.44,.58,.162],[2,2,14,-.8,0,13.1,.44,.56,.127],
    [2,2,2,1,0,1.5,.26,.6,.14],[2,2,-4,1,0,-4.5,.32,.55,.11],
    [-2,2,-16,.8,0,-17,.4,.63,.141],
  ],
  7: [9.5,0,-9.5].map(z=>[0,6,z,1.25,0,z+.58,.95,1.39,.136]),
  8: [
    [-3,8.8,2,0,0,-2,.74,.92,.13],[3,8.8,-3,1,0,1,.7,.8,.115],
    [0,8.8,-9,-2,3.6,-10,.56,.7,.09],
  ],
  9: [-5.25,-1.75,1.75].map((z,i)=>[-4.96,3.61,z,1.78,0,z+1.85,.88,1.16,[.105,.126,.08][i]]),
  3: [
    [-6.93,9.45,.89, -.20,0,4.16, .58,.77,.128],
    [-5.39,9.45,.89, 1.34,0,4.16, .48,.71,.073],
    [-3.85,9.45,.89, 2.88,0,4.16, .63,.82,.137],
    [-6.93,9.45,4.42, -.20,0,7.69, .57,.78,.072],
    [-2.31,9.45,-4.42, 1.86,3.6,-2.39, .68,.82,.086],
    [3.85,9.45,-7.96, 8.02,3.6,-5.93, .61,.77,.085],
  ],
  4: [
    [-13.88,8.16,3.15, 1.08,0,6.18, 1.59,.81,.106],
    [-13.88,8.16,1.05, 1.08,0,4.08, 1.52,.54,.044],
    [-13.88,8.16,-1.05, 1.08,0,1.98, 1.72,.77,.081],
    [-13.88,8.16,-7.35, -.82,1.04,-4.7, 1.66,.68,.068],
    [-13.88,8.16,-5.25, 1.08,0,-2.22, 1.32,.52,.046],
  ],
  5: [
    [-3.35,8.11,10.57, -3.74,0,10.57, .83,2.1,.076],
    [3.35,8.11,5.81, 3.82,0,5.81, .91,2.1,.075],
    [-3.35,8.11,1.05, -3.35,3.6,1.05, .74,2.1,.076],
    [-3.35,8.11,-8.47, -3.75,0,-8.47, .9,2.1,.061],
    [11.85,8.11,1.05, 12.12,3.6,1.05, .89,2.1,.068],
    [-11.85,8.11,-8.47, -12.12,3.6,-8.47, .89,2.1,.068],
  ],
}

const transparent={transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false}

// Only the exit faces rasterize. Intersect the view ray with the six
// planes of the sheared box in aperture space, clipping its far end to
// opaque geometry. This works even as the camera enters the volume.
function volume(lights,station) {
  const material=new T.MeshBasicNodeMaterial({...transparent,side:T.BackSide,depthTest:false})
  const depth=viewportDepthTexture()
  material.colorNode=vec3(.97,.95,.9)
  material.opacityNode=Fn(()=>{
    const top=attribute('aperture','vec3')
    const slope=attribute('incline','vec3')
    const extent=attribute('spread','vec3')
    const local=p=>{
      const v=p.sub(top)
      return v.sub(slope.mul(v.y)).div(extent).add(vec3(0,1,0))
    }
    const start=local(cameraPosition).toVar()
    const end=local(positionWorld).toVar()
    const inv=end.sub(start).add(.000001).reciprocal().toVar()
    const near=min(vec3(-1).sub(start).mul(inv),vec3(1).sub(start).mul(inv))
    const enter=max(max(near.x,near.y),max(near.z,0)).toVar()
    const z=perspectiveDepthToViewZ(depth.r,cameraNear,cameraFar)
    const exit=min(1,z.div(positionView.z)).toVar()
    const span=exit.sub(enter).max(0).mul(positionView.length()).toVar()
    // Integrate the penumbra inside the visible segment. Fine streaks run
    // along the beam, so they stay tied to the fixture as the view moves.
    const scatter=float(0).toVar()
    for(const f of [.16,.5,.84]) {
      const q=mix(start,end,mix(enter,exit,f)).toVar()
      const drop=q.y.oneMinus().mul(.5)
      const width=station ? drop.mul(.72).add(.26) : float(1)
      const flank=q.x.abs().div(width)
      const x=smoothstep(station ? .12 : .59,1,flank).oneMinus()
      const edge=x.mul(smoothstep(.63,1,q.z.abs()).oneMinus())
      const shaft=sin(q.x.mul(19).add(q.z.mul(7))).mul(.145).add(.9)
      const fade=smoothstep(.0,.07,drop).mul(smoothstep(.57,1,drop).oneMinus().mul(.79).add(.21))
      scatter.addAssign(edge.mul(fade).mul(shaft))
    }
    const weight=attribute('density','float')
    return scatter.mul(weight).mul(span.mul(.57).min(1.65)).div(3)
  })()
  const box=new T.BoxGeometry(2,2,2).toNonIndexed()
  const pos=[], top=[], incline=[], spread=[], density=[]
  const corner=new T.Vector3()
  for(const [x,y,z,X,Y,Z,w,d,gain] of lights) {
    const h=(y-Y)*.5
    for(let i=0;i<box.attributes.position.count;i++) {
      corner.fromBufferAttribute(box.attributes.position,i)
      const t=(1-corner.y)*.5
      pos.push(x+(X-x)*t+corner.x*w,y-2*h*t,z+(Z-z)*t+corner.z*d)
      top.push(x,y,z)
      incline.push((x-X)/(2*h),0,(z-Z)/(2*h))
      spread.push(w,h,d)
      density.push(gain)
    }
  }
  box.dispose()
  const geo=new T.BufferGeometry()
  for(const [name,array] of Object.entries({position:pos,aperture:top,incline,spread,density}))
    geo.setAttribute(name,new T.Float32BufferAttribute(array,name==='density' ? 1 : 3))
  const mesh=new T.Mesh(geo,material)
  mesh.renderOrder=-8
  return mesh
}

// Small scraps of dust cross the light at different rates. Keep them in
// world space, with a soft centre and fading ends instead of point sprites.
function dust(lights) {
  const material=new T.MeshBasicNodeMaterial(transparent)
  const distance=uv().sub(.5).length()
  material.opacityNode=smoothstep(.06,.5,distance).oneMinus().mul(smoothstep(.32,1.83,positionView.z.negate()))
  material.colorNode=vec3(1.18,1.12,.94)
  let seed=3927
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const seeds=lights.flatMap(light=>Array.from({length:42},()=>({
    light,t:.054+.862*rand(),a:rand()*1.32-.66,b:rand()*1.46-.73,
    r:.009+.044*rand()**2,phase:rand()*6.28,speed:.25+.67*rand(),
  })))
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(),material,seeds.length)
  mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const pivot=new T.Object3D()
  mesh.userData.tick=(clock,camera)=>{
    for(const [i,{light,t,a,b,r,phase,speed}] of seeds.entries()) {
      const [x,y,z,X,Y,Z,w,d]=light
      const u=clock*speed+phase
      pivot.position.set(x+(X-x)*t+a*w+.101*Math.sin(u),
        y+(Y-y)*t+.19*Math.sin(.67*u),z+(Z-z)*t+b*d+.17*Math.cos(.81*u))
      pivot.quaternion.copy(camera.quaternion)
      pivot.rotateZ(u)
      pivot.scale.set(r*(.9+.5*Math.sin(2*u)),r*1.36,1)
      pivot.updateMatrix()
      mesh.setMatrixAt(i,pivot.matrix)
    }
    mesh.instanceMatrix.needsUpdate=true
  }
  return mesh
}

export class Shafts {
  constructor(scene) {
    this.scene=scene
  }
  reset(game) {
    if(this.index===game.index) return
    this.dispose()
    this.index=game.index
    const lights=sources[game.index]
    if(!lights) return
    this.beams=volume(lights,game.index===5)
    this.dust=dust(lights)
    this.scene.add(this.beams,this.dust)
  }
  update(game,camera) {
    this.dust?.userData.tick(game.time,camera)
  }
  dispose() {
    for(const mesh of [this.beams,this.dust]) {
      if(!mesh) continue
      mesh.removeFromParent()
      mesh.geometry.dispose()
      mesh.material.dispose()
      mesh.dispose?.()
    }
    this.index=this.dust=this.beams=null
  }
}
