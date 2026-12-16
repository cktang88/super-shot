import * as T from 'three/webgpu'
import { Masonry } from './kit.js'

const ink='#182432', dark='#384552', brass='#d2a56a', pearl='#f8efe1'
const sides=[-1,1]
const ease=T.MathUtils.smoothstep

// Local wall plane is z=0, positive z looks out into the building.
// Center-opening cars store both leaves behind the landing wall. The two
// office entrances instead swing inwards into a clear strip of floor.
export function foyer(parent,b,texture,entry,x,z,{lift=false,bank=false,yaw=0}={}) {
  const y=entry.from[2], trim=bank ? brass : '#c8d6d7'
  const half=lift ? .69 : .87, height=2.36
  const frame=new T.Group()
  frame.position.set(x,y,z)
  frame.rotation.y=yaw
  parent.add(frame)
  b.at(x,y,z,yaw,()=>{
    // Return jamb, sill, two inset tracks and a shadow line under the head.
    b.metal.box(0,2.52,-.14,2*half+.3,.32,.38,ink)
    b.metal.panel(0,2.4,.052,2*half+.26,.035,trim)
    b.metal.box(0,.005,-.11,2*half,.01,.41,dark)
    for(const s of sides) {
      b.metal.box((half+.065)*s,1.18,-.04,.13,2.36,.19,ink)
      b.metal.box((half+.025)*s,1.18,.059,.026,2.36,.026,trim)
      b.metal.box(0,.012,-.07+s*.067,2*half,.006,.027,trim)
      if(lift) {
        // Doors slip *behind* the jamb, leaving the front trim in place.
        b.metal.box((half+.33)*s,1.36,-.046,.66,2.72,.104,dark)
        b.metal.panel((half+.38)*s,1.34,.01,.49,2.47,bank?'#95836f':'#97a7b7',.55)
      } else {
        b.metal.box(s*.475,2.56,.066,.75,.096,.13,dark)
        for(const h of [.22,1.25,2.17]) b.metal.box(s*half,h,-.175,.036,.154,.041,trim)
      }
    }

    if(lift || bank) {
      // A recessed cabin, or the private office behind the vault corridor.
      const depth=lift?2.22:3.14
      b.box(0,-.047,-depth/2-.22,2.28,.092,depth,ink)
      b.box(0,2.56,-depth/2-.22,2.28,.12,depth,ink)
      b.box(0,2.48,-depth/2-.24,1.65,.045,depth*.69,pearl)
      b.box(0,1.25,-depth-.25,2.3,2.52,.12,dark)
      for(const s of sides) {
        b.box(s*1.11,1.25,-depth/2-.22,.096,2.52,depth,ink)
        b.metal.box(s*.938,1.25,-.344,.302,2.5,.094,dark)
        b.metal.box(s*.793,1.25,-.402,.026,2.5,.02,pearl)
        b.metal.box(s*.971,.93,-depth/2-.28,.038,.044,depth*.81,trim)
        for(const a of [.25,.75]) b.metal.box(s*1.016,.916,-depth*a-.28,.104,.032,.031,dark)
      }
      if(lift) {
        for(let i=-2;i<=2;i++) {
          b.metal.panel(i*.426,1.25,-depth-.168,.414,2.39,bank?'#ae977a':'#9baebd',.38)
          b.metal.panel(i*.426+.194,1.25,-depth-.161,.016,2.39,trim,.43)
        }
        b.metal.box(0,.91,-depth-.069,1.98,.054,.048,trim,.01)
        b.metal.box(1.031,1.11,.032,.14,.339,.05,ink)
        for(const s of sides) b.metal.ring(1.031,1.11+s*.063,.063,.037,.011,trim,16)
      } else {
        // Numbered deposit boxes, with inset doors and brass catches.
        for(let i=-3;i<=3;i++) for(let j=0;j<10;j++) {
          b.metal.panel(i*.298,.2+j*.234,-depth-.16,.285,.223,'#827f7a',.65)
          b.metal.panel(i*.298-.088,.2+j*.234,-depth-.147,.043,.032,brass)
        }
      }
    }
  })
  const signal=new Masonry()
  for(const s of sides) {
    if(lift) signal.bar(s*.088,2.57,0,2.49,.067,.039,.012,pearl)
    else signal.panel(s*.071,2.488,.053,.114,.036,pearl)
  }
  const light=signal.mesh(frame)
  light.material.toneMapped=false
  const leaves=sides.map(s=>{
    const door=new Masonry()
    door.metal.box(0,1.18,0,half-.006,2.35,.068,ink,.009)
    if(lift) {
      door.metal.panel(0,1.18,.036,half-.019,2.33,bank?'#ac9d8c':'#bdc9d5',.51)
      for(const dx of [-.27,.22]) door.metal.panel(s*dx,1.18,.039,.019,2.33,pearl,.49)
    } else {
      door.wood.box(0,1.18,.039,half-.065,2.31,.023,bank?'#775849':'#ae8159')
      for(const h of [.17,2.21]) door.metal.panel(0,h,.052,half-.064,.017,trim)
      for(const h of [.82,1.37]) door.metal.box(-s*.297,h,.09,.046,.04,.096,dark)
      door.metal.box(-s*.297,1.095,.143,.036,.62,.038,trim,.009)
      door.metal.panel(s*.044,1.68,.054,.36,.12,ink)
      for(const h of [1.66,1.70]) door.metal.panel(s*.044,h,.055,h<1.68?.16:.26,.012,trim)
    }
    const pivot=new T.Group()
    frame.add(pivot)
    const panel=door.mesh(parent,texture)
    pivot.add(panel)
    panel.position.x=(lift?1:-1)*s*half/2
    pivot.position.z=lift?-.205:-.185
    if(!lift) pivot.position.x=s*half
    return {s,pivot}
  })
  return (_,cues=[])=>{
    const t=cues.find(c=>c.entry.key===entry.key)?.age ?? 0
    const open=ease(t,.58,lift?1.99:1.74)*(1-ease(t,5.14,lift?6.76:7.41))
    const glow=ease(t,0,.21)*(1-ease(t,5.15,5.41))
    light.material.color.setRGB(.155+glow*4,.17+glow*1.84,.19+glow*.42)
    for(const {s,pivot} of leaves) {
      if(lift) pivot.position.x=open*s*half
      else pivot.rotation.y=-s*open*1.54
    }
  }
}
