import { glazing } from './glazing.js'
import * as T from 'three/webgpu'
import { Masonry, brush, paint, paper, patina, randomGenerator, stroke, wash } from './kit.js'

// From the concourse, both outer stairs climb to the galleries. The
// transverse footbridge crosses a second, lower route to the subway transfer.
const level = 3.6
// Each run is a [centre x, centre z, width, depth, height, floor] obstruction.
// Platforms and furniture continue to use their own support geometry.
const partitions = [
  // Street entrance. The newsstand makes a short left cut toward the
  // local stairs. The longer right corridor exits at the express stairs.
  [-5.58,11.96,3.56,1.47,2.97,0],
  [-7.19,14.79,.34,4.19,2.97,0],
  [5.76,11.64,.42,4.77,3.25,0],
  [7.32,14.18,3.54,.31,3.25,0],
  [12.83,16.89,4.28,.42,2.57,0],
  [-11.1,17.16,3.93,.47,1.12,0],
  // A ticket hall below the crossover, with a walk-through office, a
  // glazed transaction counter and an offset exit to the transfer stairs.
  [-2.19,-.97,.32,4.69,3.15,0],
  [1.94,.21,.32,2.33,3.15,0],
  [-.125,1.224,3.81,.304,1.08,0],
  [1.04,-3.17,2.12,.35,3.15,0],
  [-9.56,1.05,4.91,.35,3.15,0],
  [9.62,-.29,3.79,.32,3.15,0],
  // A maintenance room on the back of the west side and an independent
  // bypass along the east platform. Both connect behind the staircase.
  [-11.79,-10.12,5.17,.39,3.15,0],
  [-9.39,-12.57,.37,4.51,3.15,0],
  [-11.06,-16.89,6.2,.35,3.15,0],
  [9.28,-5.69,.35,4.91,3.15,0],
  [11.87,-12.43,5.56,.44,3.15,0],
  [6.33,-16.58,4.38,.34,2.53,0],
  [-1.62,-16.95,3.35,.34,1.15,0],
  // Upper platform. A pair of staggered windbreaks leave two passes
  // across the bridge, plus breaks in the sightline from either gallery.
  [-6.98,-2.11,.41,2.55,2.67,level],
  [3.44,.246,.43,2.31,2.67,level],
  [-10.43,-4.04,2.85,.36,2.63,level],
  [-13.86,-9.03,3.97,.38,2.81,level],
  [11.29,-2.85,4.45,.36,2.97,level],
  [14.12,-9.72,3.61,.36,2.72,level],
  [9.68,-9.14,1.36,2.75,1.1,level],
  [7.85,-13.33,4.72,.43,2.67,level],
  [-9.53,-15.73,.41,4.53,2.9,level],
  [-6.21,-17.85,6.24,.32,2.9,level],
  [-2.51,-14.02,.39,2.04,1.13,level],
]

// Furnishings abut a wall or pier so the centre of every route stays open.
// Pickup anchors use the same height as the visible steel worktops.
const paperCart = [-2.43,12.88,2.72,.89,.81,0]
const lostProperty = [
  [8.14,13.65,1.49,.733,.96,0],
  [10.57,-11.81,1.92,.781,.79,0],
  [12.5,2.46,1.65,.86,.83,level],
]
const islandSeat = [-13.65,-9.74,2.92,1.02,.47,level]
const islandBack = [-13.65,-9.45,2.92,.37,1.05,level]

// Open passage between street and trains. The lower glazing belongs to
// the ticket office, while the upper panes guard the drop to the concourse.
const ticketWindow=[-.125,1.21,3.81,.08,1.97,'glass',1.08]
const bridgeRails=[
  ...[-1,1].map(s=>[9.12*s,3.08,.08,3.64,1.09,'glass',level]),
  // The east windbreak meets the guardrail at its outer edge.
  ...[[-9.1,-5.55],[-5.55,-2.12],[2.12,3.225],[3.655,6.38],[6.38,9.1]]
    .map(([a,b])=>[(a+b)/2,1.265,b-a,.08,1.09,'glass',level]),
]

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
    ...partitions, paperCart, ...lostProperty, islandSeat, islandBack,
  ],
  stairs: [
    [-12.5,8.65,4.8,7.3,level,'-z'], [12.5,8.65,4.8,7.3,level,'-z'],
    [0,-9.35,5,7.3,level,'-z'],
  ],
  items: [
    // Street entrance. A press cart, the locker by the turn and the
    // loose morning papers near the local stairs.
    [-1.83,13.03,'saber',.81,.81,1.27],
    [8.27,13.56,'pulse',.96,.96,-.97],
    [-9.05,6.02,'scatter',0,0,-.53],
    // Overpass and platforms. The west bench has a higher collision
    // box at the backrest. Its wooden seat sits 47 cm above the deck.
    [-.08,-.38,'disc',level,level,-.49],
    [12.46,2.31,'lance',4.43,4.43,1.49],
    [-14.35,-9.94,'stream',4.07,4.07,-1.73],
    [-3.63,-15.98,'maul',level,level,-1.14],
    // Transfer level. The maintenance desk, rear ledge and ticket office.
    [10.24,-11.68,'pulse',.79,.79,1.17],
    [-2.41,-16.95,'shard',1.15,1.15,1.66],
    [-4.16,-1.99,'stream',0,0,.81],
  ],
  props: [
    ticketWindow, ...bridgeRails,
    [-5.32,-3.35,.64,.64,.92,'core'], [3.86,5.45,.64,.64,.92,'core'],
    [-8.5,-8.62,1.18,1.18,1.18,'crate'], [11.17,-10.46,.64,.64,.92,'core',level],
    [8.22,-.32,1.15,1.15,1.15,'crate',level], [-4.58,-14.25,.66,.66,1.1,'vase',level],
  ],
  spawns: [
    [1.53,9.85], [-3.93,6.55], [10.1,3.66,level], [-12.7,2,level],
    [5.22,-1,level], [0,-1,level], [-5.62,-1,level], [0,-16,level],
    [-9.72,-12.6,level], [12.8,-15.1,level], [-9.85,-2.6], [9.85,-2.6],
    [3.9,-9.45], [-3.9,-9.45], [0,-4.3], [11.9,15.9], [-11.9,15.9],
    [13.1,-15.8], [-13.1,-15.8], [3.65,6.6], [9.33,6.52], [-9.33,9.83],
  ],
  waves: [
    [[0,'maul',0],[1,'saber',0],[6,'lance',0],[2,'stream',2.8],[11,'saber',3.35]],
    [[5,'scatter',0],[3,'stream',0],[12,'maul',.4],[19,'saber',2.6],[9,'lance',3],[10,'saber',4.7]],
    [[4,'maul',0],[7,'lance',0],[13,'saber',0],[21,'stream',2.1],[3,'scatter',2.6],[11,'maul',3.94],[2,'stream',5.1]],
  ],
}

const { PI, sin, cos } = Math
const sides = [-1,1]
const concrete = '#a3afb5', steel = '#7b909a', iron = '#4c616e', dark = '#344754'
const lit = '#f4ffff', silver = '#c0d0d1', caution = '#e4bd58', line = '#517c83'
const mist = '#dde6e7'

// A thin brass key pattern, glazed tile joints and green cartouches recall
// the older ceramic work that survives amid the modern platforms.
function frieze(ctx,width,y) {
  ctx.save()
  ctx.translate(0,y)
  ctx.fillStyle='#375952'
  ctx.fillRect(0,0,512,width)
  const n=Math.round(512/width), w=512/n
  for(let i=0;i<n;i++){
    ctx.save()
    ctx.translate(w*i,0)
    ctx.scale(w/10,width/10)
    stroke(ctx,'#d9c796',1.24,0,8,8,8,8,2,4,2,4,5.2,6,5.2)
    stroke(ctx,'#d9c796',1.24,2,8,2,2,-2,2)
    ctx.restore()
  }
  ctx.fillStyle='#22313573'
  for(let i=0;i<512;i+=5)ctx.fillRect(i,0,1,width)
  for(let j=0;j<width;j+=5)ctx.fillRect(0,j,512,1)
  ctx.restore()
}

// A pasted notice or a folded free paper. All the ink is part of the
// existing pillar and floor atlases, including contact shadows and creases.
function newsprint(ctx,rand,x,y,w,a,notice=false) {
  ctx.save()
  ctx.translate(x,y)
  ctx.rotate(a)
  ctx.scale(w/100,w/100)
  ctx.fillStyle='#30465b49'
  ctx.fillRect(-48,-68,101,143)
  ctx.fillStyle=notice ? '#fff1be' : '#e3e3db'
  ctx.fillRect(-50,-70,100,140)
  const ink=notice ? '#995d36' : '#455560'
  ctx.fillStyle=ink
  ctx.fillRect(-48,-67,96,24)
  text(ctx,notice?'SERVICE':'THE PRESS',15,0,-54,'#fbf5e4')
  text(ctx,notice?'NO EXPRESS':'NIGHT RUN',13,0,-32,dark)
  ctx.fillStyle=notice ? '#afa88a' : '#6b8085'
  ctx.fillRect(-44,-21,54,39)
  for(let i=0;i<8;i++) {
    ctx.fillStyle='#33485a88'
    const h=rand()*25
    ctx.fillRect(-42+6*i,17-h,5,h)
  }
  ctx.fillStyle='#324859ad'
  for(let j=0;j<19;j++)for(let i=0;i<3;i++){
    if(i<2 && j<9)continue
    ctx.fillRect(i*30-44,j*4.5-20,20+rand()*7,2)
  }
  ctx.fillStyle='#405b6735'
  ctx.fillRect(-4,-70,3,140)
  ctx.fillRect(-50,4,100,3)
  if(notice) {
    ctx.fillStyle='#c0b68db3'
    for(const p of [-1,1])ctx.fillRect(-22,p*69-6,44,12)
  }
  ctx.restore()
}

function platformWear(ctx) {
  const rand=randomGenerator(379)
  // Worn passenger paths and a painted split for the transfer stairs.
  for(const s of sides){
    const x=s*2.83
    ctx.save()
    ctx.translate(x,11.7)
    ctx.rotate(s*.72)
    ctx.globalAlpha=.76
    ctx.lineWidth=.043
    ctx.strokeStyle='#dadcbc'
    ctx.strokeRect(-.46,-1.31,.92,2.62)
    stroke(ctx,'#e9e6cc',.11,0,.14,0,-.91)
    stroke(ctx,'#e9e6cc',.11,-.29,-.62,0,-.94,.29,-.62)
    ctx.fillStyle='#476264'
    ctx.beginPath()
    ctx.arc(0,.7,.39,0,PI*2)
    ctx.fill()
    text(ctx,s<0?'N':'Q',.53,0,.73,'#fde3a5')
    ctx.restore()
  }
  for(let i=0;i<660;i++) {
    ctx.save()
    ctx.translate(rand()*29-14.5,rand()*35-17.5)
    ctx.rotate(rand()*PI)
    stroke(ctx,i%4?'#33465621':'#e7f1f55c',.014+rand()*.035,-.05,0,.08,0,.13,-.029)
    ctx.restore()
  }
  for (const [x,z] of [[-3.05,11.59],[1.91,10.37],[6.4,9.98],[-5.7,10.29],
    [-3.33,4.41],[9.87,3.46],[-6.21,-4.12],[11.42,-12],[-8.8,-15.1],
    [-8.75,6.82],[-9.1,5.49],[-4.01,-2.48],[-4.57,-2.24]]) {
    newsprint(ctx,rand,x,z,.31+rand()*.12,rand()*4)
    for(let i=0;i<8;i++){
      ctx.save()
      ctx.translate(x+rand()*1.35-.7,z+rand()*1.41-.7)
      ctx.rotate(rand()*PI)
      ctx.fillStyle=i%3?'#dee0d6':'#d7bd79'
      ctx.fillRect(0,0,.082,.047)
      ctx.fillStyle='#385966'
      ctx.fillRect(0,.011,.082,.01)
      ctx.restore()
    }
  }
}

// Carry-on luggage and tied press bundles stay inside existing seat bounds.
// The open halves of the benches still hold the player's pickups.
function luggage(b,x,y,z,yaw) {
  b.at(x,y,z,yaw,()=>{
    b.box(0,.012,0,.51,.021,.35,dark,.04)
    b.box(0,.276,0,.427,.484,.283,'#815f45',.045,.95)
    b.box(0,.27,0,.43,.019,.286,'#493f39',.042)
    for(const side of sides){
      b.box(side*.135,.276,0,.046,.49,.291,'#473d38',.016)
      b.metal.box(side*.135,.29,.151,.057,.075,.012,caution)
      b.box(side*.135,.29,.159,.035,.051,.008,dark)
      b.metal.box(side*.057,.521,0,.016,.069,.034,dark)
    }
    b.box(0,.558,0,.13,.028,.035,dark)
    b.box(-.068,.406,.15,.07,.111,.009,'#eee0bc')
  })
}
function bundles(b,x,y,z,yaw){
  b.at(x,y,z,yaw,()=>{
    for(let i=0;i<7;i++) b.box(.008*sin(i),.018+i*.027,0,.345,.026,.395,i%2?'#bfc4bc':'#9ba6a3',.011)
    for(const s of sides)b.box(s*.096,.1,0,.013,.201,.401,'#926d4e')
    b.box(0,.1,0,.352,.2,.016,'#85684f')
  })
}

function hardware(b) {
  luggage(b,-2.77,.47,3.7,.13)
  bundles(b,4.71,.47,3.72,-.085)
  bundles(b,-6.42,.47,-9.22,.18)
  luggage(b,6.4,.47,-7.56,-1.49)
  luggage(b,-5.63,4.07,-15.25,-.14)
  bundles(b,6.73,4.07,-15.12,.15)
  luggage(b,-12.98,4.07,-9.97,3.03)
  for(const box of map.boxes) {
    const [x,z,w,d,h,y=0]=box
    if(partitions.includes(box) || box===islandBack)continue
    if(h<2)continue
    // Recessed pipes with clamps, enamel instrument boxes, riveted corners.
    b.at(x,y,z,0,()=>{
      const edge=Math.sign(x)*(w/2-.13)
      for(const s of sides){
        for(const a of sides)b.metal.box(edge+a*.048,h/2,s*d/2,.063,h-.14,.073,steel,.022)
        for(let j=0;j<4;j++)b.metal.box(edge,.38+j*.7,s*d/2,.194,.051,.097,iron,.008)
        b.metal.box(edge,1.315,s*d/2,.235,.419,.127,'#496562',.025)
        b.metal.box(edge,1.322,s*(d/2+.068),.144,.25,.02,iron)
        b.box(edge,1.352,s*(d/2+.08),.113,.061,.016,caution)
        for(const t of sides)for(let k=0;k<7;k++)
          b.metal.box(t*(w/2-.031),.3+k*.34,s*d/2,.025,.028,.02,silver)
      }
    })
  }
  for(const s of sides) {
    // Steel service trusses and amber porcelain cable supports under the bridge.
    b.metal.box(0,3.166,s*2.4-1,18,.071,.124,dark)
    b.metal.box(0,3.53,s*2.4-1,18,.082,.124,steel)
    for(let i=-21;i<=21;i++){
      const x=i*.415
      b.metal.box(x,3.32,s*2.4-1,.047,.326,.081,iron)
      b.box(x,3.31,s*2.44-1,.062,.085,.044,'#ac9665')
    }
  }
}

// Small sheets catch the cross-draft when the local pulls away. A single
// dynamic mesh shares the same material as the solid pieces.
function litter(group,animate){
  const rand=randomGenerator(477)
  const b=new Masonry()
  for(let i=0;i<23;i++) {
    const x=rand()*27-13.5,z=rand()*26-10
    b.at(x,0,z,rand()*PI,()=>{
      const w=.044+.069*rand()
      for(const s of sides) b.face([[-w,.027,0],[w,.027,0],[w,.009,s*w*.83],[-w,.009,s*w*.83]],s>0?'#b0aaa0':'#e3e3dc')
    })
  }
  const g=b.mesh(group).geometry
  const p=g.attributes.position
  p.setUsage(T.DynamicDrawUsage)
  animate.push(t=>{
    for(let i=0;i<p.count;i++) {
      const j=~~(i/8), a=t*1.84+j*11.52
      const lift=Math.max(0,cos(t*.8+j))**7
      const f=b.p[i*3+2]-b.p[j*24+2]
      p.setXYZ(i,b.p[i*3]+lift*.68*sin(a),b.p[i*3+1]+lift*(.16+.031*cos(a*5)+f*sin(a*4)),
        b.p[i*3+2]+lift*.24*sin(a*.71))
    }
    p.needsUpdate=true
  })
}

// Closed newsstand, painted maintenance panels and information screens.
// The same footprints drive collision, route planning and the tile shadows.
function concourse(b,panels,ctx) {
  const rand=randomGenerator(805)
  for(let i=7;i<16;i++){
    ctx.save()
    ctx.translate(256*(i%4),128*Math.floor(i/4))
    ctx.beginPath()
    ctx.rect(0,0,256,128)
    ctx.clip()
    ctx.fillStyle=wash(ctx,['#2e444e','#44575e','#2a3d48'],0,0,0,128)
    ctx.fillRect(0,0,256,128)
    if(i===7) {
      // Paperback and magazine spines under a low roll-down shutter.
      for(let j=0;j<4;j++){
        for(let k=0;k<12;k++){
          const x=5+k*20.5,y=6+j*30
          ctx.fillStyle=['#e4c278','#517b82','#e1e3cf','#ac715a','#81908d'][Math.floor(rand()*5)]
          ctx.fillRect(x,y,19,27)
          ctx.fillStyle=k%2?"#32454b85":"#f4eed8a8"
          ctx.fillRect(x+2,y+3,15,3)
          ctx.fillRect(x+2,y+9,9+rand()*5,9+rand()*5)
        }
        ctx.fillStyle='#afa88e'
        ctx.fillRect(1,31+j*30,255,3)
      }
    }else if(i<11 || i===15) {
      ctx.fillStyle=i===8?'#c9ac67':'#f1efe0'
      ctx.fillRect(0,6,256,4)
      ctx.save()
      ctx.scale(1,i===10?3.35:2.8)
      text(ctx,['Canal News','Transfers','Tickets','Staff only'][i===15?3:i-8],31,128,i===10?20:24,'#eff1ec')
      ctx.restore()
    }else if(i===11){
      for(let j=0;j<6;j++) {
        const x=j*43
        ctx.fillStyle=j%3?'#688484':'#567470'
        ctx.fillRect(x,0,40,128)
        ctx.fillStyle='#2e4247'
        for(let k=0;k<6;k++)ctx.fillRect(x+9,13+3*k,23,1.5)
        ctx.fillRect(x+29,63,6,14)
        text(ctx,String(j+17),9,x+20,47,'#decda4')
      }
    }else if(i===12) {
      ctx.fillStyle='#b69b72'
      ctx.fillRect(3,4,250,120)
      for(let j=0;j<6;j++) newsprint(ctx,rand,25+j*41,52+rand()*22,38,.18*(rand()-.5),j%2)
    }else if(i===13){
      ctx.lineWidth=4
      ctx.strokeStyle='#d2b366'
      ctx.beginPath()
      ctx.arc(128,64,48,0,PI*2)
      ctx.stroke()
      text(ctx,'C',75,128,68,'#f1d892')
      for(const x of [5,185])ctx.fillRect(x,61,66,5)
    }else{
      ctx.fillStyle='#b3c1be'
      ctx.fillRect(0,0,256,128)
      for(let j=0;j<12;j++) {
        const x=rand()*256
        stroke(ctx,j%3?'#8ba6a8':'#c8ceca',4,x,0,x-49,49,x-49,128)
      }
      for(const [j,color] of ['#4d7068','#4b6b85','#bd9056'].entries()){
        stroke(ctx,color,4,0,30+j*18,78,30+j*18,128,80+j*18,256,80+j*18)
        for(let a=0;a<5;a++){
          ctx.fillStyle='#354c59'
          ctx.fillRect(146+23*a,77+j*18,6,6)
        }
      }
      text(ctx,'YOU ARE HERE',12,191,24,dark)
      stroke(ctx,dark,2,160,34,160,48,136,72)
    }
    ctx.restore()
  }

  for(const [i,[x,z,w,d,h,y]] of partitions.entries()){
    const yaw=w<d?PI/2:0
    const width=Math.max(w,d),depth=Math.min(w,d)
    const news=i===0, service=i>=10 && i<13
    const trim=service?'#476566':news?'#846b50':'#335455'
    const short=h<1.6
    b.at(x,y,z,yaw,()=>{
      b.box(0,h*.5,0,width-.042,h,depth-.042,service?'#839696':concrete,.023)
      b.metal.box(0,.098,0,width,.196,depth,trim,.016)
      b.metal.box(0,h-.066,0,width,.132,depth,short?steel:trim,.018)
      for(const s of sides){
        b.metal.box(s*(width*.5-.046),h/2,0,.092,h,depth,iron,.01)
      }
      const n=Math.ceil(width/.84)
      for(let j=1;j<n;j++)b.metal.box(width*(j/n-.5),h*.5,0,.025,h-.19,depth-.025,steel)
      if(short){
        b.metal.box(0,.87,0,width-.1,.056,depth-.009,iron)
        for(const j of sides) b.metal.box(0,.756+.038*j,0,width-.1,.022,depth-.011,trim)
        return
      }
      const span=Math.min(2.12,width-.31)
      b.metal.box(0,h-.28,0,width-.1,.195,depth-.026,trim)
      b.box(0,h-.411,0,width-.1,.038,depth-.018,caution)
      b.metal.box(0,1.424,0,span+.064,1.303,depth-.004,iron)
      for(const s of sides)b.at(0,0,0,s<0?PI:0,()=>{
        const sign=(u,v,l,k,tile)=>{
          const [px,py,pz]=b.world([u,v,depth*.5+.005])
          panels.quad(px,py,pz,l,k,yaw+(s<0?PI:0),tile)
        }
        if(news){
          sign(0,2.51,3.29,.484,8)
          if(s>0){
            sign(0,1.43,3.26,1.35,7)
            for(let j=0;j<6;j++)b.metal.box(0,2.18-.055*j,depth*.5+.007,3.31,.043,.041,steel)
            b.box(0,.721,0,3.41,.113,depth,'#966b43')
            return
          }
        }
        if(service && s>0){
          sign(0,h-.42,2.19,.382,15)
          sign(0,1.46,3.17,2.18,11)
          return
        }
        if ([1,6,7,9,19,20,24].includes(i))
          sign(0,h-.38,span,.347,i===6||i===7?10:9)
        const art=(i+(s<0?2:0)+(i>=19?1:0))%6
        sign(0,1.424,span,1.24,[12,5,14,6,13,4][art])
      })
    })
  }
  // Directional fascia over the new breakable window.
  b.metal.box(-.125,3.115,1.43,4.14,.407,.194,iron)
  panels.quad(-.125,3.115,1.536,2.53,.387,0,10)
}

// Wayfinding, printed route bulletins and illuminated arrival times share one atlas.
function boards(group,b) {
  const c=paper(1024,512)
  const panels=new Panels()
  for (const [i,label] of ['ASTORIA','FOREST HILLS','Waiting area','Exit  /  Canal St'].entries()) {
    c.save()
    c.translate(i*256,0)
    const background=i===2?'#dfac50':'#142834'
    c.fillStyle=background
    c.fillRect(0,0,256,128)
    c.save()
    c.translate(0,64)
    c.scale(1,i<2?3.8:3.44)
    c.translate(0,-32)
    if(i<2) {
      c.fillStyle='#e9c365'
      c.beginPath()
      c.arc(25,32,18,0,PI*2)
      c.fill()
      text(c,i?'R':'N',25,25,33,dark)
      text(c,label,i?16:19,51,33,'#ffce82','left')
      text(c,i?'6 min':'2 min',17,246,33,'#f4c478','right')
      c.fillStyle='#15263363'
      for(let x=2;x<256;x+=2)c.fillRect(x,0,.45,64)
      for(let y=2;y<64;y+=2)c.fillRect(0,y,256,.6)
    } else if(i===2){
      text(c,label,22,12,31,'#253338','left')
      text(c,'候車區',22,242,31,'#253338','right')
    } else text(c,label,25,128,32)
    c.restore()
    c.restore()
  }
  for(const s of sides){
    for (const end of sides) {
      const x=4.6*s,z=-1+2.43*end
      b.metal.box(x,3.15,z,4.33,.608,.137,iron,.023)
      panels.quad(x,3.15,z+.078*end,4.21,.526,end>0?0:PI,s>0?1:0)
    }
    for(const [x,y,z,yaw] of [[12.5*s,6.9,5.16,0],[12.5*s,7.16,-11,0],[5.5*s,7.11,-18,0]]){
      b.metal.box(x,y,z,3.55,.542,.127,iron,.02)
      for(const a of sides)b.metal.box(x+a*1.52,(y+9.12)/2,z,.044,9.12-y,.044,dark)
      panels.quad(x,y,z+.07,3.46,.468,yaw,2)
      panels.quad(x,y,z-.07,3.46,.468,yaw+PI,3)
    }
  }
  // Local shops advertise on the other side of the tracks.
  for(let i=0;i<3;i++){
    c.save()
    c.translate(i*256,128)
    c.fillStyle=['#9c684a','#53736f','#36506a'][i]
    c.fillRect(0,0,256,128)
    c.fillStyle=['#e6c788','#bbb889','#7595a3'][i]
    if(i===0){
      for(let j=0;j<3;j++){
        c.beginPath()
        c.ellipse(175+j*18,67,11,46,.34,0,2*PI)
        c.fill()
      }
    } else if(i===1){
      c.beginPath()
      c.arc(193,52,46,0,PI)
      c.fill()
      for(const x of [174,192,210])
        stroke(c,'#ece2bb',3,x,44,x+3,34,x,24)
    } else {
      for(let j=0;j<9;j++){
        c.beginPath()
        c.arc(190,65,50-j*4,0,PI*2)
        c.fill()
        c.fillStyle=j%2?'#f3dfa7':'#475868'
      }
    }
    c.fillStyle='#172c4366'
    c.fillRect(0,0,144,128)
    text(c,['BAKERY','TEA CO.','VINYL'][i],30,10,51,'#fcf8e0','left')
    text(c,['Bowery & Canal','Open until 10pm','7  /  Delancey St'][i],14,10,83,'#fcf8e0','left')
    c.restore()
  }
  for (const s of sides) for (let i=0;i<4;i++) {
    const z=(i-1.5)*8.15
    for(const y of [1.49,5.8]) {
      b.metal.box(s*21.05,y,z,.1,2.19,4.31,dark)
      panels.quad(s*20.99,y,z,4.15,2.05,-s*PI/2,4+(i+(s<0?1:0)+(y>4?1:0))%3)
    }
  }
  concourse(b,panels,c)
  panels.mesh(group,paint(c))
}

// Damp brushed concrete below the crosswalks, with poured slab seams,
// yellow tactile edging and a noisy linear reflection under the strip lights.
function ground(parent,rand) {
  const ctx=paper(2048)
  ctx.scale(64,2048/38)
  ctx.translate(16,19)
  ctx.fillStyle='#899aa1'
  ctx.fillRect(-16,-19,32,38)
  for(let i=-16;i<16;i+=2) for(let j=-19;j<19;j+=2) {
    ctx.fillStyle=['#b2c0c5','#a9b8bf','#acbfc3','#b3c1c5'][Math.floor(rand()*4)]
    ctx.fillRect(i+.014,j+.014,1.972,1.972)
    stroke(ctx,'#dee8e880',.016,i+.03,j+1.97,i+.03,j+.03,i+1.97,j+.03)
  }
  for(const s of sides) {
    ctx.save()
    ctx.scale(s,1)
    for(const x of [3.5,11.9]) {
      ctx.fillStyle=wash(ctx,['#d9fafa00','#f5ffff71','#d9fafa00'],x-2,0,x+2,0)
      ctx.fillRect(x-2,-19,4,38)
    }
    ctx.fillStyle='#d9b966'
    ctx.fillRect(15.42,-19,.53,38)
    ctx.fillStyle='#665b4b58'
    for(let i=0;i<4;i++) for(let j=0;j<380;j++)ctx.fillRect(15.48+i*.12,j*.1-19,.045,.042)
    for(let z=-16;z<=16;z+=8) {
      ctx.fillStyle='#465768'
      ctx.fillRect(8.1,z-.61,.42,1.22)
      ctx.fillStyle='#85969f'
      for(let i=0;i<16;i++)ctx.fillRect(8.13,z-.59+i*.074,.36,.041)
    }
    ctx.restore()
  }
  for(let i=0;i<2900;i++){
    brush(ctx,rand()*32-16,rand()*38-19,.09+rand()**2*1.62,.014+rand()*.159,-.31,
      i%2 ? '#2d446314' : '#ffffff1c',rand)
  }
  for(let i=0;i<19000;i++) {
    ctx.fillStyle=i%4?'#31465642':'#faffffa6'
    ctx.fillRect(rand()*32-16,rand()*38-19,.011+rand()**6*.043,.014+rand()**8*.016)
  }
  for (let i=-4;i<=4;i++) {
    stroke(ctx,'#22324515',1.34,-16,i*6-2.8,16,i*6+1.33)
    stroke(ctx,'#22324510',.2,-16,i*6-1.97,16,i*6+2.16)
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
  platformWear(ctx)
  const deck = new T.Mesh(new T.PlaneGeometry(32,38),new T.MeshBasicMaterial({map:paint(ctx)}))
  deck.rotation.x = -PI/2
  parent.add(deck)
}

function slab(b,w,d) {
  b.metal.box(0,3.3,0,w,.3,d,steel)
  b.box(0,3.504,0,w,.11,d,concrete)
  b.metal.box(0,3.575,0,w,.04,d,iron)
  for (const s of sides) {
    const x=s*(w/2-.81)
    b.metal.box(x,3.102,0,.366,.096,d,dark)
    b.box(x,3.049,0,.152,.044,d-.32,lit)
    for(let i=-1;i<=1;i++) b.metal.box(x+s*(.39+.062*i),3.09,0,.044,.091,d,iron)
    for(let i=0;i<Math.round(d/2);i++) {
      b.metal.box(x,3.038,d*((i+.5)/Math.round(d/2)-.5),.217,.068,.055,dark)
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
    ctx.fillStyle=rand()>.5 ? '#acbbbf' : '#b4c1c4'
    ctx.fillRect(i+.017,j+.017,1.966,1.966)
    stroke(ctx,'#e6e9ec',.031,i+.042,j+1.926,i+.042,j+.042,i+1.946,j+.042)
  }
  for(let i=0;i<1650;i++) {
    brush(ctx,rand()*32-16,rand()*27-20,.24+rand()*1.66,.05+rand()*.16,-.36,
      i%2 ? '#4760870f' : '#fff7e622',rand)
  }
  for(let i=-5; i<=4; i++) {
    stroke(ctx,'#31445530',.49,-16,6.4*i-5.5,16,6.4*i+5.5)
    stroke(ctx,'#3144552e',.15,-16,6.4*i-6.2,16,6.4*i+4.8)
  }
  const scraps=randomGenerator(5132)
  for (const [x,z] of [[-12,1.34],[11.65,2.21],[10.08,-7],[-11.32,-9],
      [-1.8,-2.12],[2.5,.38],[.3,-14.27],[8,-15.43],[-7,-14.02]]) {
    newsprint(ctx,scraps,x,z,.414,scraps()*PI)
    for(let j=0;j<5;j++) {
      ctx.fillStyle=j%2?'#38505282':'#efd7a8'
      ctx.fillRect(x+scraps()-.5,z+scraps()-.5,.113,.076)
    }
  }
  for(const s of sides){
    ctx.fillStyle='#f3cf74'
    ctx.fillRect(s>0?15.47:-16,-19,.53,24)
    ctx.fillStyle='#594f4c78'
    for(let row=0;row<4;row++)for(let j=0;j<196;j++)
      ctx.fillRect(s*(15.51+row*.123),-19+j*.122,.045,.048)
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
    ctx.strokeStyle='#dadfe0'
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

// Pack tiled faces onto one atlas so every column, poster, tiled tunnel
// and hand-tagged wall can share a single draw call.
class Panels {
  pos=[]
  uv=[]
  index=[]
  quad(x,y,z,w,h,yaw,tile) {
    const a=this.pos.length/3
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]) {
      const offset=(u-.5)*w
      this.pos.push(x+cos(yaw)*offset,y+(v-.5)*h,z-sin(yaw)*offset)
      this.uv.push((tile%4+.002+.996*u)/4,1-(Math.floor(tile/4)+.998-.996*v)/4)
    }
    this.index.push(a,a+1,a+2,a,a+2,a+3)
  }
  mesh(group,texture) {
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    geo.setIndex(this.index)
    const mesh = new T.Mesh(geo,new T.MeshBasicMaterial({map:texture}))
    group.add(mesh)
    return mesh
  }
}

function text(ctx,label,size,x,y,tone='#fff',align='center') {
  ctx.fillStyle=tone
  ctx.textAlign=align
  ctx.textBaseline='middle'
  ctx.font='bold '+size+'px Arial, sans-serif'
  ctx.fillText(label,x,y)
}

function graffiti(ctx,rand,x,y,width) {
  ctx.save()
  ctx.translate(x,y)
  ctx.transform(width/450,-.055,-.065,width/450,0,0)
  ctx.lineJoin='round'
  ctx.lineCap='round'
  // Overlapping hand-lettered tag, with overspray and wet paint drips.
  const shapes=[
    'M107 -59 Q15 -87 2 19 Q-2 92 87 47 L99 10 Q20 51 48 -8 Q60 -36 95 -16 Z',
    'M61 81 L137 -66 L177 -74 L180 48 L143 68 L143 31 L115 40 L101 80 Z M135 6 L145 3 L145 -15 Z',
    'M158 63 L197 -42 L225 -58 L242 -3 L269 -87 L295 -68 L261 41 L228 60 L213 6 L201 48 Z',
    'M244 67 L318 -50 L354 -72 L346 59 L315 71 L316 28 L296 38 L281 58 Z M312 11 L326 3 L328 -14 Z',
    'M340 51 L382 -68 L421 -77 L384 15 L446 -7 L420 38 Z'
  ].map(path=>new Path2D(path))
  ctx.fillStyle='#314f5c40'
  for(let i=0;i<150;i++){
    ctx.beginPath()
    ctx.arc(rand()*434,rand()*144-69,rand()**3*17,0,2*PI)
    ctx.fill()
  }
  for(const [ink,size] of [['#ced6d2',28],['#213645',18],['#243648',8]]) {
    ctx.strokeStyle=ink
    ctx.lineWidth=size
    for(const shape of shapes) {
      ctx.stroke(shape)
      if(size===8) {
        ctx.fillStyle=wash(ctx,['#e4dfbe','#8eafaf','#6b7c8f'],0,-64,0,59)
        ctx.fill(shape,'evenodd')
      }
    }
  }
  stroke(ctx,'#334355',10,436,41,18,101,141,98)
  stroke(ctx,'#e3ddd1',3,436,41,24,100,141,98)
  for(let i=0;i<42;i++) {
    ctx.fillStyle='#2938459d'
    ctx.fillRect(rand()*415,rand()*48+16,1+rand()*4,rand()**6*64+2)
  }
  ctx.restore()
}

function atlas(rand) {
  const ctx=paper(2048)
  for (let i=0;i<16;i++) {
    ctx.save()
    ctx.translate(512*(i%4),512*Math.floor(i/4))
    ctx.beginPath()
    ctx.rect(0,0,512,512)
    ctx.clip()
    if (i<8) {
      ctx.fillStyle='#798b90'
      ctx.fillRect(0,0,512,512)
      const rows=i<4?18:31, cols=i<4?5:13
      const w=512/cols,h=512/rows
      for(let j=0;j<rows;j++)for(let k=-1;k<cols;k++) {
        const x=w*(k+(j%2)/2)
        const y=j*h
        ctx.fillStyle=rand()>.5?'#d4dad8':'#c6cece'
        if(j===3 || j===4||j===rows-2)ctx.fillStyle=line
        if(j===5 || j===rows-1)ctx.fillStyle='#3e5568'
        ctx.fillRect(x+1,y+1,w-1.9,h-1.8)
        ctx.fillStyle='#fcffff52'
        ctx.fillRect(x+2,y+2,w-4,1.3)
      }
      ctx.fillStyle=wash(ctx,['#45576869','#e7fafa00','#3b4b584b','#202932ad'])
      ctx.fillRect(0,0,512,512)
      ctx.fillStyle=wash(ctx,['#28415440','#ffffff02','#ffffff00','#26324936'],0,0,512,0)
      ctx.fillRect(0,0,512,512)
      if(i===0||i===1||i===5) {
        ctx.fillStyle='#243541'
        ctx.fillRect(22,99,468,83)
        ctx.fillStyle='#edf3f1'
        ctx.fillRect(22,104,468,3)
        text(ctx,'Canal St',62,256,145)
      }
      if(i===0 || i===3 || i===4 || i===6) graffiti(ctx,rand,36,354,425)
      if(i===1||i===2||i===7) {
        const art=i===2
        ctx.fillStyle=dark
        ctx.fillRect(122,194,277,201)
        ctx.fillStyle=art?'#5e8894':'#dce2e0'
        ctx.fillRect(129,201,263,187)
        if (art) {
          ctx.fillStyle='#283f50'
          ctx.beginPath()
          ctx.arc(316,285,78,0,2*PI)
          ctx.fill()
          for (const [r,tone] of [[61,'#92b3be'],[50,'#527990'],[27,'#d9bc78']]){
            ctx.strokeStyle=tone
            ctx.lineWidth=r===27?22:3
            ctx.beginPath()
            ctx.arc(316,285,r,0,2*PI)
            ctx.stroke()
          }
          text(ctx,'NIGHT',54,142,248,'#fff','left')
          text(ctx,'SHIFT',54,142,300,'#fff','left')
          text(ctx,'MIDNIGHT JAZZ',18,225,361)
        } else {
          text(ctx,'Subway Map',21,228,217,dark)
          stroke(ctx,'#93b5bc',18,218,382,257,373,327,283,322,236)
          const routes=[
            ['#497f77',181,373,181,331,252,260,252,235],
            ['#6082a4',143,341,190,341,281,250,373,250],
            ['#926953',199,369,199,343,306,236],
            ['#97516b',268,383,299,352,333,352,358,322,358,268],
            ['#474e78',147,253,185,291,223,291,277,345,372,345],
            ['#be9258',214,236,214,278,279,343,279,378]
          ]
          for(const [color,...path] of routes) {
            stroke(ctx,color,5,...path)
            for(let j=0;j<path.length;j+=2) {
              ctx.fillStyle=dark
              ctx.fillRect(path[j]-4,path[j+1]-4,8,8)
              ctx.fillStyle=lit
              ctx.fillRect(path[j]-2,path[j+1]-2,4,4)
            }
          }
        }
      }
    } else {
      // Stainless-steel side panels, corrugated sills and door pairs.
      ctx.fillStyle=wash(ctx,['#74868d','#e1ebeb','#adbdc5','#8598a4','#c6d1d6','#61727f'])
      ctx.fillRect(0,0,512,512)
      for(let j=0;j<6;j++) {
        ctx.fillStyle='#4d627492'
        ctx.fillRect(0,392+j*16,512,5)
        ctx.fillStyle='#e0eced'
        ctx.fillRect(0,397+j*16,512,3)
      }
      ctx.fillStyle='#415767'
      if(i===8||i===9||i===10||i===14) {
        ctx.fillRect(19,111,474,204)
        ctx.fillStyle=wash(ctx,['#b4ced2','#78939b','#526270'],0,120,0,310)
        ctx.fillRect(30,121,451,179)
        ctx.fillStyle='#e1ece8'
        ctx.fillRect(44,132,424,11)
        // Restrained silhouettes sit behind the pane, poles and reflections.
        // The moving cars remain outside the playable platforms.
        if(i!==10) for(const n of i===9?[0,2,3]:i===8?[1,2]:[0]) {
          const x=87+n*106, y=196+18*cos(n*1.5+i)
          ctx.fillStyle='#354959a3'
          ctx.beginPath()
          ctx.ellipse(x,y,24,30,.18,0,2*PI)
          ctx.fill()
          ctx.beginPath()
          ctx.moveTo(x-45,300)
          ctx.lineTo(x-42,y+51)
          ctx.quadraticCurveTo(x-42,y+16,x+8,y+21)
          ctx.quadraticCurveTo(x+58,y+33,x+46,300)
          ctx.fill()
        }
        ctx.fillStyle='#ccd8cfb3'
        for(const x of [85,421])ctx.fillRect(x,143,5,154)
        stroke(ctx,'#dbecec47',28,224,149,113,288)
        stroke(ctx,'#dbecec1c',47,428,165,339,273)
        ctx.fillStyle='#495a66'
        ctx.fillRect(240,110,10,196)
        ctx.fillRect(31,179,449,8)
        if(i===10)graffiti(ctx,rand,48,415,405)
        if(i===9)text(ctx,'6038',37,115,367,'#334456')
        if(i===14){
          ctx.fillStyle='#1d2935'
          ctx.fillRect(64,27,384,67)
          text(ctx,'N   ASTORIA',48,249,64,'#f6d38d')
        }
      } else if(i===11||i===12) {
        ctx.fillRect(0,45,512,467)
        for(const s of [0,1]){
          ctx.fillStyle='#a0b3bf'
          ctx.fillRect(8+255*s,54,241,451)
          ctx.fillStyle='#34495a'
          ctx.beginPath()
          ctx.roundRect(42+255*s,99,172,225,24)
          ctx.fill()
          ctx.fillStyle='#718996'
          ctx.fillRect(53+255*s,127,149,167)
          ctx.fillStyle='#bdcbce'
          ctx.fillRect(54+255*s,127,146,13)
        }
      } else {
        ctx.fillStyle='#34424d'
        ctx.fillRect(0,0,512,512)
        ctx.fillStyle='#718b94'
        for (let j=0;j<3;j++) ctx.fillRect(21+161*j,118,144,195)
        ctx.fillStyle='#f2cc62'
        ctx.beginPath()
        ctx.arc(256,65,48,0,2*PI)
        ctx.fill()
        text(ctx,'N',72,256,70,'#293643')
        text(ctx,'BROADWAY',24,256,353)
        for(const x of [58,454]){
          ctx.fillStyle='#ffffee'
          ctx.beginPath()
          ctx.arc(x,407,26,0,2*PI)
          ctx.fill()
        }
      }
    }
    if(i<8) {
      frieze(ctx,i<4?36:18,i<4?42:22)
      if(i===2) newsprint(ctx,rand,84,221,86,-.12,true)
      if(i===3) newsprint(ctx,rand,438,370,68,.08,true)
      if(i===1||i===2){
        ctx.fillStyle='#324754'
        ctx.fillRect(154,418,205,44)
        text(ctx,'CANAL STREET',24,256,443,'#f6ebd4')
      }
    }
    for(let j=0;j<160;j++) {
      brush(ctx,rand()*502,rand()*510,8+rand()*108,1+rand()**2*19,-.37,
        j%2 ? '#354b6113':'#f6ffff1b',rand)
    }
    for(let j=0;j<70;j++) {
      ctx.fillStyle='#1e303e28'
      ctx.fillRect(rand()*512,rand()*512,rand()*3,rand()**3*107)
    }
    ctx.restore()
  }
  return paint(ctx)
}

// Broad tiled columns and worn steel kick plates. Keep the signs at eye
// height when descending the two flights into the lower bay.
function pillar(b,panels,x,z,w,d,h,y) {
  b.metal.box(0,.076,0,w,.152,d,'#345951',.026)
  b.metal.box(0,h-.085,0,w,.17,d,steel,.017)
  for (const s of sides) {
    panels.quad(x,y+h/2,z+s*(d/2-.015),w-.034,h-.26,s>0?0:PI,s>0?(x<0?0:1):(x<0?1:2))
    panels.quad(x+s*(w/2-.015),y+h/2,z,d-.034,h-.26,s*PI/2,s>0?(z>5?2:3):(z>5?3:2))
    for(const k of sides) b.metal.box(s*(w/2-.029),h/2,k*(d/2-.029),.058,h-.2,.058,'#335347')
  }
}

function bench(b,w,d,h) {
  const front=d*.48, back=front-.57
  b.metal.box(0,.22,0,w-.19,.42,d*.83,'#3d5654',.07)
  for(let i=0; i<5; i++) b.box(0,.434,front-(i+.5)*.114,w,.072,.103,'#9d805f',.014)
  for(let i=0; i<4; i++) b.box(0,h-.062-i*.13,back-.112+i*.009,w,.117,.15,'#987d60',.03)
  b.metal.box(0,.493,(back-d*.5)/2,w,.145,back+d*.5,iron,.04)
  for (const s of [-1,0,1]) {
    const x=s*(w/2-.071)
    b.metal.box(x,.568,front-.3,.068,.261,.58,iron,.024)
    b.box(x,.687,front-.3,.104,.052,.595,concrete,.024)
    b.metal.box(x,h/2,back-.22,.074,h-.08,.084,iron)
  }
}

// Wheeled newspaper cart. Leave the near end clear for the first pickup.
function newsCart(b,w,d,h) {
  b.box(0,h-.039,0,w,.078,d,'#a97e51',.03)
  b.metal.box(0,h-.1,0,w-.041,.048,d-.042,iron)
  b.metal.box(0,.179,0,w-.115,.094,d-.114,dark,.017)
  b.metal.box(0,.427,0,w-.27,.411,d-.236,'#55756f',.04)
  for(const s of sides){
    for(const t of sides){
      b.metal.box(s*(w/2-.087),h*.5,t*(d/2-.087),.054,h-.2,.054,steel)
      b.box(s*(w/2-.12),.068,t*(d/2-.12),.157,.136,.09,dark,.04)
      b.metal.box(s*(w/2-.12),.068,t*(d/2-.12),.055,.068,.1,steel,.022)
    }
    for(let i=0;i<3;i++){
      const x=(i-1)*.786
      b.metal.box(x,.42,s*(d/2-.109),.758,.341,.032,'#35565a',.018)
      b.metal.box(x,.438,s*(d/2-.086),.127,.036,.026,caution)
      b.box(x,.327,s*(d/2-.086),.209,.073,.018,'#dbceaf')
    }
  }
  bundles(b,-.95,h,.118,-.11)
  bundles(b,-.53,h,.095,.08)
  bundles(b,-.82,h+.2,.103,-.04)
}

// Luggage lockers have steel returns, vent slits and recessed pull tags.
function lockers(b,w,d,h) {
  b.metal.box(0,(h-.082)*.5,0,w-.082,h-.082,d-.07,dark,.03)
  b.metal.box(0,h-.041,0,w,.082,d,silver,.026)
  b.metal.box(0,.056,0,w,.112,d,iron,.023)
  const n=Math.round(w/.46), span=(w-.128)/n
  for(let i=0;i<n;i++){
    const x=span*(i-(n-1)*.5)
    b.metal.box(x,h*.5,.029,span-.017,h-.245,d-.06,i%2?'#6a8788':'#688080',.02)
    b.box(x,h-.239,d/2,.114,.063,.012,'#deca98')
    b.box(x,h-.239,d/2+.007,.069,.017,.006,dark)
    b.metal.box(x+.107,h*.49,d/2,.043,.127,.048,iron,.012)
    for(let j=0;j<4;j++) b.box(x,.206+j*.027,d/2,.174,.013,.009,'#405861')
  }
}

function structure(b,panels) {
  for (const box of map.boxes) {
    const [x,z,w,d,h,y=0]=box
    if(partitions.includes(box) || box===islandBack)continue
    b.at(x,y===3.15?0:y,z,0,() => {
      if(y===3.15) slab(b,w,d)
      else if(h>2) pillar(b,panels,x,z,w,d,h,y)
      else if(box===paperCart)newsCart(b,w,d,h)
      else if(lostProperty.includes(box))b.at(0,0,0,z>0?PI:0,()=>lockers(b,w,d,h))
      else if(box===islandSeat)b.at(0,0,0,PI,()=>bench(b,w,d,islandBack[4]))
      else if(w>d) bench(b,w,d,h)
      else b.at(0,0,0,-Math.sign(x)*PI/2,()=>bench(b,d,w,h))
    })
  }
  for(const [x,z,w,d,h] of map.stairs) {
    const count=21, tread=d/count
    for(let i=0;i<count;i++) {
      const y=h*(i+1)/count
      const front=z+d/2-tread*i
      b.metal.box(x,y/2,front-tread/2,w,y,tread,steel)
      b.metal.box(x,y-.025,front-tread/2,w,.05,tread+.007,iron)
      const accent=i===0||i===count-1?caution:silver
      b.box(x,y-.015,front-.018,w,.037,.056,accent)
      for (const s of sides) {
        b.metal.box(x+s*(w/2-.056),y+.032,front-tread/2,.11,.09,tread,dark)
        if(i%5===1) b.metal.box(x+s*(w/2-.056),y+.409,front-tread/2,.041,1,.041,iron)
      }
    }
    for(const s of sides) b.at(x+s*(w/2-.056),0,z,PI/2,()=>{
      b.metal.bar(-d/2-.18,.717,d/2+.18,h+.892,.031,.063,.061,concrete)
    })
  }
}

function tracks(b,panels) {
  for(const s of sides) {
    // Express and local tracks cross at separate heights.
    b.metal.box(0,3.178,-22.68*s,84,.49,6.4,iron)
    b.metal.box(0,2.99,-19.45*s,84,.11,.092,steel)
    b.box(18.54*s,-1.12,0,5.08,.47,90,dark)
    for(const k of sides) {
      b.metal.box((18.54+.78*k)*s,-.82,0,.116,.185,90,steel)
      b.metal.box(0,3.517,(22.68+.78*k)*s,84,.174,.132,steel)
    }
    for(let i=-17;i<=17;i++) {
      b.box(18.54*s,-.921,i*1.37,3.01,.18,.28,iron)
      b.box(i*1.37,3.363,22.68*s,.28,.185,3.01,dark)
    }
    for(let i=-2;i<=2;i++) {
      panels.quad(i*9.8,4.51,25.91*s,9.8,11.9,s>0?PI:0,4+(i+2)%4)
      const end=Math.abs(i)===2
      panels.quad(21.28*s,4.51,end?i*8.45:i*9.8,end?4.4:9.8,11.9,-s*PI/2,4+(i+3)%4)
      b.metal.box(i*9.8,1.19,-20.1*s,.49,3.09,.65,steel)
      b.metal.box(20.84*s,4.17,i*9.8,.52,10,.53,steel)
    }
    // Railings only at world boundaries, leaving the galleries open to jumps.
    b.at(16.068*s,0,0,PI/2,()=>{
      for(let i=0;i<2;i++) railing(b,i?7:0,i?level:0,i?24:38)
    })
    for(const h of [0,level]) b.at(0,h,19.09*s,0,()=>railing(b,0,0,32))
  }
}

function railing(b,x,y,w) {
  b.metal.box(x,y+.115,0,w,.23,.132,iron)
  b.metal.box(x,y+.518,0,w,.063,.061,steel)
  b.metal.box(x,y+1,0,w,.098,.152,concrete)
  for(let i=0;i<=w;i+=2) b.metal.box(x+i-w/2,y+.511,0,.084,.97,.088,iron)
}

function roof(b) {
  // Reinforced cast concrete, I-beams, surface conduits and suspended lights.
  b.box(0,10.32,0,55,.49,55,concrete)
  for(let i=-5;i<=5;i++) {
    const z=i*4.76
    b.metal.box(0,9.631,z,46,.94,.547,steel)
    b.metal.box(0,9.147,z,46,.094,.76,iron)
    b.box(0,9.078,z,46,.037,.594,concrete)
    for(const s of sides) {
      b.metal.box(s*16.36,4.6,z,.48,9.2,.47,steel)
      b.metal.box(s*16.36,4.6,z+s*.211,.551,9.2,.065,iron)
      b.metal.box(s*16.36,8.62,z,.667,.79,.752,iron)
      b.metal.bar(s*16.36,7.15,s*14.55,9.15,z+.206,.31,.362,steel)
    }
  }
  for(const side of sides) {
    for (const x of [1.5,7.57,14.9]) {
      b.metal.box(x*side,8.745,0,.31,.42,49,iron)
      for(const s of sides) b.metal.box(x*side,8.74+s*.193,0,.636,.096,49,steel)
      for(let i=0;i<4;i++) b.metal.box((x+.55+i*.147)*side,8.924,0,.086,.09,49,iron)
      for(let i=-5;i<=5;i++) b.metal.box(side*(x+.751),8.811,i*4.76,.956,.08,.102,steel)
    }
    for(const x of [3.35,11.85,18.44]) {
      for(let i=-5;i<=5;i++){
        const z=i*4.76+1.05
        for(const a of sides) b.metal.box(x*side,9.234,z+1.82*a,.059,1.82,.063,iron)
        b.metal.box(x*side,8.342,z,.584,.195,4.45,iron)
        b.metal.box(x*side,8.238,z,.467,.086,4.27,silver)
        for(const a of sides) b.box(x*side+.113*a,8.178,z,.149,.085,4.2,lit)
      }
    }
  }
}

function routeSign(group,b,{x,y,z,width,label,lines,reverse=false}) {
  const h = width*.177
  const ctx=paper(1024,180)
  ctx.fillStyle=wash(ctx,['#182934','#111c26','#25333c'])
  ctx.fillRect(0,0,1024,180)
  ctx.fillStyle='#ecf1ef'
  ctx.fillRect(0,8,1024,6)
  ctx.lineJoin='round'
  stroke(ctx,'#f3f7f4',15,45,96,91,52,137,96)
  stroke(ctx,'#f3f7f4',15,91,52,91,150)
  const end = 1000-lines.length*124
  ctx.textBaseline='middle'
  ctx.fillStyle='#f8f8f3'
  ctx.font='bold 70px Arial, sans-serif'
  ctx.fillText(label,177,100,end-195)
  for(const [i,letter] of [...lines].entries()) {
    const px=end+62+i*124
    ctx.beginPath()
    ctx.fillStyle='#ebcb63'
    ctx.arc(px,100,55,0,PI*2)
    ctx.fill()
    text(ctx,letter,77,px,104,'#17252f')
  }
  b.metal.box(x,y,z,width+.095,h+.12,.213,iron)
  for(const s of sides)b.metal.box(x+width*.392*s,(9.28+y)/2,z,.056,9.28-y,.058,dark)
  const sign=new T.Mesh(new T.PlaneGeometry(width,h),new T.MeshBasicMaterial({map:paint(ctx)}))
  sign.position.set(x,y,z+(reverse?-.135:.135))
  sign.rotation.y=reverse?PI:0
  group.add(sign)
}

// One rolling-stock mesh shared across all four tracks. The long bodies
// brake into the station, pause at the platform, then accelerate out.
function trains(group,atlasTexture,animate) {
  const cars=new T.Group()
  const b=new Masonry(), skins=new Panels()
  const len=17.3
  for(let i=0;i<5;i++) {
    const x=-i*len
    b.box(x-8.419,1.835,0,16.842,2.73,3.1,concrete,.095)
    b.box(x-8.419,3.21,0,16.73,.341,3.07,concrete,.136,.91)
    b.box(x-8.419,.422,0,16.73,.23,3.09,iron,.049)
    b.box(x-8.4,.21,0,11,.32,2.6,dark)
    b.box(x-8.4,3.41,0,11,.21,2.08,steel)
    if(i) b.box(x+.2,1.756,0,.86,2.66,2.83,iron,.14)
    for(let j=0;j<21;j++) b.box(x-3.35-j*.49,3.54,0,.071,.066,1.97,iron)
    for(const side of sides) {
      for(let j=0;j<9;j++) {
        const tile=j%2 ? 11 : (j===0?14:j===4?9:i%2===1&&j===8?10:8)
        const tx=x-.97-j*1.86
        skins.quad(tx,1.821,side*1.565,1.864,2.703,side>0?0:PI,tile)
        b.box(tx-.925,1.832,side*1.572,.034,2.68,.034,steel)
      }
      for(const tx of [x-2,x-14.84])b.box(tx,.263,1.18*side,2.58,.52,.284,dark)
      b.box(x-.009,1.72,side*1.43,.142,2.65,.107,iron)
    }
  }
  skins.quad(.021,1.808,0,2.916,2.75,PI/2,13)
  paintSteel(b,cars)
  skins.mesh(cars,atlasTexture)
  const local=cars.clone(), opposite=cars.clone(), far=cars.clone()
  group.add(cars,local,opposite,far)
  local.rotation.y=-PI/2
  opposite.rotation.y=PI/2
  far.rotation.y=PI
  function travel(time){
    const t=(time+28)%46
    if(t<7) return -53+7.5*t
    if(t<11) return -.5+7.5*(t-7)-.9375*(t-7)**2
    if(t<21) return 14.5
    if(t<25) return 14.5+.9375*(t-21)**2
    return 29.5+7.5*(t-25)
  }
  animate.push(t=>{
    cars.position.set(travel(t+25),3.61,-22.49)
    local.position.set(-18.54,-.752,travel(t+34))
    opposite.position.set(18.54,-.752,-travel(t+26))
    far.position.set(-travel(t+19),3.61,22.49)
  })
}

function paintSteel(b,group,texture=null) {
  // Keep the station cool and washed by tube light. The slight lifted
  // shadow tint leaves the moving red characters the strongest silhouettes.
  for(let i=0;i<b.c.length;i+=3) {
    const x=b.p[i],y=b.p[i+1],z=b.p[i+2]
    const lift=.065+.024*cos(z*1.32+x*.09)+.017*sin(x*.96)
    const shade=y>7?.77:.86
    b.c[i]   = Math.min(1.6,b.c[i]*shade+lift)
    b.c[i+1] = Math.min(1.6,b.c[i+1]*shade+lift+.012)
    b.c[i+2] = Math.min(1.6,b.c[i+2]*shade+lift+.024)
  }
  return b.mesh(group,texture)
}

function lightStrips(group) {
  const b = new Masonry()
  for(const s of sides) for(const fx of [3.35,11.85,18.44]) for(let j=-5;j<=5;j++) {
    const z=4.76*j+1.05
    for(const a of sides) {
      const x=s*fx+.114*a
      b.face([[x-.077,8.124,z-2.09],[x+.077,8.124,z-2.09],[x+.077,8.124,z+2.09],[x-.077,8.124,z+2.09]],lit,2.1)
    }
  }
  b.mesh(group)
}

export function build(scene) {
  const group = new T.Group()
  group.name='Subway'
  scene.add(group)
  const fog=scene.fog, background=scene.background
  scene.fog=new T.Fog(mist,12,49)
  scene.background=new T.Color(mist)
  const key=new T.DirectionalLight('#effaff',2.25)
  key.position.set(6,14,-5)
  group.add(key,new T.HemisphereLight('#ddf4ff','#838293',1.98))
  const rand=randomGenerator(8806)
  const animate=[]
  const skins=atlas(rand)
  const panels=new Panels(), b=new Masonry()
  ground(group,rand)
  gallery(group,rand)
  structure(b,panels)
  glazing(b,[ticketWindow],dark,silver)
  glazing(b,bridgeRails,'#335347',silver)
  hardware(b)
  boards(group,b)
  litter(group,animate)
  tracks(b,panels)
  roof(b)
  lightStrips(group)
  routeSign(group,b,{x:0,y:7.12,z:1.63,width:8.1,label:'Uptown & Queens',lines:'NQR'})
  routeSign(group,b,{x:0,y:7.12,z:-3.59,width:8.1,label:'Downtown',lines:'NQR',reverse:true})
  routeSign(group,b,{x:-3.66,y:8,z:-18.86,width:5.27,label:'Canal St',lines:'NQ'})
  routeSign(group,b,{x:3.66,y:8,z:-18.86,width:5.27,label:'Broadway',lines:'RW'})
  routeSign(group,b,{x:0,y:7.55,z:17.4,width:6.5,label:'Exit to street',lines:'',reverse:true})
  paintSteel(b,group,patina())
  panels.mesh(group,skins)
  trains(group,skins,animate)
  for (const update of animate)update(0)
  return {
    update(time) { for(const f of animate)f(time) },
    dispose() {
      scene.remove(group)
      scene.fog=fog
      scene.background=background
      const assets=new Set()
      group.traverse(o=>{
        if(o.geometry&&!o.isSprite)assets.add(o.geometry)
        if(o.material)assets.add(o.material)
        if(o.material?.map)assets.add(o.material.map)
      })
      for (const asset of assets)asset.dispose()
    },
  }
}
