import { roofs } from './rain.js'

// Outdoor details are anchored to existing structures or beyond the rail.
// Leave the aisles, pickup silhouettes and entry points open.
const { PI, sin, cos } = Math
const steel='#526675', ink='#384656', chalk='#ebede4', amber='#dda758', zinc='#94a8b1'
const leaf=['#426968','#557868','#739375','#739280','#9aa764','#b1b776']

// Paint the wear directly into the deck's albedo so it catches the same
// reflections and shadows as the slabs beneath it.
export function deckWear(ctx,index,rand) {
  // Project the same solid canopies sampled by the rain and light probes.
  // The open nursery casts only narrow mullion and hanging basket shadows.
  ctx.fillStyle='#27335344'
  for(const [x,z,w,d,,height] of roofs[index]){
    const dx=height*(index===1 ? .31 : .76), dz=height*.59
    ctx.fillRect(x+dx-w/2,z+dz-d/2,w,d)
  }
  if(index===0) {
    const dx=.76*2.02,dz=.59*2.02
    ctx.fillRect(-3.82+dx,-5.58+dz,7.64,.16)
    for(const side of [-1,1]){
      ctx.fillRect(3.76*side+dx-.08,-8.9+dz,.16,3.44)
      for(let i=0;i<3;i++) {
        const x=side*(.36+i*1.35), y=1.64+.092*sin(i*11+side)
        ctx.fillRect(x+.76*y-.19,-5.39+.59*y-.16,.38,.32)
      }
    }
  }
  const marks=index===0 ? [[-6,6],[-3,-2],[4,-2],[7,-9],[-6,0],[6,0]] :
    index===1 ? [[-4,8],[4,8],[-6,2],[6,2],[2,-3],[-3,-3],[0,11],[6,-8],[-6,-8]] :
      [[-5,4],[5,4],[-3,-2],[3,-2],[-9,0],[9,0],[2,7],[-2,7]]
  for(const [x,z] of marks) {
    for(let i=0;i<58;i++) {
      ctx.save()
      const a=rand()*PI*2, r=.42+rand()**1.5*2.55
      ctx.translate(x+r*cos(a),z+r*sin(a))
      ctx.rotate(a*4)
      if(index===0) {
        ctx.fillStyle=rand()>.5 ? '#616837ae' : '#a26c3cbe'
        ctx.beginPath()
        ctx.ellipse(0,0,.012+rand()*.025,.06*rand()+.017,0,0,2*PI)
        ctx.fill()
      } else {
        ctx.fillStyle=rand()>.5 ? '#42485941' : '#f4ebe980'
        ctx.fillRect(0,0,.01+rand()*.08,.03+rand()*.024)
      }
      ctx.restore()
    }
  }
  if(index===1) {
    for (const s of [-1,1]) {
      ctx.fillStyle='#e6be60'
      ctx.fillRect(s*9.34-.25,-15,.5,30)
      for(let z=-15;z<15;z+=.083) for(let j=-2;j<=2;j++){
        const x=s*9.34+j*.082
        ctx.fillStyle='#a07e47'
        ctx.fillRect(x,z,.04,.04)
        ctx.fillStyle='#ffe59c'
        ctx.fillRect(x-.008,z-.008,.036,.029)
      }
    }
  }
  if(index===2) {
    for(const s of [-1,1]){
      ctx.save()
      ctx.translate(s*3.1,0)
      ctx.rotate(.14)
      for(let j=-63;j<=63;j++) {
        ctx.fillStyle='#4c465921'
        for(const side of [-1,1]) {
          ctx.fillRect(side*.84-.1,j*.194,.2,.12)
          ctx.fillRect(side*.84-.12,j*.194,.24,.035)
        }
      }
      ctx.fillStyle='#f2b745aa'
      ctx.fillRect(-.026,-12,.052,24)
      ctx.restore()
    }
  }
}

// Arched leaves have a folded midrib, with a darker underwing and a
// light catching edge. The top of the arch comes before the drooping tip.
const foliage=['#66716c','#778079','#8b9388','#9da296','#abb0a4']
export function frond(b,x,y,z,a,length,rise,drop,width,tone) {
  const c=cos(a),s=sin(a), curl=.28*length*sin(a*3)
  let root=[x,y,z], left=root, right=root
  for(let i=1;i<=4;i++) {
    const t=i*.25, u=length*t*(.6+.4*t)
    const arc=curl*t*(1-t)
    const mid=[x+c*u-s*arc,y+rise*t-drop*t*t,z+s*u+c*arc]
    const w=width*sin(t*PI), tilt=sin(a*4+t*2)*.72
    const l=[mid[0]-s*w,mid[1]+w*(tilt-.34),mid[2]+c*w]
    const r=[mid[0]+s*w,mid[1]-w*(tilt+.34),mid[2]-c*w]
    const light=.65+.52*t
    if(i===1) {
      b.face([root,l,mid],tone,light,.51)
      b.face([root,r,mid],tone,light*.64,.45)
    } else if(i===4) {
      b.face([root,left,mid],tone,light,.84)
      b.face([root,right,mid],tone,light*.67,.72)
    } else {
      b.face([root,left,l,mid],tone,light,.75)
      b.face([root,right,r,mid],tone,light*.62,.75)
    }
    root=mid; left=l; right=r
  }
}

function coneflower(b,x,y,z,angle) {
  // A tilted seed head above a ring of slender, slightly swept ray petals.
  const p=(a,r,h)=>[x+r*cos(a),y+h+r*.55*sin(a+angle),z+r*sin(a)]
  for(let i=0;i<8;i++) {
    const a=angle+i*PI/4, h=-.014+.01*cos(3*a)
    b.face([p(a,.01,0),p(a+.39,.04,h*.4),p(a+.26,.062,h),
      p(a-.05,.061,h),p(a-.22,.042,h*.52)],'#deded0',1+.21*sin(4*a),.67)
    b.face([p(a,.018,.002),p(a+PI/4,.018,.002),[x,y+.017,z]],'#514942',1+.42*sin(a))
  }
}

function plant(b,rand,x,z,height,rosette) {
  const lean=(rand()-.5)*.166, angle=rand()*2*PI
  const bloom=rand()<.48 && !rosette, top=.55+height
  if(!rosette) {
    // Crossed strips keep a slim stem visible even side-on along the rail.
    b.bar(x,.55,x+lean,top,z,.009,0,'#71796d')
    b.face([[x,.55,z-.004],[x,.55,z+.004],[x+lean,top,z+.003],[x+lean,top,z-.003]],'#71796d',1,.56)
  }
  for(let j=0;j<7;j++) {
    const a=angle+j*2.4, t=j/6
    const root=rosette ? 0 : .07+t*(bloom ? .67 : .92)
    // Keep low leaves behind the rail. The rosettes have broad outer
    // leaves sheltering narrower, more upright new growth at the centre.
    const span=(.232+.115*rand())*(1-t*(rosette ? .73 : .42))
    const reach=Math.min(span,(.235-z*Math.sign(sin(a)))/Math.max(.01,Math.abs(sin(a))))
    const rise=rosette ? .51+.14*t : span*(1.1+.69*t+.36*cos(angle*3))
    const drop=rise*(rosette ? .89-.51*t : .58+.68*rand())
    const width=rosette ? .052-.029*t : .021+.009*(1+sin(2*angle))+.015*rand()
    frond(b,x+lean*root,.55+height*root,z,a,reach,rise,drop,width,foliage[Math.floor(rand()*foliage.length)])
  }
  if(bloom) coneflower(b,x+lean,top,z,angle)
}

function beds(b,rand,width) {
  b.box(0,.26,0,width,.49,.7,'#97765d',.03,.95)
  b.box(0,.522,0,width,.06,.73,'#c29c77',.016)
  b.box(0,.544,0,width-.08,.042,.63,'#524b41')
  for(let j=0;j<3;j++) b.panel(0,.13+.127*j,.354,width-.035,.013,'#775d52')
  for(const s of [-1,1]) b.box(s*(width*.5-.096),.27,0,.072,.54,.72,steel)
  // Two staggered rows break up the parapet while leaving the skyline open.
  const count=Math.ceil(width*5.5), phase=rand()*PI*2
  for(let i=0;i<count;i++) {
    const x=((i+.3+.4*rand())/count-.5)*width
    const z=(i%2 ? 1 : -1)*(.04+.089*rand())
    const swell=sin(phase+i*.82)
    plant(b,rand,x,z,.327+.17*rand()+.086*swell,swell<-.42)
  }
}

// Real tops at the exact height of the movement and support boxes. The
// short dimension faces the aisle even on the rotated platform bench.
export function furniture(b,[x,z,w,d,h],index) {
  const length=Math.max(w,d), depth=Math.min(w,d)
  b.at(x,0,z,w>d ? 0 : PI/2,()=>{
    const end=length/2, front=depth/2
    if(index===0) {
      // The gardener's tool trolley has a pale butcher-block surface,
      // casters on all four corners and a small packet of seedlings.
      const green='#263133'
      b.box(0,h-.037,0,length,.074,depth,'#b69476',.027)
      b.metal.box(0,h-.094,0,length-.017,.04,depth-.016,steel,.015)
      b.metal.box(0,h*.5+.017,0,length-.065,h-.258,depth-.074,'#192021',.032)
      for(const s of [-1,1]) {
        for(const t of [-1,1]) b.at(s*(end-.132),0,t*(front-.107),0,()=>{
          b.metal.box(0,.13,0,.088,.091,.097,steel,.015)
          b.ring(0,.075,t*.034,.075,.043,ink,15)
          b.metal.ring(0,.075,t*.036,.039,.039,zinc,13)
        })
        b.at(0,0,0,s>0?0:PI,()=>{
          for(let j=0;j<3;j++) {
            const step=(h-.294)/3, y=.166+(j+.5)*step
            b.metal.box(0,y,front-.036,length-.143,step-.018,.031,green,.013)
            b.metal.box(.054,y+.016,front-.015,length*.46,.029,.03,zinc,.007)
            b.panel(-end+.17,y+.013,front-.015,.107,.061,j===1?amber:chalk)
          }
        })
      }
      if(x>0) newspaper(b,-end+.246,h,.054,.29,.344)
      else for(let i=0;i<3;i++) b.at(-end+.176,h,-.23+i*.152,.1*i,()=>{
        b.box(0,.044,0,.142,.086,.126,'#ad7d5a',.024,1.075)
        b.box(0,.089,0,.13,.008,.104,'#4a4038')
        const height=.153+.022*i
        b.bar(0,.083,.006,height,0,.009,.006,leaf[i])
        for(let j=0;j<5;j++) {
          const a=2.51*(i+j), l=.068*cos(a), m=.068*sin(a)
          const y=height-j*.009
          b.face([[0,y,0],[l*.34-m*.31,y+.039,m*.34+l*.31],[l,y+.058,m],
            [l*.34+m*.31,y+.039,m*.34-l*.31]],leaf[j],1.11,.61)
        }
      })
    } else if(index===1) {
      // Two extruded steel shoes support a ribbed, backless seat.
      for(const s of [-1,1]) {
        const u=s*(end-.28)
        b.metal.box(u,.036,0,.193,.071,depth-.116,steel,.028)
        b.metal.box(u,.238,0,.107,.41,depth-.246,'#416565',.018)
        b.metal.box(u,h-.121,0,.155,.074,depth-.061,steel,.01)
        b.metal.box(0,h-.11,s*.214,length-.172,.1,.084,steel)
      }
      b.metal.box(0,h-.051,0,length,.094,depth,'#426c6c',.027)
      for(let j=-3;j<=3;j++) b.metal.box(0,h-.012,j*.095,length-.023,.024,.086,'#7eaaa6',.009)
      newspaper(b,-.846,h,.036,.146,.394)
      b.box(-.63,h+.011,.136,.079,.012,.114,amber)
    } else {
      // Packers, stacked plywood with exposed laminations, binding straps
      // and a survey sheet. The straps turn under the top sheet.
      for(const s of [-1,1]) {
        b.box(s*(end-.285),.071,0,.179,.142,depth-.031,'#986747')
      }
      const step=(h-.142)/9
      for(let j=0;j<9;j++) {
        b.box(0,.142+step*(j+.5),0,length-.013*(j%2),step,depth-.011*(j%3),
          j%2?'#bf946b':'#d4b58e',.007)
      }
      for(const s of [-1,1]) {
        const u=s*(end-.287)
        b.metal.box(u,.39,0,.051,.533,depth+.01,steel)
        b.metal.box(u,.499,front+.015,.092,.054,.036,zinc)
      }
      b.panel(-.155,.41,front+.006,.294,.181,chalk)
      for(let j=0;j<5;j++) b.panel(-.168,.465-j*.027,front+.011,.213-j*.014,.014,ink)
      newspaper(b,-end+.26,h,-.128,.018,.344)
    }
  })
}

// Dropped belongings and torn wrapping point out the less obvious floor
// pickups. Low scraps can be stepped over without blocking the lanes.
function spill(b,x,z,a) {
  b.at(x,0,z,a,()=>{
    // Open document wallet, loose cards and a pen.
    b.box(0,.019,0,.322,.036,.227,'#785547',.016)
    b.box(0,.038,0,.295,.011,.203,'#c1a47c',.005)
    b.box(0,.018,-.217,.321,.015,.21,'#967059',.012)
    b.panel(0,.029,.116,.276,.017,amber)
    for(let j=0;j<4;j++) b.at(-.09+j*.088,0,-.197-j*.033,j*.081,()=>{
      b.box(0,.032,0,.06,.01,.089,j%2 ? chalk : '#b5cec8')
      b.box(0,.04,.011,.059,.003,.019,steel)
    })
    b.at(.303,0,-.19,-.34,()=>{
      b.box(0,.013,0,.017,.019,.169,'#3e6575')
      b.box(0,.013,.074,.02,.023,.031,amber)
    })
    newspaper(b,.23,.013,.088,-.37,.318)
  })
}

function offcuts(b,x,z,a) {
  b.at(x,0,z,a,()=>{
    for(let j=0;j<5;j++) b.at(j*.039+.30*cos(3*j),0,j*.132,.22*sin(j),()=>{
      const w=.262+.164*cos(4*j)
      b.box(0,.019,0,w,.038,.092,'#c39766')
      b.box(-.09*w,.039,0,w*.62,.002,.004,'#805c42')
      b.box(.32*w,.04,0,.03,.004,.091,'#f3dfa1')
    })
    b.at(-.326,0,.089,-.1,()=>b.box(0,.031,0,.062,.061,.49,'#ae805a',.004))
  })
}

// Rubber pads bridge the service grille and the lip of the housing.
function servicePad(b,x,z,w) {
  b.at(x,1.05,z,0,()=>{
    b.box(0,.012,0,w,.024,.48,'#8a9e9f',.016)
    for(const s of [-1,1]) b.box(s*(w/2-.042),.024,0,.025,.003,.45,amber)
  })
}

// Low parapet glazing keeps wind off the hanging planters while the
// skyline remains visible from the entrance.
function nursery(b) {
  for (const s of [-1,1]) {
    for(let i=0;i<3;i++) {
      const x=s*(.36+i*1.35),y=1.64+.092*sin(i*11+s)
      // Saddle clips wrap each header. Twin cords meet the rolled pot lip.
      b.box(x,1.994,-5.419,.093,.141,.139,steel)
      b.box(x,1.945,-5.367,.061,.068,.103,ink)
      for(const t of [-1,1]) b.bar(x+t*.136,y+.095,x,1.943,-5.36,.027,.029,ink)
      b.box(x,y,-5.386,.284,.177,.256,'#b47956',.086,1.26)
      b.box(x,y+.095,-5.386,.37,.049,.338,'#db9c67',.104)
      for(let k=0;k<17;k++) {
        const angle=k*2.4+x, reach=.21+.083*cos(3*k)
        frond(b,x,y+.118,-5.38,angle,reach,.35,.34+.17*cos(k),.036,foliage[k%5])
      }
    }
  }
}

// Green steel returns connect the platform screens to the overhead
// girders. Leave a three-metre passage through the centre.
function concourse(b) {
  const green='#43716e'
  b.box(0,3.146,4,10.41,.196,.237,green)
  b.box(0,3.256,4,10.49,.034,.258,zinc)
  for(const s of [-1,1]) {
    b.box(s*3.32,3.199,5.11,3.78,.067,2.32,'#638181')
    b.box(s*4.4,3.601,4,.143,.872,.183,green)
    b.bar(s*3.5,3.248,s*4.4,3.91,4.055,.087,.112,green)
    for(const x of [1.5,3.3,5.1]) b.box(x*s,3.137,5.15,.135,.119,2.29,green)
    b.box(s*3.3,3.126,6.239,3.8,.13,.12,green)
    b.box(s*3.3,3.056,6.24,2.96,.059,.096,'#fff1ce')
    b.box(s*3.3,3.045,4.132,3.56,.038,.028,'#eab24e')
    for(const x of [1.5,3.3,5.1]) b.box(x*s,.31,4,.117,.32,.118,zinc)
  }
  b.box(0,3.244,-3,3.65,.297,.233,green)
  b.box(0,3.109,-3,3.61,.035,.279,'#f2c25f')
}

// Installation has reached the lobby. Overhead concrete connects the
// two existing columns. A clear doorway divides the fixed side lights.
function entry(b) {
  b.box(0,3.345,-8,10.59,.347,4.92,'#a4acb6',.021)
  b.box(0,3.497,-5.526,10.54,.053,.036,'#c8ced3')
  b.box(0,3.131,-5.8,7.72,.188,.2,steel)
  b.box(0,3.123,-10.2,7.71,.162,.201,steel)
  for(let j=-4;j<=4;j++) {
    b.box(1.143*j,3.155,-8,.046,.041,4.86,steel)
    for(const z of [-5.52,-10.48]) b.box(1.143*j,3.33,z,.084,.064,.063,steel)
  }
  for(const s of [-1,1]) {
    b.box(5.05*s,3.144,-8,.374,.267,4.82,'#7c828f')
    for(const z of [-10.2,-8,-5.8]) {
      b.box(3.8*s,3.015,z,.202,.224,.213,'#a7b2b6')
      b.box(3.8*s,2.949,z,.223,.051,.219,amber)
    }
    b.box(1.14*s,3.037,-5.716,.3,.127,.125,'#d9a264')
    b.box(2.417*s,3.112,-8.36,.135,.094,2.251,steel)
    b.box(2.417*s,3.067,-8.36,.103,.055,2.102,'#fff4da')
    // Visible anchor channels, with temporary caps on the upper slab.
    for(let j=0;j<3;j++) {
      const x=s*(.91+1.298*j)
      b.box(x,3.387,-5.532,.47,.103,.076,'#877669')
      for(const k of [-1,1]) b.box(x+k*.19,3.384,-5.486,.054,.065,.024,amber)
      b.box(x,3.706,-5.71,.04,.466,.05,'#795e4f')
      b.box(x,3.934,-5.71,.105,.062,.1,amber)
    }
  }
}

function garden(b,rand) {
  nursery(b)
  servicePad(b,7.08,-8.21,.63)
  // The split delivery near the crate and a picnic left by the railing.
  offcuts(b,-6.86,-5.49,.06)
  spill(b,1.61,-9.77,.61)
  b.at(-9.28,.01,8.19,-.57,()=>{
    b.box(0,.027,0,.295,.052,.204,'#987452',.016)
    b.box(0,.062,0,.329,.029,.236,'#d6b586',.016)
    b.box(0,.081,0,.111,.012,.238,chalk)
    b.box(.295,.021,.05,.197,.027,.179,'#e5ddbe',.014)
  })
  for (const s of [-1,1]) {
    // The ventilation banks occupy z=-7.7 to 1.7. Leave the louvres
    // clear, including room for the leaves to spread past the end boards.
    for(const [z,width] of [[-10.5,3.92],[2.81,1.3],[5.5,3.92],[9.5,3.92]]) {
      if(s>0 && z===5.5) continue // Stair tower landing
      b.at(s*11.46,.32,z,-s*PI/2,()=>beds(b,rand,width))
    }
    for(const x of [2.04,6.09]) b.at(s*x,.32,-13.49,0,()=>beds(b,rand,4))
    for (const x of [-7.5,7.5]) b.at(x,0,.4+s*1.04,0,()=>{
      if (x*s>0) return
      // Wall baskets hang below the service numbers and above the kick plate.
      b.at(0,.42,-s*.101,s>0 ? 0 : PI,()=>beds(b,rand,1.75))
      for(const dx of [-.69,.69]) {
        b.box(dx,.345,s*.072,.064,.18,.37,steel)
        b.box(dx,.208,0,.062,.33,.096,steel)
      }
    })
    // Retrofitted shade frames and trellises on the far terrace.
    if(s>0) b.at(s*8.6,0,-14.38,0,()=>{
      for(const dx of [-2.36,2.36]) {
        b.box(dx,1.91,0,.12,3.85,.14,steel)
        b.bar(dx,2.92,dx-Math.sign(dx)*.77,3.6,.05,.088,.09,steel)
      }
      b.box(0,3.67,0,5.42,.16,.14,'#ac8461')
      for(let j=-7;j<=7;j++) b.box(j*.35,3.8,0,.17,.11,2.9,'#c3a380')
      for(let x=-2;x<=2;x++) b.box(x,1.3,0,.052,2.6,.052,steel)
      for(let j=0;j<7;j++) b.box(0,.64+j*.27,0,4.77,.042,.042,steel)
    })
    if(s>0) b.at(7.5,4.62,.4,0,()=>beds(b,rand,1.79))
  }
  // String lights between the two near corners of the service towers.
  // The center lane stays clear for the line and the swinging passenger.
  const z=1.38
  const h=x=>4.32-.56*(1-(x/7.5)**2)
  for(let i=0;i<24;i++){
    const x=-7.5+i*15/24, end=x+15/24
    b.bar(x,h(x),end,h(end),z,.031,.021,'#101010')
    b.box(x,h(x)-.07,z,.055,.148,.055,'#0a0a0a',.008)
    b.box(x,h(x)-.129,z,.078,.046,.078,'#0a0a0a',.021)
    // Glass globe, dark lip and paper-white bulb.
    const y=h(x)-.203
    const globe=(a,latitude)=>{
      const r=.071*cos(latitude)
      return [x+sin(a)*r,y+.078*sin(latitude),z+cos(a)*r]
    }
    for(let k=0;k<8;k++) {
      const a=k*PI/4, end=a+PI/4
      for(let j=-2;j<2;j++) {
        const lo=j*PI/4, hi=lo+PI/4
        b.face([globe(a,lo),globe(end,lo),globe(end,hi),globe(a,hi)],'#ffffff',3.85)
      }
    }
  }
  // Coiled hose and a short loop on the wall, with a brass tap.
  b.at(7.5,0,1.424,0,()=>{
    b.box(-.17,1.11,0,1.05,.161,.136,steel)
    for(let i=0;i<6;i++) b.ring(-.201,1.041,.09+.012*i,.532-.046*i,.041,
      i%2?'#457972':'#386863',42)
    b.bar(-.68,.901,-.56,.224,.117,.055,.05,'#376763')
    b.ring(-.38,.225,.118,.212,.049,'#376763',16,PI,2*PI)
    b.bar(-.193,.228,-.11,.837,.143,.046,.05,'#42736a')
    b.box(-.11,.774,.16,.091,.154,.133,amber,.017)
    b.box(.357,1.14,.139,.1,.29,.226,amber,.026)
    b.box(.357,1.303,.161,.251,.067,.083,steel,.016)
  })
  // Three weathered seedling pots at the back of the service bench.
  for(let i=0;i<3;i++) b.at(3.71+i*.345,1.071,-2.69,.128*i,()=>{
    const y=.294-i*.032
    b.box(0,y/2,0,.215,y,.215,'#ae7655',.062,1.2)
    b.box(0,y,0,.28,.06,.28,'#cd9875',.075)
    b.box(0,y+.03,0,.222,.012,.222,'#50483d',.071)
    b.bar(0,y,.054,y+.32,0,.014,0,'#85a369')
    for(let j=0;j<5;j++) frond(b,.016+j*.009,y+.1+.054*j,0,j*2.4+i,.136,.22,.18,.031,foliage[j])
  })
  // A gardener's folded daily and empty seed packets.
  newspaper(b,-5.51,1.075,6.99,.08,.41)
  newspaper(b,-2.79,.002,6.17,.37,.4)
  for(let i=0;i<6;i++) b.at(2.21+rand()*.86,0,5.1+rand()*1.21,rand()*PI,()=>{
    b.box(0,.012,0,.081,.009,.124,i%2?chalk:'#a09863')
    b.box(0,.018,0,.071,.005,.036,'#62856e')
  })
}

// The outer rail doubles as the seat back, so nothing projects into the
// movement lane. Drain slots and a dropped newspaper interrupt the run.
function platforms(b) {
  b.at(-10.22,0,9.12,PI/2,()=>{
    b.box(0,.182,0,7.45,.36,.736,zinc)
    b.box(0,.411,0,6.924,.088,.632,steel)
    for(let j=-5;j<=5;j++) {
      const x=.621*j, blue=j===3 ? '#608097' : '#6997a2'
      b.box(x,.494,.051,.596,.105,.521,blue,.042)
      b.box(x,.792,-.033,.591,.55,.089,blue,.039)
      b.box(x,1.066,-.033,.526,.033,.089,'#95b4ba',.015)
      for(let k=-2;k<=2;k++) b.panel(x+k*.062,.824,.014,.023,.143,'#446579')
      if(j%3===1 || j%3===-2){
        b.box(x-.304,.551,.205,.035,.229,.041,steel)
        b.box(x-.304,.683,.094,.048,.061,.39,zinc)
      }
    }
    for(const x of [-3.5,3.5]) {
      b.box(x,1.604,-.147,.106,3.22,.132,'#43706e')
      b.box(x,3.21,.43,.105,.18,1.41,steel)
      b.bar(x,1.45,x,2.456,-.044,.134,.095,zinc)
    }
    b.box(0,3.33,.38,7.66,.13,1.68,'#4d7b79')
    b.box(0,3.202,1.16,7.69,.16,.086,steel)
    b.box(0,3.168,1.211,6.92,.046,.025,'#fff4df')
    newspaper(b,.69,.548,.158,.317,.366)
    // Paper shopping bag with folded gussets and cord handles.
    b.box(-1.86,.758,.182,.325,.421,.184,'#b78f68',.017,1.081)
    b.box(-1.86,.97,.182,.326,.009,.163,'#78584a')
    b.ring(-1.86,.978,.255,.079,.013,steel,14,0,PI)
    b.ring(-1.86,.978,.117,.079,.013,steel,14,0,PI)
    b.panel(-1.86,.719,.286,.318,.078,'#e5c395')
  })
  // Street furniture on the opposite side of the platform.
  b.at(10.273,0,11.19,-PI/2,()=>{
    b.box(.23,.174,0,4.06,.35,.765,steel)
    for(let j=0;j<2;j++){
      const x=-1.44+.765*j
      b.box(x,.739,.162,.722,1.302,.492,j? '#528884':steel,.052)
      b.box(x,1.378,.166,.729,.183,.531,zinc,.042)
      b.panel(x,1.161,.414,.481,.182,ink)
      b.panel(x,.911,.417,.242,.089,chalk)
      for(let k=-3;k<=3;k++) b.panel(x+.075*k,.584,.415,.017,.421,'#3c5862')
    }
    // A neighborhood street grid behind glass, inside a steel frame.
    for(const support of [.2,1.66]) b.box(support,.47,0,.097,.482,.116,ink)
    b.box(.93,1.61,0,2.196,1.989,.24,steel)
    b.panel(.93,1.62,.126,2.063,1.82,'#dde0d1')
    b.panel(.93,2.41,.133,2.063,.231,'#3e5364')
    for(let i=0;i<13;i++) b.bar(.004,1.16+i*.08,1.92,.765+i*.08,.14,.018,0,zinc)
    for(let i=0;i<8;i++) b.bar(.014+i*.232,.788,.31+i*.232,2.273,.147,.025,0,zinc)
    b.bar(.88,.79,.57,2.231,.159,.048,0,'#4589b4')
    b.bar(.004,1.929,1.92,1.54,.164,.055,0,'#c7944e')
    for(let j=0;j<4;j++) b.ring(.85-j*.079,.928+j*.37,.172,.058,.024,ink,12)
  })
}

function siteStores(b,rand) {
  b.at(-13.62,0,9.05,PI/2,()=>{
    b.box(0,.187,0,6.184,.373,1.59,steel)
    // Two loaded pallets, one still wrapped in translucent blue film.
    for(const s of [-1,1]){
      const x=1.29*s, h=s>0 ? 1.158 : 2.037
      for(let i=-1;i<=1;i++) b.box(x+i*.92,.475,0,.161,.172,1.23,'#9b775e')
      for(let i=-5;i<=5;i++) b.box(x+i*.195,.594,0,.18,.062,1.27,'#d6a972')
      b.box(x,.621+h*.5,0,2.051,h,1.166,s>0?'#ad8262':'#5c7f94',.036,.97)
      for(let i=0;i<17;i++){
        const y=.674+h*.056*i
        if (s>0) b.panel(x,y,.585,2.01,.017,'#805f51')
        else b.bar(x-.982,y,x+.976,y+.16*rand()-.06,.59,.026+rand()*.045,0,'#86a0b4')
      }
      for(const k of [-1,1]) b.box(x+k*.672,.628+h*.5,0,.071,h+.035,1.201,'#465361')
      b.panel(x-.213,.574+h*.681,.617,.513,.314,chalk)
      for(let i=0;i<4;i++) b.panel(x-.223,.574+h*.681+.103-.065*i,.625,.372-i*.038,.036,steel)
    }
  })
  b.at(13.49,0,9.36,-PI/2,()=>{
    b.box(0,.136,0,5.9,.284,1.212,zinc)
    for(let j=0;j<7;j++) {
      const x=-1.26+j*.423
      b.box(x,1.5,0,.353,2.462,.331,j%2 ? '#b88d64':'#c9a67f')
      b.panel(x,2.494,.172,.273,.073,steel)
    }
    for(let j=0;j<3;j++) b.box(0,.68+j*.946,.21,3.02,.091,.073,steel)
    b.bar(-1.42,.74,1.42,2.503,.247,.108,.079,'#edc081')
  })
  // Plywood lagging on one pour, an exposed expansion joint on the other.
  for(const s of [-1,1]) b.at(s*8.9,0,7.4,-s*PI/2,()=>{
    const d=1.211
    if(s>0) {
      for(let j=-3;j<=3;j++) b.panel(.236*j,.512,d,.23,.923,j%2 ? '#ae8059' : '#be926c')
      for(const y of [.18,.904]) b.box(0,y,d+.022,1.787,.077,.073,steel)
      for(const x of [-.68,.68]) b.box(x,.52,d+.041,.078,1.021,.093,zinc)
    } else {
      for(let j=0;j<7;j++) b.panel(-.701+.227*j,.266,d,.076,.064,steel)
      b.panel(.393,.512,d,.056,1.025,'#935f43')
    }
  })
}

function station(b,rand) {
  concourse(b)
  platforms(b)
  servicePad(b,6.17,-9.21,1.23)
  // Commuters left a wallet and loose copies of the morning edition.
  spill(b,-6.19,5.63,-.86)
  for(let j=0;j<4;j++) newspaper(b,-.984-.131*j,.008+j*.024,-8.99+.069*j,.15*j,.452)
  // Temporary platform repairs beside a discarded length of yellow tape.
  b.at(7.065,0,5.36,-.46,()=>{
    for(let j=0;j<3;j++) b.box(.174*j,.017,0,.134,.029,.491,steel,.013)
    for(let j=0;j<5;j++) b.box(.064*j,.036,.19-.089*j,.144,.008,.041,amber)
    b.box(.23,.018,.35,.636,.017,.053,'#e7c778')
  })
  for(const [x,z] of [[-2.88,8.17],[2.53,8.21],[-1.41,5.36],[4.6,-4.55],[-6.47,-6.92],[7.8,3.41]]) {
    newspaper(b,x,.002,z,rand()*PI,.412)
    newspaper(b,x+.17,.021,z-.193,rand()*PI,.391)
    for(let j=0;j<5;j++) b.at(x-.7+rand()*1.31,0,z-.7+rand()*1.48,rand()*PI,()=>{
      b.box(0,.008,0,.11,.007,.076,amber)
      b.box(0,.014,0,.091,.004,.023,ink)
    })
  }
  const green='#43716e'
  for(const s of [-1,1]) {
    const x=s*4.4
    // The canopy's side rails step down onto the second pair of columns.
    b.box(x,4.16,3.56,.196,.37,12.36,green)
    b.bar(x,4.16,2.4*s,3.56,-2.475,.219,.21,green)
    b.bar(x,4.16,2.4*s,4.16,-2.475,.146,.18,green)
    b.bar(2.4*s,4.16,2.4*s,3.56,-2.475,.139,.19,green)
    b.box(x,4.343,3.56,.33,.062,12.36,steel)
    b.box(x,3.96,3.56,.35,.064,12.36,green)
    for(let i=-7;i<=7;i++) b.box(x+.315,3.85,3.56+i*.8,.061,.08,.77,chalk)
    b.at(x,0,8,-s*PI/2,()=>{
      if(s===1) return
      // Layered schedules and taped notices below the station bands.
      const z=.867
      b.box(-.09,.939,z,.95,.984,.061,steel,.014)
      b.panel(-.09,.939,z+.035,.883,.927,'#e2dccb')
      b.panel(-.09,1.331,z+.036,.879,.14,'#376489')
      for(let j=0;j<11;j++){
        b.panel(-.163,.554+j*.063,z+.038,.63-rand()*.21,.021,steel)
        b.panel(.226,.554+j*.063,z+.038,.123,.024,green)
      }
      b.panel(.504,.955,z,.195,.284,amber)
      b.panel(.51,1.036,z+.004,.18,.03,ink)
      b.box(.675,1.53,z,.052,3.03,.066,green)
      for(let j=0;j<14;j++) b.box(.675,.09+j*.21,z+.04,.062,.035,.042,zinc,.013)
    })
    b.at(s*2.4,0,-3,0,()=>{
      if(s<0) return
      b.box(0,1.1,.716,1.13,.661,.07,green)
      b.panel(0,1.1,.754,1.034,.569,chalk)
      for(let j=0;j<7;j++) b.bar(-.45+j*.133,.87,-.29+j*.133,1.31,.761,.037,0,j%2 ? green : amber)
    })
  }
  // An abandoned roller case with a luggage tag under the poster.
  b.at(3.414,0,7.78,-1.42,()=>{
    for(const i of [-1,1]) {
      b.box(.212*i,.061,0,.061,.11,.086,ink,.02)
      b.box(.079*i,.78,0,.027,.561,.027,steel)
    }
    b.box(0,.421,0,.538,.71,.313,'#658d92',.067)
    b.box(0,.427,.068,.549,.72,.034,ink,.014)
    for(let j=-2;j<=2;j++) b.box(j*.089,.416,.163,.019,.583,.019,'#40636d')
    b.box(0,1.062,0,.22,.048,.044,ink,.014)
    b.bar(-.083,1.051,-.144,.949,.061,.023,.012,ink)
    b.box(-.144,.914,.05,.08,.151,.015,amber)
    b.box(-.145,.914,.066,.061,.109,.008,chalk)
  })
  // The station canopy sits just above the beams with daylight slots.
  for(let i=-6;i<=6;i++) {
    b.box(i*.997,4.52,7.84,.98,.119,3.64,i%2 ? '#749091' : '#64918b')
    b.box(i*.997-.49,4.42,7.84,.062,.144,3.65,green)
  }
  for(const z of [6.22,9.44]){
    b.box(0,4.234,z,13.1,.27,.19,green)
    b.box(0,4.071,z,13.1,.063,.247,steel)
    b.box(0,4.382,z,13.1,.064,.247,zinc)
    for(const s of [-1,1]) {
      b.bar(4.4*s,3.29,2.83*s,4.067,z,.149,.12,green)
      b.box(3.14*s,4.009,z,1.97,.075,.129,'#ffefd7')
    }
  }
  for(let i=0;i<2;i++){
    const z=i ? -3 : 8
    const x=i ? 2.4 : 4.4
    const y=i ? 3.56 : 4.29
    b.box(0,y,z,2*x,.32,.21,green)
    if(!i) for(const s of [-1,1]) b.box(s*1.12,3.91,7.84,.064,.71,.06,steel)
  }
}

function works(b,rand) {
  entry(b)
  siteStores(b,rand)
  offcuts(b,10.28,-6.62,.03)
  spill(b,1.41,-7.17,-.23)
  // One run of shuttering has been stripped. The timber braces across
  // the aisle are still standing. There is a folded work light opposite.
  b.at(4.7,0,4.2,-PI/2,()=>{
    for(let i=0;i<4;i++) b.box(.633+i*.076,1.77,.972,.042,3.54,.049,steel)
    b.box(0,2.98,1.014,1.08,.875,.148,'#3f4752',.037)
    b.panel(0,2.98,1.095,1.028,.825,'#f3bc56')
    b.panel(0,2.98,1.099,.876,.704,'#eae2d0')
    // Recessed reflector and louvres keep the work lamp legible
    // against bright concrete even when its lamp face clips to paper.
    for(let i=0;i<5;i++){
      const x=(i-2)*.174
      b.box(x,2.98,1.115,.119,.586,.029,'#fff2d9')
      b.box(x-.077,2.98,1.135,.039,.656,.088,steel)
    }
    for(const y of [2.64,3.02,3.32]) b.box(-.02,y,1.19,.93,.036,.062,ink)
    for(const side of [-1,1]) b.box(side*.468,2.98,1.088,.058,.882,.244,steel)
    b.bar(-.41,2.542,-.56,.334,1.013,.048,.057,ink)
    b.bar(-.56,.334,-.142,.184,1.013,.043,.057,ink)
    b.bar(-.142,.184,.68,.446,1.013,.043,.057,ink)
  })
  // Tied lengths of steel on timber spacers.
  for (const x of [-2.8,2.8]) b.at(x,0,-3.048,PI/2,()=>{
    for(let j=0;j<6;j++) b.box((j-2.5)*.053,1.144,0,.05,.05,1.12,steel,.015)
    for (const y of [-.394,.394]) {
      b.box(0,1.091,y,.47,.076,.082,'#c09972')
      b.box(0,1.164,y,.344,.089,.047,amber)
    }
  })
  for(let i=-9;i<9;i++){
    const h=x=>4.29-.88*(1-(x/9)**2)
    b.bar(i,h(i),i+1,h(i+1),-.41,.03,0,steel)
  }
  for(const s of [-1,1]) for(let j=0;j<13;j++) {
    const x=s*(3.45+rand()*.33), z=3.2+rand()*2.3
    b.at(x,0,z,rand()*PI,()=>b.box(0,.029,0,.057+rand()*.13,.029+rand()*.036,.089,
      j%2?'#868385':'#b09778',.014,.63))
  }
  const wood='#c39a72', rust='#935f43'
  for(const s of [-1,1]) {
    for(const [x,z,h] of [[4.7,4.2,4.6],[9,-.5,5.2],[5.9,-8.2,3.6]]) b.at(s*x,h,z,0,()=>{
      for(let i=-2;i<=2;i++) for (const sign of [-1,1]) {
        const y=1.07+rand()*.38
        b.box(i*.32,y/2,sign*.63,.042,y,.042,rust)
        b.box(i*.32,y,sign*.63,.085,.082,.085,amber)
      }
      for(let j=0;j<4;j++) for (const sign of [-1,1]) {
        b.box(0,.19+j*.248,.63*sign,1.39,.027,.028,steel)
        b.box(.66*sign,.19+j*.248,0,.028,.027,1.36,steel)
      }
    })
    if(s<0) b.at(s*4.7,0,4.2,-s*PI/2,()=>{
      for(let j=-3;j<=3;j++){
        b.box(j*.249,2.25,.988,.24,4.49,.067,j%2 ? wood : '#b78b67')
        for(let k=0;k<3;k++) b.panel(j*.249-.061+rand()*.122,2.1,1.023,.007,1+rand()*2,'#866350')
      }
      for (const dx of [-.79,.75]) b.box(dx,2.3,1.05,.091,4.6,.079,steel)
      for (const y of [.23,2.17,4.26]){
        b.box(0,y,1.053,1.84,.08,.077,zinc)
        for (const dx of [-.79,.75]) b.box(dx,y,1.115,.183,.127,.068,rust)
      }
      b.bar(-.75,.32,.73,2.1,1.09,.121,.065,wood)
      b.bar(.73,2.24,-.75,4.17,1.09,.121,.065,wood)
    })
    // Interleave access bays with timber hoarding. A waist-height
    // opening lets the player see the delivery pallets behind the rail.
    for(const z of [-8,-3,2,7]) b.at(s*13.34,.32,z,-s*PI/2,()=>{
      // Leave a continuous threshold to the hoist and the loading bay.
      if(z===2 || z===7) {
        const end=z===2 ? 3.37 : 5.63
        const middle=z===2 ? (end-.5)/2 : (end+9.5)/2
        const height=z===2 ? 2.087 : .67
        const width=3.87
        const dx=(middle-z)*s
        for(let i=-2;i<=2;i++) {
          const x=dx+i*width/5
          b.box(x,height*.5,0,width/5-.024,height,.086,i%2 ? '#947f6b' : '#a08b74')
          for(const a of [-.32,.32]) for(const y of [.143,height-.197])
            b.panel(x+a,y,.053,.034,.034,ink)
        }
        for (const a of [-1,1]) b.box(dx+a*(width/2-.04),1.12,0,.08,2.24,.14,steel)
        b.box(dx,-.018,0,width,.079,.138,steel)
        b.box(dx,2.12,.02,width,.093,.12,amber)
        b.box(dx,height-.097,.064,width,.098,.072,steel)
        if(z===2) b.bar(dx-1.82,.149,dx+1.82,height-.143,.128,.128,.066,wood)
        return
      }
      const open=z===-3 && s<0
      const h=open ? .67 : 2.087
      for(let i=-2;i<=2;i++) {
        b.box(i,h*.5,0,.976,h,.086,i%2 ? '#947f6b' : '#a08b74')
        for(const x of [i-.408,i+.408]) for(const y of [.143,h-.197])
          b.panel(x,y,.053,.034,.034,ink)
      }
      b.box(0,-.018,0,5,.079,.138,steel)
      b.box(-s*2.48,1.12,0,.08,2.24,.14,steel)
      if(z===7) b.box(s*2.48,1.12,0,.08,2.24,.14,steel)
      b.box(0,2.12,.02,5,.093,.12,amber)
      b.box(0,h-.097,.064,4.96,.098,.072,steel)
      if(!open){
        b.bar(-2.38,.149,2.38,h-.143,.128,.128,.066,wood)
        if(z===-8 && s<0) {
          // Bolt a single hazard placard over the diagonal brace.
          b.box(-.86,1.298,.198,1.052,.89,.048,ink)
          b.panel(-.86,1.298,.23,.99,.83,chalk)
          b.face([[-1.286,.954,.239],[-.434,.954,.239],[-.86,1.659,.239]],ink)
          b.face([[-.89,1.16,.247],[-.83,1.16,.247],[-.814,1.42,.247],[-.906,1.42,.247]],chalk)
          b.panel(-.86,1.079,.247,.084,.084,chalk)
          for(const x of [-1.318,-.402]) for(const y of [.928,1.668]) b.panel(x,y,.238,.028,.028,steel)
        }
      }
    })
    for (let i=0;i<2;i++) b.at(s*(3.3+i*6.29),.31,-12.72,0,()=>{
      for(let j=0;j<7;j++) {
        const y=.13+j*.185
        b.box(0,y,0,5.35,.15,1.02,wood)
        for(const x of [-1.81,0,1.81]) b.box(x,y-(j ? .095 : .106),0,.186,j ? .042 : .078,.95,'#876249')
        for (let k=-2;k<=2;k++) b.panel(k*1.037,y,.516,1.03,.123,'#dbb992')
      }
      for(const x of [-1.84,1.84]) b.box(x,.644,0,.073,1.34,1.06,ink)
    })
  }
  b.box(0,4.66,4.24,11.65,.29,.31,wood)
  b.box(0,4.5,4.24,11.68,.046,.34,rust)
  for(let j=-7;j<=7;j++) b.box(j*.72,4.899,4.24,.138,.21,2.49,wood)
}

// Blankets of print would compete with the target. Leave only a couple
// of slanted, folded papers at each stop and let the wind lift the rest.
function newspaper(b,x,y,z,a,w) {
  b.at(x,y,z,a,()=>{
    b.box(0,.008,0,w,.012,w*.72,'#e1e0ce')
    b.box(-.17*w,.016,-.25*w,.56*w,.004,.084*w,'#50677a')
    b.box(.237*w,.016,.013*w,.29*w,.004,.35*w,'#839495')
    for(let j=0;j<5;j++) b.box(-.196*w,.016,w*(-.11+.083*j),w*(j===4?.29:.42),.004,w*.028,'#707a83')
    b.box(-.086*w,.016,0,.019*w,.006,w*.72,'#faf6f1')
  })
}

// Wind-blown leaves, receipts or site pennants all fit in one dynamic
// batch. The trailing corner lags the leading edge through each gust.
function wind(parent,index,rand,animate,b) {
  const flags=index===2
  const pieces=[]
  for(let i=0;i<(flags?19:23);i++){
    const x=flags ? (i-9)*.95 : 0
    const y=flags ? 4.29-.88*(1-(x/9)**2) : 0
    const w=flags ? .153 : index===1 ? .074 : .043
    const z=flags ? -.41 : i*.995-11.21
    const t=rand()*PI*2
    pieces.push({x,y,z,w,t})
    if(flags) b.face([[-w,0,0],[w,0,0],[0,-.39,0]],i%2 ? '#ce9152' : '#ffe49a')
    else b.face([[-w,0,0],[0,0,-w*1.43],[w,0,0],[0,0,w*1.43]],index ? chalk : leaf[i%6])
  }
  const mesh=b.mesh(parent)
  mesh.frustumCulled=false
  const attr=mesh.geometry.attributes.position
  animate.push(time=>{
    let j=0
    for(const piece of pieces){
      const {w,z,t}=piece
      const phase=time*2.78+t
      if(flags) {
        const {x,y}=piece
        attr.setXYZ(j++,x-w,y,z)
        attr.setXYZ(j++,x+w,y,z)
        attr.setXYZ(j++,x+.1+.073*sin(phase),y-.33-.056*sin(phase),z+.159*cos(phase))
      } else {
        const x=(t*18+time*(1.13+t*.07))%24-12
        const y=.09+.25*Math.max(0,sin(phase))**3
        const a=cos(phase)*w,c=sin(phase)*w
        attr.setXYZ(j++,x-a,y,z-c)
        attr.setXYZ(j++,x+c*1.32,y-.025,z-a*1.32)
        attr.setXYZ(j++,x+a,y,z+c)
        attr.setXYZ(j++,x-c*1.32,y+.067*cos(phase*2),z+a*1.32)
      }
    }
    attr.needsUpdate=true
  })
}

function shelterSign(parent,b,drawSign) {
  const ctx=document.createElement('canvas').getContext('2d')
  ctx.canvas.width=1100
  ctx.canvas.height=128
  ctx.fillStyle='#243345'
  ctx.fillRect(0,0,1100,128)
  ctx.fillStyle='#6ba0c2'
  ctx.beginPath()
  ctx.arc(84,64,47,0,2*PI)
  ctx.fill()
  ctx.fillStyle='#fffced'
  ctx.font='bold 68px sans-serif'
  ctx.fillText('C',58,88)
  ctx.font='bold 63px monospace'
  ctx.fillStyle='#ffce87'
  ctx.fillText('Brooklyn Local',185,86)
  ctx.fillText('3 min',863,86)
  b.box(0,3.389,7.84,3.1,.389,.17,ink)
  drawSign(parent,ctx,0,3.389,7.929,3.05,.356)
}

export function exterior(parent,b,index,rand,animate,drawSign,Masonry) {
  const build=[garden,station,works][index]
  build(b,rand)
  wind(parent,index,rand,animate,new Masonry())

  if (index===1) {
    shelterSign(parent,b,drawSign)
    const ctx=document.createElement('canvas').getContext('2d')
    ctx.canvas.width=450
    ctx.canvas.height=500
    ctx.fillStyle='#365770'
    ctx.fillRect(0,0,450,500)
    ctx.fillStyle='#e8aa63'
    ctx.beginPath()
    ctx.arc(276,271,137,0,2*PI)
    ctx.fill()
    ctx.fillStyle='#f8edc8'
    ctx.font='bold 74px sans-serif'
    ctx.fillText('NIGHT',23,85)
    ctx.fillText('JAZZ',23,152)
    ctx.fillStyle='#24364d'
    for(let i=0;i<13;i++) {
      const h=90+rand()*155
      ctx.fillRect(i*39,500-h,37,h)
    }
    ctx.fillStyle='#ffde96'
    ctx.font='bold 31px sans-serif'
    ctx.fillText('AUG 21   /   PIER 8',35,466)
    b.box(3.525,.93,8.182,.078,1.041,.947,ink)
    drawSign(parent,ctx,3.482,.93,8.182,.89,.988,-PI/2)
  }
}
