import * as T from 'three/webgpu'
import { Masonry, brush, haze, paint, panorama, paper, patina, randomGenerator, stroke, wash } from './kit.js'

// From the concourse, both outer stairs climb to the galleries. The
// transverse footbridge crosses a second, lower route to the departure gate.
const level = 3.6
export const map = {
  bounds: [16, 19],
  start: [0, 15.8, 0],
  boxes: [
    [-12.5,-7,7,24,.45,3.15], [12.5,-7,7,24,.45,3.15],
    [0,-1,18,4.8,.45,3.15], [0,-16,18,6,.45,3.15],
    [-12.5,3.8,1.65,1.8,3.15], [12.5,3.8,1.65,1.8,3.15],
    [-12.5,-7,1.65,1.8,3.15], [12.5,-7,1.65,1.8,3.15],
    [-7,-1,1.55,1.65,3.15], [7,-1,1.55,1.65,3.15],
    [-5.5,-14.5,1.8,2.25,3.15], [5.5,-14.5,1.8,2.25,3.15],
    [-6.8,8.7,2.2,2.2,3.2], [6.8,8.7,2.2,2.2,3.2],
    [-3.6,3.6,3,.95,1.02], [3.6,3.6,3,.95,1.02],
    [-6.7,-8.3,1.2,3,1.07], [6.7,-8.3,1.2,3,1.07],
    [-12.4,-6,1.85,1.85,2.8,level], [12.4,-6,1.85,1.85,2.8,level],
    [-6.1,-15.3,2.6,1,1.05,level], [6.1,-15.3,2.6,1,1.05,level],
  ],
  stairs: [
    [-12.5,8.65,4.8,7.3,level,'-z'], [12.5,8.65,4.8,7.3,level,'-z'],
    [0,-9.35,5,7.3,level,'-z'],
  ],
  items: [
    [-1.68,13,'saber'], [9,13.58,'pulse'], [-9.35,6.13,'scatter'],
    [0,-.4,'disc',level], [11.3,1.7,'lance',level], [-13.72,-11,'stream',level],
    [-2.9,-16,'maul',level], [10,-10,'pulse'], [-2.5,-15.7,'shard'], [-4.25,-2,'stream'],
  ],
  props: [
    [-3.8,8.78,3.4,.08,2.54,'glass'], [3.8,8.78,3.4,.08,2.54,'glass'],
    [-9.12,3,.08,3.8,2.3,'glass',level], [9.12,3,.08,3.8,2.3,'glass',level],
    [-3.85,1.26,3.42,.08,2.26,'glass',level], [3.85,1.26,3.42,.08,2.26,'glass',level],
    [-5.32,-3.35,.84,.84,1.2,'core'], [3.86,5.45,.85,.85,1.2,'core'],
    [-8.5,-8.62,1.18,1.18,1.18,'crate'], [11.17,-10.46,.85,.85,1.2,'core',level],
    [8.22,-.32,1.15,1.15,1.15,'crate',level], [-4.58,-14.25,.66,.66,1.1,'vase',level],
    [4.91,-11.18,4.3,.08,2.8,'glass'], [-4.91,-11.18,4.3,.08,2.8,'glass'],
  ],
  spawns: [
    [0,9.72], [-3.93,6.55], [10.1,3.66,level], [-12.7,2,level],
    [5.22,-1,level], [0,-1,level], [-5.62,-1,level], [0,-16,level],
    [-9.72,-12.6,level], [12.8,-15.1,level], [-9.85,-2.6], [9.85,-2.6],
    [3.9,-9.45], [-3.9,-9.45], [0,-4.3], [11.9,15.9], [-11.9,15.9],
    [13.1,-15.8], [-13.1,-15.8], [3.65,6.6], [9.33,6.52], [-9.33,9.83],
  ],
  waves: [
    [[0,'pulse',0],[1,'saber',0],[2,'lance',0],[6,'stream',2.8],[11,'saber',3.35]],
    [[5,'scatter',0],[3,'stream',0],[12,'maul',.4],[19,'saber',2.6],[9,'lance',3],[10,'saber',4.7]],
    [[4,'maul',0],[7,'lance',0],[13,'saber',0],[21,'stream',2.1],[3,'scatter',2.6],[11,'maul',3.94],[2,'stream',5.1]],
  ],
}

const { sin, cos, PI } = Math
const sides = [-1, 1]
const marble = '#a3b8c4', lead = '#536e82', steel = '#819cae', bright = '#d2e1e5'
const windowTint = '#5c8395', brass = '#f3d390', ivory = '#fff5cd'
const palette = {
  sky: ['#738699','#8ba3b7','#d8e7e9','#fffaec','#c4d1db'],
  cloud: '#fffff4', shade: '#909baa', mist: '#e3eced',
  trim: '#ffedc6', shadow: '#3f566b', stone: '#899fae', ridge: '#dfe6e6', city: '#87a0b0',
}

function pavement(parent, rand) {
  const ctx = paper(2048)
  ctx.scale(64, 2048 / 38)
  ctx.translate(16, 19)
  ctx.fillStyle = '#869cac'
  ctx.fillRect(-16, -19, 32, 38)
  for (let i = -16; i < 16; i += 2) {
    for (let z = -19; z < 19; z += 2) {
      ctx.fillStyle = ['#b9cbd3','#afc5ce','#bacdd3','#b6c8d0'][Math.floor(rand()*4)]
      ctx.fillRect(i+.015,z+.015,1.97,1.97)
      stroke(ctx,'#e7eeefa0',.018,i+.03,z+1.96,i+.03,z+.03,i+1.96,z+.03)
    }
  }
  for (let i = 0; i < 2600; i++) {
    const w = .08 + rand()**2 * 1.4
    brush(ctx,rand()*32-16,rand()*38-19,w,.029+rand()*.13,-.41,
      i%2 ? '#4267960a' : '#fffbdb14',rand)
  }
  // Twin plated guide strips branch to the two upper platforms.
  for (const side of sides) {
    ctx.save()
    ctx.scale(side,1)
    for (const [ink, width] of [['#879eac',.36],['#d4d6c7',.29],['#8b9fa9',.058]]) {
      stroke(ctx,ink,width,1.82,-19,1.82,9.63,5,12.81,5,19)
      stroke(ctx,ink,width,12.5,-19,12.5,13.72,10.79,15.43,5,15.43)
    }
    for (let j = 0; j < 3; j++) {
      const z = 14.2-j*.4
      stroke(ctx,'#f5edd7',.12,12.03,z,12.5,z-.22,12.97,z)
    }
    for (let j = 0; j < 76; j++) {
      ctx.fillStyle = '#faf4de'
      ctx.fillRect(15.45,j*.5-19,.26,.34)
    }
    ctx.restore()
  }
  // A compass rose on the concourse.
  ctx.save()
  ctx.translate(0, 6.95)
  for (const r of [1.39,1.54,1.64]) {
    ctx.lineWidth = r === 1.54 ? .08 : .026
    ctx.strokeStyle = '#7095a6'
    ctx.beginPath()
    ctx.arc(0,0,r,0,2*PI)
    ctx.stroke()
  }
  for (let i = 0; i < 8; i++) {
    ctx.rotate(PI/4)
    const h = i%2 ? 1.39 : .88
    for (const s of sides) {
      ctx.fillStyle = s === 1 ? '#efe8cf' : '#839eae'
      ctx.beginPath()
      ctx.moveTo(0,0)
      ctx.lineTo(s*.22,.29)
      ctx.lineTo(0,h)
      ctx.fill()
    }
  }
  ctx.restore()
  // Roof lattice and mezzanine shadows painted into the albedo.
  ctx.fillStyle = wash(ctx,['#33497065','#ffffff08','#ffffff1c','#43557443'],-16,0,16,0)
  ctx.fillRect(-16,-19,32,38)
  for (let i = -5; i <= 5; i++) {
    stroke(ctx,'#32497614',.26,-16,i*5-7,16,i*5+7)
    stroke(ctx,'#3249760c',.65,-16,i*5-6.36,16,i*5+7.64)
  }
  for (const [x,z,w,d,h,y] of map.boxes) {
    if (y === level) continue
    const l = x-w/2, t = z-d/2
    if (y) {
      const gradient = wash(ctx,['#3449664b','#36496567','#2a44624e'],l,t,l+w,t+d)
      ctx.fillStyle = gradient
      ctx.fillRect(l,t,w,d)
    } else {
      const dx = -.58*h, dz = .32*h
      ctx.fillStyle = '#2d406743'
      ctx.beginPath()
      for (const [a,c] of [[l,t],[l+w,t],[l+w,t+d],[l+w+dx,t+d+dz],[l+dx,t+d+dz],[l+dx,t+dz]]) ctx.lineTo(a,c)
      ctx.fill()
      for (let j=1;j<=16;j++) {
        const f=.022*j
        ctx.fillStyle = '#16345810'
        ctx.fillRect(l-f,t-f,w+2*f,d+2*f)
      }
    }
  }
  for (const [x,z,w,d] of map.stairs) {
    for (let j=0;j<10;j++) {
      ctx.fillStyle='#1f33570e'
      ctx.fillRect(x-w/2-j*.044,z-d/2,w+j*.088,d+j*.009)
    }
  }
  const deck = new T.Mesh(new T.PlaneGeometry(32,38),new T.MeshBasicMaterial({map:paint(ctx)}))
  deck.rotation.x = -PI/2
  parent.add(deck)
}

function slab(b,w,d) {
  b.box(0,3.31,0,w,.32,d,lead)
  b.box(0,3.48,0,w,.11,d,bright)
  b.box(0,3.561,0,w,.062,d,steel)
  b.box(0,3.27,0,w+.025,.048,d+.025,brass)
  const rows = Math.round(d/2)
  // Long strips of recessed lighting guide players through the underpass.
  for (const s of sides) {
    b.box(0,3.133,s*(d/2-.135),w,.034,.075,ivory)
    const x=s*(w/2-.66)
    b.box(x,3.108,0,.33,.083,d,steel)
    b.box(x,3.066,0,.097,.054,d,brass)
    for(let j=0;j<rows;j++) {
      b.box(x,3.042,d*((j+.5)/rows-.5),.183,.076,.07,lead)
    }
  }
}

// Share one continuous tile atlas between the galleries and the bridge.
// Mip-filtered inlays remain legible at oblique angles without thin polygons.
function gallery(parent,rand) {
  const ctx=paper(1024)
  ctx.scale(32,1024/38)
  ctx.translate(16,19)
  ctx.fillStyle='#8fa6b5'
  ctx.fillRect(-16,-19,32,38)
  for(let i=-16;i<16;i+=2) for(let j=-19;j<19;j+=2) {
    ctx.fillStyle=rand()>.5 ? '#c4d4de' : '#c9d8e0'
    ctx.fillRect(i+.017,j+.017,1.966,1.966)
    stroke(ctx,'#e6e9ec',.031,i+.042,j+1.926,i+.042,j+.042,i+1.946,j+.042)
  }
  for(let i=0;i<1650;i++) {
    brush(ctx,rand()*32-16,rand()*27-20,.24+rand()*1.66,.05+rand()*.16,-.36,
      i%2 ? '#4760870f' : '#fff7e622',rand)
  }
  for(let i=-5; i<=4; i++) {
    stroke(ctx,'#4a62821b',.49,-16,6.4*i-5.5,16,6.4*i+5.5)
    stroke(ctx,'#4a628224',.15,-16,6.4*i-6.2,16,6.4*i+4.8)
  }
  const positions=[],uvs=[],indices=[]
  for (const [x,z,w,d,,base] of map.boxes) {
    const l=x-w/2, t=z-d/2
    if(base===level) {
      for(let i=1;i<=15;i++) {
        ctx.fillStyle='#263e5c0f'
        ctx.fillRect(l-i*.032,t-i*.032,w+i*.064,d+i*.064)
      }
    }
    if(base!==3.15) continue
    const a=positions.length/3
    for(const [u,v] of [[l,t],[l,t+d],[l+w,t+d],[l+w,t]]) {
      positions.push(u,level,v)
      uvs.push(.5+u/32,.5-v/38)
    }
    indices.push(a,a+1,a+2,a,a+2,a+3)
    ctx.strokeStyle='#869dac'
    ctx.lineWidth=.188
    ctx.strokeRect(l+.141,t+.141,w-.282,d-.282)
    ctx.strokeStyle='#f8ebc9'
    ctx.lineWidth=.097
    ctx.strokeRect(l+.141,t+.141,w-.282,d-.282)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs,2))
  geo.setIndex(indices)
  parent.add(new T.Mesh(geo,new T.MeshBasicMaterial({
    map:paint(ctx),polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
  })))
}

function pillar(b,w,d,h) {
  b.box(0,.135,0,w,.27,d,lead,.075,.94)
  b.box(0,.329,0,w*.94,.118,d*.94,marble,.07)
  b.box(0,h*.5,0,w*.88,h-.36,d*.88,steel,.135)
  b.box(0,h-.18,0,w,.36,d,marble,.085)
  b.box(0,h-.37,0,w*.94,.08,d*.94,brass,.07)
  for (const s of sides) {
    b.panel(0,h*.5,s*(d*.44+.005),w*.55,h-.91,lead)
    b.panel(0,h*.5,s*(d*.44+.012),w*.47,h-.91,steel)
    for (const a of sides) {
      b.box(s*(w*.44-.095),h*.5,a*(d*.44-.095),.055,h-.55,.055,bright)
      b.panel(s*w*.22,h*.5,a*(d*.44+.017),.022,h-.91,bright)
    }
  }
}

function bench(b,w,d,h) {
  b.box(0,.19,0,w*.9,.38,d*.82,lead,.035)
  b.box(0,.409,0,w,.134,d,marble,.05)
  b.box(0,(h+.43)/2,-d*.35,w,h-.43,d*.24,steel,.06)
  b.box(0,h-.046,-d*.35,w,.097,d*.24,bright,.036)
  for(let i=0;i<4;i++) b.box(0,.48,.5*d-i*d*.17-.11,w-.2,.058,d*.145,steel)
  for (const s of sides) b.box((w/2-.088)*s,.592,0,.132,.241,d*.86,lead,.047)
}

function concourse(b) {
  for (const [x,z,w,d,h,y=0] of map.boxes) {
    b.at(x,y===3.15?0:y,z,0,() => {
      if (y === 3.15) slab(b,w,d)
      else if (h > 2) pillar(b,w,d,h)
      else if (w>d) bench(b,w,d,h)
      else b.at(0,0,0,-Math.sign(x)*PI/2,()=>bench(b,d,w,h))
    })
  }
  for (const [x,z,w,d,h] of map.stairs) {
    const n = 18
    for (let i=0; i<n; i++) {
      const top = h*(i+1)/n
      const front = z+d/2-d*i/n
      b.box(x,top*.5,front-d/(2*n),w,top,d/n,steel)
      b.box(x,top-.026,front-d/(2*n),w,.052,d/n+.008,marble)
      b.box(x,top-.016,front+.008,w,.035,.025,bright)
      for (const s of sides) {
        b.box(x+s*(w/2-.079),top+.025,front-d/(2*n),.154,.071,d/n,lead)
        b.box(x+s*(w/2-.24),top+.002,front-.044,.122,.006,.06,brass)
      }
    }
  }
  b.wash(palette,'court')
}

function sign(parent,text,x,y,z,width,height,angle=0) {
  const w = Math.round(192*width/height), h = 192
  const ctx = paper(w,h)
  ctx.fillStyle = wash(ctx,['#829da9','#526c80'])
  ctx.fillRect(0,0,w,h)
  ctx.strokeStyle = '#e8d9c2'
  ctx.lineWidth=2.5
  ctx.strokeRect(7,7,w-14,h-14)
  ctx.font = 'bold 112px sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#fff6d9'
  const step = Math.min(119,(w-36)/text.length)
  for (let i=0;i<text.length;i++) ctx.fillText(text[i],w/2+step*(i-(text.length-1)*.5),h*.524,step*.925)
  const label = new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map:paint(ctx)}))
  label.position.set(x,y,z)
  label.rotation.y=angle
  parent.add(label)
}

// The iron vault consists of elliptical Warren trusses. The narrower chord
// carries a pearl trim that catches the soft light from the glass roof.
function truss(b,z) {
  const n=28
  const rib = (i,rise,span) => [span*cos(PI*i/n),6.54+rise*sin(PI*i/n)]
  for (let i=0; i<n; i++) {
    const lo=rib(i,10.4,16.35), next=rib(i+1,10.4,16.35)
    const hi=rib(i,11.7,17.46), end=rib(i+1,11.7,17.46)
    b.bar(...lo,...next,z,.28,.51,steel)
    b.bar(...hi,...end,z,.25,.51,lead)
    b.bar(...lo,...next,z+.023,.052,0,bright)
    b.bar(...(i%2?lo:hi),...(i%2?end:next),z-.16,.097,.12,steel)
    if (i%2===0) b.bar(...lo,...hi,z-.22,.081,.09,steel)
  }
  for (const s of sides) {
    b.box(16.55*s,3.25,z-.28,.98,6.77,1.32,steel,.12)
    b.box(16.55*s,6.39,z-.28,1.12,.42,1.51,lead,.095)
    b.box(16.55*s,6.69,z-.28,1.23,.22,1.68,marble)
    b.box(16.55*s,6.55,z-.28,1.21,.09,1.55,brass)
    for(let j=0;j<3;j++) b.box(16.043*s,3.2,z-.28+(j-1)*.3,.055,6.28,.14,bright)
    b.box(16.55*s,.38,z-.28,1.18,.76,1.55,lead,.108)
  }
}

function vault(parent, b, glows) {
  // Roof panes in a single transparent batch, punctuated by open skylights.
  const glass = new Masonry()
  const n=32
  const arc = (i,z) => [17.56*cos(PI*i/n),6.45+11.93*sin(PI*i/n),z]
  for (let i=0;i<=n;i++) {
    const [x,y] = arc(i,0)
    b.box(x,y,0,.13,.12,46,i%4 ? steel : lead)
    if (i===n || (i>=13&&i<19)) continue
    for(let j=0;j<7;j++) {
      const z = -22.4+j*6.4
      glass.face([arc(i,z),arc(i+1,z),arc(i+1,z+6.4),arc(i,z+6.4)],(i+j)%3 ? '#a5c7ce' : '#d9f1f2',1,.45)
    }
  }
  const panes = glass.mesh(parent)
  panes.material.transparent = true
  panes.material.depthWrite = false
  panes.material.opacity = .31
  for (let i=-3;i<=3;i++) truss(b,i*6.4+.26)
  for (const s of sides) {
    // Hanging strip lights under the longitudinal girders.
    b.box(10.12*s,11.26,0,.52,.45,43,lead)
    b.box(10.12*s,11.01,0,.31,.076,43,ivory)
    b.box(16.91*s,6.22,0,1.25,.45,44,steel)
    for (let i=-3; i<=3;i++) {
      b.box(10.12*s,13.1,i*6.4,.117,3.87,.119,steel)
      b.box(10.12*s,11.23,i*6.4,.745,.612,.84,marble)
      b.box(10.12*s,10.88,i*6.4,.659,.172,.74,brass)
      b.box(10.12*s,10.51,i*6.4,.273,.74,.31,bright)
      b.box(10.12*s,10.14,i*6.4,.31,.13,.37,lead)
      if (i%2 === 0) glows.push([10.12*s,10.42,i*6.4+.26])
    }
  }
  b.wash(palette,'rail')
}

function crown(b,parent,glows) {
  // Sunburst over the destination board. Its vanes are separate solids so
  // the gaps cast shafts across the moving carriages.
  const z = -19.35
  b.box(0,8.25,z,34,.58,.56,lead)
  b.box(0,8.63,z+.018,34,.12,.66,brass)
  b.box(0,8.81,z,34,.17,.75,marble)
  for(let i = 0; i<=24; i++) {
    const a=PI*i/24
    const dx=cos(a), dy=sin(a)
    b.bar(2.8*dx,9+2.8*dy,15.85*dx,9+7.33*dy,z,.13,i%3 ? 0 : .18,i%3 ? steel : lead)
    if (i%2===1) b.bar(5.4*dx,9+3.2*dy,15.85*dx,9+7.33*dy,z+.03,.055,0,brass)
  }
  for (const [r,width,tone] of [[3.6,.21,steel],[3.27,.075,brass],[2.96,.45,lead],[2.56,.069,brass],[2.4,2.4,ivory]]) {
    b.ring(0,9.1,z+.25,r,width,tone,42,0,PI)
  }
  for (const s of sides) {
    for(let i=0;i<4;i++) {
      const h=9.64-i*.31
      const end=14-i*1.31
      b.face([[s*7.1,h,z+.56],[s*end,h,z+.56],[s*(end-.46),h-.17,z+.56],[s*7.1,h-.17,z+.56]],brass,1,.8)
    }
    b.box(14.8*s,6.41,z,1.26,13.05,1.14,marble,.14)
    b.box(14.8*s,11.4,z,.076,3.1,1.45,brass)
    for (const k of [5.8,10.2]) {
      b.box(k*s,4.69,z,.52,9.52,.66,steel,.095)
      b.box(k*s,7.71,z,.75,.43,.78,bright,.079)
      b.box(k*s,7.93,z,.79,.24,.8,brass,.06)
    }
  }
  b.box(0,9.32,z+.4,14.7,2.36,.56,steel,.17)
  b.box(0,9.32,z+.598,14.45,2.1,.35,brass,.09)
  sign(parent,'TERMINUS',0,9.32,z+.79,14.24,1.96)
  glows.push([0,10.56,z+.85])
  b.wash(palette,'court')
}

function timetable(parent,b) {
  // Split-flap destination board faces back towards the upper concourse.
  const ctx = paper(1440,512)
  ctx.fillStyle = wash(ctx,['#8b9fab','#657f90'])
  ctx.fillRect(0,0,1440,512)
  ctx.fillStyle='#fff0cb'
  ctx.font='bold 57px sans-serif'
  ctx.fillText('D E P A R T U R E S',52,78)
  ctx.font='36px sans-serif'
  ctx.fillText('PLATFORM',1134,76)
  const services=[
    '16.03   CLOCKTOWER       01',
    '16.12   GLASSHOUSE       04',
    '16.35   OPERA HOUSE      05',
    '16.57   SKYRAIL          02',
    '17.21   FOUNDRY          03',
  ]
  ctx.textAlign='center'
  ctx.font='bold 48px monospace'
  services.forEach((row,i)=>{
    const y=109+i*76
    for (const [j,glyph] of [...row].entries()) {
      const x = 47+j*50
      ctx.fillStyle='#526c7f'
      ctx.fillRect(x,y,47,69)
      ctx.fillStyle=j<6 ? '#ffedc3' : '#f5faf9'
      ctx.fillText(glyph,x+23,y+51)
      ctx.fillStyle='#35465aa8'
      ctx.fillRect(x,y+34,47,2)
    }
  })
  const board = new T.Mesh(new T.PlaneGeometry(13.5,4.8),new T.MeshBasicMaterial({map:paint(ctx)}))
  board.position.set(0,10.06,19.62)
  board.rotation.y=PI
  parent.add(board)
  b.box(0,10.06,20.03,13.84,5.11,.68,steel,.11)
  b.box(0,10.06,19.79,13.68,4.97,.26,brass,.12)
  for(const s of sides) {
    for (const x of [2.73,5.98]) {
      b.box(s*x,14.71,19.97,.16,4.49,.162,steel)
      b.box(s*x,12.82,19.97,.29,.55,.294,marble)
    }
    b.box(10.2*s,6.42,19.43,.52,12.96,.63,steel)
    b.box(10.2*s,11.56,19.43,1.03,.58,1.02,marble)
    b.bar(6.8*s,10,15.3*s,10,19.88,.47,.26,steel)
    b.bar(6.8*s,10,13.4*s,12.01,19.88,.19,.14,marble)
    b.bar(6.8*s,10,16.28*s,7.6,19.88,.19,.14,marble)
  }
  b.wash(palette,'rail')
}

// Openwork parapets along the track edges and on the arrival side.
function boundary(b) {
  for(const side of sides) {
    b.at(16.13*side,0,0,PI/2, () => {
      for (const floor of [0,level]) {
        const length = floor ? 24 : 38, mid = floor ? 7 : 0
        b.box(mid,floor+.126,0,length,.25,.23,lead)
        b.box(mid,floor+.97,0,length,.086,.17,steel)
        b.box(mid,floor+1.05,0,length,.078,.175,brass)
        b.box(mid,floor+.55,0,length,.069,.081,steel)
        for(let i=0;i<=length;i+=2) {
          b.box(mid-length/2+i,floor+.51,0,.122,1.033,.123,steel)
        }
      }
    })
  }
  for(const [z,y] of [[-19.1,0],[-19.1,level],[19.1,0]]) {
    b.box(0,y+.136,z,32,.27,.26,steel)
    b.box(0,y+.54,z,32,.064,.088,steel)
    b.box(0,y+1,z,32,.09,.183,lead)
    b.box(0,y+1.059,z,32,.046,.186,brass)
    for(let i=-16;i<=16;i+=2) b.box(i,y+.55,z,.13,.95,.11,steel)
  }
  // Lower platforms extend beyond the playable area into the train shed.
  for (const s of sides) {
    b.box(18.68*s,-1.37,0,5.44,.32,103,lead)
    for(let j=-1;j<=1;j+=2) {
      b.box(18.68*s+.83*j,-1.02,0,.112,.34,103,steel)
      b.box(18.68*s+.83*j,-.826,0,.148,.06,103,bright)
    }
    b.box(22.42*s,-.4,0,3.46,.83,95,steel)
    b.box(22.42*s,.028,0,3.46,.055,95,bright)
  }
  b.box(0,2.9,-22.37,120,.7,5.8,lead)
  b.box(0,2.46,-22.37,120,.18,6.05,marble)
  b.box(0,3.33,-22.37,120,.24,6,steel)
  b.box(0,3.3,-19.32,120,.068,.045,brass)
  b.box(0,2.9,22.77,111,.96,5.58,steel)
  b.box(0,3.2,19.92,111,.082,.13,brass)
  b.box(0,2.54,19.88,111,.22,.22,lead)
  for(const s of sides) for(let j=0;j<7;j++) {
    b.box(s*(j*8+4),-2,-22.13,1.1,10,1.56,steel)
    b.box(s*(j*8+4),-2,22.88,1.1,10,1.56,steel)
  }
  b.wash(palette,'rail')
}

// Cross sections of the streamliner. The panoramic windscreen sweeps down
// toward the prow, with three bands of enamel continuing down all six cars.
function streamliner(parent, animate) {
  const b = new Masonry()
  const section = [
    [0,.27], [1.42,.27], [1.67,.49], [1.68,.71], [1.68,.83], [1.68,1.42],
    [1.68,1.54], [1.67,1.62], [1.592,2.56], [1.5,2.68], [1.47,2.78],
    [1.17,3.04], [.67,3.17], [0,3.23],
  ]
  const skin = [lead,steel,lead,brass,marble,steel,lead,windowTint,lead,brass,marble,bright,marble]
  const profiles = [
    [-14.91,.89,.98],[-14.5,1,1],[0,1,1],[1.03,.99,.925],[2.45,.87,.68],
    [3.7,.69,.5],[4.51,.43,.39],[4.77,.16,.29],[4.86,0,.27],
  ]
  for(const s of sides) {
    const point = ([x,w,h],[z,y]) => [x,.42+(y-.42)*h,z*s*w]
    for(let i=1;i<profiles.length;i++) {
      for(let j=1;j<section.length;j++) {
        const prev=profiles[i-1], next=profiles[i]
        const low=section[j-1], high=section[j]
        b.face([point(prev,low),point(next,low),point(next,high),point(prev,high)],
          skin[j-1],j>9?1.28:1,.87)
      }
    }
    for (let i=0;i<6;i++) {
      const x=-.32-i*15.14
      if(i) {
        if(s>0) {
          b.box(x-7.16,1.62,0,14.67,2.63,3.29,marble,.19)
          b.box(x-7.16,2.982,0,14.4,.24,3.13,bright,.148,.93)
          b.box(x+.334,1.648,0,.57,2.46,3.08,lead)
        }
        b.box(x-7.16,2.114,s*1.655,14.53,1.23,.06,windowTint)
        b.box(x-7.16,.78,s*1.657,14.48,.145,.06,brass)
        b.box(x-7.16,1.489,s*1.657,14.48,.084,.06,steel)
        b.box(x-7.16,2.748,s*1.657,14.48,.056,.06,brass)
      }
      for(let j=0;j<8;j++) {
        const xx=x-j*1.754-.508
        if (j===1 || j===6) {
          b.box(xx,1.502,s*1.681,1.407,2.502,.068,steel,.023)
          for(const a of sides) {
            b.panel(xx+a*.355,2.112,s*1.725,.51,.865,windowTint)
            b.panel(xx+a*.355,1.653,s*1.727,.51,.059,ivory)
          }
          b.panel(xx,1.502,s*1.738,.037,2.497,bright)
        } else {
          b.box(xx-.764,2.11,s*1.66,.188,1.127,.096,steel)
          b.panel(xx,2.238,s*1.69,1.352,.582,'#b1d1d4',.6)
          b.panel(xx,2.48,s*1.697,1.352,.09,ivory)
        }
      }
      for(const d of [1.83,12.14]) {
        if (s>0) b.box(x-d,.215,0,2.72,.416,2.77,lead)
        b.box(x-d,.33,1.4*s,2.41,.18,.067,steel)
      }
    }
    b.box(3.79,.865,s*.979,.31,.166,.42,brass,.055)
    b.box(3.807,.875,s*1.004,.34,.113,.434,ivory,.045)
  }
  b.wash(palette,'court')
  const express=b.mesh(parent)
  const local=express.clone(), arrival=express.clone(), last=express.clone()
  parent.add(local,arrival,last)
  express.position.set(1.84,3.41,-22.26)
  local.position.set(-18.7,-.72,9.2)
  local.rotation.y=-PI/2
  arrival.position.set(18.7,-.72,-7.5)
  arrival.rotation.y=PI/2
  last.position.set(-7,3.39,22.57)
  last.rotation.y=PI
  animate.push(t=>{
    express.position.x = ((t*6.62+55)%208)-53
    arrival.position.z = 55-((t*9.1+62.5)%204)
    last.position.x = 56-((t*4.55+63)%209)
  })
}

function metropolis(b, rand) {
  for(let side=0;side<4;side++) {
    b.at(0,0,0,side*PI/2,()=>{
      for(let i=-9;i<=9;i++) {
        const w=3+rand()*5, h=8+rand()**2*28, z=-36-rand()*17
        const x=6*i
        b.box(x,(h-11)/2,z,w,h+11,w,steel,.34)
        b.box(x,h+.136,z,w+.22,.24,w+.22,lead)
        b.box(x,h+1.4,z,w*.81,2.8,w*.81,marble,.21,.65)
        if (i%3) b.box(x,h+5,z,w*.39,6,w*.39,steel,.15,.016)
        for(const panel of [-1,0,1]) b.box(x+panel*w*.29,h/2,z+w*.5,w*.145,h,.18,lead)
      }
      for(let i=-6;i<=6;i++) {
        const x=i*6.2
        b.box(x,1,-26,1.02,21,1.11,steel,.133)
        b.box(x,11,-26,1.72,2.36,1.7,marble,.136,.27)
        b.box(x,8,-26,6.22,.55,1.03,lead)
        b.bar(x-3.1,8,x,4,-26,.26,.15,steel)
        b.bar(x+3.1,8,x,4,-26,.26,.15,steel)
      }
    })
  }
  b.wash(palette,'city')
}

export function build(scene) {
  const group = new T.Group()
  group.name='Terminus'
  scene.add(group)
  const fog=scene.fog, background=scene.background
  scene.fog=new T.Fog(palette.mist,19,59)
  scene.background=new T.Color(palette.mist)
  const upper = new T.DirectionalLight('#fff2d4',2.12)
  upper.position.set(6,14,-5)
  group.add(upper,new T.HemisphereLight('#e2f5ff','#858aaa',1.95))
  const rand = randomGenerator(8806)
  const animate=[], glows=[]
  panorama(group,palette,1,rand)
  pavement(group,rand)
  gallery(group,rand)
  const hall = new Masonry()
  concourse(hall)
  boundary(hall)
  hall.mesh(group,patina())
  const skyline = new Masonry()
  metropolis(skyline,rand)
  vault(group,skyline,glows)
  crown(skyline,group,glows)
  timetable(group,skyline)
  skyline.mesh(group)
  streamliner(group,animate)
  sign(group,'06',-6.8,1.89,9.694,1.15,1.12)
  sign(group,'07',6.8,1.89,9.694,1.15,1.12)
  haze(group,glows,palette,rand,animate)
  return {
    update(time) { for (const f of animate) f(time) },
    dispose() {
      scene.remove(group)
      scene.fog=fog
      scene.background=background
      const assets=new Set()
      group.traverse(o=>{
        if(o.geometry&&!o.isSprite) assets.add(o.geometry)
        if(o.material) assets.add(o.material)
        if(o.material?.map) assets.add(o.material.map)
      })
      for (const asset of assets) asset.dispose()
    },
  }
}
