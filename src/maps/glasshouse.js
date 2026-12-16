import { foyer } from './foyer.js'
import { glazing } from './glazing.js'
import * as T from 'three/webgpu'
import { avenue } from './avenue.js'
import { sideboard, satchel, looseForms, partitions, planter, paperTrail, print, supplyTray } from './workday.js'
import { Masonry, brush, paint, paper, patina, randomGenerator, palettes, panorama, stroke, wash } from './kit.js'

const gallery = 3.6

// The exhibition entrance bends around a freestanding check-in desk. The
// west wing has two studios off a corridor, the east a long meeting suite.
// All returns stop short of a second exit so each wing has a through route.
const bench = [11.04,11.3,4.5,.91,.85]
const writingDesks = [
  [-13.22,6.57,2.42,.68,.84,gallery],
  [1.17,-4.57,2.19,.68,.81,gallery],
]
const walls = [
  [3.31,6.16,2.82,.32,2.65], [2.06,7.82,.32,3,2.65],
  [-9.15,4.81,.32,4.38,3.1], [-9.15,-2.58,.32,5.58,3.1],
  [-12.65,-1.12,6.68,.32,3.1], [-10.82,2.78,3.02,.32,3.1],
  [9.05,-1.22,.34,4.44,3.1], [9.05,-7.64,.34,4.98,3.1],
  [11.51,-5.32,4.58,.34,3.1],
  // The transverse wall cuts the long sightline through the bridge.
  [.64,-4.58,5.36,.38,3.1], [3.13,-3.25,.38,2.28,3.1],
  [11.1,11.98,5.28,.44,2.27], [13.52,10.24,.44,3.04,2.27],
  // Two staggered doorways atop the galleries shelter the bridge exits.
  [-6.32,-3.99,.32,1.92,2.64,gallery],
  [-10.93,-.35,4.6,.32,2.64,gallery], [-13.07,-1.78,.32,2.54,2.64,gallery],
  [9.36,-4.02,3.42,.32,2.58,gallery], [13.81,-9.99,4.38,.32,2.58,gallery],
]

// Glazed returns on the check-in wall, the west studio opening and the
// meeting suite between the last wall and the north corner column.
const windows = [
  [4.66,4.4,.07,3.2,2.65,'glass'],
  [-9.15,1.415,.07,2.41,2.93,'glass'],
  [11.185,-10.1,3.93,.07,2.93,'glass'],
  // Under the crossing, sidelights frame a clear central doorway.
  [-2.27,-1,2.48,.07,2.72,'glass'], [2.095,-1,2.13,.07,2.72,'glass'],
  [3.13,-1.555,.07,1.11,2.72,'glass'],
  // Low glass balustrades on the actual edges of the planted galleries.
  [-7.1,3.79,.07,4.1,1.06,'glass',gallery],
  [7.1,-6.67,.07,3.2,1.06,'glass',gallery],
]

export const entries=[
  {key:'executive',from:[2.4,-18,0],to:[2.4,-13.6,0],walkStart:2.15},
  {key:'studio',from:[-17.25,1.15,0],to:[-12.45,1.15,0],walkStart:2.02},
]

export const map = {
  bounds:[16,17],
  start:[0,13,0],
  boxes:[
    [-11.5,-.5,9,15,.5,3.1], [11.5,-6,9,14,.5,3.1], [0,-3,14,4,.5,3.1],
    [-8,-3,1.25,1.25,3.1], [8,-3,1.25,1.25,3.1],
    [-13.8,5,1.3,1.3,3.1], [-13.8,-6,1.3,1.3,3.1],
    [13.8,-1,1.3,1.3,3.1], [13.8,-11,1.3,1.3,3.1],
    [-3.8,4.1,2.65,1.55,1.02], [5.3,8.7,1.6,2.35,1.08],
    [2.8,-7.2,2.8,1.5,1.02], [-9.4,-11,1.6,2.3,1.06],
    [6.5,-13.75,1.55,1.55,3.35], [-5.2,11.9,1.4,1.4,3.35],
    [-12.7,2.9,2.2,1.65,1.06,gallery], [11.1,-7,1.8,2.4,1.06,gallery],
    [-9.8,-4.8,1.55,1.55,2.93,gallery], [14,-3.9,1.55,1.55,2.93,gallery],
    bench, ...writingDesks, ...walls,
  ],
  // West stairs by reception, east stairs by the meeting suite and a third
  // approach up the back of the suspended crossing.
  stairs:[
    [-9.45,10.5,3.7,7,gallery,'-z'], [9.25,4.5,3.5,7,gallery,'-z'],
    [-3.9,-8.5,3.2,7,gallery,'z'],
  ],
  items:[
    // Logical support, visible worktop, then the long axis of the loose item.
    [-1.32,10.01,'maul',0,0,1.14],
    [10.12,11.005,'stream',.85,.4995,-1.485],
    [-12.6,9.3,'shard',0,0,.94],
    [-3.6,-1.95,'scatter',0,0,-.89],
    [3.61,-6.67,'disc',1.02,.773,.4],
    [-12.7,-11.2,'pulse',0,0,2.17],
    [-13.19,6.395,'lance',4.44,4.44,1.53],
    [10.4,-1.2,'maul',gallery,gallery,-1.08],
    [1.17,-4.39,'scatter',4.41,4.41,-1.497],
  ],
  props:[
    ...windows, [-7.2,1.89,.64,.64,.92,'core'], [4.4,-11.4,.64,.64,.92,'core'],
    [5.9,6.99,.7,.7,1.1,'vase'], [-6.18,-10.8,1.1,1.1,1.12,'crate'],
    [-12,-3.8,.64,.64,.92,'core',gallery],
  ],
  spawns:[
    [-1.46,7.86], [-8.6,3.4,gallery], [4.05,3.34], [2.41,-2.42,gallery],
    [11.8,8.8], [-12.6,1.9], [.46,-6.7], [10.1,-3.1,gallery],
    [-12.2,-5.9,gallery], [-10.01,-14.5], [-1,-13.2], [7.9,-10.79,gallery],
    [13.2,-6.4], [3.76,-14.8], [-4.14,-2.66,gallery], [-6.14,7.66],
    [9.7,13.5], [-12.9,13.45], [0,15.4], [13.8,4.1],
  ],
  waves:[
    [[0,'saber',0],[3,'pulse',0],[2,'stream',0],[1,'scatter',2.65],[4,'saber',2.65]],
    [[7,'lance',0],[5,'saber',0],[6,'pulse',0],[14,'saber',2.4],[12,'maul',2.4],[16,'scatter',4.6]],
    [[13,'stream',0],[8,'lance',0],[19,'saber',0],[11,'scatter',2.2],[9,'maul',2.2],[17,'pulse',4.45],[3,'saber',4.45]],
  ],
}

const { PI, sin, cos } = Math
const ink = '#17283b', steel = '#819bb1', white = '#e1ebef', trim = '#b1bfcd'
const slate = '#435973', blue = '#31588a', glass = '#799fb8'
const cyan = '#c5f2ff', light = '#f1fbff'

// The skylight casts a skewed grid across the polished limestone. Project
// contact shadows from the same rectangles the movement system uses.
function pavement(group, random) {
  const c = paper(2048)
  c.scale(2048/32,2048/34)
  c.translate(16,17)
  c.fillStyle='#8097a9'
  c.fillRect(-16,-17,32,34)
  for (let j=-8;j<8;j++) {
    for (let i=-8;i<8;i++) {
      const x=i*2, z=j*2.125
      c.fillStyle=['#bccbd6','#b3c2cf','#b3c6d2','#b9c7d1'][Math.floor(random()*4)]
      c.fillRect(x+.009,z+.009,1.98,2.105)
      stroke(c,'#f6ffffac',.016,x+.015,z+2.11,x+.015,z+.015,x+1.98,z+.015)
    }
  }
  for (let i=0;i<1200;i++) {
    brush(c,random()*32-16,random()*34-17,.04+random()**2*1.9,.014+random()*.12,
      -.31-random()*.1,i%2 ? '#394e6b15' : '#f6fdff44',random)
  }
  c.save()
  c.transform(1,-.32,.27,1,0,0)
  for (let i=-6; i<6; i++) {
    const z=i*4
    for (let j=-3; j<3; j++) {
      c.fillStyle=wash(c,['#f6feff6b','#dfeeff08'],-15,0,21,0)
      c.fillRect(j*6+.12,z+.11,5.76,3.71)
    }
    stroke(c,'#3a58713a',.15,-24,z,24,z)
    stroke(c,'#3a587124',.04,-24,z+.21,24,z+.21)
  }
  c.restore()
  for (const [x,z,w,d,h,y] of [...map.boxes,...map.stairs]) {
    if (y===gallery) continue
    const high = y===3.1
    const l=x-w/2, r=x+w/2, top=z-d/2, bottom=z+d/2
    const dx=.72*(high ? gallery : h), dz=.35*(high ? gallery : h)
    c.fillStyle=wash(c,['#2c375774','#42476445'],x,z,x+dx+.5,z+dz+.5)
    c.beginPath()
    if (high) {
      c.rect(l+dx,top+dz,w,d)
    } else {
      for (const [u,v] of [[l,top],[r,top],[r+dx,top+dz],[r+dx,bottom+dz],[l+dx,bottom+dz],[l,bottom]]) c.lineTo(u,v)
    }
    c.fill()
    for (let i=0;i<12;i++) {
      const t=(high ? .12 : .036)*i
      c.fillStyle=high ? '#32314a05' : '#11152c13'
      c.fillRect(l-t,top-t,w+t*2,d+t*2)
    }
  }
  paperTrail(c,false)
  // Paper trails rest flush with the floor. Their printed headings give
  // the lobby a human scale even when the player is looking straight down.
  for(const [x,z] of [[-3.5,6.08],[4,8.55],[2,-5.57],[-6.53,-13.5],[10.25,11.6]]) {
    for(let i=0;i<5;i++) {
      c.save()
      c.translate(x+random()*1.53-.77,z+random()*1.35-.7)
      c.rotate(random()*3.14)
      c.fillStyle='#23335572'
      c.fillRect(-.14,-.173,.293,.39)
      c.fillStyle=i===1?'#506a81':'#ecf4fd'
      c.fillRect(-.14,-.196,.276,.392)
      c.fillStyle=i===1?'#e6f3fa':'#48617d'
      c.fillRect(-.094,-.15,.132,.035)
      for(let j=0;j<5;j++) c.fillRect(-.094,.05*j-.063,.182-j*.014,.012)
      c.restore()
    }
  }
  for(const [x,z,w,d,,dir] of map.stairs) {
    c.save()
    c.translate(x,z)
    if(dir==='z') c.rotate(PI)
    c.translate(0,d*.5+.58)
    c.fillStyle='#3c556fbc'
    c.font='bold .51px sans-serif'
    c.textAlign='center'
    c.fillText('28',.224,.18)
    stroke(c,'#3c556fbc',.082,-.47,.23,-.47,-.247)
    stroke(c,'#3c556fbc',.082,-.68,-.018,-.47,-.247,-.26,-.018)
    c.restore()
  }
  const m = new T.Mesh(new T.PlaneGeometry(32,34),new T.MeshBasicMaterial({map:paint(c)}))
  m.rotation.x=-PI/2
  group.add(m)
}

// One sheet spans both wing terraces and the connecting walk. Projecting
// the same tile coordinates over all three pieces removes seams at joins.
function galleryTiles(group) {
  const random=randomGenerator(24203)
  const c = paper(2048,1280)
  c.scale(64,64)
  c.translate(16,13)
  c.fillStyle='#82939c'
  c.fillRect(-16,-13,32,20)
  for (let i=-8;i<8;i++) {
    for (let j=0;j<10;j++) {
      const x=i*2, z=j*2-13
      c.fillStyle=['#8b9ea9','#889ba6','#91a3b1','#8da0ae'][Math.floor(random()*4)]
      c.fillRect(x+.012,z+.012,1.978,1.978)
      stroke(c,'#ffffffa6',.025,x+.028,z+1.96,x+.028,z+.026,x+1.98,z+.026)
    }
  }
  for (const edge of [
    [-16,7,-7,7,-7,-1,7,-1,7,1,16,1],
    [-16,-8,-7,-8,-7,-5,7,-5,7,-13,16,-13],
  ]) {
    stroke(c,'#66748a',.43,...edge)
    stroke(c,'#eef9ff',.16,...edge)
  }
  for (let i=0;i<760;i++) {
    const x=random()*32-16,z=random()*20-13
    brush(c,x,z,random()*1.26,.04+random()*.06,-.34,i%3 ? '#39578214' : '#f1feff42',random)
  }
  for (let i=-4;i<=4;i++) stroke(c,'#4144561a',.42,-16,i*4-8,16,i*4+8)
  for (const [x,z,w,d,h,y] of map.boxes) {
    if (y !== gallery) continue
    const l=x-w/2,r=x+w/2,a=z-d/2,v=z+d/2
    const dx=.72*h,dz=.35*h
    c.fillStyle=wash(c,['#32365573','#333b5e4d'],x,z,x+dx+.64,z+dz+.64)
    c.beginPath()
    for (const [u,t] of [[l,a],[r,a],[r+dx,a+dz],[r+dx,v+dz],[l+dx,v+dz],[l,v]]) c.lineTo(u,t)
    c.fill()
    c.fillStyle='#20223a1a'
    for (let i=1;i<12;i++) {
      const m=i*.027
      c.fillRect(l-m,a-m,w+2*m,d+2*m)
    }
  }
  const material=new T.MeshBasicMaterial({map:paint(c)})
  for (const [x,z,w,d,h,y] of map.boxes) {
    if (y!==3.1) continue
    const g = new T.PlaneGeometry(w,d)
    const uv=g.attributes.uv
    for (let i=0;i<uv.count;i++) {
      uv.setXY(i,(x+16+(uv.getX(i)-.5)*w)/32,(7-z+(uv.getY(i)-.5)*d)/20)
    }
    const deck = new T.Mesh(g,material)
    deck.position.set(x,y+h,z)
    deck.rotation.x=-PI/2
    group.add(deck)
  }
}


// Screens, files and folded paper are drawn into the same batch as the desks.
function monitor(b, x, y, z, yaw, size=1) {
  b.at(x,y,z,yaw,()=>{
    b.metal.box(0,.013,0,.28,.026,.19,slate)
    b.metal.box(0,.12,-.026,.049,.22,.054,ink)
    const w=.59*size, h=.34*size
    b.box(0,.285,0,w,h,.041,ink,.008)
    b.panel(0,.29,.021,w-.028,h-.031,'#284461')
    b.panel(-w*.305,.29,.023,w*.28,h-.058,'#50779c')
    b.panel(w*.135,.347,.023,w*.53,.076,'#94b4cb')
    for(let j=0;j<5;j++) b.panel(w*.09,.293-j*.021,.024,w*(.46-.04*(j%3)),.008,trim)
    b.box(0,.013,.216,.376,.026,.132,slate)
    for(let j=0;j<4;j++) b.box(0,.027,.168+j*.029,.344,.005,.017,ink)
  })
}

function taskChair(b,x,y,z,yaw) {
  b.at(x,y,z,yaw,()=>{
    b.metal.box(0,.26,0,.066,.44,.066,slate)
    for(let j=0;j<5;j++) b.at(0,0,0,j*2*PI/5,()=>{
      b.metal.box(0,.102,.137,.035,.032,.27,ink)
      b.box(0,.052,.257,.06,.1,.075,ink,.02)
    })
    b.box(0,.472,0,.494,.112,.446,ink,.067)
    b.box(0,.512,0,.478,.055,.423,slate,.052)
    b.box(0,.78,-.195,.436,.616,.072,ink,.031,.95)
    b.panel(0,.847,-.157,.37,.39,slate,.57)
    for(const side of [-1,1]){
      b.metal.box(.251*side,.58,0,.022,.228,.034,steel)
      b.box(.251*side,.696,0,.063,.041,.244,ink,.011)
    }
  })
}

function folder(b,x,y,z,angle,color) {
  b.at(x,y,z,angle,()=>{
    b.box(0,.011,0,.258,.022,.33,color)
    b.box(.018,.025,0,.211,.009,.30,white)
    b.box(-.042,.032,-.106,.07,.006,.021,blue)
    for(let j=0;j<5;j++) b.box(.012,.032,-.069+j*.023,.164,.004,.005,steel)
  })
}

// Keep the laptop lids and desk dividers inside the collision volume.
function counter(b,w,d,h) {
  b.metal.box(0,.085,0,w-.07,.17,d-.09,ink,.015)
  b.box(0,.4,0,w-.1,.6,d-.13,trim)
  b.metal.box(0,.71,0,w-.045,.036,d-.05,slate)
  b.box(0,.749,0,w,.048,d,'#97a9b9',.018)
  const divider=d*.5-.046
  b.box(0,.52,-divider,w,1.01,.09,slate,.018)
  b.metal.box(0,h-.019,-divider,w,.038,.104,steel)
  b.metal.panel(0,.518,-divider+.048,w-.043,.937,steel)
  b.panel(0,.51,divider-.016,w-.13,.038,ink)
  b.metal.box(-w*.29,.89,-.02,.43,.228,.035,ink)
  b.metal.box(-w*.29,.781,.086,.434,.018,.226,slate)
  b.panel(-w*.29,.89,.001,.393,.195,'#163252')
  b.panel(-w*.29-.129,.89,.002,.118,.177,'#385880')
  for(let j=0;j<8;j++) {
    const width=.061+.037*sin(j*7)
    b.panel(-w*.29-.128,.961-j*.018,.003,width,.006,white)
    const h=.03+.01*j+.027*cos(j*4)
    b.panel(-w*.29+.085+(j-4)*.029,.828+h*.5,.003,.019,h,j%2?glass:cyan)
  }
  for(let j=0;j<5;j++) {
    b.box(-w*.29,.794,.031+j*.028,j===4?.146:.362,.006,.022,ink)
  }
  b.metal.box(-w*.29,.792,.179,.131,.003,.056,steel)
  for (let j=0;j<3;j++) {
    b.metal.panel(w*.31,.209+j*.18,divider-.014,.204,.032,slate)
    b.metal.panel(w*.31,.151+j*.18,divider-.014,.501,.01,steel)
  }
  for (let i=0;i<4;i++) folder(b,w*.27,.773+i*.03,-.19,i*.06-.1,i%2?steel:blue)
  folder(b,w*.073,.773,.31,.47,trim)
}

function files(b,w,d,h) {
  b.metal.box(0,h/2,0,w,h,d,slate,.03)
  for (let i=0;i<4;i++) b.at(0,0,0,i*PI*.5,()=>{
    const width=(i%2?d:w), z=(i%2?w:d)*.5
    b.metal.panel(0,h/2,z+.002,width-.051,h-.21,trim)
    if(i%2) {
      b.panel(0,h*.53,z+.005,width-.11,h*.47,ink)
      for (let j=0;j<3;j++) {
        const shelf=h*.312+j*.46
        b.metal.panel(0,shelf,z+.008,width-.11,.038,white)
        for (let k=0;k<11;k++) {
          const x=(k-5)*.109
          const col=[steel,white,blue,slate][(k*7+j)%4]
          b.panel(x,shelf+.22,z+.01,.099,.384,col)
          b.panel(x,shelf+.27,z+.012,.065,.116,white)
          b.panel(x,shelf+.117,z+.013,.031,.023,ink)
        }
      }
    } else {
      b.metal.panel(0,h/2,z+.004,.022,h-.21,slate)
      for(const side of [-1,1]) b.metal.box(side*.064,h*.44,z+.023,.028,.31,.04,ink)
      for (let j=0;j<5;j++) b.metal.panel(-width*.253,h-.25-.035*j,z+.007,.315,.017,slate)
    }
  })
}

function floorStructure(b) {
  for (const box of map.boxes) {
    if (box===bench || writingDesks.includes(box) || walls.includes(box)) continue
    const [x,z,w,d,h,y=0]=box
    b.at(x,y,z,0,()=>{
      if (y===3.1) {
        b.metal.box(0,.045,0,w,.09,d,ink)
        b.box(0,.245,0,w,.31,d,trim)
        b.metal.box(0,.405,0,w,.024,d,slate)
        b.metal.box(0,.4385,0,w,.043,d,steel)
        // A thin fascia meets the tile edge without doubling the upper face.
        for(const s of [-1,1]) {
          b.metal.panel(0,.48,s*d*.5,w,.04,steel)
          b.at(s*w*.5,0,0,PI/2,()=>b.metal.panel(0,.48,0,d,.04,steel))
        }
        for (let j=0;j<w-1;j+=2.7) {
          for(let k=0;k<d-1;k+=3) b.box(-w*.5+j+1,-.02,-d*.5+k+1.42,.082,.04,1.37,light)
        }
      } else if (h===3.1) {
        b.box(0,h*.5,0,w,h,d,white,.018)
        b.metal.box(0,.093,0,w+.006,.186,d+.006,slate)
        for(let i=0;i<4;i++) b.at(0,0,0,i*PI*.5,()=>{
          b.metal.panel(-w*.355,1.63,d*.5+.008,.022,2.89,steel)
          b.metal.panel(-w*.415,1.63,d*.5+.008,.036,2.89,slate)
          b.panel(.239,1.48,d*.5+.008,.204,.275,blue)
          b.panel(.239,1.507,d*.5+.01,.113,.041,light)
          b.panel(.239,1.463,d*.5+.01,.084,.016,white)
        })
      } else if (h>2) {
        files(b,w,d,h)
      } else {
        b.at(0,0,0,w>d?0:PI*.5,()=>counter(b,Math.max(w,d),Math.min(w,d),h))
      }
    })
  }
  for (const [x,z,w,d,h,axis] of map.stairs) {
    const count=21, rise=h/count, stride=d/count
    b.at(x,0,z,axis==='z' ? PI : 0,()=>{
      for (let i=0;i<count;i++) {
        const y=(i+1)*rise
        const v=d*.5-(i+.5)*stride
        b.box(0,(y-.042)/2,v,w,y-.042,stride,slate)
        const cut=i===count-1 ? .0025 : 0
        b.box(0,y-.021,v+cut*.5,w+.004,.042,stride+.005-cut,trim)
        b.metal.box(0,y-.023,v+stride/2,w,.029,.023,white)
        for (const s of [-1,1]) b.box(s*(w*.5-.072),y+.005,v,.141,.01,stride,blue)
      }
      b.metal.box(0,.058,d*.5+.009,w,.116,.043,steel)
      for(const s of [-1,1]) b.at(s*(w*.5+.016),0,0,s*PI/2,()=>{
        for(const j of [1,6,11,16,20]) {
          b.metal.box(s*(j-.5*count-.5)*stride,j*rise+.374,0,.055,.933,.063,slate)
        }
        b.metal.bar(-s*d*.49,.906,s*d*.49,h+.836,.046,.08,.095,ink)
        b.bar(-s*d*.49,.929,s*d*.49,h+.859,.05,.031,.105,'#bc9668')
        b.metal.bar(-s*(d/2-.46),.077,s*d*.5,h-.126,.001,.17,.032,steel)
        b.bar(-s*(d/2-.5),.063,s*d*.5,h-.281,.002,.039,0,light)
      })
    })
  }
}

function district(group) {
  const sky=panorama(group,palettes[0],0,randomGenerator(49),{x:.238,y:.535,radius:.18})
  sky.position.set(0,1.62,13)
  avenue(group,'office')
}

function sign(group,x,y,z,yaw,w,h,text,background,foreground,brand=false) {
  const c=paper(1024,Math.max(64,Math.round(1024*h/w)))
  const H=c.canvas.height
  c.fillStyle=background
  c.fillRect(0,0,1024,H)
  c.textBaseline='middle'
  c.textAlign='center'
  c.fillStyle=foreground
  c.font='bold '+Math.floor(H*(brand ? .38 : .61))+'px sans-serif'
  if(brand) {
    c.save()
    c.transform(1,0,-.4,1,0,0)
    for(let i=0;i<3;i++) c.fillRect(139+53*i,H*.28,39,H*.43)
    c.restore()
    c.fillText(text,556,H*.512,668)
  } else c.fillText(text,512,H*.521,921)
  const plaque=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:paint(c)}))
  plaque.position.set(x,y,z)
  plaque.rotation.y=yaw
  group.add(plaque)
}

// A service core anchors each end of the atrium. Recessed lifts, floor
// numbers and opposite wall finishes help a player orient after turning.
function elevators(group,b,side) {
  const yaw=side===-1?0:PI
  // The opaque core sits ahead of the curtain wall and its bright mullions.
  const z=side*16.92
  const front=side<0, center=front?0:-2
  b.at(center,0,z,yaw,()=>{
    if(front) {
      // The working car occupies the right shaft behind the north wall.
      b.box(0,5.9,-.33,9.68,6.39,.63,white)
      b.box(-1.9,1.35,-.33,5.88,2.71,.63,white)
      b.box(4.3,1.35,-.33,1.08,2.71,.63,white)
    } else b.box(0,4.51,-.33,9.68,9.17,.63,slate)
    b.box(0,-27.06,-.46,9.66,53.88,.73,steel)
    for(let j=-3;j<=3;j++) {
      if(front && j>0 && j<3) b.metal.box(j*1.36,5.9,-.016,.05,6.2,.041,steel)
      else b.metal.box(j*1.36,4.5,-.016,.05,9,.041,front?steel:ink)
    }
    for (const s of [-1,1]) {
      if(front && s>0) b.metal.box(2.4,2.94,.012,2.72,.48,.061,ink)
      else b.at(s*2.4,0,0,0,()=>{
        b.metal.box(0,1.59,.012,2.56,3.18,.061,ink)
        b.metal.panel(0,1.47,.051,2.28,2.94,slate)
        for (const j of [-1,1]) {
          b.metal.panel(j*.54,1.399,.055,1.06,2.79,trim,.44)
          b.metal.panel(j*.914,1.399,.057,.053,2.79,white,.46)
          b.metal.panel(j*.17,1.399,.059,.031,2.79,white,.46)
        }
        b.panel(0,2.986,.055,.35,.044,cyan)
        b.metal.box(-s*1.526,1.28,.016,.15,.37,.069,slate)
        b.panel(-s*1.526,1.346,.053,.055,.037,white)
        b.panel(-s*1.526,1.231,.053,.055,.037,blue)
      })
      b.metal.box(s*4.726,4.5,.014,.194,9,.17,ink)
      b.panel(s*4.726,5.9,.104,.068,5.84,cyan)
    }
    b.metal.box(0,3.47,.049,9.34,.086,.13,slate)
  })
  if(front) sign(group,center,6.94,z+.063,yaw,7.5,1.64,'VENTRA','#203754','#e0f7ff',true)
  sign(group,center,1.57,z-side*.059,yaw,.59,.59,'27','#233c5a','#e2f5ff')
}

function officeFloor(b,y,conference,studio) {
  b.box(0,y-.12,-3,11,.24,6,steel)
  b.metal.box(0,y-.084,-.064,11.02,.162,.27,slate)
  if(studio) {
    b.metal.box(-3.7,y+.19,-.182,3.6,.38,.089,ink)
    b.metal.box(2.98,y+.19,-.182,5.04,.38,.089,ink)
  } else b.metal.box(0,y+.19,-.182,11,.38,.089,ink)
  for(const s of [-1,1]) {
    b.metal.box(s*5.36,y+1.6,-.23,.27,3.22,.43,slate)
    b.metal.box(s*5.36,y+1.589,-3,.28,3.235,.33,steel)
  }
  b.box(0,y+3.2675,-3,11,.165,6,trim)
  for(const side of [-1,1]) {
    b.box(side*5.48,y+1.61,-3,.095,3.22,6,white)
    b.box(side*2.49,y+3.13,-3,3.5,.051,.22,light)
  }
  if(conference) {
    const table=studio?-2.52:-2.34
    b.box(0,y+.775,table,6.6,.062,1.48,white,.14)
    for(const s of [-1,1]) {
      b.metal.box(s*2.38,y+.372,table,.225,.744,1.14,ink)
      for(let j=-2;j<=2;j++) {
        if(!studio || s<0 || j<-1 || j>0) taskChair(b,j*1.174,y,table+s*1.09,s>0?PI:0)
        folder(b,j*1.174,y+.81,table+s*.47,.1-.15*j,steel)
      }
    }
    b.box(0,y+1.57,-5.94,11,3.21,.09,trim)
    b.box(0,y+1.69,-5.77,3.74,1.98,.19,ink)
    b.panel(0,y+1.69,-5.66,3.665,1.901,blue)
    for(let i=0;i<15;i++) {
      const h=.5+sin(i*2.1)*.28+i*.045
      b.panel(i*.16-.71,y+1.01+h*.5,-5.649,.117,h,white)
    }
    for(let j=0;j<5;j++) b.panel(-1.33,y+2.17-j*.154,-5.645,.62,.056,white)
  } else {
    // A continuous opaque spandrel, returns and two rails break the view
    // to the avenue behind the run of studio desks.
    b.box(0,y+.62,-5.9,10.86,1.24,.194,trim)
    for(const h of [1.26,2.79]) b.metal.box(0,y+h,-5.91,11,.088,.22,slate)
    for(let j=-3;j<=3;j++) b.metal.box(j*1.57,y+2.2,-5.89,.075,2,.193,slate)
    for(let j=-2;j<=2;j++) b.at(j*1.89,y,-2,0,()=>{
      b.box(0,.75,0,1.87,.075,1.12,white)
      b.metal.box(-.93,.675,0,.049,1.35,1.13,slate)
      b.metal.box(0,.646,-.54,1.854,1.28,.06,steel)
      monitor(b,-.24,.7875,-.17,.24)
      monitor(b,.387,.7875,-.24,-.173)
      taskChair(b,.118,0,.919,PI+j*.28)
    })
  }
}

// The glazed meeting rooms lie beyond the collision boundary. The floor
// inside the play space stays open, even beneath the connecting walkway.
function facade(group,b) {
  const panes=new Masonry()
  for(let k=0;k<4;k++) {
    const size=k%2?34:32, z=k%2?-16.066:-17.1
    const angle=k*PI/2, x=z*sin(angle), depth=z*cos(angle)
    b.at(x,0,depth,angle,()=>{
      // Break the sill, window films and mullions at both actual openings.
      if(k<2) {
        const left=k===0?1.04:-2.43, right=k===0?3.76:0
        b.metal.box((left-size/2)/2,.097,0,size/2+left,.194,.189,ink)
        b.metal.box((right+size/2)/2,.097,0,size/2-right,.194,.189,ink)
      } else b.metal.box(0,.097,0,size,.194,.189,ink)
      b.box(0,8.73,0,size,.29,.39,white)
      for(let i=0;i<=14;i++) {
        const offset=size*(i/14-.5)
        if(k===0 && i===8) continue
        b.metal.box(offset,4.5,0,.083,9,.142,slate)
        b.metal.panel(offset-.027,4.5,.073,.019,9,white)
      }
      for(const y of [3.47,6.981]) {
        b.metal.box(0,y,0,size,.143,.189,slate)
        b.metal.panel(0,y+.046,.099,size,.027,white)
      }
      if(k%2) {
        const shift=k===1 ? -.46 : -6.23
        // Return the occupied wing to the lower podium and wrap both
        // ends. No projecting desk slab can be seen suspended in space.
        b.box(shift,-27.08,-3.04,11.12,53.8,6.08,steel)
        for(const s of [-1,1]) {
          b.metal.box(shift+s*5.45,4.38,-5.97,.22,8.92,.23,slate)
          b.box(shift+s*5.45,7.84,-3,.16,2.18,6,steel)
        }
        b.box(shift,8.89,-3,11.12,.31,6.08,white)
        b.box(shift,7.86,-5.89,11.06,1.77,.15,steel)
        for(let i=-3;i<=3;i++) b.metal.box(shift+1.57*i,4.39,-6.015,.061,9,.115,slate)
        for(const y of [0,3.6,6.89,8.67]) b.metal.box(shift,y,-6,11,.129,.17,slate)
        for(const floor of [0,gallery]) b.at(shift,floor,0,0,()=>{
          const studio=k===1 && !floor
          officeFloor(b,0,(k===3)===(floor===gallery),studio)
          if(studio) {
            b.box(-.756,2.93,0,2.43,.514,.23,steel)
            for(const s of [-1,1]) b.box(-.756+s*1.106,1.34,0,.22,2.68,.23,slate)
            return
          }
          b.box(0,1.073,-.092,11,.08,.022,white)
          b.box(0,1.195,-.092,11,.028,.022,white)
        })
      }
    })
    panes.at(x,0,depth,angle,()=>{
      for (let j=0;j<14;j++) {
        const pitch=size/14, dx=pitch*(j-6.5)
        if((k===0 && (j===7 || j===8)) || (k===1 && j===6)) {
          panes.panel(dx,6.22,0,pitch,5.56,'#d3fbff')
          continue
        }
        panes.panel(dx,4.5,0,pitch,9,j%3?'#d3fbff':'#8fc2dc')
        for(const s of [0,.16]){
          const bottom=1.6+1.5*cos(j), top=bottom+2.35
          const a=dx-.97+s, d=a+.81
          const width=s?.034:.13
          panes.face([[a,bottom,.002],[a+width,bottom,.002],[d+width,top,.002],[d,top,.002]],light,1,.26)
        }
      }
    })
  }
  const skin=panes.mesh(group)
  Object.assign(skin.material,{transparent:true,opacity:.177,depthWrite:false,forceSinglePass:true})
  elevators(group,b,-1)
  elevators(group,b,1)
  sign(group,0,3.326,-.952,0,4.08,.31,'‹    GALLERY       /       BOARDROOM    ›','#193757','#f3fcff')
  sign(group,-15.89,2.907,1.215,PI*.5,2.25,.34,'MEETING   27B','#294569','#f5fcff')
  sign(group,15.89,6.248,-6.15,-PI*.5,3.82,.46,'BOARDROOM','#294569','#f5fcff')
}

function ceiling(b) {
  for(const side of [-1,1]) {
    b.box(side*12.094,9.14,0,8.21,.37,34,white)
    b.box(0,9.14,side*13.1,16,.37,8,trim)
    b.metal.box(side*8,9.18,0,.304,.72,34,slate)
    b.metal.box(0,9.18,side*9,16,.72,.43,slate)
    for(let j=0;j<12;j++) {
      const width=side*(8.321+j*.654)
      b.metal.box(width,8.875,0,.203,.203,34,trim)
    }
    for(let j=-2;j<=2;j++) {
      b.box(side*11,8.72,j*6.47,.17,.098,4.94,light)
      b.box(side*14,8.72,j*6.47,.17,.098,4.94,light)
      b.box(j*3.21,8.897,side*13.2,.17,.098,5.7,light)
    }
  }
  // Raised glass roof with overlaid acoustic baffles and strip lighting.
  for(let j=-5;j<=5;j++) {
    b.metal.box(j*1.54,9.59,0,.103,.22,18.32,steel)
    b.metal.box(0,9.59,j*1.77,16,.21,.066,steel)
    if (j%2) continue
    const y=7.52+.89*Math.cos(j*1.05)
    b.box(j*1.25,y,.89,.222,.206,9.69,slate)
    b.box(j*1.25,y-.115,.89,.171,.031,9.62,light)
    for(const s of [-1,1]) b.metal.box(j*1.25,(y+9.6)*.5,.89+s*3.484,.015,9.6-y,.016,ink)
  }
}

// Loose reports hang in the updraft. Advance them on the same clock as
// the actors, with one buffer upload for all of the folded sheets.
function reports(group,random) {
  const seeds=Array.from({length:9},()=>[
    random()*8-4, random()*8-2, random()*6.5, random()*6.28,
  ])
  const geo=new T.BufferGeometry()
  const pos=new T.BufferAttribute(new Float32Array(18*seeds.length),3)
  geo.setAttribute('position',pos)
  const faces=[], colors=[]
  for (let j=0;j<seeds.length;j++) {
    for (let s=0;s<2;s++) {
      const k=j*6+s*2
      faces.push(k,k+1,k+2,k+1,k+2,k+3)
    }
    for (const a of [.51,.45,.84,.92,.66,.53]) colors.push(a,a*1.05,a*1.15)
  }
  geo.setIndex(faces)
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const sheets=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  sheets.frustumCulled=false
  group.add(sheets)
  return t=>{
    for(let j=0;j<seeds.length;j++) {
      const [x,z,offset,phase]=seeds[j]
      const a=phase+t*.794
      const y=5.65+1.47*sin(offset+t*.424)
      for(let i=0;i<6;i++) {
        const u=((i>>1)-1)*.146, v=(i%2-.5)*.22
        pos.setXYZ(j*6+i,x+1.2*sin(a)+u*cos(a)-v*sin(a), y+u*sin(a*3)+v*cos(a*3)+Math.abs(u)*.35,
          z+.58*cos(a)+u*sin(a)+v*cos(a))
      }
    }
    pos.needsUpdate=true
  }
}

// Open house on the design floor. The warm timber canopy folds down towards
// the galleries, with the centre of the skylight open above the crossing.
function designWeek(group,b) {
  const oak=['#966c4f','#c18e5f','#ac805a','#b18560']
  for(const s of [-1,1]) {
    for(let i=0;i<25;i++) {
      const x=s*(4.27+i*.437)
      const drop=.48+1.37*(.5+.5*cos(i*.383-.73))
      const y=8.61-drop
      b.box(x,y+.19,-.56,.101,.38,20.52,oak[i%4])
      b.metal.box(x,8.83-drop/2,-10.41,.032,drop+.36,.035,slate)
      b.metal.box(x,8.83-drop/2,9.2,.032,drop+.36,.035,slate)
      if(i%5===2) b.box(x,y-.011,-.56,.067,.023,20.24,'#fff3d7')
    }
    // The planting is attached to the outer fascia, clear of travel paths.
    planter(b,s*3.81,3.49,-.805,0,7,246+s)
    planter(b,s*5.56,3.5,-5.19,PI,5,794+s)
    planter(b,s*6.82,3.49,-6.57,-s*PI/2,5,499+s)
    planter(b,s*6.82,3.49,-.08,-s*PI/2,3,881+s)
    for(let i=0;i<48;i++) {
      const x=s*(.17+i*.138)
      b.panel(x,3.3,-.973,.117,.33,oak[(i>>1)%4])
    }
  }
  planter(b,-6.81,3.49,4.36,PI/2,9,91)
  planter(b,6.81,3.49,-10.46,-PI/2,8,84)
  for (const [x,z,w,d,h,y=0] of map.boxes) {
    if(h>1.1 || h<1) continue
    const width=Math.max(w,d), depth=Math.min(w,d)
    b.at(x,y,z,w>d?0:PI*.5,()=>{
      // Slatted oak fascia, a brushed brass base and a low amber task light.
      for(let s of [-1,1]) {
        const n=Math.floor(width/.097)
        for(let j=0;j<n;j++) b.panel((j-(n-1)/2)*.097,.418,s*depth*.5+s*.003,
          .082,.52,oak[(j+2)%4],.46)
        b.metal.panel(0,.118,s*(depth*.5+.004),width-.034,.043,'#e4b87a')
      }
      supplyTray(b,-width*.391,.773,-.421,-.09)
      b.metal.box(.02,.781,-.52,.23,.016,.15,slate,.04)
      b.bar(.02,.782,.213,1.055,-.52,.022,.024,ink)
      b.metal.bar(.197,1.052,.49,1.052,-.52,.062,.062,'#c19045')
      b.box(.36,1.021,-.546,.25,.014,.047,'#fff7c9')
      // A few loose material samples with colour chips pinned to the divider.
      for(let j=0;j<5;j++) {
        const u=width*.26-.27+j*.117
        b.panel(u,.877,-depth*.5+.097,.099,.141,white)
        b.panel(u,.901,-depth*.5+.098,.084,.076,[slate,trim,'#c89657','#4e7b7f','#789584'][j])
      }
    })
  }
  b.metal.box(0,9.56,3.1,16,.077,.36,steel)
  const prints=[
    print(group,b,-6.07,6.45,3.1,1.85,3.12,.14,9.59,false),
    print(group,b,6.3,6.17,3.1,1.48,2.61,-.14,9.59,false),
  ]
  return time=>{ for (const tick of prints) tick(time) }
}

export function build(scene) {
  const group=new T.Group()
  group.name='Headquarters'
  scene.add(group)
  const background=scene.background, fog=scene.fog
  scene.background=new T.Color('#d8eafa')
  scene.fog=new T.Fog('#e0eaf4',18,99)
  const key=new T.DirectionalLight('#f3fafc',2.25)
  key.position.set(-12,15,-5)
  const fill=new T.DirectionalLight('#b6e3f5',.72)
  fill.position.set(8,4,10)
  group.add(key,fill,new T.HemisphereLight('#dcf6ff','#888b9f',1.55))
  const random=randomGenerator(391277)
  district(group)
  pavement(group,random)
  galleryTiles(group)
  const b=new Masonry()
  floorStructure(b)
  partitions(b,walls,false)
  glazing(b,windows,ink,'#bd9066')
  b.metal.box(-.095,2.91,-1.025,6.83,.38,.235,ink,.017)
  b.metal.box(-.095,2.76,-.903,6.82,.03,.02,'#cda475')
  b.metal.box(-9.15,3.015,1.415,.23,.17,2.41,slate)
  b.metal.box(11.185,3.015,-10.1,3.93,.17,.23,slate)
  sideboard(b,writingDesks[0],false,true)
  sideboard(b,writingDesks[1],false,false,'fern')
  satchel(b,-2.04,0,9.48,.48,true)
  satchel(b,-12.36,0,-11.61,-.28)
  looseForms(b,-12.33,0,9.4,.31)
  looseForms(b,-4.47,0,-1.83,1.02)
  looseForms(b,10.98,gallery,-1.71,-.4)
  looseForms(b,10.85,.4995,11.09,-.12)
  // Five upholstered seats between the check-in counter and the windows.
  const [x,z,w,d,h]=bench
  b.at(x,0,z,0,()=>{
    b.metal.box(0,.17,0,w-.1,.34,d-.08,ink,.08)
    for(let i=-2;i<=2;i++) {
      b.box(i*.9,.407,-.06,.884,.185,d-.12,'#506f76',.061)
      b.box(i*.9,h-.21,.328,.884,.42,.254,'#63818a',.05)
    }
  })
  planter(b,11.09,2.27,11.98,0,9,34)
  planter(b,2.06,2.65,7.75,-PI/2,5,14)
  sign(group,3.58,1.74,6.345,0,1.81,.43,'CHECK IN   ›',ink,light)
  sign(group,-8.959,1.71,4.33,PI/2,2.27,.43,'01   STUDIO',ink,light)
  sign(group,8.854,1.71,-1.17,-PI/2,2.34,.43,'02   MEETING',ink,light)
  sign(group,.94,1.72,-4.367,0,3.41,.43,'‹    EXECUTIVE   28',ink,light)
  sign(group,-10.43,5.19,-.162,0,2.42,.39,'WEST   /   28',ink,light)
  facade(group,b)
  ceiling(b)
  const exhibition=designWeek(group,b)
  const texture=patina()
  const lift=foyer(group,b,texture,entries[0],2.4,-16.92,{lift:true})
  const studio=foyer(group,b,texture,entries[1],-16.066,1.216,{yaw:PI/2})
  b.mesh(group,texture)
  const pages=reports(group,random)
  const update=(time,cues)=>{ exhibition(time); pages(time); lift(time,cues); studio(time,cues) }
  update(0)
  return {
    update,
    dispose() {
      scene.remove(group)
      scene.background=background
      scene.fog=fog
      const resources=new Set()
      group.traverse(item=>{
        if (item.geometry && !item.isSprite) resources.add(item.geometry)
        if (item.material) resources.add(item.material)
        if (item.material?.map) resources.add(item.material.map)
      })
      for (const entry of resources) entry.dispose()
    },
  }
}
