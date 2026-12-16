import * as T from 'three/webgpu'
import { Masonry, paint, paper, patina, randomGenerator, stroke, brush, wash } from './kit.js'
import { glazing } from './glazing.js'
import { foyer } from './foyer.js'

const level=3.6, sides=[-1,1], {PI,sin,cos}=Math
const ink='#252435', black='#161827', iron='#545968', brass='#bd925f'
const wood='#af8d68', light='#ffe8bb', cream='#dbcebb', plaster='#bbb6af'
const velvet='#46323e', ochre='#d2a374'
const gallery=[
  [0,-11.5,20,9,.4,3.2],
  ...sides.map(s=>[s*5.15,-3.5,2.5,7,.4,3.2]),
  [0,1.2,12.8,2.4,.4,3.2],
]
const pinRails=sides.map(s=>[s*6.335,-2.39,.086,9.54,1.1,level])
const stairs=sides.map(s=>[s*8.2,-3.5,3.6,7,level,'-z'])
const rooms=sides.flatMap(s=>[
  [s*2.4,8.15,.2,5.3,3.3], [s*2.4,14.6,.2,2.8,3.3],
  [s*4.18,5.6,3.36,.2,3.3],[s*9.09,5.6,1.82,.2,3.3],
])
const flats=[
  [-.96,6.18,2.64,.29,3.21],
  [2.38,-.71,2.5,.3,2.93],[3.48,-1.84,.3,1.96,2.93],
  [-1.95,-4,3.24,.29,2.93],
  [-2.52,-10.8,.25,4.46,3.18],[3.12,-9.06,4.91,.29,3.18],
  [1.13,-9.26,.29,3.4,2.7,level],[-3.68,-12.4,3.98,.29,2.7,level],
]
const trunks=[
  [-1.73,13.99,.93,2.07,.84],[1.77,13.95,.85,1.95,.75],
  [-5.72,10.49,2.55,.75,.92],[5.99,11.63,1.18,2.65,1.37],
  [3.81,3.7,1.93,.91,1.19],[-4.97,-1.56,1.8,1.34,.86],
  [1.91,-5.71,2.63,1.15,.99],[-6.25,-10.03,1.28,3.75,1.67],
  [-4.92,-8.04,2.1,.95,.98,level],[4.79,-13.07,1.06,2.3,1.15,level],
  [-.92,1.78,1.95,.76,.96,level],
]
const vanities=sides.map(s=>[s*5.76,15.45,5.32,.89,.85])
const panes=[
  ...sides.flatMap(s=>[
    [s*3.99,-3.5,.08,6.94,1.08,'glass',level],
    [s*3.17,2.32,6.26,.08,1.08,'glass',level],
    [s*1.89,-7.08,3.74,.08,1.08,'glass',level],
  ]),
  [0,.08,3.96,.08,1.08,'glass',level],
]
export const entries=[
  {key:'sceneDock',from:[-11.23,3.56,0],to:[-5.82,3.56,0],walkStart:2.07},
  {key:'flyLift',from:[11.22,-10.82,level],to:[4.31,-10.82,level],walkStart:1.92},
]

export const map={
  bounds:[10,16],start:[0,14.5,0],
  checkpoints:[['Stage door',1.37,6.49,0],['Fly stairs',-8.2,1.18,0]],
  boxes:[...gallery,...pinRails,...rooms,...flats,...trunks,...vanities],stairs,
  items:[
    [-1.67,13.33,'mug',.84,.84],[-1.63,14.61,'book',.84,.84],
    [1.74,13.44,'phone',.75,.75],[1.73,14.51,'can',.75,.75],
    [-6.19,10.48,'saber',.92,.92,-1.52],[4.39,15.37,'stapler',.85,.85],
    [7.71,15.32,'mug',.85,.85],[-4.46,15.35,'shard',.85,.85,-.21],
    [4.24,3.79,'stream',1.19,1.19,1.45],[-4.61,-1.47,'disc',.86,.86,-.3],
    [1.41,-5.7,'brick',.99,.99],[-5.34,-7.97,'scatter',4.58,4.58,1.47],
    [-.89,1.76,'lance',4.56,4.56,1.52],[4.65,-13.1,'can',4.75,4.75],
  ],
  props:[...panes,[8.82,8.02,1.09,1.09,1.13,'crate'],[-8.88,13.99,.63,.63,1.08,'vase'],
    [-4.37,-6.09,.64,.64,.92,'core'],[-.11,-14.44,.65,.65,.92,'core',level]],
  spawns:[
    [.42,9.15],[-5.68,12.74],[6.99,8.66],[-6.87,7.31],
    [1.6,2.65],[-2.48,-1.39],[5.36,-4.08],[.35,-7.42],
    [-7.94,-9.23,level],[7.46,-8.48,level],[-1.2,-10.4,level],[2.87,1.29,level],
  ],
}

// Floor paint stays under the clear finish. Tape marks and the circular
// sweep of the revolve locate center stage even from the fly bridge.
function stageFloor(group,rand) {
  const c=paper(1280,2048)
  c.scale(64,64)
  c.translate(10,16)
  c.fillStyle='#544844'
  c.fillRect(-10,-16,20,32)
  for(let i=0;i<128;i++){
    const z=i/4-16
    let x=-10
    while(x<10) {
      const width=x===-10?rand()*3+.3:2.9+rand()*1.28
      const value=150+rand()*25
      c.fillStyle='rgb('+value+','+(value*.938)+','+(value*.853)+')'
      c.fillRect(x+.004,z+.005,width-.008,.24)
      for(let k=0;k<6;k++) {
        const start=x+width*rand(), y=z+.01+rand()*.21
        stroke(c,k%2?'#71493829':'#ffffff35',.008,start,y,Math.min(start+rand()*1.21,x+width),y+.007)
      }
      x+=width
    }
  }
  c.fillStyle='#29253240'
  c.fillRect(-10,-16,20,9)
  c.fillRect(-10,0,20,2.4)
  for(const r of [3.48,3.42,3.37]){
    c.beginPath()
    c.arc(0,-2.04,r,0,2*PI)
    c.lineWidth=.025
    c.strokeStyle='#463632ab'
    c.stroke()
  }
  for(const [x,z] of [[0,-2],[1.4,4.36],[-3.7,2.5],[3.92,-4.1],[-2.12,-6]]) {
    stroke(c,light,.042,x-.18,z,x+.18,z)
    stroke(c,light,.042,x,z-.18,x,z+.18)
  }
  for(const [x,z,r] of [[0,-2,3.2],[1,1,2.2],[0,8,3.1],[0,13,3.4]]) {
    const g=c.createRadialGradient(x,z,0,x,z,r)
    g.addColorStop(0,'#fff6ca94')
    g.addColorStop(.72,'#fff6ca70')
    g.addColorStop(1,'#fff6ca00')
    c.fillStyle=g
    c.fillRect(x-r,z-r,r*2,r*2)
  }
  for(const [x,z,w,d,,y=0] of map.boxes) if(!y) {
    for(let j=0;j<9;j++) {
      const k=.04*j
      c.fillStyle='#19142312'
      c.fillRect(x-w/2-k,z-d/2-k,w+2*k,d+2*k)
    }
  }
  const mesh=new T.Mesh(new T.PlaneGeometry(20,32),new T.MeshBasicMaterial({map:paint(c)}))
  mesh.rotation.x=-PI/2
  group.add(mesh)
}

function print(group,c,x,y,z,w,h,yaw=0) {
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:paint(c)}))
  m.position.set(x,y,z)
  m.rotation.y=yaw
  group.add(m)
}
function plaque(group,text,x,y,z,w,h,yaw=0) {
  const c=paper(768,Math.round(768*h/w))
  c.fillStyle=ink
  c.fillRect(0,0,768,c.canvas.height)
  c.lineWidth=3
  c.strokeStyle=brass
  c.strokeRect(6,6,756,c.canvas.height-12)
  c.textAlign='center'
  c.fillStyle=light
  c.font='bold '+Math.floor(c.canvas.height*.59)+'px sans-serif'
  c.fillText(text,384,c.canvas.height*.73,700)
  print(group,c,x,y,z,w,h,yaw)
}

// The playbill and upper drop show the moon behind a dry dock crane. The
// much wider lower drop is another view across the water, at quay height.
function harbour(group,x,y,z,w,h,poster=false) {
  const lower=h<4 && !poster, rand=randomGenerator(lower?321:39)
  const c=paper(poster?720:2048,poster?1100:Math.round(2048*h/w))
  const {width:W,height:H}=c.canvas
  const horizon=H*(poster?.79:.76)
  c.fillStyle=poster?ink:wash(c,['#7a7980','#dad3c9','#ece2bf'])
  c.fillRect(0,0,W,H)
  if(!lower) {
    c.fillStyle=poster?light:'#fff5da'
    c.beginPath()
    c.arc(W*.56,horizon-305,poster?246:302,0,2*PI)
    c.fill()
  }
  for(let i=0;i<95;i++){
    const u=rand()*W,v=rand()*horizon
    brush(c,u,v,67+rand()*398,2+rand()*9,-.067,i%3?'#efe4cd5b':'#62555f1f',rand)
  }
  // Print each row of rooftops in progressively heavier ink. Lit edges,
  // setbacks and roof tanks interrupt the regular rhythms of factory bays.
  for(let i=0;i<3;i++) {
    const dark=['#93918d','#737173','#484342'][i]
    const body=['#aaa59c','#8b8884','#65605d'][i]
    let u=-52
    while(u<W) {
      const bays=3+Math.floor(rand()*7)
      const unit=8+i*4
      const size=unit*(bays+1)
      const roof=horizon-(.25+.7*rand())*horizon/(1.83+.96*i)
      c.fillStyle=dark
      c.fillRect(u,roof,size+1,horizon-roof)
      c.fillRect(u+3,roof-8,size*.52,11)
      c.fillRect(u-3,roof-1,size+6,4)
      const middle=u+size*.5, cap=rand()
      if(!i && cap<.35) {
        // Stepped crown and tapering aerial above the older warehouses.
        const rise=lower?14:26
        for(let n=1;n<=3;n++){
          const half=size*(.55-.128*n),top=roof-n*rise
          c.fillStyle=dark
          c.fillRect(middle-half,top,half*2,rise+1)
          c.fillStyle=body
          c.fillRect(middle-half*.53,top,half*1.49,rise-2)
          for(let k=0;k<3;k++){
            c.fillStyle='#dedaca'
            c.fillRect(middle+half*(k-1)*.38,top+2,1.9,rise-5)
          }
        }
        stroke(c,dark,3,middle,roof-3*rise,middle,roof-5*rise)
      }else if(i && cap<.32) {
        // Riveted roof tank on an open timber stand.
        const x=u+.61*size
        c.fillRect(x-14,roof-46,28,29)
        stroke(c,dark,4,x-16,roof-46,x,roof-55,x+16,roof-46)
        for(const sign of sides) {
          c.fillRect(x+sign*11-1,roof-17,3,19)
          stroke(c,dark,2,x+sign*11,roof-17,x-sign*11,roof)
        }
        c.fillStyle=body
        c.fillRect(x-9,roof-44,9,26)
        for(const y of [-41,-24])c.fillRect(x-15,roof+y,30,2)
      }else if(i===2 && size>95 && cap<.56) {
        c.fillRect(u+11,roof-38,size-21,27)
        for(const end of [u+13,u+size-18]) c.fillRect(end,roof-13,3,13)
        c.font='bold 18px monospace'
        c.textAlign='center'
        c.fillStyle='#f7dec0'
        c.fillText('PIER '+Math.floor(1+u/100),middle,roof-17,size-25)
      }else if(cap>.78) {
        for(let k=0;k<2;k++) {
          const x=u+17+k*13
          c.fillRect(x,roof-46,7,47)
          c.fillRect(x-2,roof-47,11,4)
        }
      }
      c.fillStyle=body
      c.fillRect(u+unit,roof+4,size-unit,horizon-roof-4)
      for(let k=0;k<bays;k++) {
        const a=u+unit*(k+1)
        c.fillStyle='#ece2c93d'
        c.fillRect(a,roof+1,2,horizon-roof-1)
        for(let j=9;j<horizon-roof-unit;j+=unit*1.26) {
          c.fillStyle=rand()<.16?'#feddb1':dark
          c.fillRect(a+3,roof+j,unit*.53,unit*.79)
          if(i===2) c.fillRect(a+2,roof+j-1,unit*.69,2)
        }
      }
      u+=size
    }
  }
  // Lattice booms, deckhouse, cables and the suspended block.
  const crane=(u,v,scale,flip)=>{
    c.save()
    c.translate(u,v);c.scale(scale*flip,scale)
    c.fillStyle=black
    for(const s of sides) {
      c.fillRect(s*49-9,-17,18,17)
      stroke(c,black,14,s*49,-15,s*29,-119,s*27,-232)
    }
    for(let j=0;j<5;j++) {
      const d=47-j*4
      stroke(c,black,6,-d,-45*j,d,-45*(j+1))
    }
    c.fillRect(-78,-242,143,22)
    c.fillRect(-65,-295,71,55)
    c.fillRect(14,-289,37,49)
    c.fillStyle=light;c.fillRect(22,-283,24,19)
    stroke(c,black,8,-55,-267,-14,-385,15,-241)
    stroke(c,black,4,-67,-284,-14,-385,306,-472,290,-292)
    stroke(c,black,7,34,-249,302,-478,319,-464,52,-233)
    for(let i=0;i<10;i++){
      const a=34+26.8*i,b=-249-i*22.9
      stroke(c,black,4,a,b,a+18,b+16,a+27,b-23)
    }
    stroke(c,black,3,313,-464,292,-283)
    c.fillStyle=ink;c.fillRect(282,-298,19,24)
    c.restore()
  }
  if(lower) {
    crane(1390,horizon,.59,-1)
    crane(1760,horizon,.67,-1)
  } else crane(W*.32,horizon,poster?.81:1.29,1)
  c.fillStyle=black
  c.fillRect(0,horizon-11,W,H-horizon+11)
  // Broken reflections of the print, densest directly under the quayside.
  // Snapshot only the reflected strip once so a self-copy never snapshots
  // the entire two megapixel drop for each wave.
  const strip=paper(W,Math.ceil(H-horizon)+20)
  const y0=Math.floor(horizon)-strip.canvas.height
  strip.drawImage(c.canvas,0,-y0)
  for(let j=0;j<H-horizon;j+=3) {
    const row=Math.max(0,horizon-17-j*.72)
    c.drawImage(strip.canvas,0,row-y0,W,3,(rand()-.5)*(5+j*.21),horizon+j,W,3)
  }
  for(let i=0;i<660;i++) {
    const u=rand()*W, v=horizon+rand()*(H-horizon)
    brush(c,u,v,rand()*84,1+rand()*7,.004,i%3?'#fff2d367':'#24162b89',rand)
  }
  if(poster) {
    c.fillStyle=ink
    c.fillRect(32,H-145,W-64,82)
    c.fillStyle=light
    c.textAlign='center'
    c.font='bold 97px serif'
    c.fillText('LOW TIDE',360,174,636)
    c.font='bold 32px sans-serif'
    c.fillText('A T L A S    P L A Y H O U S E',360,62)
    c.fillText('15   —   29     /     NOVEMBER',360,H-95)
    c.strokeStyle=brass
    c.lineWidth=9
    c.strokeRect(22,22,W-44,H-44)
  }
  print(group,c,x,y,z,w,h)
}

function roadCase(b,[x,z,w,d,h,y=0]) {
  const l=Math.max(w,d), depth=Math.min(w,d)
  b.at(x,y,z,d>w?PI/2:0,()=>{
    b.box(0,h*.5+.046,0,l,h-.092,depth,iron,.023)
    for(const side of sides) {
      for(const end of sides) {
        b.box(side*(l*.5-.112),.057,end*(depth*.5-.13),.112,.114,.075,black,.023)
        b.metal.box(side*(l*.5-.024),h*.5+.04,end*(depth*.5-.023),.073,h-.09,.073,cream,.01)
      }
      b.at(0,0,side*depth*.5,side<0?PI:0,()=>{
        b.metal.panel(0,h*.54,.008,.35,.179,ink)
        b.metal.box(0,h*.551,.014,.222,.032,.031,brass)
        for(const j of sides)b.metal.box(j*l*.33,h-.138,.012,.085,.135,.032,cream,.008)
        b.panel(-l*.31,h*.44,.006,.134,.102,light)
      })
    }
    for(const v of [.125,h-.18,h-.026])b.metal.box(0,v,0,l+.018,.043,depth+.018,cream,.013)
  })
}

// The reverse faces are visible when circling a scene flat. Use actual
// timbers and angle braces on one side and painted mouldings on the other.
function sceneFlat(b,[x,z,w,d,h,y=0]) {
  const l=Math.max(w,d)
  b.at(x,y,z,d>w?PI/2:0,()=>{
    b.wood.box(0,h/2,.071,l,h,.087,cream)
    for(const high of [h-.09,.086,h*.47]){
      b.wood.box(0,high,-.022,l,.12,.084,wood)
      b.wood.box(0,high,.12,l,.079,.034,ochre)
    }
    for(const s of sides) {
      b.wood.box(s*(l*.5-.052),h/2,-.046,.096,h,.113,wood)
      b.wood.box(s*(l*.5-.137),h/2,.121,.05,h,.031,ochre)
      b.wood.bar(s*(l*.5-.06),.18,0,h*.47,-.058,.098,.061,wood)
      b.wood.bar(s*(l*.5-.06),h-.18,0,h*.47,-.058,.098,.061,wood)
    }
    b.wood.box(0,h/2,-.051,.09,h,.105,wood)
  })
}

function dressing(group,b) {
  // Shallow soffit gives way to full tower height at the stage door.
  b.box(0,3.42,10.76,20,.22,10.48,cream)
  for(const x of [-6.3,0,6.3]) for(const z of [7.46,10.74,14.12]) {
    b.metal.box(x,3.249,z,1.88,.109,.5,iron)
    b.box(x,3.17,z,1.78,.05,.41,light)
  }
  for(const [x,z,w,d,h] of rooms) {
    b.box(x,h/2,z,w,h,d,plaster)
    for(const height of [.105,1.04,3.19])
      b.wood.box(x,height,z,w+.044,.12,d+.044,wood)
  }
  for(const s of sides) {
    b.wood.box(2.4*s,2.85,12,.24,.9,2.4,wood)
    b.wood.box(7.02*s,2.85,5.6,2.31,.9,.25,wood)
    plaque(group,s<0?'01   /   CAST':'02   /   CAST',2.27*s,2.74,12,1.52,.37,-s*PI/2)
    plaque(group,'TO STAGE',7*s,2.76,5.739,1.7,.34)
    for(const h of [.08,1.21,2.31]) b.metal.box(s*9.91,h,10.79,.17,.06,10.32,iron)
    b.metal.box(s*9.85,1.17,10.69,.29,2.34,.24,iron)
    // Callboard with daily notices, clipped costume swatches and slips.
    b.at(2.25*s,1.78,8.48,-s*PI/2,()=>{
      b.wood.box(0,0,0,2.56,1.16,.078,ink)
      b.panel(0,0,.042,2.43,1.06,'#87684a')
      for(let i=0;i<6;i++) {
        const u=i*.365-.92,v=.03+sin(i*3.71)*.112
        b.panel(u,v,.048,.312,.423,i%2?cream:light,.82)
        for(let j=0;j<9;j++) b.panel(u-.024,v+.16-.033*j,.051,j%3?.212:.116,j?.007:.024,iron)
        b.ring(u,v+.2,.053,.014,.014,ink,8)
      }
    })
  }
  for(const [x,z,w,d,h] of vanities) {
    b.wood.box(x,.442,z,w,.789,d,wood,.035)
    b.box(x,h-.024,z,w,.048,d,cream,.025)
    for(const dx of [-1.67,0,1.67]) {
      const u=x+dx
      b.wood.box(u,1.67,15.87,1.54,1.58,.14,iron,.042)
      b.metal.panel(u,1.66,15.79,1.27,1.29,'#b0c8d5',.42)
      for(let i=0;i<7;i++) for(const s of sides) {
        b.ring(u+.694*s,1.05+i*.198,15.765,.054,.054,light,10)
        b.ring(u+.197*(i-3),1.67+s*.715,15.765,.055,.055,light,10)
      }
      for(let i=0;i<5;i++)b.box(u-.35+i*.12,h+.036,15.66,.071,.072,.091,i%2?iron:ochre,.024)
    }
  }
  harbour(group,-.92,1.77,6.324,1.44,2.2,true)
  plaque(group,'STAGE   ›',-.97,2.99,6.326,1.71,.21)
}

// Continuous pleated cloth. A slight flare and pooling at the bottom,
// with warm silk caught on each crest and a stitched braid at the hem.
function drape(b,x,y,z,w,h) {
  const N=Math.round(w*20)
  const vertex=(i,t)=>{
    const a=i*PI*.4, u=i/N-.5
    return [x+u*w*(1-.106*t), y+t*h+.027*sin(a-.55)*(1-t),
      z+(.08+.03*cos(1.17*u))*(sin(a+.31*t)+.12*cos(2*a))+.061*(1-t)**8]
  }
  for(let i=0;i<N;i++) {
    const strength=.85+.48*sin(i*PI*.4-.25)
    for(const [lo,hi,col] of [[0,.082,velvet],[.082,.126,brass],[.126,.157,velvet],
      [.157,.173,brass],[.173,h*.27,velvet],[h*.27,h,velvet]]) {
      b.face([vertex(i,lo/h),vertex(i+1,lo/h),vertex(i+1,hi/h),vertex(i,hi/h)],col,strength,.77)
    }
  }
}

function tower(group,b) {
  // Rear crossover joins both stairs. The two side catwalks return to
  // the lighting bridge above the proscenium, forming a full upper loop.
  for(const [x,z,w,d,h,y] of gallery) {
    b.metal.box(x,y+.093,z,w,.186,d,iron)
    b.metal.box(x,y+.241,z,w-.042,.11,d-.042,black)
    b.wood.box(x,y+h-.052,z,w,.104,d,plaster)
    for(let dx=-w/2+.43;dx<w/2;dx+=.94)b.metal.box(x+dx,y-.042,z,.129,.08,d,ink)
    for(let dx=-w/2+1.1;dx<w/2;dx+=3)b.box(x+dx,y-.099,z,.97,.038,.13,light)
    if(w>4)for(let i=1;i<d/.42;i++)b.box(x,y+h+.002,z-d/2+i*.42,w,.003,.016,iron)
  }
  glazing(b,panes,iron,brass)
  for(const s of sides) {
    drape(b,s*4.14,0,5.323,3.25,3.31)
    drape(b,s*5.15,4.92,2.78,2.47,4.21)
    b.metal.box(s*6.335,4.15,-2.39,.086,1.1,9.54,ink)
    for(const y of [3.75,4.37,4.72])b.metal.box(s*6.335,y,-2.39,.14,.084,9.49,wood)
    // Pin rail, line sets and coiled tails on the outsides of the galleries.
    for(let j=0;j<16;j++) {
      const z=-6.63+.511*j
      b.metal.box(s*6.18,4.67,z,.354,.046,.046,brass)
      b.box(s*6.211,6.92,z,.027,4.54,.027,j%3===0?cream:wood)
      if(j%3===1) b.at(s*6.03,4.341,z,-s*PI/2,()=>{
        for(let i=0;i<4;i++)b.ring(.015*i,.03*i,.008*i,.142,.023,wood,15)
      })
    }
    // Beyond the upper crossover a row of flats masks the service wall.
    drape(b,s*7.61,3.62,-15.43,4.66,5.2)
    drape(b,s*8.29,0,-15.76,3.2,3.12)
  }
  // Rolling legs carried by pairs of battens.
  for(const z of [-13.8,-7.79,-3.5,.1]) {
    b.metal.box(0,8.82,z,19.82,.088,.088,ink,.024)
    for(let j=-3;j<=3;j++)b.metal.box(2.68*j,9.45,z,.048,1.21,.043,iron)
  }
  harbour(group,0,6.33,-15.82,11.4,5.47)
  harbour(group,0,1.55,-15.84,13.5,3.1)
  for(const [x,,w,d,rise] of stairs) {
    const run=d/21, step=rise/21
    for(let i=0;i<21;i++) {
      const y=(i+1)*step,z=-(i+.5)*run
      b.metal.box(x,y*.5-.019,z,w,y-.038,run,ink)
      b.metal.box(x,y-.019,z,w,.038,run,iron)
      b.metal.box(x,y-.026,z+run/2+.003,w,.057,.013,i%5===0?brass:plaster)
    }
    const s=Math.sign(x)
    b.at(x+s*(w/2-.12),0,0,PI/2,()=>{
      for(const h of [.48,1])b.metal.bar(0,h,d,h+rise,0,.053,.066,brass)
      for(let i=0;i<8;i++)b.metal.box(i,i*rise/d+.52,0,.059,1.04,.05,iron)
    })
    plaque(group,'FLY   ↑',x,4.54,-15.272,2.18,.39)
    for(const side of sides)b.metal.box(x+side*.85,6.755,-15.299,.025,4.32,.025,iron)
  }
  // Open web trusses, wireways and the lanterns that cast the three shafts.
  for(let i=-4;i<=4;i++) {
    b.at(i*2.13,9.46,-5.26,PI/2,()=>{
      for(const y of [-.31,.31])b.metal.box(0,y,0,21.43,.091,.122,ink)
      for(let j=-10;j<10;j++) b.metal.bar(j,(j%2?.31:-.31),j+1,(j%2?-.31:.31),0,.068,.055,iron)
    })
  }
  for(const [x,z] of [[-3,2],[3,-3],[0,-9],[-6,-9],[5,2],[-5,-3]]) {
    b.at(x,8.81,z,0,()=>{
      b.metal.box(0,.714,0,.078,.61,.076,iron)
      b.metal.box(0,.271,0,.45,.52,.45,black,.111)
      b.metal.box(0,.071,0,.513,.107,.513,brass,.156)
      b.box(0,-.006,0,.448,.047,.448,light,.155)
      for(const s of sides)b.metal.box(s*.284,.258,0,.046,.35,.051,iron)
    })
  }
}

// Painted brick and long-standing shadows of the steel uprights. Draw the
// returns around the actual doorways, keeping the mortar courses aligned.
function flyWalls(group) {
  const c=paper(2048,960), rand=randomGenerator(1886)
  c.fillStyle='#98918d'
  c.fillRect(0,0,2048,960)
  for(let row=0;row<96;row++) for(let i=-1;i<86;i++) {
    const x=i*24+row%2*12,y=row*10
    const shade=148+rand()*28
    c.fillStyle='rgb('+shade+','+(shade-6)+','+(shade-10)+')'
    c.fillRect(x,y,22.74,8.65)
    c.fillStyle='#f3eded4d'
    c.fillRect(x,y,21,1)
  }
  for(let i=0;i<320;i++) {
    const u=rand()*2048
    c.fillStyle=wash(c,['#33303436','#4b464400'],u,0,u,20+rand()*590)
    c.fillRect(u,0,1+rand()*41,590)
  }
  for(const z of [-14.3,-8.45,-3.03,1.2,5.78]) {
    const u=(z+16)*2048/21.8
    c.fillStyle=wash(c,['#28253100','#28253185','#28253128','#28253100'],u-19,0,72,0)
    c.fillRect(u-19,0,72,960)
  }
  c.fillStyle=wash(c,['#151221cf','#15122150','#1512210c','#15122114','#15122139'])
  c.fillRect(0,0,2048,960)
  const pos=[], uv=[]
  for(const s of sides) {
    const [,z,y]=entries[s<0?0:1].from
    const sheet=(a,d,low,high)=>{
      for(const k of [0,1,2,0,2,3]){
        const u=(k===1||k===2)?d:a,v=k<2?low:high
        pos.push(s*9.992,v,u)
        uv.push((u+16)/21.8,v/10)
      }
    }
    sheet(-16,z-1,0,10)
    sheet(z+1,5.8,0,10)
    sheet(z-1,z+1,y+2.55,10)
    if(y) sheet(z-1,z+1,0,y)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  group.add(new T.Mesh(g,new T.MeshBasicMaterial({map:paint(c),side:T.DoubleSide})))
}

// Recessed lighting booth above the wardrobe rooms. Looking back from
// the crossover, the desk and lamp silhouettes separate from the jambs.
function booth(b) {
  b.at(0,3.53,5.59,PI,()=>{
    b.box(0,.508,0,20,1.016,.22,iron)
    b.box(0,4.542,0,20,3.86,.22,'#666361')
    b.box(0,1.008,.057,20,.085,.343,wood)
    b.box(0,2.727,.084,20,.227,.344,ink)
    for(const side of sides) {
      b.box(side*7.69,1.784,0,4.62,1.691,.224,'#747171')
      b.box(side*5.49,1.79,-2,.23,1.78,4.11,ink)
      for(let i=0;i<3;i++) b.metal.box(side*(5.5+i*2.16),3.19,.128,.107,6.44,.123,black)
      for(let i=0;i<12;i++) b.metal.panel(side*7.69,1.386+i*.083,.133,2.73,.058,iron,.33)
      b.metal.box(side*2.89,2.739,-1.58,3.12,.18,.49,iron)
      b.box(side*2.89,2.631,-1.58,3.04,.044,.42,light)
      for(const j of [-1,0,1]) {
        const x=side*2.86+j*.919
        b.box(x,1.228,-.684,.078,.42,.101,iron)
        b.box(x,1.478,-.69,.802,.506,.1,black,.022)
        b.panel(x,1.466,-.634,.399,.155,iron)
      }
    }
    for(let j=-3;j<=3;j++) b.metal.box(1.79*j,1.805,.065,.073,1.636,.187,ink)
    b.box(0,2.263,-4.09,11,4.52,.194,'#a7a49b')
    b.box(0,2.974,-2.01,11,.187,4.14,iron)
    b.metal.box(0,2.27,.026,10.78,.048,.072,iron)
    for(let i=-4;i<=4;i++){
      const u=i*1.13
      b.box(u,1.729,-3.968,.867,1.378,.123,iron)
      for(let j=0;j<6;j++) b.panel(u,1.352+j*.16,-3.889,.691,.101,j%2?wood:plaster)
    }
    for(const y of [3.18,3.48,5.36,5.52,6.18]) b.metal.box(0,y,.16,20,.092,.183,ink)
    for(let i=-2;i<=2;i++) {
      const x=i*3.9
      b.metal.bar(x-1.92,3.5,x,5.41,.174,.14,.115,iron)
      b.metal.bar(x+1.92,3.5,x,5.41,.174,.14,.115,iron)
    }
  })
}

function flyGallery(b,s) {
  b.at(9.958*s,0,0,-s*PI/2,()=>{
    // An out-of-reach service gallery runs above both existing doors.
    const z=-s*5.23
    b.metal.box(z,7.014,.462,21.26,.16,1.028,iron)
    for(const y of [7.129,7.765,8.117]) b.metal.box(z,y,.952,21.22,.067,.06,ink)
    for(let j=-5;j<=5;j++) {
      const u=z+j*2.044
      b.metal.box(u,7.588,.951,.059,1.098,.059,black)
      b.metal.box(u,8.438,.153,.078,2.882,.404,iron)
      if(j===-5||j===5) b.metal.box(u,8.279,.941,.067,2.61,.067,iron)
      for(let k=0;k<6;k++) b.metal.panel(u,7.015+k*.018,.986,.273,.009,wood)
    }
    for(const j of [-14.3,-8.45,-3.03,1.2,5.78]) {
      const u=j*s
      b.metal.box(u,6.883,.47,.135,.14,.914,iron)
      for(const dx of [-.067,.067]) b.face([[u+dx,6.196,.069],[u+dx,6.83,.069],[u+dx,6.83,.928]],iron)
      b.metal.box(u,6.94,.431,.349,.11,1.031,ink)
      b.box(u,6.831,.458,.239,.101,.632,light)
    }
    // Guides, counterweights and their lines tuck against the wall.
    for(let i=0;i<6;i++) {
      const u=s*(-6.46+i*.47),y=4.378+.928*sin(i*2.54)
      for(const sign of sides) b.metal.box(u+sign*.141,3.49,.054,.039,6.89,.053,iron)
      b.metal.box(u,y,.089,.252,1.62,.135,black)
      for(let j=0;j<7;j++) b.metal.panel(u,y-.7+j*.141,.161,.236,.121,j===2?brass:iron)
      b.bar(u,y+.795,u,6.91,.11,.024,0,cream)
    }
  })
}

function perimeter(group,b,texture) {
  flyWalls(group)
  booth(b)
  b.box(0,10.09,0,20,.17,32,iron)
  for(const s of sides) {
    b.box(0,5,16.12*s,20,10,.226,plaster)
    flyGallery(b,s)
    // Cut the actual shell behind each set of doors.
    const entry=entries[s<0?0:1]
    const [,z,y]=entry.from
    const x=s*10.12
    for(const [a,d] of [[-16,z-1],[z+1,16]])b.box(x,5,(a+d)/2,.226,10,d-a,plaster)
    if(y)b.box(x,y*.5,z,.226,y,2,iron)
    b.box(x,(10+y+2.55)/2,z,.226,10-y-2.55,2,plaster)
    for(const j of [-14.3,-8.45,-3.03,1.2,5.78]) {
      b.metal.box(s*9.934,4.95,j,.143,9.9,.192,iron)
      for(const k of [.18,.54,2,2.77,4.3,7,9.3])b.metal.box(s*9.917,k,j,.162,.11,.29,brass)
    }
    for(const h of [7.6,7.73,7.81])b.metal.box(s*9.819,h,-5.23,.036,.036,21.34,iron)
  }
  // The scene dock leads to an unlit loading corridor, the service lift
  // to the catwalk. Door movements use the actor's active-time clock.
  b.box(-11.76,-.042,3.56,3.67,.088,2.16,iron)
  b.box(-13.51,1.31,3.56,.15,2.62,2.16,ink)
  for(const s of sides)b.box(-11.74,1.26,3.56+s*1.031,3.58,2.52,.114,iron)
  b.box(-11.74,2.57,3.56,3.58,.124,2.11,ink)
  plaque(group,'SCENE DOCK',-9.964,2.91,3.56,1.94,.28,PI/2)
  plaque(group,'GOODS LIFT',9.964,6.51,-10.82,1.93,.28,-PI/2)
  return [
    foyer(group,b,texture,entries[0],-10.044,3.56,{yaw:PI/2}),
    foyer(group,b,texture,entries[1],10.043,-10.82,{yaw:-PI/2,lift:true}),
  ]
}

export function build(scene) {
  const group=new T.Group(), {background,fog}=scene
  group.name='Backstage'
  scene.add(group)
  scene.background=new T.Color('#d2cdbe')
  scene.fog=new T.Fog('#d5cdbd',8,52)
  const texture=patina(), b=new Masonry()
  stageFloor(group,randomGenerator(811))
  const idle=perimeter(group,b,texture)
  dressing(group,b)
  tower(group,b)
  for(const flat of flats)sceneFlat(b,flat)
  for(const trunk of trunks)roadCase(b,trunk)
  b.mesh(group,texture)
  const update=(t,cues)=>{for(const tick of idle)tick(t,cues)}
  update(0)
  return {update,dispose() {
    scene.remove(group)
    scene.fog=fog
    scene.background=background
    const resources=new Set()
    group.traverse(m=>{
      if(m.geometry)resources.add(m.geometry)
      if(m.material)resources.add(m.material)
      if(m.material?.map)resources.add(m.material.map)
    })
    for(const r of resources)r.dispose()
  }}
}
