import * as T from 'three/webgpu'
import { Masonry, brush, paint, paper, patina, randomGenerator, stroke, wash, haze, smear } from './kit.js'
import { glazing } from './glazing.js'
import { foyer } from './foyer.js'

const {PI,cos,sin}=Math
const sides=[-1,1]
const halfTurn=PI/2
const lacquer='#794f3b', cedar='#aa8266', walnut='#483831', iron='#213440'
const tile='#b6d3d1', ivory='#eae7d3', glaze='#477379', navy='#234952', chrome='#abc4c7'
export const entries=[
  {key:'laundry',from:[-12.4,-1.6,0],to:[-7.65,-1.6,0],walkStart:2.06},
  {key:'boiler',from:[8.15,-15.5,0],to:[8.15,-10.1,0],walkStart:2.12},
]

// Three connected circuits. The locker hall has two thresholds into
// the wash court. The side passages loop back around the shower walls,
// then the central portal or service halls lead to the mural baths.
const screens=[
  [0,6.25,3.55,.36,1.02],[-8.82,6.25,4.36,.34,4.18],
  [9.79,6.25,2.42,.34,4.18],
  ...sides.flatMap(s=>[
    [5.39*s,6.25,2.5,.34,4.18],
    [5.39*s,4.16,.36,3.84,4.18],
    [5.39*s,-4.16,.36,3.84,4.18],
    [3.48*s,-6.25,4.2,.34,4.18],
    [5.39*s,-8.09,.36,3.38,4.18],
    [9.41*s,-6.25,3.18,.34,4.18],
  ]),
  // A staggered return in the east corridor prevents an uninterrupted
  // view from the lockers right through to the plant entrance.
  [7.23,.52,3.32,.33,2.52],
  [-8.48,2.84,1.27,1.53,2.26],
]
const windows=[[0,6.25,3.55,.085,1.66,'glass',1.02]]
const baths=[[0,0,4.84,3.36,.77],[0,-12.19,7.7,3.57,.62]]
const counters=[[-2.69,11.3,2.94,.86,1.04],[2.69,11.3,2.94,.86,.52],
  [-7.6,9.24,.82,3.44,.52],[7.88,-3.64,2.61,.8,.52],
  [-7.77,-10.67,3,.86,.94],[7.48,9.87,.85,3.4,.52]]
const lockers=[[-10.65,10.3,.7,6.4,2.29],[10.65,10.3,.7,6.4,2.29],
  [-5.8,11.99,.68,4,2.29],[5.8,11.99,.68,4,2.29]]
export const map={
  bounds:[11,14],start:[0,12.65,0],stairs:[],
  checkpoints:[['WASH HALL',3.1,7.27],['HOT BATHS',0,-5.53]],
  boxes:[...screens,...baths,...counters,...lockers],
  items:[
    [-1.52,11.09,'mug',1.04,1.04],[-2.68,11.59,'book',1.04,1.04],
    [1.51,11.03,'can',.52,.52],[2.7,11.59,'phone',.52,.52],
    [3.4,11.35,'saber',.52,.52,-1.65],[-7.55,8.83,'pulse',.52,.52,.54],
    [7.41,9.16,'shard',.52,.52,.74],[7.26,-3.63,'shard',.52,.52,.16],
    [8.35,-3.67,'stream',.52,.52,1.51],[-7.8,-10.64,'scatter',.94,.94,1.44],
    [-6.58,-10.52,'can',.94,.94],[-8.85,-10.55,'mug',.94,.94],
    [4.87,1.62,'disc',0,0,.13],[-4.31,-9.48,'maul',0,0,-.69],
    [7.35,10.79,'book',.52,.52],[-7.68,10.33,'phone',.52,.52],
  ],
  props:[...windows,[9.8,-8.1,.69,.69,.95,'core'],[-9.8,-7.34,.69,.69,.95,'core'],
    [-8.56,3.98,.69,.69,1.04,'vase'],[-9.45,-13.13,1.19,1.19,1.19,'crate'],
    [-4.64,8.17,.69,.69,1.04,'vase'],[3.77,5.14,.69,.69,1.04,'vase']],
  spawns:[
    [0,7.65],[-3.21,8.93],[3.1,8.7],[-9.23,10.82],[9.21,8.01],
    [-3.3,4.13],[3.78,1.24],[-8.09,.4],[9.5,-2.23],[.17,-4.59],
    [-3.78,-8.19],[3.41,-8.07],[-8.22,-8.68],[6.77,-12.35],[.12,-9.34],
  ],
}

function image(parent,c,x,y,z,w,h,rotation=0) {
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),
    new T.MeshBasicMaterial({map:paint(c),side:T.DoubleSide}))
  mesh.position.set(x,y,z)
  mesh.rotation.y=rotation
  parent.add(mesh)
  return mesh
}

// A brush-painted vista above the far soaking bath. Ridges dissolve
// into the sea, then a ceramic grid is glazed over the full composition.
function mural(parent,rand){
  const c=paper(1536,640)
  c.fillStyle=wash(c,['#80a7b4','#fff4dc','#627f84'],0,0,0,640)
  c.fillRect(0,0,1536,640)
  c.fillStyle='#fff1cc'
  c.beginPath();c.arc(1024,149,85,0,2*PI);c.fill()
  const path=(color,points)=>{
    c.fillStyle=color
    c.beginPath()
    for(const [x,y] of points) c.lineTo(x,y)
    c.closePath();c.fill()
  }
  const peak=x=>86+Math.max(0,Math.abs(x-626)-43)**.782*1.93+4*sin(x/27)+rand()*6
  const ridge=Array.from({length:257},(_,i)=>[6*i,peak(6*i)])
  path('#466675',[...ridge,[1536,485],[0,485]])
  path('#fff9de',[...ridge,...ridge.slice().reverse().map(([x,y])=>[x,y+rand()*63])])
  for(let j=0;j<170;j++) {
    const x=rand()*1320,y=peak(x)+rand()*76,d=x-626
    path(rand()>.35?'#c3ccca':'#375364',[[x,y],[x+rand()*22,y],[x+.24*d,y+rand()*125]])
  }
  for(let j=0;j<58;j++) brush(c,rand()*1460,220+rand()*163,110+rand()*430,3+rand()*10,.008,'#fffcdfa0',rand)
  for(let n=0;n<3;n++) {
    const hills=ridge.map(([x])=>[x,297+n*70+61*sin(x*.008+n*3)+21*sin(x*.029)+rand()*11])
    path(['#829798','#516c71','#304951'][n],[...hills,[1536,500],[0,500]])
  }
  c.fillStyle='#92b5b5';c.fillRect(0,469,1536,171)
  for(let i=0;i<300;i++) brush(c,rand()*1500,470+rand()*170,rand()*198,1+rand()*7,.001,i%3?'#ffefd7b0':'#31505999',rand)
  for(const s of sides) for(let k=0;k<32;k++){
    const x=(s===1?1536:0)-rand()*320*s,y=497+rand()*106,h=(k+5)*rand()*8+67
    stroke(c,iron,6,x,y,x+s*7,y-h)
    for(let j=0;j<10;j++) {
      const z=y-h+j*h/16
      path(iron,[[x,z],[x-j*4,z+31],[x+j*5,z+29]])
    }
  }
  for(let x=0;x<1536;x+=32) stroke(c,'#fff4db44',1.8,x,0,x,640)
  for(let y=0;y<640;y+=32) stroke(c,'#fff4db44',1.8,0,y,1536,y)
  image(parent,c,0,2.875,-13.975,10.55,4.4)
}

function floor(parent,rand) {
  const c=paper(1792,2304)
  c.scale(1792/22,2304/28);c.translate(11,14)
  c.fillStyle='#8a9da1';c.fillRect(-11,-14,22,28)
  for(let i=-22;i<22;i++) for(let j=-28;j<28;j++) {
    const x=.5*i,z=.5*j
    const line=i===-10||i===9||j===-20||j===-11||j===10
    c.fillStyle=z>=6.25?['#bb997c','#cfad89','#c6a88e'][Math.floor(rand()*3)]:
      line?'#648084':['#dbe1d5','#cddcd9','#d0dcd8'][Math.floor(rand()*3)]
    c.fillRect(x+.004,z+.004,.49,.49)
    if(line) {
      c.fillStyle='#a3bcba';c.fillRect(x+.17,z+.17,.16,.16)
    }
  }
  for(const z of [-9.5,0,9.5]) for(let i=-2;i<=2;i++) {
    const x=i*.82
    c.fillStyle='#fffbe78a'
    c.beginPath();c.moveTo(x,z-1.7);c.lineTo(x+.77,z-1.7)
    c.lineTo(x+2.16,z+2.3);c.lineTo(x+1.39,z+2.3);c.fill()
  }
  for(const [x,z,w,d] of map.boxes) for(let j=0;j<11;j++) {
    const k=.042*j
    c.fillStyle='#15223a10'
    c.fillRect(x-w/2-k,z-d/2-k,w+2*k,d+2*k)
  }
  for(let i=0;i<1700;i++) brush(c,rand()*22-11,rand()*28-14,rand()*.63,.025,rand()*.16,'#43526311',rand)
  image(parent,c,0,0,0,22,28).rotation.x=-halfTurn
}

// Repeated ceramic courses on the wet side, timber trim above the
// window line and a row of clerestory lights under the exposed trusses.
function courses(b,width,height,z,seed){
  const count=Math.ceil(width/.44), w=width/count
  for(let j=0;j<Math.floor(height/.24);j++) {
    for(let i=0;i<count;i++) {
      const v=j===0||j===6?glaze:j===7&&i%2?navy:
        [ivory,tile,'#c1d6d1','#c8d7d5'][Math.floor(seed()*4)]
      b.panel(w*(i+.5)-width*.5,.12+.24*j,z,w-.009,.231,v,.84+.16*seed())
    }
  }
}

function noren(b,parent,x,z) {
  b.wood.box(x,3.54,z,2.88,.065,.077,walnut)
  for(let j=-1;j<=1;j++) {
    const c=paper(288,448)
    c.fillStyle=wash(c,[navy,'#396474',navy,'#112a3d'],0,0,288,17)
    c.fillRect(0,0,288,448)
    c.strokeStyle=ivory;c.lineWidth=6
    c.strokeRect(14,15,260,404)
    if(!j) {
      // Brush mark on the split curtain is drawn independently of fonts.
      c.lineWidth=16;c.lineCap='round'
      c.beginPath()
      c.moveTo(59,132);c.bezierCurveTo(41,182,47,252,61,260)
      c.bezierCurveTo(65,147,225,135,228,218)
      c.bezierCurveTo(232,280,143,277,127,240);c.stroke()
      c.beginPath();c.moveTo(145,106);c.bezierCurveTo(168,132,195,298,112,329);c.stroke()
    } else {
      c.lineWidth=9
      c.beginPath();c.arc(144,220,79,0,PI*2);c.stroke()
      for(let n=-1;n<=1;n++){
        const a=143+n*29
        c.beginPath();c.moveTo(a,172);c.bezierCurveTo(a-24,204,a+29,199,a,239);c.stroke()
      }
      c.beginPath();c.ellipse(144,241,52,21,0,0,PI);c.stroke()
    }
    image(parent,c,x+j*.745,2.946+j*.013,z+.019,.723,1.154)
  }
}

function shell(parent,b,rand) {
  const wall=(x,z,width,yaw)=>{
    b.at(x,0,z,yaw,()=>{
      b.box(0,2.8,-.16,width,5.6,.32,'#7b8078')
      courses(b,width,2.49,.006,rand)
      for(const y of [.134,2.44,3.92,5.26]) b.wood.box(0,y,.02,width,.099,.075,walnut)
      const bays=Math.ceil(width/1.46),w=width/bays
      for(let j=0;j<bays;j++){
        const a=(j+.5)*w-width/2
        b.wood.box(a-.47*w,3.82,.054,.095,2.89,.094,cedar)
        b.panel(a,4.58,.015,w-.096,1.204,'#effaff')
        b.metal.panel(a,4.58,.029,.044,1.21,iron)
        b.metal.panel(a,4.58,.031,w,.041,iron)
        b.panel(a,3.166,.022,w-.106,1.357,'#dbdecf')
      }
    })
  }
  wall(0,14,22,PI)
  wall(11,0,28,-halfTurn)
  wall(-11,-8.3,11.4,halfTurn)
  wall(-11,6.7,14.6,halfTurn)
  wall(-1.925,-14,18.15,0)
  wall(10.075,-14,1.85,0)
  for(const [x,z,rot] of [[-11,-1.6,halfTurn],[8.15,-14,0]]) {
    b.at(x,0,z,rot,()=>{
      b.box(0,4.105,-.16,2.002,2.99,.32,tile)
      for(const s of sides) b.wood.box(.957*s,1.36,-.109,.1,2.72,.24,walnut)
    })
  }
  b.wood.box(0,5.69,0,22,.18,28,'#bcc0b3')
  for(let j=-5;j<=5;j++) {
    const z=j*2.8
    b.wood.box(0,5.18,z,22,.28,.19,walnut)
    for(const s of sides) b.wood.bar(s*10.95,4.17,s*9.82,5.18,z+.074,.154,.148,cedar)
  }
  for(let j=-6;j<=6;j++) b.wood.box(j*1.7,5.43,0,.157,.19,28,cedar)
  for(const z of [9.5,0,-9.5]) {
    b.box(0,5.39,z,4.35,.19,3.99,iron)
    for(let j=-2;j<=2;j++) for(const s of sides)
      b.box(j*.848,5.215,z+s*.981,.79,.038,1.882,'#ffffff')
  }
  for(const [x,z,w,d,h] of screens){
    b.at(x,0,z,w<d?halfTurn:0,()=>{
      const span=Math.max(w,d),thin=Math.min(w,d)
      b.box(0,h/2,0,span,h,thin,'#85928b')
      for(const s of sides){
        b.at(0,0,0,s>0?0:PI,()=>{
          courses(b,span,Math.min(2.4,h),thin*.5+.009,rand)
          if(h>2.7) b.wood.panel(0,3.299,thin*.5+.012,span,1.64,cedar,.53)
        })
      }
      b.wood.box(0,h-.036,0,span+.015,.08,thin+.038,walnut)
    })
  }
  glazing(b,windows,walnut,chrome)
  b.wood.box(0,3.43,6.25,3.56,1.5,.36,cedar)
  // Two portals flanking the glazed screen and the entry to the hot room.
  for(const [x,z,w] of [[-2.96,6.25,2.37],[2.96,6.25,2.37],[0,-6.25,2.76]]) {
    b.wood.box(x,3.87,z,w,.63,.35,walnut)
    for(const s of sides) b.wood.box(x+s*w/2,1.92,z,.126,3.84,.48,walnut)
    noren(b,parent,x,z+.281)
  }
  for(const s of sides) {
    b.wood.box(s*5.39,3.76,0,.38,.84,4.48,cedar)
    b.wood.box(s*6.7,3.77,-6.25,2.24,.82,.36,cedar)
  }
  mural(parent,rand)
}

function dryRooms(b,rand){
  for(const [x,z,w,d,h] of lockers) {
    b.at(x,0,z,-Math.sign(x)*halfTurn,()=>{
      b.wood.box(0,h*.5,0,d,h,w,walnut)
      const n=Math.round(d/.44),u=d/n,v=(h-.14)/4
      for(let j=0;j<4;j++) for(let i=0;i<n;i++){
        const a=u*(i+.5)-d/2,y=.09+v*(j+.5)
        b.wood.panel(a,y,w/2+.007,u-.013,v-.014,rand()<.3?lacquer:cedar)
        b.metal.panel(a,y+.085,w/2+.011,.126,.059,ivory)
        b.metal.box(a+.12,y-.023,w/2+.025,.041,.088,.045,iron)
        b.metal.panel(a+.12,y-.021,w/2+.051,.018,.031,chrome)
        for(let k=0;k<3;k++) b.panel(a,y-.157+k*.027,w/2+.013,.176,.011,walnut)
      }
    })
  }
  for(const [x,z,w,d,h] of counters) {
    b.at(x,0,z,w<d?halfTurn:0,()=>{
      const span=Math.max(w,d),depth=Math.min(w,d)
      if(h>.8) {
        b.wood.box(0,(h-.073)/2,0,span-.095,h-.073,depth-.083,lacquer)
        for(let j=-5;j<=5;j++) b.wood.panel(j*span/12,h*.46,depth*.5-.035,span/12-.02,h*.77,cedar,.54)
      } else {
        for(const s of sides){
          b.wood.box(s*span*.41,.23,0,.129,.46,depth*.85,walnut)
          b.wood.box(0,.309,s*.23,span*.84,.088,.068,lacquer)
        }
      }
      b.wood.box(0,h-.041,0,span,.082,depth,cedar,.022)
    })
  }
  // Front desk clock, ticket tray, stacked towels and brass service bell.
  b.at(0,3.44,6.445,0,()=>{
    b.wood.ring(0,0,0,.432,.432,walnut,48)
    b.ring(0,0,.009,.393,.393,ivory,48)
    for(let k=0;k<12;k++){
      const a=k*PI/6
      b.bar(.327*sin(a),.327*cos(a),.367*sin(a),.367*cos(a),.015,.024,0,iron)
    }
    b.bar(0,0,.252,.186,.022,.022,0,iron)
    b.bar(0,0,-.137,.14,.027,.034,0,iron)
  })
  for(const [x,y,z] of [[-3.68,1.04,11.3],[7.82,.52,-3.7],[-7.49,.52,9.64]]) {
    for(let j=0;j<4;j++) b.box(x+rand()*.039,y+.041+j*.078,z,.479,.076,.326,j===1?tile:ivory,.047)
  }
  b.metal.box(-3.06,1.069,11.55,.27,.058,.242,iron,.059)
  b.metal.box(-3.06,1.16,11.55,.195,.14,.19,chrome,.06,.58)
  b.metal.box(-3.06,1.24,11.55,.045,.06,.046,walnut)
}

function wetRooms(parent,b,rand,ticks){
  // Each wash station has a pale mirror, mixing tap and shower hose.
  for(const side of sides) for(const sign of sides) {
    b.at(side*5.19,0,4.15*sign,-side*halfTurn,()=>{
      b.metal.box(0,.67,.043,3.7,.036,.11,chrome)
      for(let i=-1;i<=1;i++){
        const x=i*1.15
        b.metal.box(x,1.29,.031,.68,.88,.045,iron,.019)
        b.metal.panel(x,1.29,.058,.633,.81,chrome,.58)
        b.metal.bar(x-.19,1.01,x+.16,1.62,.062,.055,0,ivory)
        b.metal.bar(x-.087,1.04,x+.23,1.6,.062,.018,0,ivory)
        b.metal.box(x,.686,.137,.278,.06,.134,iron,.021)
        for(const s of sides) b.metal.ring(x+s*.105,.69,.212,.041,.041,chrome,14)
        b.metal.box(x,.652,.227,.057,.046,.254,chrome)
        b.metal.box(x,.591,.347,.057,.107,.052,chrome)
        b.metal.box(x+.435,1.26,.061,.027,1.42,.037,iron)
        b.metal.ring(x+.435,1.977,.094,.095,.095,iron,18)
        b.metal.ring(x+.435,1.977,.099,.081,.081,chrome,18)
        b.metal.bar(x+.167,.68,x+.167,.387,.082,.019,0,chrome)
        b.metal.ring(x+.303,.387,.082,.149,.018,chrome,18,PI,2*PI)
      }
    })
  }
  // Low stone coping surrounds the water. Ripple strips run parallel
  // to the perimeter, breaking as waves move out from the filling pipe.
  const mist=paper(128)
  for(let i=0;i<24;i++) smear(mist,36+rand()*56,40+rand()*48,23+rand()*17,'#f1ead9',.155)
  const mat=new T.SpriteMaterial({map:paint(mist),depthWrite:false,transparent:true,opacity:.23})
  for(const [x,z,w,d,h] of baths){
    b.box(x,h*.5-.095,z,w,h-.19,d,glaze,.043)
    b.metal.box(x,h-.141,z,w-.439,.083,d-.44,'#527b81')
    for(const s of sides) {
      b.box(x+s*(w-.237)/2,h/2,z,.237,h,d,ivory,.024)
      b.box(x,h/2,z+s*(d-.237)/2,w-.48,h,.237,ivory,.012)
      const n=Math.floor(w/.29)
      for(let j=0;j<n;j++) b.at(x+(j+.5)*w/n-w/2,0,z+s*(d/2+.003),s>0?0:PI,()=>{
        b.panel(0,h*.45,0,w/n-.011,h*.85,tile,.59+rand()*.33)
        b.panel(0,h*.16,.005,w/n-.014,.064,glaze)
      })
      const cx=x+s*(w*.5-.138)
      for(const q of sides) b.metal.box(cx,h+.234,z+q*.652,.057,.48,.059,chrome,.016)
      b.metal.box(cx,h+.466,z,.064,.073,1.36,chrome,.024)
    }
    const water=new Masonry()
    for(let j=0;j<96;j++){
      const u=(rand()-.5)*(w-1.4),v=(rand()-.5)*(d-.8)
      water.box(u,0,v,.06+rand()*.671,.007,.012+rand()*.036,j%4?tile:ivory)
    }
    const sheen=water.mesh(parent)
    ticks.push(time=>sheen.position.set(x+.089*sin(time*1.56),h-.089,z+.095*cos(time*1.68)))
    for(let i=0;i<12;i++){
      const puff=new T.Sprite(mat)
      const u=x+(rand()-.5)*(w-.86),v=z+(rand()-.5)*(d-.75),phase=rand()
      parent.add(puff)
      ticks.push(time=>{
        const t=(phase+time*.28)%1,a=sin(t*PI)
        puff.scale.set(a*1.96,a*(1.73+t),1)
        puff.position.set(u+.22*sin(i+t*3),h+.11+t*1.27,v+.12*sin(i+t))
      })
    }
  }
  // Boiler-room service pipes and handwheels, behind the wash bays.
  for(const s of sides) b.at(s*10.89,0,-10.28,-s*halfTurn,()=>{
    for(let j=-2;j<=2;j++){
      b.metal.box(j*.76,1.95,0,.144,3.9,.16,j%2?chrome:glaze,.046)
      for(const h of [.32,1.24,2.52,3.66]) b.metal.box(j*.76,h,0,.193,.073,.19,iron,.063)
      b.metal.ring(j*.76,1.35,.185,.185,.034,iron,24)
      for(let k=0;k<3;k++) b.metal.bar(j*.76,1.35,j*.76+.16*sin(k*2*PI/3),1.35+.16*cos(k*2*PI/3),.19,.024,.023,chrome)
    }
    b.metal.box(0,3.9,0,6.99,.236,.186,chrome)
  })
}

export function build(scene){
  const parent=new T.Group(), b=new Masonry(), rand=randomGenerator(4138)
  const {background,fog}=scene, texture=patina(), ticks=[]
  parent.name='Steam House'
  scene.add(parent)
  scene.background=new T.Color('#f0ebd9')
  scene.fog=new T.Fog('#e2e5dd',6.9,37)
  floor(parent,rand)
  shell(parent,b,rand)
  dryRooms(b,rand)
  wetRooms(parent,b,rand,ticks)
  // Both service rooms have a full recess behind their hinged leaves.
  for(const [i,[x,z,yaw]] of [[-11,-1.6,halfTurn],[8.15,-14,0]].entries()){
    ticks.push(foyer(parent,b,texture,entries[i],x,z,{yaw}))
    b.at(x,0,z,yaw,()=>{
      b.box(0,-.054,-1.56,2.8,.102,3.14,glaze)
      b.box(0,1.43,-3.05,2.8,2.86,.1,iron)
      b.box(0,2.84,-1.55,2.8,.09,3.07,tile)
      for(const s of sides) b.box(s*1.32,1.41,-1.55,.1,2.82,3.07,glaze)
    })
  }
  b.mesh(parent,texture)
  haze(parent,[[0,4.9,-9.5],[0,4.9,0],[0,4.9,9.5]],{trim:ivory},rand,ticks)
  const update=(time,cues)=>{ for(const tick of ticks) tick(time,cues) }
  update(0)
  return {update,dispose(){
    scene.remove(parent)
    scene.background=background
    scene.fog=fog
    const assets=new Set([texture])
    parent.traverse(obj=>{
      if(obj.geometry && !obj.isSprite) assets.add(obj.geometry)
      if(obj.material) assets.add(obj.material)
      if(obj.material?.map) assets.add(obj.material.map)
    })
    for(const asset of assets) asset.dispose()
  }}
}
