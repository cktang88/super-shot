import * as T from 'three/webgpu'
import { Masonry, patina, paper, paint, randomGenerator, stroke } from './kit.js'
import { glazing } from './glazing.js'

const side=[-1,1], pi=Math.PI
const ivory='#fbf2dc', bright='#fffef9', dark='#1f2935', iron='#4c5965'
const rail='#acb4b9', oak='#92684c', brass='#d7ad6a', cloth='#5c6964'
const ends=[8,-8], berths=[5,2,-1,-4]
const booths=[[1,20],[-1,20],[-1,17],[1,14],[-1,11]]
const mail=[[-1,-10.8],[1,-14.7],[-1,-18.6]]
const parcels=[[1.47,-9.52,1.15,1.44,1.4],[-1.33,-14.07,1.48,1.8,.97],
  [1.37,-17.87,1.4,1.42,.951],[-1.49,-21.85,1.12,1.93,.96]]
const screens=berths.flatMap(z=>side.map(s=>[.26,z+s*1.155,.061,.685,1.23,'glass',.85]))
const windows=side.flatMap(s=>[22,18,16,14,6,-6,-12,-20].map(z=>[s*2.073,z,.045,1.7,1.17,'glass',.88]))

export const entries=[
  {key:'cabin',from:[-1.47,2,0],to:[1.25,2,0],walkStart:2.72},
  {key:'postal',from:[0,-25.6,0],to:[0,-21.8,0],walkStart:2.38},
]

export const map={
  bounds:[2.08,24], start:[0,22.8], stairs:[],
  checkpoints:[['Sleeping car',0,9.65,0],['Mail car',0,-6.48,0]],
  boxes:[
    [-1.552,22.425,.9,1.77,.923],
    [0,0,4.32,49,.12,2.59],
    ...ends.flatMap(z=>side.map(s=>[1.43*s+.26,z,1.39-.52*s,1.28,2.6])),
    ...booths.flatMap(([s,z])=>[
      [1.395*s,z,1.32,.83,.78],
      ...side.map(d=>[1.397*s,z+d*.841,1.35,.66,1.212])]),
    [1.405,17,1.325,2.57,.97],
    [-1.43,14,1.27,1.59,1.49],
    [1.34,11.62,1.47,2.83,.92],
    ...berths.flatMap(z=>[
      [-.933,z+1.5,2.46,.11,2.59],
      [-.964,z-1.022,2.17,.843,2.59],
      ...side.map(s=>[.26,z+s*1.155,.105,.685,.85])]),
    [-.933,-5.5,2.46,.11,2.59],
    ...mail.map(([s,z])=>[1.547*s,z,1.04,3.24,2.59]),
    ...parcels,
  ],
  props:[...screens,...windows],
  spawns:[[-.286,18.6],[.282,16.4],[-.256,14],[.203,11.8],[-.245,9.7],
    [1.06,6],[1.16,4],[1.23,0],[1.22,-3],[1.06,-6],
    [0,-10],[.14,-12],[.16,-14],[0,-17],[.06,-19.2]],
  items:[
    [-1.26,20,'saber',.78,.78,1.51],[1.31,17,'pulse',.97,.97,.22],
    [1.39,11.36,'scatter',.92,.92,-.2],[-.95,5.15,'stream',0,0,1.5],
    [1.34,-18.34,'disc',.951,.951,.11],[.09,-22.96,'maul',0,0,1.59],
    [-1.42,22,'book',.923,.923],[-1.67,22.52,'can',.923,.923],[-1.4,22.98,'mug',.923,.923],
    [-1.37,17,'mug',.78,.78],[1.18,14,'phone',.78,.78],
    [-1.32,11,'can',.78,.78],[1.02,12.24,'shard',.92,.92],
    [-1.18,-14.24,'stapler',.97,.97],[1.2,-17.78,'book',.951,.951],
    [-1.43,-22.02,'mug',.96,.96],
  ],
}

function sign(group,title,x,y,z,w,h,yaw=0) {
  const c=paper(512,96)
  c.fillStyle='#21242a'
  c.fillRect(0,0,512,96)
  c.strokeStyle=brass
  c.lineWidth=4
  c.strokeRect(5,5,502,86)
  c.fillStyle=ivory
  c.font='bold 54px sans-serif'
  c.textAlign='center'
  c.fillText(title,256,67,458)
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:paint(c)}))
  m.position.set(x,y,z)
  m.rotation.y=yaw
  group.add(m)
}

function deck(group,rand) {
  const c=paper(512,4096)
  c.scale(512/4.16,4096/48)
  c.translate(2.08,24)
  c.fillStyle=iron
  c.fillRect(-2.08,-24,4.16,48)
  for(let i=0;i<16;i++) for(let j=0;j<24;j++) {
    const x=i*.26-2.08,z=j*2-24
    c.fillStyle=['#c2ad91','#c7b999','#af9f93','#d2c2a9'][Math.floor(rand()*4)]
    c.fillRect(x+.004,z+.007,.255,1.993)
    for(let k=0;k<8;k++) {
      const a=x+rand()*.26,b=z+rand()
      stroke(c,'#3f35352e',.005,a,b,a+.008,b+.26,a,b+.72)
    }
  }
  for(const z of ends) {
    c.fillStyle=iron
    c.fillRect(-2.08,z-.64,4.16,1.28)
    for(let j=-10;j<11;j++) stroke(c,rail,.016,-.78,z+j*.055,.78,z+j*.055)
  }
  for(const s of side) {
    stroke(c,ivory,.028,s*.565,7.35,s*.565,24)
    stroke(c,dark,.019,s*.617,7.35,s*.617,24)
    stroke(c,brass,.048,s*.66+1.14,-7,s*.66+1.14,7)
  }
  // Feathered contact with the wall, booth bases, beds and postal carts.
  for(const [x,z,w,d,,base] of map.boxes) if(!base) {
    c.fillStyle='#2518201a'
    for(let n=1;n<9;n++)c.fillRect(x-w/2-n*.016,z-d/2-n*.018,w+n*.032,d+n*.036)
  }
  const floor=new T.Mesh(new T.PlaneGeometry(4.16,48),new T.MeshBasicMaterial({map:paint(c)}))
  floor.rotation.x=-pi/2
  group.add(floor)
}

function shell(b,group) {
  b.box(0,2.68,0,4.4,.156,48,ivory)
  for(const s of side) {
    b.box(2.17*s,.43,0,.16,.86,48,oak)
    b.box(2.17*s,2.32,0,.16,.53,48,ivory)
    b.metal.box(2.063*s,.86,0,.102,.047,48,brass)
    b.wood.box(2.074*s,.075,0,.07,.145,48,dark)
    // Continuous ceiling coves and fluorescent tubes.
    for(let i=0;i<4;i++) b.box((1.995-.116*i)*s,2.19+i*.101,0,.215,.34,48,ivory)
    b.metal.box(1.316*s,2.525,0,.338,.145,48,iron)
    for(let i=-11;i<=11;i++) {
      b.box(1.316*s,2.474,i*2,.226,.091,1.896,bright,.033)
      b.metal.box(2.031*s,1.47,i*2-1,.134,1.21,.072,iron)
    }
    for(let i=-12;i<12;i++) {
      const z=2*i+1
      b.box(2.178*s,1.452,z,.174,1.202,.296,ivory,.022)
      b.metal.box(2.057*s,1.45,z+.15,.047,1.187,.045,iron)
      b.metal.box(2.057*s,1.45,z-.15,.047,1.187,.045,iron)
      if(z>8) for(const d of side) for(let j=0;j<3;j++)
        b.box((2.031-j*.019)*s,1.518,z+d*(.197+j*.056),.058,1.121,.07,j%2?oak:brass,.018,1.23)
    }
  }
  for(const z of ends) {
    for(const s of side) {
      b.box(s*1.449+.26,1.31,z,1.412-.52*s,2.62,1.285,ivory)
      for(let j=-4;j<=4;j++) b.box(.52+s*.742,1.135,z+j*.14,.072,2.28,.086,dark,.019)
      for(const d of side) {
        b.wood.box(s*1.43+.26,.477,z+d*.662,1.33-.52*s,.954,.05,oak)
        b.metal.box(.52+s*.767,1.166,z+d*.68,.078,2.342,.081,rail)
        b.metal.box(.52+s*.957,1.127,z+d*.718,.044,1.094,.083,brass,.02)
      }
    }
    b.box(.52,2.434,z,1.55,.349,1.363,iron)
    sign(group,z>0?'02   SLEEPER':'03   POST',.52,2.425,z+.684,1.241,.217)
    sign(group,z>0?'01   DINER':'02   SLEEPER',.52,2.425,z-.684,1.241,.217,pi)
  }
  b.wood.box(0,1.295,24.1,4.255,2.59,.198,oak)
  sign(group,'NIGHT MAIL',0,1.975,23.992,1.52,.298,pi)
}

function cart(b,x,z,w,d,h) {
  b.metal.box(x,h-.032,z,w,.064,d,rail,.025)
  b.box(x,.186,z,w,.071,d,iron,.022)
  for(const s of side) for(const t of side) {
    const a=x+s*(w/2-.066), c=z+t*(d/2-.076)
    b.metal.box(a,h/2,c,.046,h-.06,.046,iron,.018)
    b.ring(a,.084,c,.082,.082,dark,12)
  }
  for(let j=0;j<8;j++) b.box(x,.248+j*.069,z,w*.81,.057,d*.73,j%2?ivory:cloth,.019)
}

function diner(b,group) {
  cart(b,-1.552,22.425,.9,1.77,.923)
  cart(b,-1.43,14,1.27,1.59,1.02)
  b.wood.box(-1.43,1.254,14,1.18,.47,1.25,oak,.079)
  for(const s of side)b.box(-1.43,1.267,14+s*.355,1.208,.483,.06,dark,.02)
  for(const [s,z] of booths) {
    const x=s*1.395
    b.wood.box(x,.718,z,1.32,.113,.83,oak,.029)
    b.box(x,.764,z,1.337,.032,.852,bright,.023)
    b.metal.box(x,.365,z,.14,.679,.16,iron,.02)
    b.metal.box(x,.034,z,.51,.068,.39,rail,.035)
    for(const d of side) {
      const a=z+d*.841
      b.box(x,.232,a,1.19,.395,.547,dark,.083)
      b.box(x,.443,a,1.334,.134,.646,cloth,.064)
      b.box(x,.806,a+d*.204,1.343,.809,.233,cloth,.082,.956)
      b.box(x,1.093,a+d*.202,.91,.221,.254,ivory,.037)
      for(let i=-3;i<4;i++)
        b.box(x+i*.165,.748,a+d*.078,.143,.476,.095,cloth,.04)
      // Napkin and place setting.
      b.box(x-s*.276,.788,z+d*.221,.178,.014,.24,ivory,.012)
      b.metal.box(x-s*.4,.794,z+d*.205,.022,.021,.21,rail,.007)
      b.at(x,.789,z+d*.19,0,()=>{
        const disc=(a,r,y)=>[Math.sin(a)*r,y,Math.cos(a)*r]
        for(let i=0;i<14;i++) {
          const a=i*pi/7,c=(i+1)*pi/7
          b.face([disc(a,.124,0),disc(c,.124,0),disc(c,.157,.032),disc(a,.157,.032)],rail)
          b.face([disc(a,.124,0),disc(c,.124,0),[0,0,0]],bright)
        }
      })
    }
    // A shaded table lamp set against the window.
    const p=s*1.876
    b.metal.box(p,.799,z,.18,.039,.16,brass,.067)
    b.metal.box(p,.967,z,.024,.334,.024,brass)
    b.box(p,1.16,z,.249,.219,.249,ivory,.069,.66)
    b.box(p,1.049,z,.257,.02,.257,brass,.071)
  }
  for(const [z,h,d] of [[17,.97,2.57],[11.62,.92,2.83]]) {
    b.wood.box(1.426,h*.49,z,1.295,h*.98,d-.04,oak,.04)
    b.metal.box(1.385,h-.031,z,1.349,.062,d,rail,.023)
    for(let i=-2;i<=2;i++) b.box(.769,h*.5,z+i*.48,.038,h-.184,.445,ivory)
    for(let j=0;j<12;j++) {
      const y=h+.062+(j%4)*.136
      b.box(1.828,y,z-.789+Math.floor(j/4)*.208,.119,.128,.13,j%2?cloth:iron,.04)
    }
  }
}

function sliding(group,animate,entry,x,z,yaw,travel) {
  const frame=new T.Group()
  frame.position.set(x,0,z)
  frame.rotation.y=yaw
  group.add(frame)
  // Sliding pocket doors. The open compartment leaves a passable gap
  // for the player even when its occupant isn't called into the scene.
  const leaves=side.map(s=>{
    const b=new Masonry()
    b.wood.box(0,1.123,0,.789,2.23,.058,oak,.012)
    b.metal.box(0,1.452,.003,.523,.785,.067,brass,.031)
    b.box(0,1.452,.005,.443,.709,.07,dark,.029)
    b.metal.box(-s*.326,1.084,.037,.031,.35,.067,rail,.012)
    for(const h of [.078,.92,2.128])b.box(0,h,.003,.769,.042,.09,brass)
    return b.mesh(frame)
  })
  const move=(time,cues=[])=>{
    const t=cues.find(c=>c.entry.key===entry.key)?.age ?? 0
    const open=T.MathUtils.smoothstep(t,.94,entry.walkStart-.08)-T.MathUtils.smoothstep(t,4.95,6.8)
    for(let j=0;j<2;j++) leaves[j].position.x=side[j]*(1.196-travel*(1-open))
  }
  animate.push(move)
  move(0)
}

function cabins(b,group,animate) {
  glazing(b,screens,dark,brass)
  for(const z of [-5.5,-2.5,.5,3.5,6.5]) {
    b.wood.box(-.933,1.295,z,2.46,2.59,.11,oak)
    b.box(.257,1.292,z,.145,2.584,.121,iron,.018)
    b.panel(-.83,1.46,z+.058,1.55,1.66,ivory)
  }
  for(const [i,z] of berths.entries()) {
    for(const s of side) b.wood.box(.26,.424,z+s*1.155,.105,.848,.685,oak)
    b.wood.box(.26,2.332,z,.115,.525,2.926,oak)
    b.metal.box(.328,2.241,z,.054,.058,2.951,brass)
    sign(group,'B 0'+(i+1),.329,2.129,z,.47,.121,pi/2)
    for(const h of [.358,1.576]) {
      b.wood.box(-.964,h,z-1.033,2.149,.145,.828,oak,.023)
      b.box(-.964,h+.15,z-1.03,2.121,.18,.788,ivory,.074)
      b.box(-1.065,h+.187,z-1.028,1.157,.18,.804,cloth,.072)
      b.box(-1.827,h+.283,z-1.036,.392,.099,.573,bright,.077,.82)
      for(let j=0;j<5;j++)b.box(-.728+j*.041,h+.282,z-1.021,.014,.012,.772,ivory)
    }
    b.wood.box(-.964,.155,z-1.05,2.116,.31,.81,iron)
    for(let j=0;j<6;j++) b.metal.box(-.21,j*.281+.23,z-.612,.3,.033,.055,rail,.011)
    for(const s of side) b.metal.box(-.21+s*.15,.937,z-.61,.047,1.876,.06,brass,.015)
  }
  sliding(group,animate,entries[0],.361,2,pi/2,.277)
}

function post(b,group,animate,rand) {
  // Sorting racks with folded letters, routed trays and parcel labels.
  for(const [s,z] of mail) b.at(1.547*s,0,z,-pi*.5*s,()=>{
    b.wood.box(0,.418,0,3.16,.836,.882,oak)
    b.metal.box(0,.877,.032,3.24,.118,.983,rail,.018)
    b.wood.box(0,1.747,-.235,3.157,1.647,.27,dark)
    for(let j=0;j<6;j++) {
      const y=1.044+j*.256
      b.wood.box(0,y,.025,3.171,.039,.366,oak)
      for(let k=-5;k<=5;k++) {
        const x=k*.286
        b.wood.box(x+.14,y+.127,.025,.026,.257,.368,oak)
        b.panel(x,y,.213,.134,.031,ivory)
        if(rand()<.54)b.box(x,y+.072,.064,.225,.044+rand()*.079,.277,ivory)
      }
    }
    for(let i=0;i<5;i++) b.box(-1.22+i*.48,.962,.235,.236,.049,.18,ivory)
    b.box(0,2.504,.278,2.994,.063,.149,bright)
  })
  for(const [x,z,w,d,h] of parcels) {
    const n=Math.ceil(h/.48)
    for(let j=0;j<n;j++) for(const s of side) {
      const k=h/n
      b.at(x,k*(j+.5),z+s*d/4,(rand()-.5)*.06,()=>{
        b.box(0,0,0,w-.03,k-.007,d*.492,rand()>.5?'#d5b98c':'#bca281',.024)
        for(const l of side) b.box(l*w*.289,0,0,.066,k-.003,d*.495,iron)
        for(const l of side) {
          b.panel(0,.048,l*d*.25,.32,.171,ivory)
          for(let t=-5;t<6;t++) b.panel(t*.021,.067,l*(d*.25+.003),.009+rand()*.008,.089,dark)
        }
      })
    }
  }
  for(const s of side)b.metal.box(s*1.455,1.291,-24.12,1.31,2.582,.209,iron)
  b.box(0,2.42,-24.081,1.685,.372,.219,dark)
  sign(group,'STAFF ONLY',0,2.427,-23.966,1.19,.226)
  b.box(0,-.055,-25.31,2.26,.106,2.651,iron)
  b.box(0,1.31,-26.56,2.29,2.62,.15,iron)
  for(const s of side)b.box(s*1.1,1.31,-25.32,.12,2.62,2.64,dark)
  b.box(0,2.483,-25.31,2.26,.136,2.651,ivory)
  sliding(group,animate,entries[1],0,-24.01,0,.8)
}

// Stationary carriage coordinates keep physics independent of the trip.
// Near bridge girders and more distant apartment blocks share one speed.
// Long sightlines fade into paper before the periodic seam comes into view.
function trackside(group,animate,rand) {
  const b=new Masonry()
  for(const s of side) {
    for(let j=0;j<8;j++) {
      const z=j*5
      b.at(s*4.6,0,z,-s*pi/2,()=>{
        b.metal.box(0,1,0,.168,5.87,.172,iron)
        b.bar(-.015,-.996,5,3.34,0,.166,.164,iron)
        b.box(2.5,-.241,0,5,.517,.209,iron)
        b.box(2.5,.416,0,5,.087,.154,rail)
      })
      const height=rand()*8+4
      b.at(s*(12+rand()*4),0,z,-s*pi/2,()=>{
        b.box(0,height/2-3,0,4.86,height,3,cloth)
        b.box(0,height-3,0,4.994,.169,3.25,rail)
        for(let i=0;i<height-1;i++) for(let k=-2;k<=2;k++) {
          b.panel(k*.847,i-2.43,1.514,.495,.519,rand()>.46?dark:ivory)
        }
      })
    }
    b.box(s*14,-2.94,17.5,26,.29,40,iron)
  }
  const first=b.mesh(group)
  for(let i=-3;i<2;i++) {
    const part=i?first.clone():first
    if(i) group.add(part)
    animate.push(t=>{part.position.z=(t*11.4)%40+i*40})
  }
}

export function build(scene) {
  const group=new T.Group()
  group.name='Night Mail'
  scene.add(group)
  const {fog,background}=scene
  scene.fog=new T.Fog('#f9edd6',8,39)
  scene.background=new T.Color('#faebcf')
  const b=new Masonry(), rand=randomGenerator(832), animate=[]
  deck(group,rand)
  shell(b,group)
  diner(b,group)
  cabins(b,group,animate)
  post(b,group,animate,rand)
  b.mesh(group,patina())
  trackside(group,animate,rand)
  const key=new T.DirectionalLight('#fffade',2.1)
  key.position.set(-7,9,-3)
  group.add(key,new T.HemisphereLight('#fff5df','#757789',1.69))
  const update=(time,cues)=>{for(const f of animate) f(time,cues)}
  update(0)
  return {update, dispose(){
    scene.remove(group)
    scene.fog=fog
    scene.background=background
    const assets=new Set()
    group.traverse(o=>{
      if(o.geometry) assets.add(o.geometry)
      if(o.material) assets.add(o.material)
      if(o.material?.map) assets.add(o.material.map)
    })
    for(const a of assets) a.dispose()
  }}
}
