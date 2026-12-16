// Details for the public floors share the existing static architecture batch.
// Flat paper and inlays are painted in metres into the polished floor itself.
import * as T from 'three/webgpu'
import { Masonry, paint, paper, randomGenerator, stroke, wash } from './kit.js'

const { PI, sin }=Math
const ink='#384052', gold='#c59f69', leaf='#506e68', white='#e3e3db'

export function planter(b,x,y,z,yaw,count,seed) {
  const random=randomGenerator(seed)
  b.at(x,y,z,yaw,()=>{
    const width=count*.49
    if(y>3 && y<3.6) for(const s of [-1,1]) {
      b.metal.box(s*width*.34,-.021,-.062,.065,.048,.446,ink)
      b.metal.box(s*width*.34,-.149,-.239,.065,.307,.07,ink)
    }
    b.box(0,.08,0,width,.16,.34,ink,.028)
    b.metal.box(0,.153,0,width+.01,.028,.36,gold,.019)
    for(let i=0;i<count;i++) {
      const u=(i-(count-1)/2)*.49
      // Folded leaves have a dark underside and a strip of reflected sky.
      for(let j=0;j<18;j++) b.at(u+random()*.19-.09,.16,random()*.16-.08,random()*2*PI,()=>{
        const h=.11+random()*.37, d=.14+random()*.28, w=.04+random()*.054
        const a=[0,0,0], m=[0,h*.82,d*.46], t=[0,h*.69,d]
        const col=[leaf,'#73866e','#48625c','#718977'][j%4]
        b.face([a,[-w,h*.67,d*.45],t,m],col,1.24,.36)
        b.face([a,[w,h*.67,d*.45],t,m],col,.74,.53)
      })
      // Most tendrils stay short to leave the line of sight below the bridge.
      const length=3+Math.floor(random()**2*9)
      let a=u, h=.206
      for(let j=0;j<length;j++) {
        const next=a+random()*.112-.056, end=h-.071
        const side=j%2 ? 1 : -1
        b.bar(a,h,next,end,.207,.014,0,leaf)
        b.face([[a,h,.21],[a+side*.077,h-.016,.235],
          [a+side*.123,h-.117,.249],[next,end,.213]],j%3?leaf:'#829275',1.14,.66)
        a=next; h=end
      }
    }
  })
}

// Letterhead, abandoned envelopes, an open presentation folio and loose
// prints. The shadows and folded corners are part of the same floor atlas.
export function paperTrail(c,bank) {
  const rand=randomGenerator(bank?824:381)
  const sites=bank ? [[-3.03,9.35],[1.32,7.71],[5.08,5.34],[-4.31,-1.8],[7.15,11.86],[-8.49,-9.4]]
    : [[-2.92,9.09],[2.79,6.76],[3.1,-4.83],[-6.75,8.39],[5.21,13.06],[-13,-9.1]]
  for(const [x,z] of sites) {
    for(let n=0;n<10;n++) {
      c.save()
      c.translate(x+(rand()-.5)*2.65,z+(rand()-.5)*2.1)
      c.rotate(rand()*4)
      const h=bank ? .114 : .307, w=bank ? .237 : .218
      if(!n) {
        c.fillStyle='#394459'
        c.fillRect(-.31,-.235,.62,.46)
        c.fillStyle='#dfbc80'
        c.fillRect(-.295,-.226,.273,.433)
        c.fillStyle='#efede1'
        c.fillRect(.013,-.202,.259,.384)
      }
      c.fillStyle='#24314b72'
      c.fillRect(-.5*w+.014,-h*.5+.018,w+.009,h)
      c.fillStyle=n%7 ? '#e8e7db' : '#a1aca5'
      c.fillRect(-.5*w,-h*.5,w,h)
      c.fillStyle=bank?'#65786e':'#485e6e'
      c.fillRect(-w*.39,-h*.36,w*.44,h*.13)
      for(let j=0;j<6;j++) c.fillRect(-w*.39,(j*.086-.12)*h,w*(.57+rand()*.24),.008)
      c.restore()
    }
  }
}

// Set the ceiling art slightly in motion about its hanging rail. These are
// original double-sided prints visible from the lobby and upper walkways.
export function print(parent,b,x,top,z,w,h,yaw,ceiling,bank) {
  const c=paper(384,768), rand=randomGenerator(x<0?452:32)
  const warm=x<0
  c.fillStyle=wash(c,warm?['#e3dbbe','#bba179']:['#849ca0','#1b4258'])
  c.fillRect(0,0,384,768)
  c.fillStyle=warm?'#e1a94d':'#d8ba7f'
  c.beginPath()
  c.arc(warm?166:235,286,108,0,PI*2)
  c.fill()
  if (bank) {
    for(let j=0;j<3;j++) {
      c.fillStyle=['#87979b','#536e7a','#2c495c'][j]
      for(let k=0;k<12;k++) {
        const y=249+rand()*153+j*85
        c.fillRect(k*36-12,y,36,613-y)
        c.fillRect(k*36-7,y-12,23,17)
        if (rand()<.3) c.fillRect(k*36+3,y-71,3,65)
        for(let l=0;l<6;l++) {
          c.fillStyle='#f9e1ab99'
          c.fillRect(k*36-6,y+6+l*14,16,3)
          c.fillStyle=['#87979b','#536e7a','#2c495c'][j]
        }
      }
    }
    for(let j=0;j<20;j++) stroke(c,'#ffedcc77',3,rand()*384,619+j*5,rand()*384,619+j*5)
  } else {
    for(let i=0;i<4;i++) {
      const a=-255+i*158, y=377+sin(i*1.79)*76
      c.fillStyle=['#627f83','#2b4b66','#c68f54','#224258'][i]
      c.fillRect(a,y,274,768-y)
      c.beginPath()
      c.arc(a+137,y,137,PI,PI*2)
      c.fill()
      for(let j=0;j<15;j++) {
        c.beginPath()
        c.arc(a+137,y,37+6*j,PI,PI*2)
        c.lineTo(a+174+6*j,768)
        c.strokeStyle='#f2edd477'
        c.lineWidth=2
        c.stroke()
      }
    }
  }
  c.fillStyle=warm?'#203b50':'#faf1d9'
  c.font='bold 41px sans-serif'
  c.fillText(bank?(warm?'NORTHBANK':'CITY FUND'):(warm?'VENTRA':'EXHIBITION'),29,72)
  c.font='24px sans-serif'
  c.fillText(bank?(warm?'OUR CITY   /   SINCE 1928':'LOCAL BUSINESS GRANTS'):(warm?'DESIGN WEEK    05 – 09':'STUDIO TOURS   /   27'),29,110)
  c.fillStyle='#fff9df'
  c.fillRect(29,725,326,3)
  for(let j=0;j<3800;j++) {
    c.fillStyle=j%2?'#10162e12':'#fffbee19'
    c.fillRect(rand()*384,rand()*768,1+rand()*11,2)
  }
  const mount=new T.Group()
  mount.position.set(x,top,z)
  mount.rotation.y=yaw
  parent.add(mount)
  const geometry=new T.PlaneGeometry(w,h).translate(0,-h/2,0)
  const art=new T.Mesh(geometry,new T.MeshBasicMaterial({map:paint(c)}))
  // Rotate the second print so its lettering reads from the mezzanine.
  const reverse=art.clone()
  reverse.rotation.y=PI
  mount.add(art,reverse)
  b.at(x,top,z,yaw,()=>{
    b.metal.box(0,.013,0,w+.12,.061,.056,ink)
    for(const s of [-1,1]) b.metal.box(s*w*.4,(ceiling-top)/2,0,.016,ceiling-top,.016,ink)
  })
  return time=>{ art.rotation.x=reverse.rotation.x=.036*sin(time*1.37+x)+.011*sin(time*2.33) }
}

export function supplyTray(b,x,y,z,yaw) {
  b.at(x,y,z,yaw,()=>{
    for(let i=0;i<3;i++) {
      b.metal.box(0,i*.068+.008,0,.32,.016,.38,ink)
      b.box(.013,i*.068+.029,0,.251,.024,.34,i===1?gold:white)
    }
    for(const s of [-1,1]) b.metal.box(s*.155,.093,0,.011,.186,.36,ink)
  })
}

// The mahogany screens and bank dividers are solids all the way up. Both
// sides need a finished face since the corridors can be entered at either end.
export function partitions(b, walls, bank) {
  for (const [x,z,w,d,h,y=0] of walls) {
    const span=Math.max(w,d), depth=Math.min(w,d)
    const frame=bank?'#455562':'#34445a', trim=bank?'#bc9c6b':'#b17f56'
    b.at(x,y,z,w<d?PI/2:0,()=>{
      b.box(0,h/2+.04,0,span,h-.08,depth,frame,.022)
      b.metal.box(0,.05,0,span+.016,.1,depth+.028,bank?'#66767d':'#667078',.019)
      for(const side of [0,PI]) b.at(0,0,0,side,()=>{
        const f=depth*.5
        const n=Math.ceil(span/(bank?1.12:1.38)), panel=(span-.12)/n
        for(let i=0;i<n;i++) {
          const u=(i-(n-1)/2)*panel
          b.panel(u,h*.5,f+.003,panel-.012,h-.28,bank?'#b7c7cb':'#c0cbd1',.62)
          if(bank) {
            b.panel(u,.61,f+.005,panel-.019,.935,'#345561',.65)
            b.panel(u,.616,f+.008,panel-.104,.833,'#637979')
            b.panel(u,.616,f+.011,panel-.131,.806,'#405963',.51)
          }
        }
        if(!bank) {
          const n=Math.floor(Math.min(1.08,span*.28)/.092)
          for(let i=0;i<n;i++) b.panel(-span*.5+.116+i*.092,h/2,f+.011,.079,h-.28,
            ['#b78562','#c68e56','#9b7453'][i%3],.67)
        }
        for(const v of [.142,bank?1.1:h-.31]) b.metal.panel(0,v,f+.013,span-.065,.039,trim)
        b.panel(0,h-.108,f+.014,span-.15,.025,'#fff2d4')
      })
    })
  }
}

// A shallow writing counter with low drawers. Worktops are clear at the
// accessible edge, leaving the wall side free for cards and folded forms.
export function sideboard(b,box,bank,reverse=false,dressing='forms') {
  const [x,z,w,d,h,y=0]=box
  const finish=bank?'#486468':'#b48864', trim=bank?gold:'#455871'
  b.at(x,y,z,reverse?PI:0,()=>{
    b.metal.box(0,.094,0,w-.13,.188,d-.102,ink,.021)
    b.box(0,h*.5,0,w-.058,h-.15,d-.062,finish,.018)
    b.metal.box(0,h-.074,0,w-.01,.033,d-.015,trim,.012)
    b.box(0,h-.03,0,w,.06,d,bank?'#e2ddcf':'#bfd0d8',.021)
    for(const i of [-1,0,1]) {
      const u=i*(w-.11)/3, a=(w-.11)/3-.018
      b.panel(u,h*.54,d*.5-.026,a,h-.265,ink)
      for(const j of [-1,1]) {
        const v=h*.54+j*(h-.26)*.245
        b.panel(u,v,d*.5-.021,a-.012,(h-.29)/2,finish,.52)
        b.metal.box(u,v+.031,d*.5-.009,.174,.023,.024,trim,.01)
      }
    }
    const lamp=dressing==='lamp'
    if(lamp) {
      const u=w*.5-.286
      b.metal.box(u,h+.028,-.149,.21,.056,.167,gold,.059)
      b.metal.box(u,h+.194,-.149,.031,.33,.031,gold)
      b.box(u,h+.36,-.149,.375,.14,.18,'#356058',.053,.85)
      b.box(u,h+.29,-.149,.324,.019,.141,'#fff8d9')
    }
    if(dressing==='fern') planter(b,-w*.5+.344,h,-.133,.16,1,442)
    else if(!lamp) supplyTray(b,-w*.5+.25,h,-.08,-.116)
    if(dressing==='trays') {
      supplyTray(b,w*.5-.245,h,-.076,.044)
      return
    }
    const side=lamp?-1:1
    for(let i=0;i<4;i++) b.at(side*(w*.5-.297),h+.009+i*.018,-.07,.055*i-.119,()=>{
      b.box(0,0,0,.279,.018,.318,i%2?white:'#cbac7e')
      b.box(.04,.009,-.029,.094,.002,.231,'#95a69f')
    })
  })
}

// Dropped canvas satchels and their contents sit below step height.
// Their subdued fabric keeps loose interactive objects legible.
export function satchel(b,x,y,z,yaw,warm=false) {
  const cloth=warm?'#997453':'#526472', web=warm?'#5e5148':'#38455a'
  b.at(x,y,z,yaw,()=>{
    b.box(0,.006,0,.69,.012,.363,'#687489',.074)
    b.box(0,.084,0,.654,.156,.323,cloth,.053,.93)
    b.box(0,.165,0,.601,.018,.222,cloth,.059,.87)
    b.box(0,.176,0,.501,.007,.028,web)
    b.metal.box(.126,.18,.009,.057,.008,.019,gold)
    for(const s of [-1,1]) {
      b.box(s*.174,.087,0,.04,.17,.331,web)
      b.box(s*.174,.175,0,.04,.008,.217,web)
      b.metal.box(s*.174,.118,.171,.05,.04,.012,gold)
    }
    b.box(-.018,.098,.167,.129,.054,.011,'#b0ad94')
    b.box(-.023,.103,.174,.074,.013,.004,web)
  })
}

export function looseForms(b,x,y,z,yaw,bank=false) {
  const w=bank?.162:.216,d=bank?.074:.298
  b.at(x,y,z,yaw,()=>{
    for(let i=0;i<6;i++) b.at(i*.123,.003+i*.001,.089*sin(i*1.87),i*1.77,()=>{
      b.box(0,0,0,w+.012,.002,d+.012,'#73828c')
      b.box(0,.003,0,w,.004,d,bank?'#a3b698':white)
      b.box(0,.006,-d*.31,w*.69,.002,d*.118,bank?'#536f68':'#63808d')
      for(let j=0;j<3;j++) b.box(-w*.076,.006,d*(.19*j-.118),w*.54,.002,d*.038,'#63737a')
    })
  })
}

// A single mipmapped sheet of occupied and shaded bays wraps the actual
// facades. Each tower spans a whole number of storeys and window modules.
function curtainWall(parent,rng) {
  const c=paper(512,1024)
  c.fillStyle='#a7a8a7'
  c.fillRect(0,0,512,1024)
  const blinds=['#888a90','#73777d','#a4a6ac','#bcbcb9','#797b80']
  for(let j=0;j<8;j++) for(let i=0;i<8;i++) {
    const x=i*64, y=j*128
    c.fillStyle=blinds[Math.floor(rng()*5)]
    c.fillRect(x+3,y+13,58,95)
    c.fillStyle='#555862'
    c.fillRect(x+3,y+13,58,5)
    c.fillStyle='#d8d6cd'
    if(rng()<.47) c.fillRect(x+4,y+18,56,rng()*61+6)
    c.fillRect(x,y,64,4)
    c.fillRect(x,y+107,64,3)
    c.fillRect(x+30,y+14,3,93)
  }
  const skin=paint(c)
  skin.wrapS=skin.wrapT=T.RepeatWrapping
  const pos=[],uv=[],colors=[],idx=[]
  return {
    wall(b,w,h,shade) {
      const col=new T.Color(shade), start=pos.length/3
      const u=rng(), v=rng()
      for(const [x,y] of [[0,0],[1,0],[1,1],[0,1]]) {
        pos.push(...b.world([(x-.5)*w,y*h,0]))
        uv.push(Math.floor(u*8)/8+x*Math.round(w/1.7)/8,Math.floor(v*8)/8+y*Math.round(h/3.36)/8)
        colors.push(col.r,col.g,col.b)
      }
      idx.push(start,start+1,start+2,start,start+2,start+3)
    },
    finish() {
      const geom=new T.BufferGeometry()
      geom.setIndex(idx)
      geom.setAttribute('position',new T.Float32BufferAttribute(pos,3))
      geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      geom.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      parent.add(new T.Mesh(geom,new T.MeshBasicMaterial({vertexColors:true,map:skin})))
    },
  }
}

function building(b,skin,w,d,top,kind) {
  const masonry=['#959797','#c1c2c1','#87898a'][kind]
  b.box(0,2,0,w,4,d,masonry)
  // Keep each ribbon on a solid spandrel. Use one quad per elevation,
  // without stacking thousands of trim decals at long viewing distances.
  for(let side=0;side<4;side++) b.at(0,0,0,side*PI*.5,()=>{
    const width=side%2 ? d : w, face=(side%2 ? w : d)*.5
    b.at(0,4,face,0,()=>skin.wall(b,width,top-4,side%2?'#bbbbbb':'#ffffff'))
    for(let i=0;i<=5;i++) {
      const x=(i/5-.5)*(width-.23)
      b.box(x,top*.5,face,.21,top,.27,masonry)
    }
    b.box(0,4,face,width,.29,.47,ink)
    b.box(0,top,face,width,.69,.49,white)
    if(kind!==2) for(let i=1;i<5;i++)
      b.box((i/5-.5)*width,2,face,.14,3.95,.25,ink)
  })
  b.box(0,top-.15,0,w,.31,d,'#818589')
  b.box(0,top+.82,0,w*.55,1.64,d*.48,masonry)
  b.box(-w*.16,top+1.95,0,w*.18,.62,d*.26,ink)
  for(let i=0;i<3;i++) b.box(-w*.16,top+1.8+i*.17,d*.132,w*.15,.07,.09,white)
  if(kind===1) b.box(w*.16,top+3,0,.085,4.32,.085,ink)
}

function parkedCar(b,colour) {
  b.box(0,.45,0,4.54,.61,1.83,colour,.19)
  b.box(-.16,.985,0,2.9,.55,1.68,'#545969',.17,.78)
  b.box(-.16,1.261,0,2.33,.083,1.38,colour,.12)
  b.box(-.32,.98,0,.113,.522,1.71,colour,.024,.81)
  for(const s of [-1,1]) {
    b.box(s*2.19,.54,0,.22,.18,1.51,white,.058)
    for(const r of [-1,1]) b.at(s*1.44,.34,r*.834,r<0 ? PI:0,()=>{
      b.ring(0,0,.13,.34,.235,'#353b43',12)
      b.ring(0,0,.136,.156,.115,'#b2b2af',10)
      b.panel(0,0,.132,.13,.13,ink)
    })
  }
}

// Headquarters overlooks a lower podium level. Northbank sits directly
// on the avenue. All facades, curbs and street furniture share one datum.
export function avenue(parent,bank) {
  const rand=randomGenerator(bank?3355:6524)
  const base=bank?-.31:-54, center=bank?22:28
  const b=new Masonry(), skin=curtainWall(parent,rand)
  if(!bank) b.box(0,base-.33,0,196,.66,196,'#555a60')
  for(const side of bank?[1,3]:[0,1,2,3]) b.at(0,base,0,side*PI/2,()=>{
    // Leave a clear well beneath the bank for the mirrored floor camera.
    if(bank) b.box(0,-.33,-50,158,.66,72,'#555a60')
    const reach=bank?49:22
    // A continuous curb and stoop run right up to the curtain wall.
    const lip=bank?13.98:16
    b.box(0,.088,-(lip+center-4)/2,bank?2*reach:(side%2 ? 31.97:48),.176,center-4-lip,'#a6aaae')
    b.box(0,.088,-center-6,2*reach,.176,4,'#acafb1')
    for(let x=-reach+1;x<reach;x+=4) b.box(x,.013,-center,1.87,.026,.106,'#e3d9c5')
    for(const s of [-1,1]) {
      for(let j=-3;j<=3;j++) b.box(s*(reach-1.5),.014,j-center,2.6,.028,.48,'#e0ded7')
      b.at(s*10,0,-center+s*2.78,s>0?0:PI,()=>parkedCar(b,s>0?'#917e68':'#aeb0b6'))
    }
    if(!bank) {
      // The outer wall continues below the sill past the service wing.
      b.box(0,26.93,side%2?-15.91:-16.9,side%2?34:32,53.86,.3,'#737981')
      b.box(0,53.86,side%2?-16.34:-17.34,side%2?34:32,.2,1.03,'#a6a9aa')
    }
    for(const j of [-2,-1,0,1,2]) {
      const gap=bank?17:14
      const front=center+8+rand()*3
      const h=bank?13+rand()*17:38+rand()*42
      b.at(j*gap,0,-front-7,0,()=>building(b,skin,gap-1.6,14,h,(j+3+side)%3))
      if(!bank) continue
      b.box(j*gap,2,-front+.05,gap-2.2,3.4,.07,'#595d65')
      b.box(j*gap,3.43,-front+.53,gap-1.8,.31,1.28,'#797977')
      for(let k=-3;k<=3;k++) b.box(j*gap+k*2,1.68,-front+.13,.087,3,.17,white)
      b.at(j*gap+4,.17,-center-5,0,()=>{
        b.box(0,2.65,0,.132,5.3,.132,ink)
        b.box(0,5.23,.76,.109,.115,1.68,ink)
        b.box(0,5.13,1.61,.41,.17,.77,white)
        b.box(0,1.74,0,.24,3.3,.246,'#666c72',.049,.56)
      })
    }
    if(!bank) for(let j=-3;j<=3;j++) {
      b.at(j*16.33,0,-69,0,()=>building(b,skin,13,17,48+rand()*46,(j+4)%3))
    }
  })
  b.mesh(parent)
  skin.finish()
}
