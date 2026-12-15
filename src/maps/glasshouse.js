import * as T from 'three/webgpu'
import { Masonry, brush, haze, paint, paper, patina, randomGenerator, smear, stroke, wash } from './kit.js'

const gallery = 3.6

// Three approaches to the upper garden. The west stairs are close to the
// entrance, the east stairs face a glass partition, and the third approach
// comes up the back of the suspended crossing.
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
  ],
  stairs:[
    [-9.45,10.5,3.7,7,gallery,'-z'], [9.25,4.5,3.5,7,gallery,'-z'],
    [-3.9,-8.5,3.2,7,gallery,'z'],
  ],
  items:[
    [-1.58,10.2,'saber'], [9.9,10.25,'stream'], [-12.6,9.3,'shard'],
    [-3.6,-1.95,'scatter'], [4.8,-10.2,'disc'], [-12.7,-11.2,'pulse'],
    [-11.28,5.5,'lance',gallery], [10.4,-1.2,'maul',gallery], [1.3,-2.9,'scatter',gallery],
  ],
  props:[
    [3.7,5.6,3.8,.07,2.6,'glass'], [5.56,3.9,.07,3.3,2.6,'glass'],
    [-5.87,1.1,.07,4.1,2.6,'glass'], [-7.2,1.89,.82,.82,1.26,'core'],
    [-1.84,-.88,3.5,.07,2.74,'glass'], [1.84,-.88,3.5,.07,2.74,'glass'],
    [10.05,-10.5,3.4,.07,2.7,'glass'], [4.4,-11.4,.84,.84,1.25,'core'],
    [5.9,6.99,.7,.7,1.1,'vase'], [-6.18,-10.8,1.1,1.1,1.12,'crate'],
    [-7.12,3.79,.07,4.1,2.3,'glass',gallery], [7.16,-6.67,.07,3.2,2.3,'glass',gallery],
    [3.98,-2.99,.07,3.85,2.25,'glass',gallery], [-12,-3.8,.85,.85,1.25,'core',gallery],
  ],
  spawns:[
    [0,6.92], [-8.6,3.4,gallery], [4.05,3.34], [2.41,-2.42,gallery],
    [11.8,8.8], [-12.6,1.9], [.46,-6.7], [10.1,-3.1,gallery],
    [-12.2,-5.9,gallery], [-10.01,-14.5], [-1,-13.2], [7.9,-10.79,gallery],
    [13.2,-6.4], [3.76,-14.8], [-4.14,-2.66,gallery], [-6.14,7.66],
    [9.7,13.5], [-12.9,13.45], [0,15.4], [13.8,4.1],
  ],
  waves:[
    [[0,'saber',0],[1,'pulse',0],[2,'stream',0],[3,'scatter',2.65],[4,'saber',2.65]],
    [[7,'lance',0],[5,'saber',0],[6,'pulse',0],[14,'saber',2.4],[12,'maul',2.4],[16,'scatter',4.6]],
    [[13,'stream',0],[8,'lance',0],[19,'saber',0],[11,'scatter',2.2],[9,'maul',2.2],[17,'pulse',4.45],[3,'saber',4.45]],
  ],
}

const {PI, sin, cos} = Math
const tau = PI*2
const pal = {
  mist:'#e8ece6', shadow:'#37384d', city:'#91a9ae', stone:'#819ba9',
  ridge:'#d6e0de', trim:'#ffedbc',
}
const ink='#263549', brass='#f5c785', pearl='#e5e7dd', iron='#64838d'
const marble='#93aeb4', sage='#829e99', fern='#6a8d8f', mint='#acc3b5'

// Project the elevated walkways, the roof's shadow bars and the floor inlay
// onto a single sheet of opaline tiles. Leave the landing zones unmarked.
function pavement(group,random) {
  const c = paper(2048)
  c.scale(2048/32,2048/34)
  c.translate(16,17)
  c.fillStyle='#93a2af'
  c.fillRect(-16,-17,32,34)
  for (let j=-4;j<4;j++) {
    for (let i=-4;i<4;i++) {
      const x=i*4, z=j*4.25
      c.fillStyle=['#bccacb','#b3bfc8','#b3c5ca','#b9c7cd'][Math.floor(random()*4)]
      c.fillRect(x+.016,z+.016,3.969,4.219)
      stroke(c,'#ffffff94',.022,x+.025,z+4.21,x+.025,z+.03,x+3.96,z+.03)
    }
  }
  for (const s of [-1,1]) {
    stroke(c,'#70859599',.08,s*6.14,-17,s*6.14,17)
    stroke(c,'#fbf2ceac',.04,s*6.02,-17,s*6.02,17)
  }

  c.save()
  c.translate(0,3.24)
  for (const r of [4.3,4.59,.72]) {
    c.beginPath()
    c.arc(0,0,r,0,tau)
    c.strokeStyle='#5f778c65'
    c.lineWidth=.063
    c.stroke()
  }
  for (let k=0;k<8;k++) {
    c.rotate(PI/4)
    c.beginPath()
    c.moveTo(0,.83)
    c.bezierCurveTo(-1.25,1.94,-.67,2.74,0,4.23)
    c.bezierCurveTo(.67,2.74,1.25,1.94,0,.83)
    c.lineWidth=.034
    c.strokeStyle='#556e8153'
    c.stroke()
  }
  c.restore()

  for (let i=0;i<690;i++) {
    brush(c,random()*32-16,random()*34-17,.05+random()**2*1.8,.02+random()*.14,
      -.38-random()*.1,i%2 ? '#54608113' : '#fffbde2a',random)
  }
  for (let i=-4;i<=5;i++) {
    const z = i*4
    stroke(c,'#31375414',.32,-16,z-8,16,z+8)
    stroke(c,'#47486512',.13,-16,z-7.57,16,z+8.43)
  }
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
      c.fillStyle=['#bac5cd','#b5c7cd','#becbd1','#c1ccce'][Math.floor(random()*4)]
      c.fillRect(x+.012,z+.012,1.978,1.978)
      stroke(c,'#ffffffa6',.025,x+.028,z+1.96,x+.028,z+.026,x+1.98,z+.026)
    }
  }
  for (const edge of [
    [-16,7,-7,7,-7,-1,7,-1,7,1,16,1],
    [-16,-8,-7,-8,-7,-5,7,-5,7,-13,16,-13],
  ]) {
    stroke(c,'#66748a',.43,...edge)
    stroke(c,'#eee3c3',.16,...edge)
  }
  for (let i=0;i<760;i++) {
    const x=random()*32-16,z=random()*20-13
    brush(c,x,z,random()*1.26,.04+random()*.06,-.34,i%3 ? '#39578214' : '#fffcef40',random)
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

// Side-on walkways have thin bronze lips. The suspended centre slab stays
// open underneath so a slide across the lower garden has no hidden barrier.
function upperGarden(group) {
  const b = new Masonry()
  for (const [x,z,w,d,h,y=0] of map.boxes) {
    b.at(x,y,z,0,()=>{
      if (y===3.1) {
        b.box(0,.035,0,w-.014,.07,d-.011,ink)
        b.box(0,.224,0,w-.012,.313,d-.009,marble)
        b.box(0,.385,0,w,.059,d,brass)
        b.box(0,.452,0,w,.085,d,'#9cafba')
        // Flush shadow lines and brass rivets on the fascia, kept within
        // the thickness of the slab so the underside remains visually clear.
        for (let i=0;i<4;i++) b.at(0,0,0,i*PI/2,()=>{
          const across=i%2 ? d : w, edge=(i%2 ? w : d)/2
          const bays=Math.round(across/2.33)
          for (let j=0;j<bays;j++) {
            const dx=across*((j+.5)/bays-.5)
            b.panel(dx,.2,edge+.005,.09,.099,iron)
            b.panel(dx,.2,edge+.009,.045,.041,brass)
          }
        })
      } else if (h>2) {
        const course=(from,to,scale,col,taper=1)=>b.box(0,(from+to)*.5,0,w*scale,to-from,d*scale,col,.17,taper)
        course(0,.115,1,ink)
        course(.115,.57,1,iron,.88)
        course(.57,.631,.89,brass)
        course(.631,h-.41,.87,marble)
        course(h-.41,h-.32,.92,ink)
        course(h-.32,h-.076,.88,marble,1.115)
        course(h-.076,h,1,pearl)
        for (let i=0;i<4;i++) b.at(0,0,0,i*PI*.5,()=>{
          const depth=d*.436+.008
          for (const side of [-1,1]) {
            b.panel(side*.23*w,h*.5+.11,depth,.029,h-1.04,iron)
            b.bar(side*.23*w,h-.44,0,h-.84,depth+.008,.034,0,iron)
          }
          b.panel(0,h-1.07,depth,.055,.32,brass)
        })
      } else {
        b.box(0,.069,0,w,.138,d,ink,.13)
        b.box(0,h*.5,0,w*.94,h-.23,d*.94,marble,.12,1.045)
        b.box(0,h-.126,0,w,.071,d,iron,.105)
        b.box(0,h-.057,0,w,.12,d,pearl,.12)
        b.box(0,h+.007,0,w-.29,.02,d-.29,iron,.08)
        for (let i=0;i<4;i++) b.at(0,0,0,i*PI*.5,()=>{
          const width = i%2 ? d : w
          const edge = (i%2 ? w : d)*.484
          b.panel(0,.66,edge,.28,.065,iron)
          b.panel(0,.648,edge+.003,.13,.021,brass)
          for (const side of [-1,1]) b.box(side*width*.302,h*.5,edge-.012,.046,h-.24,.051,iron)
        })
      }
    })
  }
  for (const [x,z,w,d,h,axis] of map.stairs) {
    const count=16, rise=h/count, stride=d/count
    b.at(x,0,z,axis==='z' ? PI : 0,()=>{
      for (const s of [-1,1]) b.at(s*w*.5,0,0,s*PI/2,()=>{
        b.bar(-s*(d/2-.49),.085,s*d*.5,h-.17,.012,.082,0,iron)
        b.bar(-s*(d/2-.89),.063,s*d*.5,h-.386,.015,.033,0,pearl)
      })
      for (let i=0;i<count;i++) {
        const y=(i+1)*rise
        const v=d*.5-(i+.5)*stride
        b.box(0,(y-.064)/2,v,w,y-.064,stride,iron)
        b.box(0,y-.032,v,w+.004,.064,stride+.007,marble)
        b.box(0,y-.015,v+stride/2,w,.032,.041,pearl)
        for (const s of [-1,1]) {
          b.box(s*(w*.5-.065),y+.014,v,.128,.028,stride,iron)
        }
      }
    })
  }
  b.wash(pal,'court')
  b.mesh(group,patina())
}

function enclosure(b) {
  for (let k=0;k<4;k++) {
    const size=k%2 ? 34 : 32
    const z=k%2 ? 16 : 17
    b.at(0,0,0,k*PI*.5,()=>b.at(0,0,-z-.19,0,()=>{
      // The side gardens fall away behind glazed balustrades.
      b.box(0,-.07,0,size+.51,.89,.41,iron)
      b.box(0,.38,0,size+.48,.071,.45,pearl)
      b.box(0,1.04,0,size+.48,.1,.16,iron)
      for (let j=0;j<=12;j++) {
        const x=size*(j/12-.5)
        b.box(x,.75,0,.19,.73,.2,iron,.042)
        if (j%3===0) b.box(x,1.13,0,.24,.081,.25,brass,.043)
      }
      if (k%2) {
        const left = k===1
        const a = left ? -7 : -13, c = left ? 8 : 1
        b.box((a+c)/2,gallery+.53,0,c-a,.97,.22,iron,.066)
        b.box((a+c)/2,gallery+1.02,0,c-a,.079,.25,pearl)
      }
    }))
  }
}

export function build(scene) {
  const group=new T.Group()
  group.name='Glasshouse'
  scene.add(group)
  const background=scene.background, fog=scene.fog
  scene.background=new T.Color(pal.mist)
  scene.fog=new T.Fog(pal.mist,17,62)
  const key=new T.DirectionalLight('#ffe6cb',2.25)
  key.position.set(-12,15,-5)
  const fill=new T.DirectionalLight('#b6e3f5',.72)
  fill.position.set(8,4,10)
  group.add(key,fill,new T.HemisphereLight('#dcf6ff','#837893',1.55))
  const random=randomGenerator(391277)
  const animate=[], glows=[]
  landscape(group,random)
  pavement(group,random)
  upperGarden(group)
  galleryTiles(group)
  const b=new Masonry()
  enclosure(b)
  b.wash(pal,'rail')
  vault(group,b,animate,glows)
  b.wash(pal,'tower')
  b.mesh(group)
  botany(group,random)
  petals(group,random,animate)
  haze(group,glows,pal,random,animate)
  return {
    update(t) { for (const f of animate) f(t) },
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

// Beyond the greenhouse, a quiet, layered cypress garden. Isolating the
// silhouettes in one panoramic texture keeps the distant shapes inexpensive.
function landscape(group,random) {
  const c=paper(4096,2048)
  c.fillStyle=wash(c,['#9aacb9','#c2d2d8','#e6edec','#fff6dc','#c1d5cc'],0,120,0,1130)
  c.fillRect(0,0,4096,2048)
  for (let i=0;i<415;i++) {
    const x=random()*4096, y=200+random()*794
    brush(c,x,y,64+random()*392,3+random()**2*51,-.03+random()*.13,
      i%3 ? '#fffaf045' : '#8aa3b42c',random)
  }
  for (let i=0;i<3;i++) {
    c.fillStyle=wash(c,['#9eb5b232','#9cbbb450','#eef2e8cc'],0,650+i*54,0,1060)
    for (let j=0;j<190;j++) {
      const x=random()*4096, y=935+random()*59+i*49, h=74+random()**3*231
      const w=14+random()*43
      c.beginPath()
      c.moveTo(x-w,y)
      c.bezierCurveTo(x-w*.87,y-h*.45,x-w*.56,y-h*.92,x,y-h)
      c.bezierCurveTo(x+w*.75,y-h*.75,x+w*.67,y-h*.45,x+w,y)
      c.lineTo(x+w,1170)
      c.lineTo(x-w,1170)
      c.fill()
    }
  }
  c.fillStyle=wash(c,['#eaf0e500','#d4dfde'],0,920,0,1080)
  c.fillRect(0,920,4096,1128)
  const x=2451,y=767
  smear(c,x,y,410,'#fff6da',.68)
  smear(c,x,y,170,'#fff7df',.82)
  c.fillStyle='#fffbe9'
  c.beginPath()
  c.arc(x,y,63,0,tau)
  c.fill()
  group.userData.sunPosition = new T.Vector3().setFromSphericalCoords(100,PI*y/2048,tau*x/4096)
  const sky = new T.Mesh(new T.SphereGeometry(100,72,40),new T.MeshBasicMaterial({
    map:paint(c),fog:false,side:T.BackSide,depthWrite:false,
  }))
  sky.rotation.y=PI/2
  sky.renderOrder=-10
  group.add(sky)
}

function ellipse(b,rx,ry,cy,z,thickness,color,from=0,to=PI,n=40) {
  const point=(a,i)=>[cos(a)*(rx-i),cy+sin(a)*(ry-i),z]
  for (let j=0; j<n; j++) {
    const a=from+(to-from)*j/n, next=from+(to-from)*(j+1)/n
    b.face([point(a,0),point(next,0),point(next,thickness),point(a,thickness)],color)
  }
}

// A succession of shallow barrel vaults. Each end of the hall terminates
// in a radial fanlight with a suspended, slowly turning bronze iris.
function vault(group,b,animate,glows) {
  for (let j=-4;j<=4;j++) {
    const z=j*5
    ellipse(b,18.6,12.6,9,z-.14,.34,iron)
    ellipse(b,18.6,12.6,9,z+.14,.34,iron)
    ellipse(b,18.24,12.24,9,z,.056,brass)
    for (let k=0;k<40;k++) {
      const p=a=>[cos(a)*18.26,9+sin(a)*12.26]
      const [x0,y0]=p(k*PI/40),[x1,y1]=p((k+1)*PI/40)
      b.face([[x0,y0,z-.14],[x1,y1,z-.14],[x1,y1,z+.14],[x0,y0,z+.14]],sage)
    }
    for (const s of [-1,1]) {
      b.box(18.38*s,3.25,z,.58,11.5,.64,iron,.12)
      b.box(18.38*s,8.5,z,.93,.62,.83,iron,.13,1.28)
      b.box(18.38*s,8.91,z,1.33,.18,1.16,brass,.16)
      if (j%2===0) {
        b.box(14.62*s,13.78,z,.047,5.98,.047,ink)
        b.box(14.62*s,10.61,z,.85,.36,.85,brass,.24,.37)
        b.box(14.62*s,9.51,z,.66,1.84,.66,pearl,.18,.81)
        b.box(14.62*s,8.47,z,.31,.34,.31,iron,.08,2.13)
        glows.push([14.62*s,9.5,z+.38])
      }
    }
  }
  for (let k=0;k<=18;k++) {
    const a=k*PI/18
    b.box(cos(a)*18.39,9+sin(a)*12.39,0,.108,.149,40.2,iron)
    if (k%3===0) b.box(cos(a)*18.39,9+sin(a)*12.39+.17,0,.228,.1,40.2,pearl)
  }
  for (const side of [-1,1]) {
    // Taller glazed side bays rest on cut stone pedestals.
    b.at(side*18.38,0,0,-side*PI*.5,()=>{
      b.box(0,1.06,0,40,3.44,.41,iron)
      b.box(0,2.87,0,40,.18,.54,pearl)
      b.box(0,8.84,0,40,.32,.69,iron)
      for (let j=-4;j<4;j++) b.at(j*5+2.5,0,0,0,()=>{
        ellipse(b,2.54,2.9,5.97,.105,.137,iron,0,PI,18)
        b.box(0,5.6,0,.068,5.27,.078,iron)
        b.box(0,5.97,0,5,.08,.081,iron)
      })
    })
    // The entrance supports an array of leaded petals.
    b.at(0,0,20*side,side===-1 ? 0 : PI,()=>{
      b.box(0,.89,0,38,4.2,.47,iron)
      b.box(0,3,0,37.86,.34,.76,pearl)
      b.box(0,9,0,36.81,.3,.56,iron)
      for (let i=-4; i<=4; i++) {
        b.box(4*i,5.88,0,.47,6.58,.55,iron,.09)
        b.box(4*i,8.86,0,.72,.27,.79,brass)
      }
      for (let i=0;i<=12;i++) {
        const a=PI*i/12
        b.bar(0,9,cos(a)*18.23,9+sin(a)*12.24,.1,.092,.07,iron)
      }
      for (const r of [10,15.77]) ellipse(b,r,r*.685,9,.144,.121,iron)
      for (let j=-4;j<4;j++) {
        b.at(j*4+2,0,0,0,()=>{
          ellipse(b,1.97,2.55,6.46,.11,.18,iron,0,PI,14)
          b.panel(0,4.9,.18,.075,3.48,iron)
        })
      }
      b.ring(0,9,.34,5.24,.31,iron,72)
      b.ring(0,9,.37,4.78,.093,brass,72)
      b.ring(0,9,.43,1.57,1.59,'#ffde8c',64)
      b.ring(0,9,.45,1.62,.112,iron,64)
    })

    const petals=new Masonry()
    for (let j=0;j<12;j++) {
      const a=j*PI/6
      const p=(r,offset)=>[r*cos(a)-offset*sin(a),r*sin(a)+offset*cos(a),0]
      for (const s of [-1,1]) {
        const tip=p(4.61,0), mid=p(3.07,s*.701), base=p(1.57,0)
        petals.face([tip,mid,base],s<0 ? '#93b1b8' : '#c3d1ce')
        petals.bar(...base.slice(0,2),...mid.slice(0,2),.014,.051,0,'#788b99')
        petals.bar(...mid.slice(0,2),...tip.slice(0,2),.014,.051,0,'#788b99')
      }
    }
    const iris=petals.mesh(group)
    iris.position.set(0,9,19.26*side)
    iris.rotation.y=side===-1 ? 0 : PI
    animate.push(t=>{iris.rotation.z=t*.096*side})
    glows.push([0,9,19.16*side])
  }
}

// Long, pleated leaves. Each half has a different value and a slightly
// irregular edge. Tips bow back toward the gallery under their own weight.
function leaf(b,x,y,z,reach,ht,width,drift,sag,color,segments=6) {
  let last
  for (let i=0;i<=segments;i++) {
    const t=i/segments, bend=t*(2-t)
    const u=x+reach*t*(.68+.32*t)
    const v=y+ht*(bend-sag*t*t)
    const w=z+drift*t+.11*sin(4.2*t)
    const hw=width*Math.pow(Math.max(0,sin(PI*t)),.78)*(.7+t*.38)
    const edge=.77+.23*cos(i*PI)
    const row=[[u-hw,v+hw*.26,w-edge*hw*.38],[u,v,w+hw*.17],[u+hw,v-hw*.36,w-hw*.3]]
    if (last) {
      b.face([last[0],last[1],row[1],row[0]],color,.89+t*.39,.94)
      b.face([last[1],last[2],row[2],row[1]],color,.71+t*.21,.88)
    }
    last=row
  }
}

function rosette(b,x,y,z,s,rand) {
  for (let k=0;k<9;k++) {
    const a=k*tau/9
    const w=s*.62
    const p=(u,v)=>[x+u*cos(a)-v*sin(a),y+u*sin(a)+v*cos(a),z+.04*cos(3*a)]
    const tip=p(s*(.83+.21*rand()),0)
    b.face([p(0,0),p(w,-.16*s),tip],pearl)
    b.face([p(0,0),tip,p(w,.16*s)],'#c9d0b2')
  }
  b.ring(x,y,z+.067,.134*s,.135*s,'#e7ca9c',10)
}

function botany(group,random) {
  const foliage=new Masonry()
  const tubs=new Masonry()
  const colors=[fern,sage,mint,'#a9b8b1','#95b4aa']
  const clump=(x,y,z,size,hang=false)=>{
    for (let j=0;j<9;j++) {
      const spread=(j-4)/4
      const length=size*(.7+random()*.39)*Math.sqrt(1-.62*spread*spread)
      leaf(foliage,x,y,z,spread*length*.84,(hang?-1:1)*length,length*(.063+random()*.076),
        random()-.5,.11+random()*.24,colors[Math.floor(random()*colors.length)])
    }
  }

  for (let k=0;k<4;k++) {
    const across=k%2===0
    const z=across ? -18.7 : -17.42
    const yaw=k*PI/2
    const baseX=sin(yaw)*z,baseZ=cos(yaw)*z
    foliage.at(baseX,0,baseZ,yaw,()=>{
      for (let j=-3;j<=3;j++) {
        const x=j*4.74
        const height=(j%2 ? 3.6 : 5.2)+random()*1.64
        clump(x,.42,-.17,height)
        clump(x-1.59,.47,.25,1.39+random()*1.42)
        clump(x+1.09,.47,.33,1.06+random()*1.24)
        if (j%2) {
          const y=2.17+random()*1.49
          foliage.bar(x+.59,.45,x+1.21,y,.43,.053,0,sage)
          rosette(foliage,x+1.21,y,.46,.61,random)
        }
      }
    })
    tubs.at(baseX,0,baseZ,yaw,()=>{
      tubs.box(0,.21,0,34,.77,1.27,marble)
      tubs.box(0,.66,0,34,.11,1.46,pearl)
    })
  }

  // The suspended ferns sit beyond the traversal volume.
  for (const side of [-1,1]) {
    for (const z of [-12.5,-2.5,7.5,12.5]) {
      const h=9.31+random()*1.91
      const x=side*14.74
      tubs.at(x,h,z,side*PI/2,()=>{
        tubs.box(0,0,0,1.87,.58,1.84,iron,.56,1.23)
        tubs.box(0,.34,0,2.38,.16,2.38,brass,.74)
        tubs.box(0,-.38,0,.81,.18,.82,pearl,.26)
        for (const s of [-1,1]) tubs.bar(s,0,0,3.22,0,.053,.058,iron)
        tubs.box(0,5.98,0,.046,5.63,.048,ink)
      })
      foliage.at(x,h,z,0,()=>{
        clump(0,.35,0,2.35)
        clump(.55,.43,.99,2.83,true)
        clump(-.69,.42,.92,1.84,true)
      })
    }
  }
  // Garden edges the galleries with sparse ivory blooms.
  for (const [x,z,w,d,h,y] of map.boxes) {
    if (h!==.5 || w>10) continue
    const side=Math.sign(x)
    foliage.at(side*16.6,y+h+.85,z,-side*PI/2,()=>{
      for (let j=-1;j<=1;j++) {
        clump(j*d*.28,0,-.16,1.47+random())
        clump(j*d*.28+.87,0,.03,1.18+random())
      }
    })
  }
  tubs.wash(pal,'tower')
  tubs.mesh(group)
  foliage.mesh(group)
}

// Slow wind-blown leaves mark the direction of time without reading as
// incoming fire. All movements are functions of simulation time.
function petals(group,random,animate) {
  const geo=new T.BufferGeometry()
  const data=new Float32Array(96*9)
  const attr=new T.BufferAttribute(data,3)
  geo.setAttribute('position',attr)
  const m=new T.Mesh(geo,new T.MeshBasicMaterial({
    color:'#f5ead0',side:T.DoubleSide,transparent:true,opacity:.66,depthWrite:false,
  }))
  m.frustumCulled=false
  group.add(m)
  const seeds=Array.from({length:96},()=>[
    (random()-.5)*31,(random()-.5)*34,random()*16,.13+random()*.42,.036+random()*.058,
  ])
  animate.push(t=>{
    for (let i=0;i<seeds.length;i++) {
      const [x,z,offset,speed,r]=seeds[i]
      const a=i+t*(speed+.35)
      const h=16-(offset+t*speed)%16
      const u=x+1.22*sin(a), v=z+.65*cos(a)
      attr.setXYZ(3*i,u-r,h,v)
      attr.setXYZ(3*i+1,u+r,h+r*cos(3*a),v+r*sin(3*a))
      attr.setXYZ(3*i+2,u,h+r*sin(3*a),v+r*cos(3*a))
    }
    attr.needsUpdate=true
  })
}
