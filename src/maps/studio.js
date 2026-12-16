import * as T from 'three/webgpu'
import { Masonry, brush, paint, paper, patina, randomGenerator, stroke, wash } from './kit.js'
import { avenue } from './avenue.js'
import { satchel } from './workday.js'

// Preserve the entire central dance floor. All equipment lives along
// the walls so the first opponent can be seen from any standing mark.
const piano=[-3.26,-6.58,1.58,.69,1.28]
const stool=[-3.26,-5.79,.75,.362,.515]
const bench=[-2.83,6.61,2.85,.56,.46]
const sashes=[-5.25,-1.75,1.75,5.25]
export const map={
  tutorial:true,bounds:[5,7],start:[0,4.5,0],
  boxes:[piano,stool,bench,...sashes.map(z=>[-4.89,z,.22,1.66,.59])],
  props:[],items:[],spawns:[[0,-1.8],[-2,-4.7],[2,-4.7],[0,4.8]],
  waves:[[[0,'pulse',0]]],
}

const ink='#29313a', steel='#61707b', bone='#f1ede2', plaster='#d2d2c9'
const oak='#b99369', trim='#b5bdbf', gold='#b49468'
const half=Math.PI*.5

// Staggered lengths of sprung maple, satin between the boards. Marking
// tape follows the three rehearsal lanes. The cross is the soloist's mark.
function floor(group,rand) {
  const c=paper(1600,2240)
  c.scale(160,160)
  c.translate(5,7)
  c.fillStyle='#736654'
  c.fillRect(-5,-7,10,14)
  for(let i=0;i<80;i++) {
    const z=-7+i*.175
    for(let x=-5-rand()*2;x<5;) {
      const w=1.25+rand()*1.63
      c.fillStyle=['#bca785','#cbb48e','#c6ad84','#c0a683','#bba588'][Math.floor(rand()*5)]
      c.fillRect(x+.003,z+.003,w-.005,.17)
      stroke(c,'#fff1ce80',.005,x,z+.006,x+w,z+.006)
      for(let j=0;j<6;j++) brush(c,x+rand()*w*.66,z+.02+rand()*.14,rand()*w*.36,.008,.001,'#7050361c',rand)
      x+=w
    }
  }
  // Project the west windows and their crossbars onto the deck. Match
  // the footprint of each moving dust volume to the light at the sill.
  c.save()
  c.transform(1,.275,0,1,-5,0)
  for(const z of sashes) for(const depth of [1.19,3.42,5.67]) {
    c.fillStyle='#fff9e681'
    for(const j of [-2,-1,0,1]) c.fillRect(depth,z+j*.779+.048,2.12,.715)
    for(let j=0;j<30;j++)
      brush(c,depth+rand()*1.98,z-1.54+rand()*3,.4,.015,.02,'#ffefd520',rand)
  }
  c.restore()
  for(const s of [-1,1]) {
    c.fillStyle=wash(c,['#0b182d6a','#29354600'],s*5,0,s*4.19,0)
    c.fillRect(s*4, -7, s,14)
    c.fillStyle=wash(c,['#202c447f','#182d4000'],0,s*7,0,s*5.55)
    c.fillRect(-5,s*5.5,10,1.5*s)
  }
  for(const [x,z,w,d] of map.boxes) for(let j=0;j<9;j++) {
    const k=.024*j
    c.fillStyle='#24344812'
    c.fillRect(x-w/2-k,z-d/2-k,w+2*k,d+2*k)
  }
  for(const x of [-2.38,0,2.38]) for(const z of [-4.5,-1.8,.9,3.6]) {
    stroke(c,'#484443',.034,x-.171,z,x+.171,z)
    stroke(c,'#484443',.034,x,z-.171,x,z+.171)
  }
  for(const s of [-1,1]) {
    stroke(c,'#faf5dd',.044,s*1.05,3.58,s*1.05,-1.81,s*.62,-1.81)
    for(let j=0;j<3;j++) stroke(c,'#393431',.046,s*1.23,j+1,s*.87,j+1)
  }
  for(let i=0;i<185;i++) {
    c.save()
    c.translate((rand()-.5)*8,(rand()-.5)*11)
    c.rotate(rand()*Math.PI)
    c.beginPath()
    c.arc(0,0,.065+rand()*.12,.23,1.55)
    c.strokeStyle='#261a0b2b'
    c.lineWidth=.012
    c.stroke()
    c.restore()
  }
  const deck=new T.Mesh(new T.PlaneGeometry(10,14),new T.MeshBasicMaterial({map:paint(c)}))
  deck.rotation.x=-half
  group.add(deck)
}

function sign(group,x,y,z,w,h,words,reverse=false) {
  const c=paper(1024,Math.round(1024*h/w))
  const height=c.canvas.height
  c.fillStyle=ink
  c.fillRect(0,0,1024,height)
  c.fillStyle=bone
  c.textAlign='center'
  c.textBaseline='middle'
  if(words==='01') {
    c.font='900 980px Arial,sans-serif'
    c.fillText('01',488,555,822)
    c.fillRect(106,976,812,9)
    c.font='bold 74px Arial,sans-serif'
    c.fillText('R E H E A R S A L',512,1091,812)
  } else {
    c.font='bold '+Math.floor(height*.7)+'px Arial,sans-serif'
    c.fillText(words,512,height*.54,858)
  }
  const panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:paint(c)}))
  panel.position.set(x,y,z)
  if(reverse) panel.rotation.y=Math.PI
  group.add(panel)
}

function windows(b) {
  b.at(-5,0,0,half,()=>{
    b.box(0,.32,-.125,14,.64,.25,plaster)
    b.box(0,4.57,-.125,14,.86,.25,plaster)
    b.wood.box(0,.65,-.021,14,.065,.29,oak)
    for(const z of sashes) b.at(z,0,0,0,()=>{
      for(const s of [-1,1]) {
        b.box(s*1.65,2.38,-.124,.198,3.54,.25,bone)
        b.metal.box(1.55*s,2.38,-.045,.076,3.54,.126,ink)
      }
      for(const y of [.717,1.83,2.986,4.104]) b.metal.box(0,y,-.045,3.08,.065,.115,ink)
      for(let j=-1;j<=1;j++) b.metal.box(j*.778,2.39,-.061,.045,3.38,.084,ink)
      // Radiator and valves set below the deep windowsill.
      for(let j=-11;j<=11;j++) {
        b.metal.box(j*.067,.327,.138,.049,.453,.155,trim,.018)
      }
      for(const level of [.148,.512]) b.metal.box(0,level,.111,1.64,.065,.074,steel,.024)
      b.metal.box(.803,.075,.112,.032,.15,.032,steel)
    })
  })
}

function accompaniment(b) {
  b.at(piano[0],0,piano[1],0,()=>{
    b.wood.box(0,.622,-.102,1.554,1.207,.406,ink,.03)
    b.wood.box(0,1.25,-.073,1.58,.06,.496,'#182331',.014)
    b.wood.box(0,.984,.103,1.367,.411,.066,steel,.013)
    b.wood.box(0,.678,.201,1.541,.067,.276,ink,.012)
    b.wood.box(0,.784,.14,1.355,.026,.118,gold)
    for(const s of [-1,1]) {
      b.wood.box(.749*s,.442,.205,.079,.854,.254,ink,.012)
      b.wood.box(.748*s,.068,.201,.082,.071,.292,steel)
      b.metal.box(.068*s,.053,.175,.046,.035,.137,gold,.013)
      b.panel(.118*s,.997,.14,.225,.312,bone)
      for(let j=0;j<5;j++) for(let n=0;n<5;n++)
        b.panel(.118*s,.887+j*.057+n*.005,.142,.189,.002,steel)
    }
    for(let i=0;i<52;i++) {
      const x=(i-25.5)*.0265
      b.box(x,.722,.23,.024,.024,.19,bone)
      if(i!==51 && ![1,4].includes(i%7)) b.box(x+.013,.746,.2,.016,.024,.106,ink)
    }
    b.wood.box(0,.462,.79,.75,.102,.362,'#3a3e46',.032)
    for(const s of [-1,1]) for(const k of [-1,1])
      b.wood.box(s*.319,.207,.79+k*.124,.047,.43,.047,ink,.009)
  })
}

function fitOut(b) {
  for(const s of [-1,1]) {
    b.box(0,2.475,-s*7.12,10.48,4.95,.242,plaster)
    b.wood.box(0,.058,s*6.969,10,.116,.058,ink)
    b.at(s*4.258,3.643,-6.81,-s*.31,()=>{
      b.box(0,0,0,.393,.593,.26,ink,.042)
      for(const [y,r] of [[-.096,.135],[.155,.062]]) {
        b.ring(0,y,.135,r,r,steel,24)
        b.ring(0,y,.137,r*.84,r*.84,ink,24)
        b.ring(0,y,.138,r*.31,r*.31,steel,16)
      }
    })
    for(const x of [1.37,3.91]) b.box(s*x,2.491,-6.938,.081,4.982,.122,steel)
    if(s>0) b.wood.box(0,2.197,s*6.942,2.98,.079,.107,oak)
  }
  b.at(5,0,0,-half,()=>{
    b.box(0,2.5,-.11,14,5,.22,plaster)
    b.wood.box(0,.062,.022,14,.124,.043,ink)
    for(let i=-6;i<=6;i++) {
      for(let j=-5;j<=5;j++) b.wood.box(i+j*.078,2.87,.045,.058,2.19,.078,oak)
      b.metal.box(i,.89,.083,.045,.311,.148,steel)
      for(const y of [.821,1.071]) b.metal.box(i,y,.143,.044,.18,.041,steel)
    }
    for(const y of [.892,1.15]) b.wood.box(0,y,.151,12.57,.047,.047,oak,.017)
  })
  // Double exit doors and changing bench behind the player.
  for(const s of [-1,1]) {
    b.box(s*.514,1.084,6.924,1.009,2.168,.152,steel)
    b.metal.box(s*.177,1.513,6.834,.192,.725,.042,ink)
    b.metal.box(s*.514,.99,6.783,.882,.056,.069,trim)
    b.metal.box(s*.514,.156,6.831,.91,.225,.032,trim)
    b.metal.box(bench[0]+s*1.211,.19,bench[1],.046,.38,.515,ink)
  }
  b.wood.box(bench[0],.42,bench[1],2.85,.08,.56,oak,.03)
  satchel(b,-3.59,.46,6.61,-.14)
  // Analog rehearsal clock, left of center.
  b.ring(-1.98,3.21,-6.948,.309,.309,ink)
  b.ring(-1.98,3.21,-6.944,.284,.284,bone)
  for(let j=0;j<12;j++) {
    const a=j*Math.PI/6
    b.bar(-1.98+.207*Math.sin(a),3.21+.207*Math.cos(a),-1.98+.267*Math.sin(a),3.21+.267*Math.cos(a),-6.94,.016,0,ink)
  }
  b.bar(-2.119,3.281,-1.98,3.21,-6.936,.027,0,ink)
  b.bar(-1.98,3.21,-1.778,3.326,-6.935,.018,0,ink)
}

function rafters(b) {
  b.box(0,5,0,10,.15,14,plaster)
  for(const s of [-1,1]) {
    b.metal.box(s*2.44,4.833,0,.123,.173,14,steel)
    for(const x of [3.84,4.11]) b.metal.box(s*x,4.511,0,.096,.085,14,steel,.026)
  }
  for(let j=-2;j<=2;j++) {
    const z=j*2.89
    b.metal.box(0,4.737,z,10,.269,.147,steel)
    b.metal.box(0,4.573,z,10,.057,.267,ink)
    for(const s of [-1,1]) {
      for(const dx of [-1,1]) b.metal.box(s*2.27+.8*dx,4.386,z,.017,.324,.017,steel)
      b.box(s*2.27,4.214,z,2.06,.075,.161,ink)
      b.box(s*2.27,4.156,z,2,.041,.102,'#ffffff')
    }
  }
}

export function build(scene) {
  const group=new T.Group()
  group.name='Rehearsal'
  const {background,fog}=scene
  scene.add(group)
  scene.background=new T.Color('#f6f4ea')
  scene.fog=new T.Fog('#e0e4e0',13,77)
  avenue(group,'studio')
  floor(group,randomGenerator(39857))
  const b=new Masonry()
  windows(b)
  rafters(b)
  fitOut(b)
  accompaniment(b)
  sign(group,2.65,2.45,-6.918,2.216,2.65,'01')
  sign(group,0,2.556,6.936,1.08,.348,'EXIT',true)
  b.mesh(group,patina())
  return {
    update(){},
    dispose() {
      group.removeFromParent()
      scene.background=background
      scene.fog=fog
      const resources=new Set()
      group.traverse(item=>{
        if(item.geometry) resources.add(item.geometry)
        if(item.material) resources.add(item.material)
        if(item.material?.map) resources.add(item.material.map)
      })
      for(const entry of resources) entry.dispose()
    },
  }
}
