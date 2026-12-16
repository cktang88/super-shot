// Wall clock during a reinforcement cue. The train and the platform gate
// occupy different planes. Keep both apertures clear until the runner is
// out on the concourse, including a trailing boot and a carried object.
import * as T from 'three/webgpu'
import { carDeck, drawTrain, doorLeaf, doorway } from './railcar.js'
import { Masonry } from './kit.js'

const turn=Math.PI/2
const smooth=T.MathUtils.smoothstep
const sides=[-1,1]
const amber='#e4bd58', dark='#314555', silver='#a7b8be'

// Place the service edge in the same local frame as the sliding door.
// A car is 3 m wide. The sill projects 35 mm past its side skin.
export const entries=[
  {key:'local',from:[-17.91,13.12,0],to:[-13.3,13.12,0],walkStart:2.29},
  {key:'express',from:[2.35,-21.86,3.6],to:[2.35,-16,3.6],walkStart:2.16},
]

function sill(b,depth) {
  const reach=depth-1.59
  b.box(0,-.136,depth-reach/2+.05,1.93,.272,reach+.1,dark)
  b.box(0,-.072,depth-reach/2+.05,1.91,.136,reach+.09,silver)
  b.box(0,-.011,1.87,1.875,.03,.486,amber)
  for(const s of sides) {
    // Fixed return rails flank the platform extension.
    b.at(s*.918,0,1.59,-turn,()=>{
      b.box(reach/2,.093,0,reach,.186,.076,dark)
      b.box(0,.538,0,.068,1.076,.063,dark)
      for(const y of [.428,.724,1.022])b.box(reach/2,y,0,reach,.059,.071,silver)
      b.box(reach,.56,0,.121,1.12,.123,dark)
    })
    for(let j=0;j<7;j++) for(let k=0;k<3;k++)
      b.box(s*(.065+j*.125),.007,1.726+.139*k,.043,.012,.046,'#a7853b')
  }
}

function boardingTrain() {
  const train=new T.Group(), body=new Masonry()
  drawTrain(body,3,true)
  body.mesh(train).position.set(-doorway,-carDeck,0)
  return train
}

function berth(parent,animate,train,entry) {
  const [x,z,y]=entry.from
  const local=entry.key==='local'
  const depth=local?2.472:3.4
  const station=new T.Group(), deck=new Masonry()
  station.rotation.y=local?turn:0
  station.position.set(local?x-.63:x,y,local?z:z-.63)
  station.add(train)
  parent.add(station)
  sill(deck,depth)
  deck.mesh(station)
  // Narrow strips on the frame stay visible at a glancing angle.
  const strips=new Masonry()
  for(const s of sides){
    for(let j=0;j<6;j++)strips.box(.816*s,1.01+.145*j,1.524,.041,.117,.021,'#ffffff')
    strips.box(s*.918,1.124,depth,.086,.036,.121,'#ffffff')
  }
  const signal=strips.mesh(station)
  const leaves=sides.map(s=>{
    const panel=new Masonry(), rail=new Masonry()
    doorLeaf(panel,s)
    for(const h of [.114,.519,1])rail.box(s*.445,h,depth,.875,h<.2?.19:.071,.067,silver)
    rail.box(s*.03,.534,depth,.053,1.048,.069,dark)
    rail.box(s*.03,.912,depth+.039,.052,.142,.02,amber)
    const leaf=panel.mesh(station)
    leaf.position.y=-carDeck
    return {s,leaf,gate:rail.mesh(station)}
  })
  animate.push((time,cues=[])=>{
    const cue=cues.find(c=>c.entry.key===entry.key)
    const a=cue?.age ?? -1
    const open=smooth(a,.81,2.04)-smooth(a,4.45,5.72)
    signal.visible=a>=0 && a<5.72
    if(signal.visible) {
      const inTransit=a<1.96 || a>4.21
      signal.material.color.set(inTransit?0xffac34:0x62ffc4)
        .multiplyScalar(inTransit?1.2+1.16*Math.cos(a*14)**2:1.74)
    }
    for(const {s,leaf,gate} of leaves) {
      leaf.position.x=s*.786*open
      leaf.position.z=.169*Math.min(open*4,1)
      gate.position.x=s*.854*open
    }
  })
}

export function boardingTrains(group,animate) {
  const train=boardingTrain()
  for(const entry of entries)berth(group,animate,train.clone(),entry)
}
