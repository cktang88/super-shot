import * as THREE from 'three/webgpu'
import { positionWorld, cameraPosition } from 'three/tsl'
import { Masonry, paper, maps } from './arena.js'

const {sin,cos,PI}=Math, TAU=2*PI
const ramp=THREE.MathUtils.smoothstep
const mix=THREE.MathUtils.lerp

// The line runs out from the cabin davit. The passenger clears the skids
// before dropping, extends the feet, then compresses on first contact.
const cabin=[-1.29,5.94,-1.414]
const lineX=.21, lineZ=.2145
const ledge=4.37, seat=-1.355
export const airEntry={
  key:'heli', to:[-1.5,.2,0], from:[-1.5,seat,ledge],
  sample(t) {
    const exit=ramp(t,2.34,2.94)
    const slide=ramp(t,2.81,4.41)
    const sway=sin(PI*slide)
    const dx=.133*sway*sin(slide*5)
    const dz=.093*sway
    const yaw=-.39*sway
    const z=mix(seat,.2,exit)+dz
    return {
      visible:t>=2.18,
      x:-1.5+dx, y:ledge*(1-slide), z, yaw,
      hold:1-ramp(t,4.37,4.69),
      tuck:1-ramp(t,2.633,2.83),
      sit:1-ramp(t,2.65,3.18),
      hang:1-ramp(t,3.80,4.33),
      reach:1-ramp(t,4.47,4.96),
      land:ramp(t,4.285,4.515)*(1-ramp(t,4.515,4.95)),
      // Stay attached in the actor's frame through the pendulum motion.
      palmX:cos(yaw)*(lineX-dx)-sin(yaw)*(lineZ-dz),
      palmZ:sin(yaw)*(lineX-dx)+cos(yaw)*(lineZ-dz),
      sway,
    }
  },
}

export function flyover(parent,animate) {
  const heli=new THREE.Group()
  parent.add(heli)
  const b=new Masonry()
  const paint='#141414', ink='#050505'
  const contour=[
    [-2,.38,.33,.29],[-1.42,.18,.69,.75],[-.7,0,.99,1.02],
    [.76,-.045,1,.93],[1.49,-.1,.87,.79],[2.13,-.26,.49,.54],[2.37,-.37,.18,.18],
  ]
  const point=(i,k)=>{
    const [x,y,h,d]=contour[i],a=(k+.5)*TAU/10
    return [x,y+h*sin(a),d*cos(a)]
  }
  for (let i=1;i<contour.length;i++) {
    for (let k=0;k<10;k++) {
      if (i===3 && (k===8 || k===9 || k===0)) continue
      const glass=i>=4 && (k<=1 || k===9 || k===3 || k===4 || k===5)
      b.face([point(i-1,k),point(i,k),point(i,k+1),point(i-1,k+1)],
        glass ? '#484848' : paint,.83+.24*sin((k+1)*TAU/10))
    }
  }
  // Recessed, open cabin and sliding outer door. Keep the sill at seat height.
  b.box(-.02,-.77,.15,1.49,.096,1.44,ink)
  b.box(-.02,-.17,-.29,1.38,1.34,.15,ink)
  for(const x of [-.69,.75]) {
    b.box(x,-.02,.31,.063,1.53,1.31,paint)
    b.box(x,.02,.96,.038,1.24,.037,'#838383')
  }
  b.box(-.03,.67,.87,1.55,.091,.35,paint)
  b.box(0,.65,1.23,.114,.117,.86,paint)
  b.box(0,.568,1.59,.131,.17,.14,ink)
  b.box(-.22,-.705,.96,.93,.054,.087,'#818181')
  for(let i=0;i<8;i++) b.bar(-1.23+i*.091,.92,-1.18+i*.091,1.13,.68,.029,.02,ink)
  for(const s of [-1,1]) {
    b.box(-4.69,.71,s*.15,.073,.49,.073,'#aaaaaa')
    b.box(-4.92,.75,s*.15,.18,.47,.074,'#bbbbbb')
    b.bar(.79,.68,1.28,-.28,s*.863,.046,.057,ink)
    b.bar(1.52,.265,1.97,-.47,s*.644,.045,.046,ink)
  }
  b.box(-.56,.87,0,2.29,.62,1.32,paint,.23,.77)
  b.box(-.32,1.38,0,.14,.73,.157,ink)
  b.box(-.32,1.73,0,.61,.13,.24,ink)
  b.bar(-6.49,.94,-1,.12,.193,.36,.38,paint)
  b.face([[-6.5,.52,.02],[-5.8,.97,.02],[-6.43,2.05,.02],[-6.87,2.05,.02]],paint)
  b.box(-5.65,.96,0,.65,.094,2.18,paint)
  for (const s of [-1,1]) {
    b.bar(-1.51,-1.547,1.49,-1.547,s*.9,.076,.08,ink)
    b.bar(1.49,-1.547,1.76,-1.39,s*.9,.076,.08,ink)
    for(const i of [-1,1]) b.bar(.78*i,-1.54,.64*i,-.68,s*.88,.087,.092,ink)
    b.bar(s>0?.74:-1.09,-.55,1.41,-.55,s*.91,.035,.04,'#909090')
    b.bar(-1.33,.09,-1.28,.61,s*.79,.035,.024,'#888888')
    b.bar(.51,.68,1.24,.62,s*.83,.028,.022,'#949494')
    b.bar(1.26,.62,1.65,.21,s*.786,.034,.022,'#9a9a9a')
    b.bar(-1.74,.83,-1.02,1.03,s*.55,.084,.11,paint)
    if (s<0) b.bar(.62,-.47,.53,.74,s*.938,.087,.06,paint)
  }
  b.mesh(heli).material.fog=false
  const rotor=new Masonry()
  rotor.box(0,0,0,10.85,.045,.19,ink)
  rotor.box(0,0,0,.19,.045,10.85,ink)
  const main=rotor.mesh(heli)
  main.material.fog=false
  main.position.set(-.32,1.81,0)
  // Short exposure arcs taper with angle around each moving blade. Keep
  // them as children, so the translucent trails never project on the floor.
  const trails=paper(512)
  trails.translate(256,256)
  trails.fillStyle=trails.strokeStyle='#090909'
  for(let i=0;i<4;i++) {
    for(let j=-2;j<=10;j++) {
      trails.save()
      trails.rotate(-j*.017)
      trails.globalAlpha=.135*(1-Math.abs(j/11))
      trails.fillRect(11,-4,238,8)
      trails.restore()
    }
    for(let j=0;j<4;j++) {
      trails.lineWidth=1.52-j*.25
      trails.globalAlpha=.45-j*.07
      trails.beginPath()
      trails.arc(0,0,248-j*4,-.86+j*.11,.35-j*.09)
      trails.stroke()
    }
    trails.rotate(PI/2)
  }
  const film=new THREE.Mesh(new THREE.PlaneGeometry(11.14,11.14),
    new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(trails.canvas),
      transparent:true,depthWrite:false,fog:false,side:THREE.DoubleSide,forceSinglePass:true}))
  film.rotation.x=PI/2
  main.add(film)
  const tail=new Masonry()
  tail.bar(-.82,0,.82,0,0,.086,.068,ink)
  tail.bar(0,-.82,0,.82,0,.086,.068,ink)
  const rudder=tail.mesh(heli)
  rudder.position.set(-6.31,1.01,.26)
  const panel=new Masonry()
  panel.box(0,0,0,1.46,1.38,.074,paint,.021)
  panel.box(0,.218,.039,1.08,.65,.012,'#424242',.043)
  panel.box(0,-.49,.044,1.46,.038,.012,'#848484')
  panel.box(.49,-.19,.061,.209,.041,.051,'#888888')
  const door=panel.mesh(heli)
  door.material.fog=false
  const line=new THREE.Mesh(new THREE.CylinderGeometry(.02,.02,1,8),
    new THREE.MeshBasicMaterial({color:0x141414}))
  parent.add(line)
  const anchor=new THREE.Vector3()
  const hover=new THREE.Vector3(...cabin)
  // Reuse the actual hull and rotor meshes as a moving ink silhouette.
  // The deck clips the projection at its parapets and hides it from the
  // reflected camera below. A small thickness keeps normal matrices valid.
  const projection=new THREE.Matrix4().set(
    1,.53,0,0,
    0,.0001,0,.006,
    0,1.58,1,0,
    0,0,0,1,
  )
  // Compress the shadow around the aircraft origin, leaving the entry
  // lane and moving actor silhouettes readable as the blades sweep by.
  const cast=new THREE.Matrix4()
  const footprint=new THREE.Vector3(.56,.48,.56)
  const mask=new THREE.MeshBasicNodeMaterial({color:0x555555,side:THREE.DoubleSide,alphaTest:.5})
  mask.opacityNode=positionWorld.x.abs().lessThan(maps[0].bounds[0])
    .and(positionWorld.z.abs().lessThan(maps[0].bounds[1])).and(cameraPosition.y.greaterThan(0)).select(1,0)
  const shadows=heli.children.map(part=>{
    const mark=new THREE.Mesh(part.geometry,mask)
    mark.matrixAutoUpdate=false
    parent.add(mark)
    return mark
  })
  // Keep the original skyline orbit outside arrivals. The rotor clock
  // joins real-time choreography continuously while the world slows.
  let age=0, lastTime=0, spin=0, bearing=0
  animate.push((time,cues=[])=>{
    const t=cues.find(c=>c.entry.key==='heli')?.age ?? 0
    const approach=ramp(t,0,2.18)
    const leave=ramp(t,5.58,8)
    const dock=approach-leave
    // Keep the tail inside the alley between the side towers even on
    // the outer turn, with the same starting silhouette over the roof.
    const radius=10.5, a=time*.213-1.04
    heli.position.set(radius*sin(a)+.29,13.19+.75*sin(a*2.5)+.063*sin(time*4),-20.44+2*cos(a))
      .lerp(hover,dock)
    // Keep a continuous heading through the ±π seam on the orbit.
    const yaw=Math.atan2(2*sin(a),radius*cos(a))+.12
    bearing=t && age && dock<1 ? bearing+Math.atan2(sin(yaw-bearing),cos(yaw-bearing)) : yaw
    heli.rotation.set(.039*sin(a)*(1-dock),bearing*(1-dock),-.043*(1-dock))
    heli.scale.setScalar(mix(1.04,1.15,dock))
    door.position.set(.03-1.452*(ramp(t,2.18,2.47)-ramp(t,3.14,3.69)),0,1.012)
    spin+=t && t>=age ? t-age : time-lastTime
    age=t
    lastTime=time
    main.rotation.set(.276*(1-dock),spin*27,-.065*(1-dock),'ZXY')
    rudder.rotation.z=spin*43
    heli.updateMatrix()
    const length=ramp(t,2.21,3.35)-ramp(t,4.61,5.56)
    line.visible=length>0
    if(line.visible) {
      anchor.set(0,.505,1.59).applyMatrix4(heli.matrix)
      line.scale.y=length*(anchor.y-.018)
      line.position.copy(anchor)
      line.position.y-=line.scale.y*.5
    }
    cast.multiplyMatrices(projection,heli.matrix).scale(footprint)
    shadows.forEach((mark,i)=>{
      const part=heli.children[i]
      part.updateMatrix()
      mark.matrix.multiplyMatrices(cast,part.matrix)
      mark.matrixWorldNeedsUpdate=true
    })
  })
}
