import { foyer } from './foyer.js'
import { glazing } from './glazing.js'
import * as T from 'three/webgpu'
import { avenue } from './avenue.js'
import { sideboard, satchel, looseForms, partitions, planter, paperTrail, print, supplyTray } from './workday.js'
import { Masonry, paint, paper, patina, randomGenerator, palettes, panorama, stroke, brush, wash, haze } from './kit.js'

// Banking hall, customer desks and mezzanine. The upper floor spans three staircases.
const gallery = [
  [0, -12.5, 28, 5, .49, 3.11],
  [-11.5, -4, 5, 12, .49, 3.11], [11.5, -4, 5, 12, .49, 3.11],
]
const pillars = [-1, 1].flatMap(s => [
  [s * 9.6, 1.32, 1.16, 1.26, 3.11],
  [s * 9.6, -10.6, 1.18, 1.16, 3.11],
  [s * 4.64, -12.5, 1.08, 1.42, 3.11],
])
const desks = [-1, 1].flatMap(s => [
  [s * 4.45, 4.27, 4.1, 1.08, 1.08],
  [s * 5.74, -.34, 4.1, 1.08, 1.08],
  [s * 6.25, -10.7, 3.28, 1.08, 1.08, 3.6],
  [s * 11.5, -4.3, 1.08, 4.1, 1.08, 3.6],
])
const counter = [-5.75, 10.28, 3.1, 2.15, 1.09]
const booth = [6.2, 10.1, 2.2, 1.9, 1.25]
// A street-side currency booth splits the entry from the east stair.
// Private boxes below the mezzanine open into two winding side passages.
const depositDesks = [
  [0,-14.49,2.91,.73,.84],
  [11.78,-14.47,2.52,.73,.79,3.6],
  [12.41,-.79,2.42,.68,.81,3.6],
]
const walls = [
  [4.33,7.5,3.04,.5,3.64], [5.6,8.45,.5,1.4,3.64],
  [-6.04,7.37,3.31,.42,2.43],
  [-7.44,1.76,.42,3.12,2.68], [6.82,2.84,.42,3.32,2.68],
  [-9.46,-3.81,.42,5.36,3.11], [-10.88,-6.28,2.42,.42,3.11],
  [9.49,-6.25,.42,6.96,3.11], [10.9,-2.98,2.4,.42,3.11],
  [-6.64,-10.56,3.04,.42,3.11], [7.03,-10.56,3.96,.42,3.11],
  // The upper loan office wraps the north-west corner. Short screens
  // give a choice of inside and outside lines on the opposite balcony.
  [-10.91,-10.73,3.55,.38,2.85,3.6], [-9.625,-12.07,.38,2.3,2.85,3.6],
  [12.55,-1.31,2.9,.36,2.46,3.6], [10.39,-8.07,2.78,.36,2.46,3.6],
  [4.01,-12.08,.38,2.45,2.85,3.6],
]
// A pass-through slot under each teller window leaves the customer side
// of the marble desk free for paperwork. The stair landings stay open.
const tellers=desks.filter(desk=>!desk[5]).map(([x,z,w])=>
  [x,z-.34,w*.91,.07,1.22,'glass',1.245])
const balustrades=[-1,1].flatMap(s=>[
  [9.1*s,-3.4,.07,4.7,1.06,'glass',3.6],
  [6.12*s,-10.09,4.2,.07,1.06,'glass',3.6],
])

const privateOffice=3.35
export const entries=[
  {key:'gallery',from:[0,-16.2,3.6],to:[0,-11.1,3.6],walkStart:2.05},
  {key:'private',from:[privateOffice,-16.6,0],to:[privateOffice,-11.45,0],walkStart:1.99},
]

export const map = {
  bounds: [14, 15], start: [0, 13, 0],
  boxes: [...gallery, ...pillars, ...desks, counter, booth, ...depositDesks, ...walls],
  stairs: [[0, -6.5, 6, 7, 3.6, '-z'], [-11.5, 5.5, 4, 7, 3.6, '-z'], [11.5, 5.5, 4, 7, 3.6, '-z']],
  items: [
    [-1.44,10.08,'shard',0,0,-1.04],
    [5.72,10.81,'disc',1.25,1.1425,.19],
    [-8.6,5.6,'stream',0,0,.69],
    [2.5,2.13,'scatter',0,0,-1.16],
    [-4.4,-6.4,'shard',0,0,1.79],
    [11.78,-14.275,'lance',4.39,4.39,1.61],
    [12.29,-.61,'pulse',4.41,4.41,-1.19],
    [10.3,-6.58,'maul',3.6,3.6,-.68],
    [0,-14.295,'lance',.84,.84,-1.54],
    [-2,-11.4,'disc',3.6,3.6,-.85],
  ],
  props: [
    ...tellers, ...balustrades,
    [7.54, 4.28, .64,.64,.92,'core'], [-7.12, -7, .64,.64,.92,'core'],
    [-8.9, -11.7, .64,.64,.92,'core', 3.6],
    [-3.67, 10.55, .65, .65, 1.1, 'vase'], [5.64, -7.53, 1.2, 1.2, 1.2, 'crate'],
  ],
  spawns: [[-1.62, 6], [-5.1, 5.69], [6.04, 5.75], [10.12, .86, 3.6], [-10.93, 1.07, 3.6],
    [0, -12.06, 3.6], [-7.09, -3.72], [6.73, -3.67], [-11.6, -9, 3.6], [11.31, -8.91, 3.6],
    [8.17, 8.76], [-8.08, 8.81], [-7.33, -13.75, 3.6], [7.35, -13.82, 3.6],
    [-7.08, -12.16], [10.91, -6.75], [8.82, 13.57], [-10.53, 13.52], [0, -.37]],
  waves: [
    [[0,'saber',0], [1,'pulse',0], [3,'stream',0], [10,'maul',2.65], [4,'pulse',2.9]],
    [[4,'scatter',0], [7,'saber',0], [5,'lance',0], [11,'saber',2.4], [9,'stream',2.8], [18,'maul',4.7]],
    [[8,'lance',0], [10,'maul',0], [1,'scatter',0], [3,'saber',2.5], [6,'stream',2.75],
      [13,'lance',4.8], [14,'maul',5.15], [17,'saber',7.25]],
  ],
}


const {PI}=Math
const ink='#43546d', steel='#7e90a2', slate='#627591', led='#fffde7'
const light='#d9e3eb', ice='#edf2f6', marble='#bdc8d1', silver='#a4adbb'
const sides=[-1,1]

function floor(parent,rand) {
  const c = paper(2048)
  c.scale(2048 / 28, 2048 / 30)
  c.translate(14, 15)
  c.fillStyle = '#a5afc3'
  c.fillRect(-14, -15, 28, 30)
  for (let i = -7; i < 7; i++) {
    for (let j = -8; j <= 7; j++) {
      const x = i * 2, z = j * 2 + (i % 2)
      c.fillStyle = ['#afbcd0','#b8c4d5','#b4bfd4','#b8c7dc'][Math.floor(rand()*4)]
      c.fillRect(x + .009, z + .009, 1.982, 1.982)
      stroke(c, '#ffffff80', .014, x, z + 2, x, z, x + 2, z)
    }
  }


  inlay(c)
  paperTrail(c,true)
  // Long bars of skylight and the soft directional shadows of the mullions.
  for (let i=-4;i<=4;i++) {
    const x = i*4
    c.fillStyle = '#fff8eb42'
    c.beginPath()
    c.moveTo(x,-15);c.lineTo(x+3.76,-15);c.lineTo(x+11.76,15);c.lineTo(x+8,15)
    c.fill()
  }
  for (const s of sides) {
    const g=wash(c,['#2833497a','#36475e00'],s*10,0,s*6,0)
    c.fillStyle=g
    c.fillRect(s*6,-15,s*8,30)
  }
  c.fillStyle=wash(c,['#34426794','#4f617800'],0,-10,0,-7)
  c.fillRect(-14,-15,28,9)
  for (const [x,z,w,d,h,y] of map.boxes) if (!y) {
    for (let j=0;j<10;j++) {
      const k=.04*j
      c.fillStyle='#0c19320d'
      c.fillRect(x-w/2-k,z-d/2-k,w+2*k,d+2*k)
    }
  }
  for (let i=0;i<1700;i++) brush(c,rand()*28-14,rand()*30-15,rand()*.52,.018,rand()*.08,'#42546c10',rand)
  for (const s of sides) {
    c.fillStyle = '#8094a0'
    c.fillRect(s*2.5,-3,.04,18)
    c.fillRect(s*2.62,-3,.018,18)
  }
  const tile = new T.Mesh(new T.PlaneGeometry(28,30), new T.MeshBasicMaterial({map:paint(c)}))
  tile.rotation.x=-PI/2
  parent.add(tile)
}

function sign(parent,x,y,z,yaw,w,h,text,bg='#465872',fg='#f7faff') {
  const c=paper(1024,Math.round(1024*h/w))
  c.fillStyle=bg
  c.fillRect(0,0,1024,c.canvas.height)
  c.textAlign='center'
  c.textBaseline='middle'
  c.fillStyle=fg
  c.font='bold '+Math.floor(c.canvas.height*.61)+'px Arial, sans-serif'
  c.fillText(text,512,c.canvas.height*.54,930)
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:paint(c)}))
  m.position.set(x,y,z)
  m.rotation.y=yaw
  parent.add(m)
}

function fixtures(b) {
  for (const [x,z,w,d,h,y] of gallery) {
    // Stack each cross section once. The former core had the same
    // top face as the marble, flickering across the entire upper deck.
    b.metal.box(x,y+.086,z,w,.172,d,ink)
    b.box(x,y+.196,z,w,.048,d,led)
    b.metal.box(x,y+(h+.12)/2,z,w,h-.32,d,steel)
    b.box(x,y+h-.05,z,w,.1,d,marble)
    for (let t=-2;t<=2;t++) {
      b.box(x+(x?0:t*4.85),y-.02,z+(x?t*2:0),2.5,.04,.16,led)
    }
  }
  for (const [x,z,w,d,h] of pillars) {
    b.box(x,h/2,z,w-.06,h,d-.06,marble,.025)
    b.box(x,.12,z,w,.24,d,slate)
    for (const s of sides) b.metal.box(x+s*w*.4, h/2,z,.015,h,d-.045,steel)
    b.metal.box(x,2.41,z,w,.08,d,ink)
  }
  for (const [x,z,w,d,rise] of map.stairs) {
    const n=21
    for (let j=1;j<=n;j++) {
      const h=j*rise/n, at=z+d*.5-(j-.5)*d/n
      b.metal.box(x,(h-.04)/2,at,w,h-.04,d/n,steel)
      // Trim the final tread flush to the landing so its top never overlaps.
      const trim=j===n ? .011 : 0
      b.box(x,h-.02,at+trim*.5,w+.008,.04,d/n+.022-trim,marble)
      for (const s of sides) {
        b.metal.box(x+s*(w*.5-.12),h+.003,at,.17,.017,d/n+.026,ink)
        b.box(x+s*(w*.5-.2),h-.03,at,.07,.054,d/n+.035,led)
      }
    }
    for (const s of sides) b.at(x+s*(w*.5-.054),0,z,s*PI/2,()=>{
      for(const j of [1,7,13,19]) b.metal.box(s*(j/n-.5)*d,j*rise/n+.401,0,.05,.903,.051,ink)
      b.metal.bar(-s*d*.49,.916,s*d*.49,rise+.844,.048,.081,.096,ink)
      b.metal.bar(-s*d*.49,.943,s*d*.49,rise+.871,.052,.031,.101,'#caa56c')
    })
  }
  for (const [x,z,w,d,h,y=0] of [...desks,counter,booth]) {
    b.at(x,y,z,w<d ? -PI*.5*Math.sign(x):0,()=>{
      const a=Math.max(w,d), f=Math.min(w,d)
      b.metal.box(0,h*.45,0,a-.15,h*.89,f-.1,steel,.045)
      b.metal.box(0,.078,0,a-.1,.16,f,ink,.03)
      b.box(0,h*.56,.035,a-.22,h*.41,f-.07,slate)
      b.box(0,h*.87,0,a,.11,f,light,.024)
      for(let j=-1;j<=1;j+=2) {
        const u=j*a*.25
        b.box(u,h*.97,.1,.65,.07,.48,ice)
        b.metal.box(u+.06,h*.97,.18,.48,.074,.2,silver)
        b.metal.box(u,h*.44,0,.81,.38,f-.01,steel)
        for(let k=0;k<3;k++) b.box(u,.37+.12*k,0,.25,.025,f+.01,marble)
      }
      b.box(0,h*.958,-.34,a*.91,.084,.105,slate)
    })
  }
}

function lobby(b,parent) {
  // A second street of towers recedes behind both glazed walls.
  const sky=panorama(parent,palettes[0],0,randomGenerator(146),{x:-.18,y:.438,radius:.19})
  sky.position.set(0,1.62,0)
  sky.rotation.y=0
  // The bank has two open street frontages. Keep the cash machines
  // grouped on the east side and leave the west windows unobstructed.
  for (const s of sides) {
    b.at(s*14.24,0,0,-s*PI/2,()=>{
      b.box(0,.45,0,30,.9,.48,slate)
      for (let j=-7;j<=7;j++) {
        b.metal.box(j*2.1,5.6,0,.074,11.2,.37,steel)
        if(j%3===0) {
          b.box(j*2.1,5.6,0,.48,11.2,.49,light)
          b.metal.box(j*2.1,5.6,.24,.21,11.2,.045,steel)
        }
      }
      for (const y of [1,3.6,6.65,9.6]) b.metal.box(0,y,0,30,.096,.29,slate)
      b.metal.box(0,11.27,0,30,.53,.54,steel)
      b.metal.box(0,.96,.179,30,.123,.223,ink)
      if(s<0) return
      for (const x of [9.45,11.55]) {
        b.metal.box(x,1.295,.03,1.67,2.59,.42,steel)
        b.metal.box(x,2.501,.21,1.68,.128,.46,ink)
        b.box(x,2.428,.364,1.49,.023,.11,led)
        b.box(x,1.48,.16,1.55,1.63,.32,marble)
        b.panel(x,1.37,.33,.89,.51,ink)
        b.panel(x,1.38,.34,.78,.41,ice)
        b.panel(x,1.03,.34,.34,.056,ink)
        b.panel(x,1.035,.35,.24,.009,ice)
        b.metal.box(x,.938,.421,.76,.061,.245,steel)
        for(let j=0;j<3;j++) b.panel(x-.205,1.43-.048*j,.35,.23-.044*j,.015,slate)
        b.metal.panel(x+.22,1.385,.35,.207,.15,steel)
      }
    })
  }
  for(const s of sides) b.at(0,0,s*15.22,s<0?0:PI,()=>{
    if(s>0) b.box(0,6.2,-.12,28,12.4,.4,light)
    else {
      // Stone piers flank two real recesses, one on each level.
      b.box(0,9.35,-.12,28,6.1,.4,light)
      for(const side of sides) b.box(side*7.68,4.95,-.12,12.64,2.7,.4,light)
      b.box(0,3.135,-.12,28,.93,.4,light)
      b.box((privateOffice-.96-14)/2,1.335,-.12,14+privateOffice-.96,2.67,.4,light)
      b.box((privateOffice+.96+14)/2,1.335,-.12,14-privateOffice-.96,2.67,.4,light)
    }
    for(let i=-7;i<=7;i++) {
      const low=s>0?0:i===0?6.76:i===2?2.82:0
      b.metal.box(i*2,(11.8+low)/2,.1,.028,11.8-low,.11,steel)
      b.panel(i*2,10.69,.19,1.88,2.34,led)
    }
    for (const j of [-1,0,1]) {
      const y=s<0?3.6:0
      if(s<0 && !j) {
        b.metal.box(0,y+2.939,.18,2.97,.442,.22,slate)
        continue
      }
      b.metal.box(j*3.6,y+1.58,.18,2.97,3.16,.22,slate)
      for (const k of sides) b.metal.box(j*3.6+k*.654,y+1.42,.25,1.286,2.84,.14,silver)
      b.panel(j*3.6,y+3,.3,.46,.1,led)
      b.metal.box(j*3.6+1.58,y+1.24,.19,.118,.37,.12,steel)
    }
    if(s<0) {
      // A strongroom entrance anchors the back corridor between two private offices.
      b.metal.box(0,1.48,.12,3.4,2.96,.26,ink)
      b.metal.panel(0,1.48,.258,3.23,2.87,steel)
      for(const [r,width,col,z] of [[1.37,.14,ink,.27],[1.235,.084,silver,.276],[.93,.048,ink,.28],[.375,.061,light,.34]]) {
        b.metal.ring(0,1.47,z,r,width,col)
      }
      for(let i=0;i<12;i++) {
        const a=i*PI/6, dx=Math.sin(a), dy=Math.cos(a)
        b.metal.box(dx*1.29,1.47+dy*1.29,.289,.061,.061,.048,light)
        if(i%2===0) b.metal.bar(0,1.47,dx*.348,1.47+dy*.348,.341,.034,.043,silver)
      }
      b.metal.box(0,1.47,.31,.154,.154,.106,ink,.049)
      for(const y of [.77,2.13]) b.metal.box(1.35,y,.302,.51,.24,.115,ink,.03)
      const x=-4.33
      b.metal.box(x,1.45,.114,2.46,2.9,.17,ink)
      b.metal.panel(x,1.4,.211,2.29,2.77,steel)
      b.metal.box(x-.84,1.05,.246,.069,.62,.072,light)
      b.metal.panel(x+.37,1.84,.22,.86,.31,ink)
      b.metal.panel(x+.37,1.84,.23,.79,.25,silver)
    }
    for(const s of sides) {
      b.box(s*8.5,5.65,.02,4.5,11.3,.32,slate)
      for(let j=-10;j<=10;j++) b.box(s*8.5+j*.202,5.6,.195,.124,11.2,.066,marble)
      for(const y of [3.6,6.77]) b.box(s*8.5,y,.21,4.6,.125,.083,light)
    }
  })
  sign(parent,0,8.26,-14.95,0,8.53,1.33,'N O R T H B A N K','#142536','#e9e6da')
  sign(parent,0,3.85,14.95,PI,4.25,.51,'LOBBY     /     EXIT')
  for (const s of sides) {
    sign(parent,s<0?-4.33:privateOffice,s<0?2.481:2.846,-14.97,0,1.67,.32,s<0?'01   PRIVATE':'02   PRIVATE')
  }
  b.box(0,11.7,0,29,.34,31,silver)
  for(let j=-4;j<=4;j++) {
    b.metal.box(j*3,11.42,0,.24,.45,30,steel)
    b.box(0,11.38,j*3.6,28,.46,.23,marble)
    for(let i=-4;i<=4;i++) b.box(j*3+1,11.16,i*3.6,.12,.065,2.33,led)
  }
}

// A stone compass rose in the banking hall. The bands end at the base of
// the staircase. Scuffs and changing sunlight run across all materials.
function inlay(c) {
  c.fillStyle='#738a93'
  c.fillRect(-1.92,-3,3.84,18)
  for(let side of sides) {
    for(const d of [1.77,1.66]) stroke(c,'#d3b88d',.037,side*d,-3,side*d,15)
    for(let i=0;i<60;i++) {
      const z=-2.74+i*.306
      stroke(c,'#a7b4b1',.025,side*1.735,z,side*1.693,z+.11,side*1.735,z+.22)
    }
  }
  c.save()
  c.translate(0,7.18)
  for (const radius of [1.29,1.22,.83,.26]) {
    c.strokeStyle='#dbc6a1'
    c.lineWidth=.027
    c.beginPath()
    c.arc(0,0,radius,0,PI*2)
    c.stroke()
  }
  for (let i=0;i<16;i++) {
    const reach=i%2?.682:i%4?.927:1.14
    for(const s of sides) {
      c.fillStyle=s>0?'#536574':'#c9be9a'
      c.beginPath()
      c.moveTo(0,reach); c.lineTo(s*.069,.306); c.lineTo(0,.26)
      c.fill()
    }
    c.rotate(PI/8)
  }
  c.restore()
}

function bankingHours(parent,b) {
  const bronze='#97764e', brass='#cfac74', blue='#35505d'
  for(const [i,[x,z,w,d,h,y=0]] of [...desks,counter,booth].entries()) {
    const a=Math.max(w,d), f=Math.min(w,d)
    b.at(x,y,z,w<d ? -PI*.5*Math.sign(x):0,()=>{
      for(const s of sides) {
        const front=s*(f*.5+.011)
        b.panel(0,.494,front,a-.072,.623,blue,.58)
        for(const height of [.199,.779]) b.metal.panel(0,height,front+s*.002,a-.083,.027,brass)
        for(let j=-3;j<=3;j++) {
          const step=a/7
          b.panel(j*step,.487,front+s*.002,step-.044,.512,'#59706f',.73)
          b.panel(j*step,.487,front+s*.003,step-.093,.471,blue,.78)
        }
      }
      const y0=h*.87+.055
      // Each place has a payment terminal and a slim, green-glass desk lamp.
      for(const s of sides) {
        if(i>=8 && s===1) continue
        const x=s*a*.412
        b.metal.box(x,y0+.029,.11,.196,.058,.171,bronze,.04)
        b.metal.box(x,y0+.195,.11,.026,.33,.026,brass)
        b.box(x,y0+.355,.11,.355,.115,.147,'#38645a',.047,.82)
        b.box(x,y0+.302,.11,.319,.018,.113,led)
        b.metal.box(x-.064*s,y0+.257,.11,.008,.097,.008,brass)
        if(i<8) {
          const ux=s*a*.25
          b.metal.box(ux,y0+.13,-.174,.065,.21,.059,slate)
          b.box(ux,y0+.251,-.174,.435,.265,.043,ink,.009)
          b.panel(ux,y0+.25,-.151,.401,.236,'#365564')
          b.panel(ux,y0+.304,-.149,.371,.043,light)
          for(let j=0;j<4;j++) b.panel(ux-.046,y0+.262-j*.026,-.148,.25-j*.024,.01,silver)
        }
      }
      if(i<8) {
        supplyTray(b,-.43,y0,.018,-.11)
        // Paper packets with contrasting sleeves left in a stack.
        for(let j=0;j<3;j++) b.at(.41,y0+.022+j*.043,.045,.17*j,()=>{
          b.box(0,0,0,.228,.044,.135,'#9fae98')
          b.box(0,.001,0,.071,.047,.14,brass)
        })
      }
    })
  }
  // Recessed luminous ceiling panels and a double row of hanging pendants.
  for(let i=-4;i<4;i++) for(let k=-4;k<4;k++)
    b.box(i*3+1.5,11.51,k*3.6+1.8,2.77,.028,3.36,'#ffeec8')
  for(const side of sides) {
    for(let j=0;j<4;j++) {
      const y=6.79+j*.29, z=6.63-4.7*j
      b.at(side*4.17,y,z,0,()=>{
        b.metal.box(0,(11.6-y)/2,0,.027,11.6-y,.027,ink)
        b.metal.box(0,.51,0,.246,.34,.246,bronze,.088)
        b.metal.box(0,.32,0,.61,.076,.61,brass,.185)
        b.box(0,.06,0,.453,.48,.453,led,.141,.98)
        b.metal.box(0,-.197,0,.504,.058,.504,bronze,.163)
        for(let i=0;i<6;i++) b.at(0,0,0,i*PI/3,()=>b.panel(0,.06,.245,.024,.49,bronze))
      })
    }
    for(const z of [-8,-3.94,.24]) planter(b,side*8.82,3.49,z,-side*PI/2,6,Math.trunc(z*91)+543)
    planter(b,side*6,3.46,-9.823,0,8,493+side)
  }
  for(let j=0;j<21;j++) {
    const y=(j+1)*3.6/21,z=-3-(j+.5)/3
    b.box(0,y+.005,z,3.84,.012,.34,'#526c79')
    b.box(0,y-.064,z+.173,3.84,.153,.017,'#425867')
    for(const dx of [-1.77,-1.66,1.66,1.77]) b.metal.box(dx,y+.015,z,.031,.008,.34,brass)
  }
  return sides.map(s=>print(parent,b,s*6.72,7.55,2.14,2.03,3.62,-s*.14,11.36,true))
}

export function build(scene) {
  const parent = new T.Group()
  parent.name='Northbank'
  const {background,fog}=scene
  scene.add(parent)
  scene.background=new T.Color('#e8edf4')
  scene.fog=new T.Fog('#dcedfa',9,62)
  const rand=randomGenerator(348)
  floor(parent,rand)
  const b=new Masonry()
  fixtures(b)
  partitions(b,walls,true)
  glazing(b,tellers,'#35505d','#ceab76',.195)
  glazing(b,balustrades,ink,'#ceab76')
  for (const [i,[x,z,w]] of tellers.entries()) {
    b.metal.box(x,2.58,z,w,.249,.154,'#35505d',.015)
    for (const s of sides) {
      const u=x+s*w*.279
      sign(parent,u,2.583,z+.079,0,.61,.2,'0'+(2*i+(s<0?1:2)),'#35505d',led)
      b.box(u-.235,2.58,z+.081,.069,.068,.014,'#92ccad')
    }
  }
  sideboard(b,depositDesks[0],true,false,'trays')
  sideboard(b,depositDesks[1],true,false,'lamp')
  sideboard(b,depositDesks[2],true,false,'fern')
  satchel(b,-8.17,0,5.17,-.19)
  satchel(b,2.09,0,1.57,.63,true)
  satchel(b,10.19,3.6,-7.28,.4)
  looseForms(b,-1.97,0,9.89,1.05,true)
  looseForms(b,2.86,0,2.63,-.11,true)
  looseForms(b,-4.3,0,-6.77,-.23)
  looseForms(b,-2.59,3.6,-11.66,.4,true)
  sign(parent,4.33,2.34,7.78,0,2.52,.52,'EXCHANGE','#35505d',led)
  sign(parent,-6.04,1.72,7.61,0,2.71,.46,'‹   CASHIERS','#35505d',led)
  sign(parent,-9.22,1.73,-3.53,PI/2,3.41,.47,'SAFE DEPOSIT','#35505d',led)
  sign(parent,9.25,1.73,-6.46,-PI/2,3.41,.47,'PRIVATE BANKING','#35505d',led)
  sign(parent,-10.91,5.31,-10.51,0,2.6,.44,'01    CREDIT','#35505d',led)
  sign(parent,10.39,5.31,-7.85,0,2.18,.44,'02    TRUST','#35505d',led)
  lobby(b,parent)
  const animate=bankingHours(parent,b)
  avenue(parent,'bank',animate)
  const texture=patina()
  animate.push(foyer(parent,b,texture,entries[0],0,-15.02,{lift:true,bank:true}),
    foyer(parent,b,texture,entries[1],privateOffice,-15.02,{bank:true}))
  b.mesh(parent,texture)
  haze(parent,[[13,7,-7],[-13,7,-5],[0,11,-8]],{trim:led},rand,animate)
  return {
    update(time,cues) { for (const tick of animate) tick(time,cues) },
    dispose() {
      scene.remove(parent)
      scene.background=background
      scene.fog=fog
      const assets=new Set()
      parent.traverse(obj=>{
        if (obj.geometry && !obj.isSprite) assets.add(obj.geometry)
        if (obj.material) assets.add(obj.material)
        if (obj.material?.map) assets.add(obj.material.map)
      })
      assets.forEach(asset=>asset.dispose())
    },
  }
}
