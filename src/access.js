import { Group } from 'three/webgpu'
import { Masonry, patina } from './arena.js'

const steel='#586576', bright='#b4c2c4', ink='#253140', dark='#171e28', white='#ffeed3'
const work='#dfa553', transit='#406963'
const turn=Math.PI/2
const ease=(x,a,b)=>{ const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t) }

// Both the rider and the cage use the same final approach to the landing.
// Full stop before the doors unlock. Park below the sill once the gate is shut.
const hoistY=t=>-2.85*(1-ease(t,0,2.14)+ease(t,6,8))
export const outdoorEntries=[
  [{key:'stairwell',from:[12.25,5.5,0],to:[7.45,5.5,0],walkStart:2.02}],
  [{key:'stationLift',from:[-11.25,-9.5,0],to:[-8.15,-9.5,0],walkStart:2.43},
   {key:'concourse',from:[11.25,7.9,0],to:[7.35,7.9,0],walkStart:1.96}],
  [{key:'hoist',from:[-14.15,4.5,0],to:[-9,4.5,0],walkStart:2.88,
    sample(age){return {x:-14.15,z:4.5,y:hoistY(age),yaw:turn,visible:true}}},
   {key:'loading',from:[14.25,4.5,0],to:[7.1,4.5,0],walkStart:2.02}],
]

// Open the railing and foundation exactly where the sill crosses the edge.
// For the east face local +X points south, for west it points north.
export function railGap(index,side) {
  const e=outdoorEntries[index].find(e=>Math.sign(e.from[0])===side)
  if(!e) return
  const centre=side*e.from[1], radius=index===2?1.13:1.05
  return [centre-radius,centre+radius]
}

function stripes(b,y,z,width) {
  b.panel(0,y,z,width,.102,ink)
  for(let i=0;i<Math.floor(width/.18);i++) {
    const x=-width/2+i*.18
    b.bar(x+.038,y-.047,x+.119,y+.047,z+.005,.07,0,work)
  }
}

// A recessed landing, back wall, kick rail, scuffed side returns and a
// shadowed soffit give real depth behind the animated door leaves.
function landing(b,key) {
  const lift=key==='stationLift', depot=key==='loading'
  const rail=lift || key==='concourse'
  const trim=rail ? transit : depot ? work : steel
  b.box(0,-13.92,-1.318,2.71,27.8,2.51,steel)
  b.box(0,-.063,-1.24,2.63,.129,2.55,ink)
  b.metal.box(0,.006,-.14,2.18,.011,.306,bright)
  for(let i=0;i<4;i++) b.metal.box(0,.013,-.23+i*.054,2.11,.004,.014,ink)
  b.box(0,1.26,-2.46,2.66,2.53,.18,ink)
  b.panel(0,1.18,-2.365,2.46,2.34,lift ? steel : dark)
  b.metal.box(0,.913,-2.307,2.29,.052,.048,bright)
  for(const s of [-1,1]){
    b.box(s*1.231,1.24,-1.29,.2,2.5,2.49,rail ? transit : steel)
    b.metal.box(s*1.11,.129,-1.29,.077,.23,2.33,ink)
    b.metal.box(s*1.087,1.177,-.129,.21,2.37,.24,ink)
    b.metal.box(s*1.075,1.173,-.033,.127,2.356,.115,bright,.012)
    for(let i=0;i<6;i++) b.panel(s*1.074,.21+i*.37,.028,.026,.026,steel)
    if(depot) for(let i=0;i<5;i++) b.bar(s*1.023,.18+i*.262,s*1.127,.322+i*.262,.029,.065,0,ink)
  }
  b.box(0,2.49,-1.19,2.73,.29,2.59,ink)
  b.box(0,2.334,-1.59,1.44,.04,.256,white)
  b.box(0,2.743,-1.2,2.85,.354,2.77,steel)
  b.metal.box(0,2.974,-1.18,3.01,.127,2.928,bright)
  b.box(0,2.489,-.005,2.762,.354,.401,trim)
  if(rail) {
    if(lift) for(const s of [-1,1]){
      b.metal.box(s*1.62,1.186,-.15,.901,2.372,.213,transit)
      b.metal.box(s*1.62,1.186,-.546,.901,2.372,.202,transit)
      b.metal.box(s*2.042,1.186,-.345,.089,2.372,.254,steel)
      b.metal.box(s*1.633,2.469,-.345,.978,.211,.666,steel)
    }
    b.metal.box(0,3.234,-1.21,2.5,.4,2.17,transit)
    b.metal.box(0,3.46,-1.21,2.71,.096,2.32,ink)
    for(let j=-4;j<=4;j++) b.metal.box(j*.27,3.23,-.11,.053,.39,.034,bright)
    // White directional arrows, dark station band and fascia strip.
    b.panel(0,2.49,.202,1.11,.311,ink)
    for(const s of [-1,1]) {
      const x=s*.176, sign=lift ? s : 1
      for(const k of [-1,1]) b.bar(x,2.49+sign*.07,x+k*.084,2.49-sign*.023,.213,.031,0,white)
      b.bar(x,2.49+sign*.06,x,2.49-sign*.091,.213,.028,0,white)
    }
  } else {
    for(let i=0;i<4;i++) b.metal.box(0,2.697+.055*i,.191,2.71,.026,.106,ink)
    if(depot) stripes(b,2.477,.2,2.53)
    else for(let i=0;i<5;i++) b.bar(-.28+i*.104,2.422+i*.028,-.177+i*.104,2.422+i*.028,.202,.036,.018,white)
  }
}

function pair(group,key,texture) {
  const slide=key==='stationLift', street=key==='concourse'
  return [-1,1].map(s=>{
    const b=new Masonry(), x=-s*.499, tint=street ? transit : slide ? '#91a6ab' : '#667588'
    b.metal.box(x,1.159,0,.996,2.305,.078,tint,.012)
    b.metal.box(x,.126,.046,.947,.194,.02,steel)
    b.metal.box(2*x,1.158,.023,.021,2.31,.058,ink)
    if(slide) {
      for(let i=0;i<4;i++) b.panel(x,.19+i*.044,.059,.74,.012,ink)
      b.panel(x,1.66,.048,.403,.697,steel)
      b.panel(x,1.66,.055,.372,.661,ink)
      b.panel(x,1.66,.061,.275,.598,dark)
    } else {
      const w=street ? .716 : .413
      b.metal.box(x,1.648,.049,w,.792,.028,bright)
      b.panel(x,1.648,.067,w-.078,.717,ink)
      b.panel(x,1.648,.072,w-.117,.664,dark)
      b.metal.box(x,1.049,.087,.786,.07,.061,bright,.013)
      for(const sign of [-1,1]) b.metal.box(x+sign*.352,1.053,.064,.096,.14,.05,steel)
      if(street) for(let k=-2;k<=2;k++) b.metal.box(x+k*.113,1.646,.083,.022,.73,.018,steel)
      for(const y of [.21,1.15,2.084]) b.metal.box(0,y,.019,.044,.139,.048,bright)
    }
    const panel=b.mesh(group,texture)
    // Doors pivot inward into the recess, never sweeping the player lane.
    panel.position.set(s,-0.002,slide ? -.36 : -.226)
    return fraction=>{
      if(slide) panel.position.x=s*(1+fraction*.944)
      else panel.rotation.y=-s*fraction*turn
    }
  })
}

// A rack-and-pinion cage rides a lattice mast. The fixed landing bars
// retract only once the floor meets the deck. Side fences and the rear
// screen travel with the rider, the tower and guide shoes stay legible.
function hoist(group,frame,texture) {
  const b=new Masonry()
  for(const s of [-1,1]){
    frame.metal.box(s*1.028,1.551,-.091,.161,3.16,.19,work)
    frame.metal.box(s*1.029,1.509,-.003,.053,2.973,.038,steel)
    for(const z of [-3.25,-2.71]) frame.metal.box(s*.437,-10.92,z,.094,33.67,.094,steel)
    for(let i=-21;i<5;i++) {
      if(s<0) frame.metal.box(0,i+.39,-2.706,.92,.072,.113,steel)
      frame.metal.bar(s*.437,i+.39,-s*.437,i+1.39,-2.692,.051,.064,steel)
    }
    b.metal.box(s*.906,.94,-1.377,.078,.062,2.2,work)
    b.metal.box(s*.887,1.217,-1.384,.064,2.405,2.127,steel)
    for(const z of [-2.51,-.274]) b.metal.box(s*.877,1.22,z,.115,2.486,.119,work)
    for(let j=-5;j<=5;j++) b.metal.box(s*.928,1.36,j*.196-1.383,.024,1.879,.031,work)
    b.metal.box(s*.906,.236,-1.384,.082,.492,2.18,work)
    b.metal.box(s*.906,2.664,-1.384,.062,.517,.075,steel)
    b.metal.box(s*.906,2.926,-1.384,.062,.076,2.175,steel)
    frame.metal.box(s*1.07,-14.01,-1.404,.14,28.12,2.955,ink)
  }
  for(let i=0;i<21;i++) b.metal.box((i-10)*.081,1.29,-2.397,.017,2.296,.021,bright)
  for(let i=0;i<5;i++) b.metal.box(0,.34+i*.41,-2.375,1.721,.017,.02,bright)
  b.metal.box(0,.26,-2.451,1.731,.476,.067,work)
  b.metal.box(0,-.081,-1.346,1.89,.161,2.53,ink)
  b.metal.box(0,2.396,-1.39,1.853,.169,2.361,steel)
  b.metal.box(0,2.606,-2.157,1.341,.298,.617,ink)
  b.metal.box(0,2.29,-.266,1.85,.231,.117,work)
  b.metal.box(0,2.173,-1.501,.931,.064,.184,white)
  frame.metal.box(0,3.116,-.086,2.221,.225,.216,steel)
  stripes(frame,3.11,.03,2.08)
  const cage=b.mesh(group,texture)
  const gate=new Masonry()
  for(let j=-8;j<=8;j++) gate.metal.box(j*.11,.52,-.102,.027,1.04,.041,steel)
  for(const y of [.079,.558,1.041]) gate.metal.box(0,y,-.099,1.973,.098,.096,work)
  stripes(gate,1.041,-.048,1.947)
  const leaf=gate.mesh(group,texture)
  return (f,t)=>{
    cage.position.y=hoistY(t)
    leaf.position.y=2.017*f
  }
}

// The shutter coils inside the hood. Rendering only the curtain below
// the lip avoids stretching the slats as the bottom rail rises.
function roller(group,texture) {
  const b=new Masonry(), pitch=.1
  b.metal.box(0,.045,-.186,2.014,.09,.062,ink)
  stripes(b,.052,-.15,1.97)
  const count=23, per=b.indices.length
  for(let i=0;i<count;i++){
    b.metal.box(0,.135+pitch*i,-.19,1.998,.097,.052,i%2 ? '#859398' : '#8c9a9c')
    b.metal.box(0,.157+pitch*i,-.163,1.998,.021,.021,bright)
  }
  const curtain=b.mesh(group,texture), perSlat=(b.indices.length-per)/count
  return fraction=>{
    curtain.position.y=2.196*fraction
    const visible=Math.min(count,Math.ceil((2.327-curtain.position.y)/pitch))
    curtain.geometry.setDrawRange(0,per+perSlat*visible)
  }
}

export function buildAccess(parent,index,animate) {
  const texture=patina()
  for(const e of outdoorEntries[index]) {
    const {key,from,walkStart}=e
    const group=new Group()
    group.name=key
    parent.add(group)
    const side=Math.sign(from[0])
    group.position.set(side*[11,10,13][index],0,from[1])
    group.rotation.y=-side*turn
    const frame=new Masonry(), cage=key==='hoist'
    let move
    if(cage) move=hoist(group,frame,texture)
    else {
      landing(frame,key)
      if(key==='loading') move=roller(group,texture)
      else {
        const leaves=pair(group,key,texture)
        move=f=>leaves.forEach(update=>update(f))
      }
    }
    const panel=new Masonry()
    panel.box(0,cage?3.31:2.71,cage?-.091:.206,.386,.068,.067,white,.016)
    const lamp=panel.mesh(group)
    frame.mesh(group,texture)
    const update=(time,cues=[])=>{
      const t=cues.find(c=>c.entry.key===key)?.age ?? 0
      const open=ease(t,cage?2.14:walkStart-1.14,walkStart)
      const close=ease(t,4.98,cage?5.91:6.32)
      move(open-close,t)
      lamp.visible=t>0 && t<5.89 && (open>.9 || t%.52<.338)
    }
    update(0)
    animate.push(update)
  }
}
