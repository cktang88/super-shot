// Street and roof views from the bank, headquarters and rehearsal studio.
// One mipmapped sheet supplies all the windows and ground-floor displays.
// Projecting cornices, piers, terraces, escapes and shop canopies stay in 3D.
import * as T from 'three/webgpu'
import { Masonry, paint, paper, randomGenerator, wash } from './kit.js'

const { PI, sin, cos }=Math
const ink='#424650', iron='#636770', white='#e3e3db', zinc='#a8acb1'
const size=768
function blocks(c) {
  return (x,y,w,h,color)=>{
    c.fillStyle=color
    c.fillRect(x,y,w,h)
  }
}

function elevation(c,kind,rand) {
  const box=blocks(c)
  const glass=kind===0, brick=kind===2
  box(0,0,size,size,glass?'#747981':brick?'#929390':'#cececb')
  // Back walls and party walls carry different masonry courses.
  const rise=brick?4:19
  if(!glass) for(let j=0;j<size;j+=rise) {
    box(0,j,size,1,'#38343844')
    for(let i=-21;i<size;i+=rise*2.5) {
      const x=i+((j/rise)%2)*rise*1.25
      box(x,j,1,rise,'#38343844')
      if(rand()<.3) box(x+1,j+1,rise*2.5-1,rise-1,'#ffefe51c')
    }
  }
  const split=glass?10:6, stride=size/split
  for(let y=0;y<size;y+=128) {
    const shadow=rand()*27
    for(let i=0;i<split;i++) {
      const x=i*stride
      const w=glass?stride-5:brick?69:85, l=x+(stride-w)*.5
      c.save()
      c.beginPath()
      c.roundRect(l,y+16,w,91,glass || brick && y>0?0:[25,25,0,0])
      c.clip()
      const lit=rand()
      box(l,y+16,w,91,lit<.23?'#939498':lit<.5?'#5b5d62':'#464950')
      // Reflections of the opposite block sweep through several bays.
      const skyline=28+shadow+sin(i*.7)*19
      box(l,y+16,w,skyline,'#e0e6eb55')
      box(l,y+skyline+16,w,5,'#171b2377')
      for(let j=0;j<4;j++) box(l+j*w/4,y+skyline+25,w*.17,12,'#27272c44')
      if(lit>.68) {
        const h=21+rand()*54
        box(l,y+15,w,h,'#d5d6cc')
        for(let n=19;n<h+12;n+=4) box(l,y+n,w,1,'#87898a')
        box(l,y+h+15,w,4,'#10131b66')
      } else {
        box(l+7,y+33,w*.67,2,'#fffdcf88')
        if(!glass) {
          box(l+2,y+17,8+rand()*10,90,'#e5ddd477')
          box(l+w-12,y+17,9,90,'#e5ddd490')
        }
      }
      box(l,y+15,6,92,'#141d2260')
      box(l,y+15,w,10,'#141d2250')
      if(!glass) {
        box(x+stride/2-2,y+16,4,91,'#c2c3c0')
        box(l,y+48,w,4,'#c8c9c3')
        box(l,y+52,w,3,'#28283288')
      }
      c.restore()
      if(glass) {
        box(x,y,3,128,'#373a44')
        box(x+3,y,2,128,'#c8c8c6')
        box(x,y+110,stride,14,'#444851')
        box(x,y+106,stride,2,'#393c44')
      } else {
        c.strokeStyle=brick?'#bbbcb8':'#efede3'
        c.lineWidth=brick?3:6
        c.stroke()
        box(l-9,y+109,w+18,8,'#36394377')
        box(l-11,y+106,w+22,5,'#f4f2e8')
        if(!brick) box(l+w*.5-6,y+7,12,13,'#dddcd7')
        if(brick && rand()<.24) {
          box(l+5,y+90,45,21,'#383b41')
          box(l+6,y+90,42,17,'#c9cac7')
          for(let k=0;k<12;k++) box(l+10+2*k,y+93,1,11,iron)
        }
      }
    }
    if(!brick) {
      box(0,y+1,size,7,'#2a2a3566')
      box(0,y,size,2,'#ededdf')
    }
  }
}

function shop(c,i,rand) {
  const box=blocks(c)
  box(0,0,size,192,'#3f434a')
  box(0,43,size,122,wash(c,['#282933','#85878b','#484a52'],0,42,0,124))
  for(let j=0;j<8;j++) {
    const x=j*96
    if(j===3 || j===4) continue
    for(let row=0;row<2;row++) {
      const y=159-row*37
      for(let k=0;k<10;k++) {
        const h=9+rand()*21
        box(x+7+k*8,y-h,6,h,rand()<.5?'#373840':'#aca6a1')
      }
      box(x,y,96,5,'#3b3e46')
    }
    box(x+3,44,3,122,'#eeefe988')
    box(x+4,44,rand()*45+30,112,'#e2eafa1d')
    box(x+20,62,60,3,'#eed9bc')
  }
  box(0,46,size,19,'#25262a66')
  box(0,30,size,3,'#c0c2bc')
  c.fillStyle=white
  c.font='bold 21px serif'
  c.textAlign='center'
  c.fillText(['C O L U M N    &    C O .','H A L E    B O O K S','A V E N U E    C A F É','H A R P E R    P R I N T'][i],384,24)
}

function facades(parent,rand) {
  const c=paper(size*2)
  for(let k=0;k<4;k++) {
    c.save()
    c.translate(k%2*size,k>=2?size:0)
    c.beginPath()
    c.rect(0,0,size,size)
    c.clip()
    if(k<3) elevation(c,k,rand)
    else for(let i=0;i<4;i++) {
      shop(c,i,rand)
      c.translate(0,size/4)
    }
    c.restore()
  }
  const pos=[],uv=[],colors=[],idx=[]
  return {
    wall(b,w,h,kind,floors,tint,store=-1) {
      // Whole storeys only. UVs start a texel inside the printed border.
      const step=h/floors
      for(let j=0;j<floors;j+=6) {
        const start=pos.length/3, rows=Math.min(6,floors-j)
        for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]) {
          pos.push(...b.world([(u-.5)*w,(j+v*rows)*step,0]))
          const y=store>=0 ? (store+1-v)/4 : (1-v)*rows/6
          uv.push((kind%2+(1+u*(size-2))/size)*.5,
            1-((kind>=2?1:0)+y+(v?1:-1)/size)*.5)
          const f=tint*(.63+.30*(j+v*rows)/floors)*(.91+.16*u)
          colors.push(f,f,f)
        }
        idx.push(start,start+1,start+2,start,start+2,start+3)
      }
    },
    finish() {
      const geom=new T.BufferGeometry()
      geom.setIndex(idx)
      geom.setAttribute('position',new T.Float32BufferAttribute(pos,3))
      geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      geom.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      parent.add(new T.Mesh(geom,new T.MeshBasicMaterial({vertexColors:true,map:paint(c)})))
    },
  }
}

function waterTower(b) {
  // Timber tank, hooped staves and a sheet-metal conical lid.
  for(const s of [-1,1]) {
    b.at(0,0,s*.88,0,()=>{
      for(const t of [-1,1]) {
        b.box(t*.88,1,0,.136,2,.136,ink)
        b.bar(t*.88,.22,-t*.88,1.93,0,.074,0,iron)
      }
      b.box(0,2,0,2.87,.22,.24,ink)
    })
  }
  const p=(i,h,r)=>[r*cos(i*PI/10),h,r*sin(i*PI/10)]
  for(let j=0;j<20;j++) {
    const light=.94+.41*cos(j*PI/10)
    b.face([p(j,2.1,1.35),p(j+1,2.1,1.35),p(j+1,5.37,1.35),p(j,5.37,1.35)],j%4?'#908a81':'#9a958a',light,.69)
    b.face([p(j,5.37,1.51),p(j+1,5.37,1.51),[0,6.32,0]],iron,light)
    for(const h of [2.22,2.64,3.1,3.66,4.39,5.24])
      b.face([p(j,h,1.36),p(j+1,h,1.36),p(j+1,h+.062,1.36),p(j,h+.062,1.36)],ink)
  }
}

function terrace(b,w,d,tank) {
  const z=d*.5
  // Access hut and ducts are centred over the service core. Dark strips
  // ground the rooftop equipment in the ink shadow of the parapet.
  b.box(.6,.012,-.54,w*.56,.018,d*.43,'#4d5155')
  b.box(0,1.15,-1,w*.41,2.3,d*.35,zinc)
  b.box(0,2.3,-1,w*.43,.22,d*.37,ink)
  b.box(-1.3,.98,d*.175-1,1,1.93,.09,iron)
  b.box(-1.07,1.03,d*.175-.89,.092,.38,.16,zinc)
  for(let i=0;i<6;i++) b.panel(.6,1.06+i*.117,d*.175-.96,1.32,.083,iron)
  b.box(.6,2.51,-1,1.62,.4,1.81,iron)
  b.box(1.37,1.6,-1,.129,3.2,.129,ink)
  for(let i=0;i<3;i++) {
    const x=w*(.12*i-.013)
    b.box(x,.36,z*.68,1.39,.72,1.34,iron)
    b.box(x,.73,z*.68,1.42,.055,1.37,zinc)
    b.at(x,.77,z*.68,0,()=>{
      const cap=[]
      for(let j=0;j<12;j++) cap.push([.52*cos(j*PI/6),0,.52*sin(j*PI/6)])
      b.face(cap,ink)
    })
    for(let j=0;j<4;j++) b.panel(x,.12+j*.14,z*.68+.68,1.14,.06,ink)
  }
  b.box(w*.11,.245,z*.5,3.8,.49,1.12,iron)
  if(tank) b.at(w*.345,0,z*.225,0,()=>waterTower(b))
  else {
    b.box(-w*.26,2.1,-2,.16,4.2,.15,iron)
    for(let i=0;i<3;i++) b.box(-w*.26,4-i*.42,-2,1.74-i*.28,.053,.13,iron)
  }
}

function escape(b,top) {
  for(let y=4;y<top-.2;y+=3.4) {
    b.box(0,y,.69,4.94,.135,1.36,ink)
    b.box(0,y+1,1.32,4.91,.073,.074,ink)
    b.box(0,y+.48,1.32,4.91,.041,.055,iron)
    for(let i=-8;i<=8;i++) b.bar(i*.302,y,i*.302,y+1,1.32,.052,0,ink)
    for(const s of [-1,1]) {
      b.bar(s*1.9,y-.86,s*2.32,y,.48,.092,0,iron)
      b.box(s*2.42,y+.97,.69,.077,.064,1.35,iron)
    }
    if(y+3.4>=top-.2) continue
    b.bar(-1.8,y,1.8,y+3.4,1.22,.15,0,ink)
    b.bar(-1.8,y+.87,1.8,y+4.27,1.22,.078,0,ink)
    for(let i=0;i<13;i++) b.bar(-1.8+i*.277,y+i*.262,-1.8+i*.277,y+i*.262+.87,1.22,.045,0,ink)
  }
}

function shopFront(b,skin,w,shop) {
  b.at(0,.18,0,0,()=>skin.wall(b,w,3.82,3,1,.86,shop))
  for(let i=-4;i<=4;i++) {
    const thick=i%2===0 && i!==0
    b.box(w*i/8,1.73,.118,thick?.26:.09,3.42,thick?.38:.15,thick?zinc:ink)
    if(thick) {
      b.box(w*i/8,.41,.15,.53,.72,.52,iron)
      b.box(w*i/8,3.22,.15,.48,.23,.52,white)
    }
  }
  for(const s of [-1,1]) {
    b.box(s*.2,1.3,.13,.063,.78,.11,white)
    b.box(s*w*.3125,.4,.175,w*.375,.51,.39,iron)
    const l=s*w*.3125-w*.184
    const color=shop===2 ? '#777368':'#4c5358'
    for(let i=0;i<10;i++) {
      const x=l+i*w*.0368, r=x+w*.0368
      const paint=shop%2===1 && i%2===0 ? '#e4e1d7':color
      b.face([[x,2.49,1.63],[r,2.49,1.63],[r,3.34,.18],[x,3.34,.18]],paint,1.49)
      b.panel((x+r)/2,2.39,1.63,r-x,.2,paint)
    }
    b.bar(l,2.46,l+w*.368,2.46,1.63,.057,.028,ink)
    for(const u of [l,l+w*.368]) b.at(u,0,0,-PI/2,()=>{
      b.bar(.22,1.96,1.63,2.45,0,.067,0,iron)
      b.bar(.18,3.34,1.63,2.46,0,.084,0,color)
    })
  }
}

function building(b,skin,w,d,floors,kind,{store,tank,stairs,near=true}={}) {
  const top=floors*3.4+4, glass=kind===0
  const col=[iron,'#c5c4bd','#94918b'][kind]
  b.box(0,1.96,0,w-.2,3.92,d-.48,iron)
  for(let side=0;side<4;side++) b.at(0,0,0,side*PI*.5,()=>{
    const width=side%2 ? d : w, face=(side%2 ? w : d)*.5
    b.at(0,0,face,0,()=>{
      const light=side%2 ? .43 : .91
      b.at(0,4,0,0,()=>skin.wall(b,width,top-4,kind,floors,light))
      if(!side && store!==undefined) shopFront(b,skin,width,store)
      else b.panel(0,2,0,width,4,col)
      if(!near || side===2) return
      // Thick pilasters cast a band of shade that turns the outer corners.
      const piers=glass ? 5:3
      for(let i=0;i<=piers;i++) {
        const x=(i/piers-.5)*(width-.19)
        b.box(x,(top+4)*.5,.083,glass?.12:.28,top-4,.27,col)
      }
      if(!glass) for(let j=1;j<floors;j+=floors>10?3:1) {
        b.box(0,3.93+j*3.4,.04,width,.188,.34,iron)
        b.box(0,4.05+j*3.4,.06,width,.111,.49,kind===1?white:zinc)
      }
      if(!side && stairs) escape(b,top)
    })
  })
  b.box(0,4,0,w+.69,.21,d+.69,iron)
  b.box(0,4.11,0,w+.94,.09,d+.94,white)
  b.box(0,top-.14,0,w+.36,.33,d+.36,ink)
  b.box(0,top+.09,0,w+.74,.16,d+.74,zinc)
  if(near) {
    b.box(0,top+.24,0,w+.53,.14,d+.53,white)
    b.box(0,top+.319,0,w-.6,.018,d-.6,'#666968')
    b.at(0,top+.328,0,0,()=>terrace(b,w,d,tank))
  } else {
    b.box(0,top+1,0,w*.43,2,d*.49,col)
    if(!glass) {
      b.box(0,top+2.74,0,w*.31,1.48,d*.26,iron)
      b.box(.38,top+5.02,0,.16,3.08,.16,iron)
    }
  }
}

function sedan(b,colour,cab=false) {
  // Tapered, six-light body and recessed glazing. Paint the occlusion
  // on the road in the same batch so it travels with the car.
  b.box(.08,.028,.12,4.65,.023,2.04,'#3a3c42',.27)
  b.box(0,.31,0,4.24,.23,1.71,'#30333b',.14)
  b.box(0,.536,0,4.56,.47,1.81,colour,.215,.976)
  b.box(.04,.768,0,4.23,.1,1.73,colour,.14,.968)
  b.box(-.23,.99,0,3.14,.59,1.71,'#656974',.166,.64)
  b.box(-.23,1.292,0,2.04,.083,1.19,colour,.12,.862)
  for(const s of [-1,1]) {
    b.box(s*2.246,.392,0,.074,.106,1.53,zinc,.027)
    b.box(s*2.26,.604,0,.039,.218,.778,ink)
    b.box(s*2.289,.417,0,.017,.115,.458,white)
    // Pillars rake from the sill line to the roof. Keep the grille, hub
    // and light tones neutral for the red and cobalt colour plates.
    const sill=s*.85, roof=s*.579
    for(const n of [-1,0,1]) {
      const x=-.23+1.39*n,u=-.23+.911*n
      b.face([[x-.057,.79,sill],[x+.045,.79,sill],[u+.062,1.265,roof],[u-.061,1.265,roof]],colour)
    }
    b.box(.856,.83,s*.901,.19,.103,.217,colour,.046)
    b.box(0,.436,s*.902,3.31,.052,.045,iron)
    for(const t of [-1,1]) {
      b.box(s*2.24,.64,t*.568,.084,.16,.371,s>0?white:iron,.036)
      b.box(t*.604-.3,.695,s*.893,.208,.05,.037,zinc)
      b.at(t*1.46,.326,s*.837,s<0 ? PI:0,()=>{
        b.ring(0,0,.128,.319,.319,'#2c3036',14)
        b.ring(0,0,.133,.219,.109,zinc,11)
        b.ring(0,0,.136,.058,.058,white,7)
      })
    }
  }
  if(cab) {
    b.box(-.21,1.433,0,.63,.22,.52,white,.03,.75)
    b.box(-.21,1.34,0,.68,.048,.58,ink)
    for(const s of [-1,1]) for(let j=-8;j<=8;j++)
      b.box(j*.182,.56+(j%2===0?.042:0),s*.905,.093,.078,.026,ink)
  }
}

function traffic(parent,animate,center) {
  // A pair of one-way streets carrying opposite flows. The return cut
  // happens beyond the blocks at the end of each avenue.
  for(const s of [-1,1]) {
    const b=new Masonry()
    b.at(0,0,0,-s*PI/2,()=>sedan(b,'#c4a265',true))
    const car=b.mesh(parent)
    const drive=time=>car.position.set(center*s,-.31,s*((time*7.4+51+11*s)%110-55))
    drive(0)
    animate.push(drive)
  }
}

// The plane trees fork above the pedestrian clearance. Short angular dabs
// break up the silhouette against both pale glass and shaded shopfronts.
function tree(b,rand) {
  for(let j=0;j<17;j++) {
    const x=.93+rand()*1.92,z=.78-rand()*1.58
    b.face([[x-.53,.016,z],[x,.016,z-.51],[x+.57,.016,z],[x+.29,.016,z+.45]],'#787c7e')
  }
  b.box(0,.05,0,1.19,.1,1.12,iron)
  b.box(0,.1,0,1,.058,.92,ink)
  b.box(0,1.55,0,.27,3,.25,'#555555',.083,.68)
  for(let i=0;i<5;i++) b.at(0,0,0,i*PI*.8,()=>{
    const x=.4+rand()*.74,y=3.67+rand()*1.36
    b.bar(0,2.1,x,y,0,.122,.12,iron)
    b.bar(x*.6,2.1+(y-2.1)*.6,x+.64,y-.02,0,.075,.075,iron)
    for(let j=0;j<50;j++) {
      const a=j*2.4,r=Math.sqrt(rand())
      const u=x+cos(a)*r,v=y+sin(a)*r,z=rand()-.5
      const l=.094+rand()*.294
      const col=['#777b77','#9d9b8f','#636962','#555950'][j%4]
      b.face([[u-l,v,z],[u,v-.87*l,z+l],[u+l,v+.06,z],[u+.4*l,v+l*.69,z-.03]],col,v>y?1.64:.83,.52)
    }
  })
}

function furniture(b,rand,side) {
  for(let j=-3;j<=3;j++) {
    const x=j*12
    b.at(x-2.4,.18,-4.9,0,()=>tree(b,rand))
    if(j%2===0) {
      b.at(x+2.1,.18,-4.45,0,()=>{
        b.box(0,2.65,0,.132,5.3,.132,ink)
        b.box(0,5.23,.76,.109,.115,1.68,ink)
        b.box(0,5.13,1.61,.41,.17,.77,white)
        b.box(0,.58,0,.29,1.16,.29,'#666c72',.049,.56)
        b.box(.14,2.69,0,.48,.72,.094,ink)
        b.panel(.14,2.69,.052,.43,.63,white)
        b.panel(.14,2.85,.055,.32,.21,iron)
        b.panel(.14,2.58,.056,.28,.036,iron)
      })
    } else {
      b.box(x+5.52,.68,-4.82,.61,1,.61,iron,.17,.91)
      b.box(x+5.52,1.19,-4.82,.68,.12,.68,ink,.18)
    }
    // Twin meters sit between parking bays, on the curb side of the footpath.
    b.at(x+4.12,.176,-4.48,0,()=>{
      b.box(0,.52,0,.087,1.04,.087,iron)
      b.box(0,1.12,0,.39,.29,.18,ink,.06)
      for(const s of [-1,1]) b.panel(.091*s,1.14,.096,.13,.14,zinc)
    })
    // Keep a short stretch open in front of the entrance.
    if(j || side===1) b.at(x+1.35,0,-2.86,0,()=>{
      sedan(b,['#8d8573','#c9c9c5','#464b50'][(j+3+side)%3])
    })
  }
  for(let i=-3;i<=3;i++) {
    if(i===0) continue
    b.at(11.8*i-3.45,0,2.8,PI,()=>{
      sedan(b,i%2===0?'#b4b1ae':'#505866')
    })
  }
}

function street(b,bank,center) {
  const reach=bank?49:23.9, lip=bank?13.98:16
  if(bank) b.box(0,-.33,-50,160,.66,72,'#555a60')
  b.box(0,.088,-(lip+center-4)/2,2*reach,.176,center-4-lip,'#a6aaae')
  b.box(0,.088,-center-8,2*reach,.176,8,'#95989b')

  for(const s of [-1,1]) {
    const line=1.74*s-center
    b.box(0,.008,line,2*reach,.016,.068,'#bfbcb3')
    for(let j=-3;j<=3;j++) b.box(s*(reach-1.5),.023,j-center,2.6,.024,.48,'#e0ded7')
    if(!bank) b.at(9*s,0,line+s*1.02,s>0?0:PI,()=>sedan(b,s>0?'#917e68':'#aeb0b6'))
    else {
      for(let j=-7;j<=7;j++) {
        const x=j*6+4.12
        b.box(x,.013,line,.096,.024,.88,'#d6d1c3')
        b.box(x+.19,.014,s*3.43-center,.79,.021,.53,'#41444b')
        for(let i=-3;i<=3;i++) b.box(x+.19+i*.092,.032,s*3.43-center,.057,.016,.44,'#81858b')
      }
      b.box(0,.19,-center+4.13*s,2*reach,.035,.25,'#c8c3b8')
      for(let i=-24;i<=24;i++) b.box(i*2,.176,-center+5.97*s,.038,.012,3.7,'#73767a')
    }
  }
}

// The bank sits at street level. Headquarters is high over a podium.
// The dance studio looks across a much narrower service alley.
export function avenue(parent,district,animate) {
  const bank=district==='bank', studio=district==='studio'
  const b=new Masonry(), rand=randomGenerator(bank?3355:studio?4882:6524)
  const skin=facades(parent,rand)
  const base=studio?-14:bank?-.31:-54
  const center=bank?22:26
  if(!bank) b.box(0,base-.33,0,196,.66,196,'#555a60')
  for(const side of studio?[1]:bank?[1,3]:[0,1,2,3]) b.at(0,base,0,side*PI/2,()=>{
    if(studio) {
      for(let j=-2;j<=2;j++) b.at(j*13.2,0,-26-(j%2),0,()=>{
        building(b,skin,12.5,14,[5,3,6,4,5][j+2],j%2?1:2,{tank:j===-1,stairs:j%2===0})
      })
      b.box(0,6.95,-5.18,14,13.91,.27,zinc)
    } else {
      street(b,bank,center)
      if(bank) b.at(0,0,-center,0,()=>furniture(b,rand,side))
      else {
        b.box(0,26.93,side%2?-15.91:-16.9,side%2?34:32,53.86,.3,'#737981')
        b.box(0,53.86,side%2?-16.34:-17.34,side%2?34:32,.2,1.03,zinc)
      }
      const gap=bank?17:14
      const heights=[[13,20,15,12,18],[22,18,14,13,19],[17,13,16,12,22],[14,17,12,21,16]]
      for(let j=-2;j<=2;j++) {
        const front=center+8+rand()*2
        const kind=(j+3+side)%3
        const h=bank?3+(j+side+6)%4:heights[side][j+2]
        const detail={store:bank?(j+side+4)%4:undefined,tank:kind===1,stairs:bank && kind===2}
        b.at(j*gap,0,-front-7,0,()=>building(b,skin,gap-1.49,14,h,kind,detail))
      }
    }
    for(let j=-3;j<=3;j++) {
      const dist=studio?43:bank?56:66
      b.at(j*16.33,0,-dist,0,()=>building(b,skin,14,14,
        (studio?5:bank?8:14)+Math.floor(rand()*11),(j+side+6)%3,{near:false}))
    }
  })
  b.mesh(parent)
  skin.finish()
  if(bank) traffic(parent,animate,center)
}
