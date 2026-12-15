// Details for the public floors share the existing static architecture batch.
// Flat paper and inlays are painted in metres into the polished floor itself.
import * as T from 'three/webgpu'
import { paint, paper, randomGenerator, stroke, wash } from './kit.js'

const { PI, sin }=Math
const ink='#384052', gold='#c59f69', leaf='#506e68', white='#e3e3db'

export function planter(b,x,y,z,yaw,count,seed) {
  const random=randomGenerator(seed)
  b.at(x,y,z,yaw,()=>{
    const width=count*.49
    b.box(0,.08,0,width,.16,.34,ink,.028)
    b.box(0,.153,0,width+.01,.028,.36,gold,.019)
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
  c.fillText(bank?'NORTHBANK':'VENTRA',29,72)
  c.font='24px sans-serif'
  c.fillText(bank?'OUR CITY   /   SINCE 1928':'DESIGN WEEK    05 – 09',29,110)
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
    b.box(0,.013,0,w+.12,.061,.056,ink)
    for(const s of [-1,1]) b.box(s*w*.4,(ceiling-top)/2,0,.016,ceiling-top,.016,ink)
  })
  return time=>{ art.rotation.x=reverse.rotation.x=.036*sin(time*1.37+x)+.011*sin(time*2.33) }
}

export function supplyTray(b,x,y,z,yaw) {
  b.at(x,y,z,yaw,()=>{
    for(let i=0;i<3;i++) {
      b.box(0,i*.068+.008,0,.32,.016,.38,ink)
      b.box(.013,i*.068+.029,0,.251,.024,.34,i===1?gold:white)
    }
    for(const s of [-1,1]) b.box(s*.155,.093,0,.011,.186,.36,ink)
  })
}

// The mahogany screens and bank dividers are solids all the way up. Both
// sides need a finished face since the corridors can be entered at either end.
export function partitions(b, walls, bank) {
  for (const [x,z,w,d,h,y=0] of walls) {
    const span=Math.max(w,d), depth=Math.min(w,d)
    const frame=bank?'#455562':'#34445a', trim=bank?'#bc9c6b':'#b17f56'
    b.at(x,y,z,w<d?PI/2:0,()=>{
      b.box(0,h/2,0,span,h,depth,frame,.022)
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
        for(const v of [.142,bank?1.1:h-.31]) b.panel(0,v,f+.013,span-.065,.039,trim)
        b.panel(0,h-.108,f+.014,span-.15,.025,'#fff2d4')
      })
    })
  }
}
