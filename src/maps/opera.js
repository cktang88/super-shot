import * as T from 'three/webgpu'
import { Masonry, paint, paper, patina, randomGenerator, stroke, smear, brush, wash, haze } from './kit.js'

// The polished stage opens onto a three-way ascent. The raised dress circle
// runs around the back wall. A lower passage crosses underneath all three arms.
const gallery = [
  [0, -12.5, 28, 5, .49, 3.11],
  [-11.5, -4, 5, 12, .49, 3.11], [11.5, -4, 5, 12, .49, 3.11],
]
const pillars = [-1, 1].flatMap(s => [
  [s * 9.6, 1.32, 1.16, 1.26, 3.11],
  [s * 9.6, -10.6, 1.18, 1.16, 3.11],
  [s * 4.64, -12.5, 1.08, 1.42, 3.11],
])
const seats = [-1, 1].flatMap(s => [
  [s * 4.45, 4.27, 4.1, 1.08, 1.08],
  [s * 5.74, -.34, 4.1, 1.08, 1.08],
  [s * 6.25, -10.7, 3.28, 1.08, 1.08, 3.6],
  [s * 11.5, -4.3, 1.08, 4.1, 1.08, 3.6],
])
const piano = [-5.75, 10.28, 3.1, 2.15, 1.09]
const podium = [6.2, 10.1, 2.2, 1.9, 1.25]
export const map = {
  bounds: [14, 15], start: [0, 13, 0],
  boxes: [...gallery, ...pillars, ...seats, piano, podium],
  stairs: [[0, -6.5, 6, 7, 3.6, '-z'], [-11.5, 5.5, 4, 7, 3.6, '-z'], [11.5, 5.5, 4, 7, 3.6, '-z']],
  items: [[-1.62, 10.26, 'saber'], [8.3, 12.4, 'disc'], [-8.6, 5.6, 'stream'],
    [2.5, 2.13, 'scatter'], [-4.4, -6.4, 'shard'], [12, -12.75, 'lance', 3.6],
    [-10.25, -.23, 'pulse', 3.6], [10.3, -6.58, 'maul', 3.6], [0, -14, 'lance'], [-2, -11.4, 'disc', 3.6]],
  props: [
    [-2.54, 7.04, 2.7, .07, 2.36, 'glass'], [4.05, 7.04, 2.58, .07, 2.36, 'glass'],
    [3.62, -2.68, .07, 3.18, 2.46, 'glass'], [-3.62, -2.68, .07, 3.18, 2.46, 'glass'],
    [0, -10.26, 5.78, .07, 2.5, 'glass', 3.6], [9.33, -3.4, .07, 4.7, 2.21, 'glass', 3.6],
    [-9.33, -3.4, .07, 4.7, 2.21, 'glass', 3.6],
    [7.54, 4.28, .85, .85, 1.25, 'core'], [-7.12, -7, .85, .85, 1.25, 'core'],
    [-8.9, -11.7, .85, .85, 1.25, 'core', 3.6],
    [-3.67, 10.55, .65, .65, 1.1, 'vase'], [5.64, -7.53, 1.2, 1.2, 1.2, 'crate'],
  ],
  spawns: [[0, 6.92], [-5.1, 5.69], [6.04, 5.75], [10.12, .86, 3.6], [-10.93, 1.07, 3.6],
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


const { PI, sin, cos } = Math
const turn = 2 * PI
const dusk = '#677591', grape = '#716f8c', blue = '#929fbc'
const stone = '#aab8d2', marble = '#c9d4df', frost = '#e1ebf1'
const trim = '#e7cea2', brass = '#b5a38e', light = '#fff2ca', velvet = '#8583aa'
const sides = [-1, 1]

function parquet(parent, rand) {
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

  // The sunburst under the chandelier echoes the stained-glass rose window.
  c.save()
  c.translate(0, 6)
  for (const r of [1,1.16,2.28,2.5,7.65,7.79,8]) {
    c.strokeStyle = r === 7.79 ? '#f9e5bd' : '#848fa6'
    c.lineWidth = r === 7.79 ? .18 : .035
    c.beginPath()
    c.arc(0, 0, r, 0, turn)
    c.stroke()
  }
  for (let i = 0; i < 48; i++) {
    c.rotate(turn / 48)
    stroke(c, '#858ba56f', .027, 0, 7.5, -.16, 2.5, 0, 1.2, .16, 2.5, 0, 7.5)
    stroke(c, '#fff0c594', .05, 0, 7.55, 0, i % 2 ? 6.5 : 4.5)
  }
  c.restore()
  for (let i = 0; i < 730; i++) {
    brush(c, rand()*28-14, rand()*30-15, .21+rand()*1.59,.024+rand()*.11,-.23+rand()*.15,
      i%3 ? '#4358790b' : '#fffce723',rand)
  }
  c.fillStyle = wash(c,['#4a4b7779','#26315a08','#eee3ea4c','#52588924'],0,-12,0,15)
  c.fillRect(-14,-15,28,30)
  smear(c,-1,6,7,'#fff5db',.38)
  for (const [x,z,w,d] of [...map.boxes, ...map.stairs]) {
    for (let k = 0; k < 17; k++) {
      const k2 = .008 * k ** 1.5
      c.fillStyle = '#232e590a'
      c.fillRect(x-w/2-k2,z-d/2-k2,w+2.85*k2,d+2.35*k2)
    }
  }
  const surface = new T.Mesh(new T.PlaneGeometry(28,30),new T.MeshBasicMaterial({map:paint(c)}))
  surface.rotation.x = -PI/2
  parent.add(surface)
}

function stalls(b) {
  for (const [x,z,w,d,h,base] of gallery) {
    b.box(x, base + h/2, z, w, h, d, blue)
    b.box(x, base + .057, z, w+.025, .114, d+.025, brass)
    b.box(x, base + h-.081, z, w+.017, .071, d+.017, trim)
    // Aisle inlay. The platforms stay open, with a clear line for dropping off.
    for (const s of sides) {
      if (!x) b.box(0,3.604,z+s*2.07,w,.008,.065,brass)
      else b.box(x+s*2.12,3.604,z,.065,.008,d,brass)
    }
  }
  for (const [x,z,w,d,h] of pillars) {
    b.box(x, h/2, z, w-.17, h, d-.17, marble, .12)
    for (const y of [.19,h-.19]) {
      b.box(x,y,z,w,.38,d,blue,.11)
      b.box(x,y+.11,z,w+.018,.047,d+.018,trim,.11)
    }
  }
  for (const [x,z,w,d,rise] of map.stairs) {
    const n = 18, step = rise/n
    for (let j=1; j<=n; j++) {
      const h = j * step, at = z + .5*d - (j - .5)*d/n
      b.box(x,h/2,at,w,h,d/n,blue)
      b.box(x,h-.024,at,w,.048,d/n+.02,marble)
      b.box(x,h-.019,at,w*.69,.043,d/n+.026,velvet)
      for (const s of sides) b.box(x + s*w*.345,h-.016,at,.058,.041,d/n+.028,trim)
    }
  }
  for (const [x,z,w,d,h,y=0] of seats) {
    b.at(x,y,z,(w < d ? Math.sign(x)*PI/2 : 0),()=>{
      const count = Math.round(Math.max(w,d)/.82)
      b.box(0,.13,0,count*.82,.26,.82,dusk,.08)
      for (let j=0; j<count; j++) {
        const u = (j-(count-1)/2)*.82
        b.box(u,.373,.07,.744,.236,.8,velvet,.08)
        b.box(u,.65,-.355,.74,.79,.31,grape,.076)
        b.box(u,.763,-.331,.696,.61,.335,velvet,.07,.954)
        b.box(u,.981,-.331,.673,.041,.344,brass,.066)
        for (const s of sides) {
          b.box(u+s*.371,.43,.028,.08,.48,.88,blue,.028)
          b.box(u+s*.371,.66,.066,.081,.073,.886,trim,.026)
        }
      }
    })
  }

  // Grand piano and its row of ebony and ivory keys.
  b.at(piano[0],0,piano[1],0,()=>{
    b.box(0,.85,-.15,3.1,.4,1.85,dusk,.26)
    b.box(0,1.056,-.15,3.1,.066,1.85,grape,.26)
    b.box(0,1.007,-.15,3.1,.032,1.86,trim,.26)
    b.box(0,.706,.848,3.08,.13,.45,dusk,.026)
    for (const s of sides) for (const f of sides) {
      b.box(s*1.31,.344,f*.76,.21,.688,.21,dusk,.026,1.35)
      b.box(s*1.31,.052,f*.76,.238,.104,.238,brass,.056)
    }
    for (let j=0;j<42;j++) {
      const x=(j-20.5)*.067
      b.box(x,.798,.917,.065,.07,.297,frost)
      if (![2,6].includes(j%7)) b.box(x+.033,.853,.858,.041,.044,.186,'#434868')
    }
  })
  b.at(podium[0],0,podium[1],0,()=>{
    b.box(0,.572,0,2.1,1.144,1.8,velvet,.14)
    for (const y of [.12,1.14]) b.box(0,y,0,2.2,.22,1.9,blue,.14)
    b.box(0,.99,0,2.19,.05,1.89,trim,.14)
  })
}

// Pleated velvet with deep shadows on alternating folds.
function curtain(b,x,y,z,w,h,tilt) {
  const n = 22
  let p,q
  for (let j=0; j<=n; j++) {
    const t = j/n - .5, d = .092*cos(PI*j)
    const a=[x+t*w, y+h, z+d]
    const u=[x+t*w*.79+tilt, y+.15*cos(t*8)+d, z+.14+d]
    if (j) b.face([q,u,a,p], j%2 ? velvet : dusk, 1.16+.15*cos(j), .73)
    p=a
    q=u
  }
}

function valance(b,x,y,width,drop) {
  const fabric = [dusk,velvet,grape,velvet,trim]
  for(let j=0;j<24;j++) {
    const t=j/12-1, next=(j+1)/12-1
    const edge=(u,k)=>[x+u*width/2, y-(1-u*u)*drop*k-.52*k, -.26+.21*k]
    for(let i=0;i<5;i++) {
      const a=i*.24, d=i===4 ? 1 : a+.24
      b.face([edge(t,d),edge(next,d),edge(next,a),edge(t,a)],fabric[i],1.26,.85)
    }
  }
  for(const s of sides) {
    const u=x+s*width*.435
    b.bar(u,y-.95,u,y-3.42,0,.04,0,trim)
    b.box(u,y-3.57,-.067,.25,.61,.13,trim,.025,.32)
  }
}

// Bow-fronted boxes facing the stage in two stacked circles.
function boxSeat(b, x, y, z, width, yaw) {
  b.at(x,y,z,yaw,()=>{
    b.panel(0,2.5,-1.53,width,5,dusk,.55)
    const r=width*.485
    const rim = (t,h,u=0)=>[r*t,h,1.11*(1-t*t)+u]
    for (let i=0;i<14;i++) {
      const t=i/7-1,u=(i+1)/7-1
      for (const [lo,hi,color,push] of [[-.58,-.34,blue,-.07],[-.34,-.22,trim,.02],[-.22,.78,marble,0],[.78,.86,brass,.024],[.86,.96,light,.06]]) {
        b.face([rim(t,lo,push),rim(u,lo,push),rim(u,hi,push),rim(t,hi,push)],color,1+.15*t,.82)
      }
      b.face([rim(t,.96,.06),rim(u,.96,.06),[u*r,.96,-1.5],[t*r,.96,-1.5]],marble)
      b.face([rim(t,-.58,-.07),rim(u,-.58,-.07),[u*r,-.58,-1.5],[t*r,-.58,-1.5]],blue)
      if (i%2===0) b.bar(t*r,-.22,t*r,.77,rim(t,0,.08)[2],.05,0,brass)
    }
    for(const s of sides) {
      b.box(s*width*.5,1.97,-.55,.41,5.16,1.42,stone,.056)
      curtain(b,s*width*.33,.17,-.81,width*.33,4.78,s*.58)
      b.box(s*width*.416,2.2,-.08,.132,1.23,.12,light,.035)
      b.box(s*width*.416,1.5,-.08,.259,.22,.19,trim,.04)
    }
    b.panel(0,2.68,-1.51,width*.48,3.22,blue,.49)
    for(const s of [-1,0,1]) b.panel(s*.61,2.64,-1.47,.098,2.94,trim,.53)
    for(const h of [4.32,4.54]) b.box(0,h,-.32,width,.19,1.48,brass)
  })
}

function auditorium(b) {
  for (const s of sides) {
    b.at(s*14,0,0,-s*PI/2,()=>{
      b.panel(0,10,-3.2,34,20,blue)
      b.panel(0,3.34,-.1,30,6.68,stone,.68)
      for(let i=-2;i<=2;i++) {
        const x=i*6
        b.box(x,3,-.09,.79,6,.18,marble,.05)
        b.box(x,3.26,.008,.11,4.3,.082,light)
        for (const side of sides) {
          b.panel(x+side*1.62,3,-.064,2.12,5.44,blue,.77)
          b.panel(x+side*1.62,3.4,-.048,1.94,4.33,stone,.76)
        }
        boxSeat(b,x,6.66,-.92,6,0)
        boxSeat(b,x,11.62,-.92,6,0)
        b.panel(x,18.52,-2.24,5.78,4.65,frost)
        for (let n=-2;n<=2;n++) b.panel(x+n,18.52,-2.1,.075,4.8,brass)
      }
    })
    b.at(0,0,15*s,s>0 ? PI : 0,()=>{
      b.panel(0,10.5,-3,33,21,stone,.7)
      b.panel(0,2,-.1,28,4,stone,.54)
      for (const i of sides) {
        curtain(b,i*10,.01,-1.17,7.6,18.77,i*1.17)
        valance(b,i*10.59,16.92,6.64,2.49)
        b.box(i*13,9,-.37,.85,18,.71,marble,.08)
        b.box(i*7.13,9,-.29,.6,18,.51,trim,.04)
        b.box(i*7.13,9,-.01,.189,16,.08,light)
      }
      // Recessed doors beneath the gallery double as landmarks in the
      // shadowed lower passage when approaching either side staircase.
      for(const x of [-10.5,0,10.5]) {
        b.panel(x,1.43,-.078,2.91,2.86,blue)
        for(const i of sides) {
          b.panel(x+.62*i,1.34,-.064,1.21,2.68,dusk,.67)
          b.panel(x+.63*i,1.53,-.052,.89,1.91,blue,.69)
          b.panel(x+.12*i,1.23,-.041,.031,.48,light)
        }
        b.panel(x,2.78,-.041,2.22,.076,light)
      }
      b.box(0,17.41,-.58,28,.72,1.04,brass,.076)
      b.box(0,16.99,-.5,28,.12,1,light)
      if (s<0) organ(b)
      else {
        b.panel(0,8,-1.07,16,17,blue)
        for (const i of sides) curtain(b,3.39*i,.04,-.61,7.1,17,i*1.05)
        valance(b,0,16.92,13.9,3.88)
        b.ring(0,6.4,.01,2.67,.16,trim)
        for(const i of sides) b.bar(0,3.85,1.06*i,7.83,.028,.19,.08,light)
        b.bar(-1.1,7.83,1.1,7.83,.028,.19,.08,light)
      }
    })
  }
  b.box(0,21.2,0,34,.4,36,frost)
  for (let i=-3;i<=3;i++) {
    b.box(0,20.8,i*5,34,.52,.39,stone)
    b.box(i*5,20.8,0,.39,.52,36,stone)
  }
}

// Brass organ wings surrounding a leaded rose of pale amber and aquamarine.
function organ(b) {
  const y = 10.45
  const pt = (a,r,z) => [r*cos(a), y+r*sin(a), z]
  for(let i=0;i<36;i++) {
    const a=i*turn/36,m=a+turn/72,e=a+turn/36
    b.face([pt(a,0,-2.14),pt(a,6.7,-2.14),pt(e,6.7,-2.14)],i%2 ? '#f9e8c9' : '#fffae3')
    b.face([pt(m,1.6,-2),pt(a,4.6,-2),pt(m,6.4,-2),pt(e,4.6,-2)], i%2 ? '#99c4d4' : '#c6dee3')
    b.face([pt(m,2.6,-1.96),pt(a,5.08,-1.96),pt(m,5.8,-1.96)],frost)
    b.bar(.9*cos(a),y+.9*sin(a),6.57*cos(a),y+6.57*sin(a),-1.93,.064,0,brass)
    for(const k of [a,e]) b.bar(4.6*cos(k),y+4.6*sin(k),6.4*cos(m),y+6.4*sin(m),-1.92,.048,0,brass)
  }
  for (const r of [1,1.32,4.62,6.46,6.72]) b.ring(0,y,-1.88,r,.11,r===4.62 ? brass : trim)
  b.ring(0,y,-1.79,6.59,.072,light)
  b.box(0,4.33,-.39,13.8,1.48,.71,dusk,.1)
  b.box(0,5.12,-.37,13.89,.16,.72,trim,.054)
  for (const s of sides) {
    for(let i=0;i<17;i++) {
      const x=s*(1.75+i*.296),h=1.9+4.31*(i/16)**2+.85*cos(i*.78)
      b.box(x,5.2+h/2,-.64,.28,h,.35,i%4 ? stone : trim,.106)
      b.box(x,5.11+h,-.64,.293,.15,.36,trim,.106)
      b.panel(x,5.38+h*.15,-.443,.122,.24,dusk)
    }
  }
}

function chandelier(parent, animate) {
  const b = new Masonry()
  for (let j=0; j<4; j++) {
    const h = j*.83
    const r = [1.22,2.17,3.15,2.35][j]
    const count = [24,36,56,42][j]
    const p = (a,y,rad=r)=>[rad*cos(a),h+y,rad*sin(a)]
    for (let i=0; i<count; i++) {
      const a=i*turn/count, end=(i+1)*turn/count
      for (const [lo,hi,color] of [[0,.08,brass],[.08,.24,light],[.24,.32,trim]]) {
        b.face([p(a,lo),p(end,lo),p(end,hi),p(a,hi)],color,color===light ? 2.54 : 1.07)
      }
      b.at(0,h,0,-a,()=>{
        const l = i%2 ? .43 : .77
        b.box(r,-l*.42,0,.125,l,.125,i%3 ? frost : light,.043,.68)
        b.box(r,-l,0,.019,.22,.019,light,0,7)
        if(i%4===0) {
          b.box(r,.65,0,.184,.65,.184,light,.048)
          b.bar(r,.28,.18,5.52,0,.035,0,trim)
        }
      })
    }
  }
  b.box(0,6.6,0,.16,13.2,.16,brass,.05)
  b.box(0,-.04,0,.16,1.62,.16,light,.026,6)
  const lamp = b.mesh(parent)
  lamp.position.set(0,7.64,-2.45)
  animate.push(time => { lamp.rotation.y = .12*sin(time*.53) })
}

export function build(scene) {
  const parent = new T.Group()
  parent.name = 'Opera House'
  const background = scene.background, fog = scene.fog
  scene.add(parent)
  scene.background = new T.Color('#e8edf4')
  scene.fog = new T.Fog('#e3e8ef', 6, 46)
  const key = new T.DirectionalLight('#ffe9d3',2.3)
  key.position.set(-12,15,-5)
  parent.add(key, new T.HemisphereLight('#def3ff','#aa8aa0',1.55))
  const animate = []
  const rand = randomGenerator(5517)
  parquet(parent,rand)
  const b = new Masonry()
  stalls(b)
  b.mesh(parent,patina())
  const walls = new Masonry()
  auditorium(walls)
  walls.mesh(parent,patina())
  chandelier(parent,animate)
  const glows = [[0,7.3,-2.45],[0,10,-16]]
  for (let i=0;i<9;i++) glows.push([2.91*cos(i*turn/9),9.74,-2.45+2.91*sin(i*turn/9)])
  haze(parent,glows,{trim:light},rand,animate)
  return {
    update(time) { for (const tick of animate) tick(time) },
    dispose() {
      scene.remove(parent)
      scene.background = background
      scene.fog = fog
      const assets = new Set()
      parent.traverse(obj => {
        if (obj.geometry && !obj.isSprite) assets.add(obj.geometry)
        if (obj.material) assets.add(obj.material)
        if (obj.material?.map) assets.add(obj.material.map)
      })
      for (const item of assets) item.dispose()
    },
  }
}
